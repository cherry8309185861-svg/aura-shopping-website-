import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ products: [], categories: [], brands: [] });
  }

  const [products, categories, brands] = await Promise.all([
    prisma.product.findMany({
      where: {
        isActive: true,
        OR: [
          { name: { contains: q } },
          { tags: { contains: q } },
          { sku: { contains: q } },
        ],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        images: { take: 1, orderBy: [{ isPrimary: "desc" }, { order: "asc" }], select: { url: true } },
        category: { select: { name: true } },
      },
      take: 6,
    }),
    prisma.storeCategory.findMany({
      where: { isActive: true, name: { contains: q } },
      select: { id: true, name: true, slug: true },
      take: 4,
    }),
    prisma.brand.findMany({
      where: { isActive: true, name: { contains: q } },
      select: { id: true, name: true, slug: true },
      take: 4,
    }),
  ]);

  return NextResponse.json({ products, categories, brands });
}
