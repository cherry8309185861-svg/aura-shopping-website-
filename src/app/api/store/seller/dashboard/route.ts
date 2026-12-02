import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { dispatchNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { getClientIp, verifySameOrigin } from "@/lib/security";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function getAuthenticatedSeller() {
  const user = await getCurrentUser();
  if (!user || !["SELLER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
    return null;
  }
  const seller = await prisma.sellerProfile.findUnique({
    where: { userId: user.id },
  });
  if (!seller || !seller.isActive) return null;
  return { user, seller };
}

export async function GET() {
  const ctx = await getAuthenticatedSeller();
  if (!ctx) {
    return NextResponse.json({ error: "Seller authentication required." }, { status: 401 });
  }

  const [products, categories, orders] = await Promise.all([
    prisma.product.findMany({
      where: { sellerId: ctx.seller.id },
      include: {
        category: true,
        images: { take: 1, orderBy: [{ isPrimary: "desc" }, { order: "asc" }] },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.storeCategory.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
    }),
    prisma.order.findMany({
      where: {
        items: {
          some: {
            product: { sellerId: ctx.seller.id },
          },
        },
      },
      include: {
        items: {
          include: {
            product: { select: { sellerId: true } },
          },
        },
        shipment: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json({
    seller: {
      ...ctx.seller,
      usedProducts: products.length,
      remainingSlots: Math.max(0, ctx.seller.maxProducts - products.length),
    },
    products,
    categories,
    orders,
  });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const ctx = await getAuthenticatedSeller();
  if (!ctx) {
    return NextResponse.json({ error: "Seller authentication required." }, { status: 401 });
  }

  const currentCount = await prisma.product.count({ where: { sellerId: ctx.seller.id } });
  if (currentCount >= ctx.seller.maxProducts) {
    return NextResponse.json(
      {
        error: `Product limit reached (${currentCount}/${ctx.seller.maxProducts}). You declared a maximum capacity of ${ctx.seller.maxProducts} products at registration.`,
      },
      { status: 403 }
    );
  }

  const body = await req.json();
  const name = String(body.name || "").trim();
  const sku = String(body.sku || `VLR-${Date.now()}`).trim();
  const shortDesc = String(body.shortDesc || "").trim();
  const description = String(body.description || shortDesc).trim();
  const price = Number(body.price);
  const compareAtPrice = body.compareAtPrice ? Number(body.compareAtPrice) : null;
  const stock = Math.max(0, Number(body.stock || 5));
  const categoryId = String(body.categoryId || "");
  const imageUrl =
    String(body.imageUrl || "").trim() ||
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=85";

  if (!name || !shortDesc || Number.isNaN(price) || price <= 0 || !categoryId) {
    return NextResponse.json(
      { error: "Product name, summary, valid price, and category are required." },
      { status: 400 }
    );
  }

  let slug = slugify(name);
  if (await prisma.product.findUnique({ where: { slug } })) {
    slug = `${slug}-${Date.now()}`;
  }

  const product = await prisma.product.create({
    data: {
      name,
      slug,
      sku,
      shortDesc,
      description,
      price,
      compareAtPrice,
      stock,
      lowStockThreshold: 5,
      categoryId,
      sellerId: ctx.seller.id,
      isNewArrival: true,
      isFeatured: true,
      images: {
        create: [{ url: imageUrl, altText: name, isPrimary: true, order: 1 }],
      },
    },
    include: { category: true, images: true },
  });

  await logAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    actorRole: "SELLER",
    action: "SELLER_PRODUCT_CREATED",
    entityType: "Product",
    entityId: product.id,
    details: { storeName: ctx.seller.storeName, sku: product.sku },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ product }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const ctx = await getAuthenticatedSeller();
  if (!ctx) {
    return NextResponse.json({ error: "Seller authentication required." }, { status: 401 });
  }

  const body = await req.json();
  const { action, orderId, note, productId, stock } = body;

  if (action === "update_stock" && productId) {
    const prod = await prisma.product.findFirst({
      where: { id: productId, sellerId: ctx.seller.id },
    });
    if (!prod) return NextResponse.json({ error: "Product not found." }, { status: 404 });
    const nextStock = Math.max(0, Number(stock));
    await prisma.product.update({
      where: { id: prod.id },
      data: { stock: nextStock },
    });
    return NextResponse.json({ success: true, stock: nextStock });
  }

  if (!orderId || !["accept_order", "reject_order", "mark_packed"].includes(action)) {
    return NextResponse.json({ error: "Invalid seller action." }, { status: 400 });
  }

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      items: { some: { product: { sellerId: ctx.seller.id } } },
    },
    include: { items: true, payments: true, shipment: true },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found for this seller." }, { status: 404 });
  }

  if (action === "accept_order") {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          sellerStatus: "SELLER_ACCEPTED",
          sellerAcceptedAt: new Date(),
          sellerNote: note || `Accepted by ${ctx.seller.storeName}`,
          status:
            order.status === "ORDER_PLACED" || order.status === "PAYMENT_CONFIRMED"
              ? "PROCESSING"
              : order.status,
        },
      });
      if (order.shipment) {
        await tx.deliveryEvent.create({
          data: {
            shipmentId: order.shipment.id,
            status: "SELLER_ACCEPTED",
            location: ctx.seller.storeName,
            description: `Seller (${ctx.seller.storeName}) accepted the order for fulfillment.`,
            source: "ADMIN_MANUAL",
          },
        });
      }
    });

    await dispatchNotification({
      userId: order.userId,
      email: order.customerEmail,
      type: "ORDER",
      title: `Seller Accepted Order ${order.orderNumber}`,
      message: `${ctx.seller.storeName} has accepted your order and started preparing it.`,
      link: `/orders/${order.id}`,
    });

    await logAudit({
      actorId: ctx.user.id,
      actorEmail: ctx.user.email,
      actorRole: "SELLER",
      action: "SELLER_ACCEPTED_ORDER",
      entityType: "Order",
      entityId: order.id,
      details: { orderNumber: order.orderNumber, storeName: ctx.seller.storeName },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true, sellerStatus: "SELLER_ACCEPTED" });
  }

  if (action === "mark_packed") {
    if (order.sellerStatus !== "SELLER_ACCEPTED") {
      return NextResponse.json({ error: "Accept the order before marking packed." }, { status: 400 });
    }
    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: order.id }, data: { status: "PACKED" } });
      if (order.shipment) {
        await tx.deliveryEvent.create({
          data: {
            shipmentId: order.shipment.id,
            status: "PACKED",
            location: ctx.seller.storeName,
            description: `Packed by ${ctx.seller.storeName} and ready for carrier pickup.`,
            source: "ADMIN_MANUAL",
          },
        });
      }
    });
    return NextResponse.json({ success: true, status: "PACKED" });
  }

  // reject_order
  const rejectReason = String(note || `Rejected by seller (${ctx.seller.storeName})`);
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        sellerStatus: "SELLER_REJECTED",
        sellerNote: rejectReason,
        status: "CANCELLED",
        cancellationReason: rejectReason,
      },
    });
    for (const item of order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
    if (order.paymentStatus === "PAID") {
      await tx.refund.create({
        data: {
          orderId: order.id,
          paymentId: order.payments[0]?.id || null,
          amount: order.totalAmount,
          reason: rejectReason,
          status: "REQUESTED",
        },
      });
    }
  });

  await dispatchNotification({
    userId: order.userId,
    email: order.customerEmail,
    type: "ORDER",
    title: `Order ${order.orderNumber} Cancelled by Seller`,
    message: rejectReason,
    link: `/orders/${order.id}`,
  });

  return NextResponse.json({ success: true, sellerStatus: "SELLER_REJECTED" });
}
