import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, requireAdminPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";
import { reviewSchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  const admin = await requireAdminPermission("reviews:moderate");
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId");

  const where: Record<string, unknown> = {};
  if (productId) where.productId = productId;
  if (!admin) where.isApproved = true;

  const reviews = await prisma.productReview.findMany({
    where,
    include: {
      product: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ reviews });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to submit a product review." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid review." },
      { status: 400 }
    );
  }

  const { productId, rating, title, comment } = parsed.data;

  // Check if customer purchased this product
  const purchased = await prisma.orderItem.findFirst({
    where: {
      productId,
      order: { userId: user.id, status: { not: "CANCELLED" } },
    },
  });

  const review = await prisma.productReview.create({
    data: {
      productId,
      userId: user.id,
      authorName: user.name,
      rating,
      title: title || null,
      comment,
      isVerifiedPurchase: Boolean(purchased),
      isApproved: true,
    },
  });

  await recalculateProductRating(productId);
  return NextResponse.json({ review }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("reviews:moderate");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  if (!body.id) {
    return NextResponse.json({ error: "Review ID required." }, { status: 400 });
  }
  const updated = await prisma.productReview.update({
    where: { id: body.id },
    data: { isApproved: Boolean(body.isApproved) },
  });
  await recalculateProductRating(updated.productId);
  return NextResponse.json({ review: updated });
}

async function recalculateProductRating(productId: string) {
  const agg = await prisma.productReview.aggregate({
    where: { productId, isApproved: true },
    _avg: { rating: true },
    _count: { rating: true },
  });
  await prisma.product.update({
    where: { id: productId },
    data: {
      ratingAvg: Math.round(((agg._avg.rating || 0) + Number.EPSILON) * 10) / 10,
      reviewCount: agg._count.rating,
    },
  });
}
