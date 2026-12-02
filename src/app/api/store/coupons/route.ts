import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { evaluateCoupon } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";
import { couponSchema } from "@/lib/validations";

export async function GET() {
  const admin = await requireAdminPermission("coupons:manage");
  if (!admin) {
    const publicCoupons = await prisma.coupon.findMany({
      where: { isActive: true },
      select: { code: true, description: true, discountType: true, discountValue: true, minOrderAmount: true, maxDiscount: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ coupons: publicCoupons });
  }

  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ coupons });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const body = await req.json();

  // Public coupon validation
  if (body.action === "validate") {
    const code = String(body.code || "").trim().toUpperCase();
    const subtotal = Number(body.subtotal || 0);
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    const result = evaluateCoupon(coupon, subtotal);
    if (result.error) {
      return NextResponse.json({ valid: false, error: result.error }, { status: 400 });
    }
    return NextResponse.json({ valid: true, discount: result.discount, code: coupon!.code });
  }

  const admin = await requireAdminPermission("coupons:manage");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = couponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid coupon." }, { status: 400 });
  }

  const data = parsed.data;
  const coupon = await prisma.coupon.create({
    data: {
      code: data.code,
      description: data.description || null,
      discountType: data.discountType,
      discountValue: data.discountValue,
      minOrderAmount: data.minOrderAmount,
      maxDiscount: data.maxDiscount ?? null,
      usageLimit: data.usageLimit ?? null,
      startsAt: data.startsAt ? new Date(data.startsAt) : null,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      isActive: data.isActive,
    },
  });

  return NextResponse.json({ coupon }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("coupons:manage");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "Coupon ID required." }, { status: 400 });

  const updated = await prisma.coupon.update({
    where: { id: body.id },
    data: { isActive: Boolean(body.isActive) },
  });
  return NextResponse.json({ coupon: updated });
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("coupons:manage");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Coupon ID required." }, { status: 400 });
  await prisma.coupon.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
