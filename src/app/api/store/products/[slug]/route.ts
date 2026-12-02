import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getClientIp, verifySameOrigin } from "@/lib/security";

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const product = await prisma.product.findFirst({
      where: {
        OR: [{ slug: params.slug }, { id: params.slug }],
      },
      include: {
        category: { include: { parent: true } },
        brand: true,
        images: { orderBy: [{ isPrimary: "desc" }, { order: "asc" }] },
        variants: { where: { isActive: true }, orderBy: { price: "asc" } },
        reviews: {
          where: { isApproved: true },
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    await prisma.product
      .update({
        where: { id: product.id },
        data: { views: { increment: 1 } },
      })
      .catch(() => {});

    const related = await prisma.product.findMany({
      where: {
        isActive: true,
        id: { not: product.id },
        OR: [
          { categoryId: product.categoryId },
          ...(product.category.parentId ? [{ category: { parentId: product.category.parentId } }] : []),
        ],
      },
      include: {
        category: true,
        brand: true,
        images: { orderBy: [{ isPrimary: "desc" }, { order: "asc" }] },
        variants: { where: { isActive: true } },
      },
      take: 4,
    });

    let specs = {};
    try {
      specs = JSON.parse(product.specifications);
    } catch {
      specs = {};
    }

    return NextResponse.json({
      product: { ...product, specifications: specs },
      related,
    });
  } catch (error) {
    console.error("Error fetching product detail:", error);
    return NextResponse.json({ error: "Failed to load product." }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("products:write");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.product.findFirst({
    where: { OR: [{ id: params.slug }, { slug: params.slug }] },
  });
  if (!existing) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const body = await req.json();
  const prevStock = existing.stock;
  const nextStock = body.stock !== undefined ? Math.max(0, Number(body.stock)) : prevStock;

  const updated = await prisma.product.update({
    where: { id: existing.id },
    data: {
      ...(body.name !== undefined ? { name: String(body.name) } : {}),
      ...(body.shortDesc !== undefined ? { shortDesc: String(body.shortDesc) } : {}),
      ...(body.description !== undefined ? { description: String(body.description) } : {}),
      ...(body.price !== undefined ? { price: Number(body.price) } : {}),
      ...(body.compareAtPrice !== undefined ? { compareAtPrice: body.compareAtPrice ? Number(body.compareAtPrice) : null } : {}),
      ...(body.stock !== undefined ? { stock: nextStock } : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      ...(body.isFeatured !== undefined ? { isFeatured: Boolean(body.isFeatured) } : {}),
      ...(body.isTrending !== undefined ? { isTrending: Boolean(body.isTrending) } : {}),
      ...(body.isBestSeller !== undefined ? { isBestSeller: Boolean(body.isBestSeller) } : {}),
      ...(body.isNewArrival !== undefined ? { isNewArrival: Boolean(body.isNewArrival) } : {}),
      ...(body.isSpecialOffer !== undefined ? { isSpecialOffer: Boolean(body.isSpecialOffer) } : {}),
      ...(body.specifications !== undefined ? { specifications: JSON.stringify(body.specifications) } : {}),
    },
    include: { category: true, brand: true, images: true, variants: true },
  });

  if (nextStock !== prevStock) {
    await prisma.inventoryLog.create({
      data: {
        productId: existing.id,
        change: nextStock - prevStock,
        previousStock: prevStock,
        newStock: nextStock,
        reason: "ADMIN_ADJUSTMENT",
        createdBy: admin.username,
      },
    });
  }

  await logAudit({
    actorId: admin.userId,
    actorEmail: admin.username,
    actorRole: admin.role,
    action: "PRODUCT_UPDATED",
    entityType: "Product",
    entityId: existing.id,
    details: { name: updated.name, stockChanged: nextStock !== prevStock },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ product: updated });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("products:write");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.product.findFirst({
    where: { OR: [{ id: params.slug }, { slug: params.slug }] },
    include: { orderItems: { take: 1 } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  if (existing.orderItems.length > 0) {
    // Preserve referential integrity of past orders by archiving instead of hard-deleting
    await prisma.product.update({
      where: { id: existing.id },
      data: { isActive: false },
    });
    return NextResponse.json({ success: true, archived: true });
  }

  await prisma.product.delete({ where: { id: existing.id } });
  await logAudit({
    actorId: admin.userId,
    actorEmail: admin.username,
    actorRole: admin.role,
    action: "PRODUCT_DELETED",
    entityType: "Product",
    entityId: existing.id,
    ipAddress: getClientIp(req),
  });
  return NextResponse.json({ success: true });
}
