import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getClientIp, verifySameOrigin } from "@/lib/security";

export async function GET(req: NextRequest) {
  const admin = await requireAdminPermission("products:write");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const format = new URL(req.url).searchParams.get("format") || "json";
  const products = await prisma.product.findMany({
    include: { category: true, brand: true, images: true, variants: true },
    orderBy: { createdAt: "desc" },
  });

  if (format === "csv") {
    const header = [
      "sku",
      "name",
      "slug",
      "category",
      "brand",
      "price",
      "compareAtPrice",
      "stock",
      "taxRate",
      "isActive",
    ].join(",");
    const rows = products.map((p) =>
      [
        csvCell(p.sku),
        csvCell(p.name),
        csvCell(p.slug),
        csvCell(p.category.slug),
        csvCell(p.brand?.slug || ""),
        p.price,
        p.compareAtPrice ?? "",
        p.stock,
        p.taxRate,
        p.isActive,
      ].join(",")
    );
    return new NextResponse([header, ...rows].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="aura-market-catalog.csv"',
      },
    });
  }

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    count: products.length,
    products,
  });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("products:write");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const items = Array.isArray(body.products) ? body.products : [];
  if (items.length === 0) {
    return NextResponse.json({ error: "No products provided for import." }, { status: 400 });
  }

  const defaultCat = await prisma.storeCategory.findFirst();
  if (!defaultCat) {
    return NextResponse.json({ error: "Create at least one category before importing." }, { status: 400 });
  }

  let created = 0;
  let updated = 0;

  for (const item of items) {
    if (!item.sku || !item.name || !item.price) continue;
    const slug =
      item.slug ||
      `${String(item.name)
        .toLowerCase()
        .replace(/[^\w\s-]/g, "")
        .replace(/[\s_-]+/g, "-")}-${String(item.sku).toLowerCase()}`;

    const category = item.categorySlug
      ? await prisma.storeCategory.findUnique({ where: { slug: item.categorySlug } })
      : null;

    const existing = await prisma.product.findUnique({ where: { sku: String(item.sku) } });
    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: String(item.name),
          price: Number(item.price),
          compareAtPrice: item.compareAtPrice ? Number(item.compareAtPrice) : null,
          stock: item.stock !== undefined ? Number(item.stock) : existing.stock,
          shortDesc: item.shortDesc || existing.shortDesc,
        },
      });
      updated += 1;
    } else {
      await prisma.product.create({
        data: {
          sku: String(item.sku),
          name: String(item.name),
          slug,
          shortDesc: String(item.shortDesc || item.name),
          description: String(item.description || item.shortDesc || item.name),
          price: Number(item.price),
          compareAtPrice: item.compareAtPrice ? Number(item.compareAtPrice) : null,
          stock: Number(item.stock || 0),
          taxRate: Number(item.taxRate || 18),
          categoryId: category?.id || defaultCat.id,
          images: {
            create: [
              {
                url:
                  item.imageUrl ||
                  "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=85",
                altText: String(item.name),
                isPrimary: true,
                order: 1,
              },
            ],
          },
        },
      });
      created += 1;
    }
  }

  await logAudit({
    actorId: admin.userId,
    actorEmail: admin.username,
    actorRole: admin.role,
    action: "CATALOG_IMPORTED",
    entityType: "Product",
    details: { created, updated },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ success: true, created, updated });
}

function csvCell(val: string): string {
  const escaped = String(val).replace(/"/g, '""');
  return `"${escaped}"`;
}
