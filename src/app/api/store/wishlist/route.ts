import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { resolveOrCreateCart } from "@/lib/cart-server";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ items: [], authenticated: false });
  }

  const items = await prisma.wishlistItem.findMany({
    where: { userId: user.id },
    include: {
      product: {
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { order: "asc" }], take: 1 },
          category: true,
          variants: { where: { isActive: true }, take: 1 },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ items, authenticated: true });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to save products to your wishlist." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const productId = String(body.productId || "");
  if (!productId) {
    return NextResponse.json({ error: "Product ID required." }, { status: 400 });
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId: user.id, productId } },
  });

  if (existing && body.action !== "moveToCart") {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return NextResponse.json({ saved: false });
  }

  if (!existing) {
    await prisma.wishlistItem.create({
      data: { userId: user.id, productId },
    });
  }

  if (body.action === "moveToCart") {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: { where: { isActive: true }, take: 1 } },
    });
    if (!product || !product.isActive) {
      return NextResponse.json({ error: "Product unavailable." }, { status: 404 });
    }
    const variant = product.variants[0] || null;
    const stock = variant ? variant.stock : product.stock;
    if (stock < 1) {
      return NextResponse.json({ error: "Product is currently out of stock." }, { status: 409 });
    }
    const { cartId } = await resolveOrCreateCart(true);
    if (cartId) {
      const variantKey = variant ? variant.id : "default";
      await prisma.cartItem.upsert({
        where: {
          cartId_productId_variantKey: { cartId, productId: product.id, variantKey },
        },
        update: { quantity: { increment: 1 } },
        create: {
          cartId,
          productId: product.id,
          variantId: variant?.id || null,
          variantKey,
          quantity: 1,
        },
      });
    }
    await prisma.wishlistItem.deleteMany({
      where: { userId: user.id, productId },
    });
    return NextResponse.json({ movedToCart: true, saved: false });
  }

  return NextResponse.json({ saved: true }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const productId = new URL(req.url).searchParams.get("productId");
  if (!productId) {
    return NextResponse.json({ error: "Product ID required." }, { status: 400 });
  }
  await prisma.wishlistItem.deleteMany({ where: { userId: user.id, productId } });
  return NextResponse.json({ success: true });
}
