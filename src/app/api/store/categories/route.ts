import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET() {
  const [categories, brands] = await Promise.all([
    prisma.storeCategory.findMany({
      where: { isActive: true },
      include: {
        children: { where: { isActive: true }, orderBy: { order: "asc" } },
        _count: { select: { products: true } },
      },
      orderBy: { order: "asc" },
    }),
    prisma.brand.findMany({
      where: { isActive: true },
      include: { _count: { select: { products: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ categories, brands });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("categories:write");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  if (body.type === "brand") {
    const name = String(body.name || "").trim();
    if (!name) return NextResponse.json({ error: "Brand name required." }, { status: 400 });
    const brand = await prisma.brand.create({
      data: {
        name,
        slug: slugify(name),
        description: body.description || null,
      },
    });
    return NextResponse.json({ brand }, { status: 201 });
  }

  const name = String(body.name || "").trim();
  if (!name) return NextResponse.json({ error: "Category name required." }, { status: 400 });
  const category = await prisma.storeCategory.create({
    data: {
      name,
      slug: slugify(body.slug || name),
      description: body.description || null,
      image: body.image || null,
      parentId: body.parentId || null,
      order: Number(body.order || 0),
    },
  });
  return NextResponse.json({ category }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("categories:write");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const type = searchParams.get("type");
  if (!id) return NextResponse.json({ error: "ID required." }, { status: 400 });

  if (type === "brand") {
    await prisma.brand.delete({ where: { id } });
  } else {
    await prisma.storeCategory.delete({ where: { id } });
  }
  return NextResponse.json({ success: true });
}
