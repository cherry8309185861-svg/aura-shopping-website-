import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const admin = await requireAdminPermission("banners:write");
  const banners = await prisma.banner.findMany({
    where: admin ? {} : { isActive: true },
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ banners });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("banners:write");
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.title || !body.imageUrl) {
    return NextResponse.json({ error: "Title and imageUrl are required." }, { status: 400 });
  }
  const banner = await prisma.banner.create({
    data: {
      title: String(body.title),
      subtitle: body.subtitle || null,
      badgeText: body.badgeText || null,
      ctaText: body.ctaText || "Shop Now",
      ctaLink: body.ctaLink || "/shop",
      imageUrl: String(body.imageUrl),
      placement: String(body.placement || "PROMO"),
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      order: Number(body.order || 0),
    },
  });
  return NextResponse.json({ banner }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("banners:write");
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "Banner ID required." }, { status: 400 });
  const banner = await prisma.banner.update({
    where: { id: body.id },
    data: {
      ...(body.title !== undefined ? { title: String(body.title) } : {}),
      ...(body.subtitle !== undefined ? { subtitle: body.subtitle } : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
    },
  });
  return NextResponse.json({ banner });
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("banners:write");
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Banner ID required." }, { status: 400 });
  await prisma.banner.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
