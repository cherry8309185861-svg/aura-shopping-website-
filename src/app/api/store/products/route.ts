import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getClientIp, verifySameOrigin } from "@/lib/security";
import { productSchema } from "@/lib/validations";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const category = searchParams.get("category") || "";
    const brand = searchParams.get("brand") || "";
    const minPrice = searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined;
    const maxPrice = searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined;
    const minRating = searchParams.get("minRating") ? Number(searchParams.get("minRating")) : undefined;
    const inStock = searchParams.get("inStock") === "true";
    const flag = searchParams.get("flag") || ""; // featured, trending, bestseller, new, offer
    const sort = searchParams.get("sort") || "popular";
    const includeInactive = searchParams.get("includeInactive") === "true";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(48, Math.max(1, Number(searchParams.get("limit") || 12)));

    const where: Record<string, unknown> = {};
    if (!includeInactive) {
      where.isActive = true;
    }

    if (q) {
      where.OR = [
        { name: { contains: q } },
        { shortDesc: { contains: q } },
        { tags: { contains: q } },
        { sku: { contains: q } },
        { category: { name: { contains: q } } },
        { brand: { name: { contains: q } } },
      ];
    }

    if (category && category !== "all") {
      // Match category slug or parent category slug
      const cat = await prisma.storeCategory.findUnique({
        where: { slug: category },
        include: { children: true },
      });
      if (cat) {
        const ids = [cat.id, ...cat.children.map((c) => c.id)];
        where.categoryId = { in: ids };
      } else {
        where.category = { slug: category };
      }
    }

    if (brand && brand !== "all") {
      where.brand = { slug: brand };
    }

    if (minPrice !== undefined && !Number.isNaN(minPrice)) {
      where.price = { ...(where.price as object), gte: minPrice };
    }
    if (maxPrice !== undefined && !Number.isNaN(maxPrice)) {
      where.price = { ...(where.price as object), lte: maxPrice };
    }
    if (minRating !== undefined && !Number.isNaN(minRating)) {
      where.ratingAvg = { gte: minRating };
    }
    if (inStock) {
      where.OR = [
        ...(Array.isArray(where.OR) ? where.OR : []),
      ];
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [{ stock: { gt: 0 } }, { variants: { some: { stock: { gt: 0 }, isActive: true } } }],
        },
      ];
      if (!q) delete where.OR;
    }

    if (flag === "featured") where.isFeatured = true;
    if (flag === "trending") where.isTrending = true;
    if (flag === "bestseller") where.isBestSeller = true;
    if (flag === "new") where.isNewArrival = true;
    if (flag === "offer") where.isSpecialOffer = true;

    let orderBy: Record<string, string>[] = [{ salesCount: "desc" }, { createdAt: "desc" }];
    if (sort === "price_asc") orderBy = [{ price: "asc" }];
    else if (sort === "price_desc") orderBy = [{ price: "desc" }];
    else if (sort === "newest") orderBy = [{ createdAt: "desc" }];
    else if (sort === "rating") orderBy = [{ ratingAvg: "desc" }, { reviewCount: "desc" }];

    const [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: {
          category: { include: { parent: true } },
          brand: true,
          seller: {
            select: {
              id: true,
              storeName: true,
              slug: true,
              maxProducts: true,
              _count: { select: { products: true } },
            },
          },
          images: { orderBy: [{ isPrimary: "desc" }, { order: "asc" }] },
          variants: { where: { isActive: true }, orderBy: { price: "asc" } },
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      products: products.map((p) => ({
        ...p,
        specifications: safeJsonParse(p.specifications),
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching store products:", error);
    return NextResponse.json({ error: "Failed to load products." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
    const admin = await requireAdminPermission("products:write");
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let slug = slugify(data.slug || data.name);
    const slugExists = await prisma.product.findUnique({ where: { slug } });
    if (slugExists) slug = `${slug}-${Date.now()}`;

    const product = await prisma.product.create({
      data: {
        name: data.name,
        slug,
        sku: data.sku,
        shortDesc: data.shortDesc,
        description: data.description,
        specifications: JSON.stringify(data.specifications || {}),
        price: data.price,
        compareAtPrice: data.compareAtPrice || null,
        taxRate: data.taxRate,
        stock: data.stock,
        lowStockThreshold: data.lowStockThreshold,
        categoryId: data.categoryId,
        brandId: data.brandId || null,
        isFeatured: data.isFeatured,
        isTrending: data.isTrending,
        isBestSeller: data.isBestSeller,
        isNewArrival: data.isNewArrival,
        isSpecialOffer: data.isSpecialOffer,
        isActive: data.isActive,
        isDigital: data.isDigital,
        weightGrams: data.weightGrams,
        tags: data.tags || null,
        images: {
          create: data.images.map((img, idx) => ({
            url: img.url,
            altText: img.altText || data.name,
            isPrimary: img.isPrimary ?? idx === 0,
            order: idx + 1,
          })),
        },
        variants: {
          create: data.variants.map((v) => ({
            sku: v.sku,
            name: v.name,
            size: v.size || null,
            color: v.color || null,
            colorHex: v.colorHex || null,
            material: v.material || null,
            price: v.price,
            compareAtPrice: v.compareAtPrice || null,
            stock: v.stock,
            image: v.image || null,
          })),
        },
      },
      include: { category: true, brand: true, images: true, variants: true },
    });

    await prisma.inventoryLog.create({
      data: {
        productId: product.id,
        change: product.stock,
        previousStock: 0,
        newStock: product.stock,
        reason: "RESTOCK",
        createdBy: admin.username,
      },
    });

    await logAudit({
      actorId: admin.userId,
      actorEmail: admin.username,
      actorRole: admin.role,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      details: { sku: product.sku, name: product.name },
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating product:", error);
    return NextResponse.json({ error: "Failed to create product. Check duplicate SKU." }, { status: 500 });
  }
}

function safeJsonParse(raw: string): Record<string, string> {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
