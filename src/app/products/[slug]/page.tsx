import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ProductDetailClient from "./ProductDetailClient";

export const revalidate = 0;

export default async function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const product = await prisma.product.findUnique({
    where: { slug: params.slug },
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
    notFound();
  }

  const related = await prisma.product.findMany({
    where: {
      isActive: true,
      id: { not: product.id },
      categoryId: product.categoryId,
    },
    include: {
      category: true,
      brand: true,
      images: { orderBy: [{ isPrimary: "desc" }, { order: "asc" }] },
      variants: { where: { isActive: true } },
    },
    take: 4,
  });

  let specs: Record<string, string> = {};
  try {
    specs = JSON.parse(product.specifications);
  } catch {
    specs = {};
  }

  return (
    <ProductDetailClient
      product={{ ...product, specifications: specs }}
      related={related}
    />
  );
}
