import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import ShopClient from "./ShopClient";

export const revalidate = 0;

export const metadata = {
  title: "Shop All Products — Electronics, Fashion, Home & Wellness",
  description:
    "Browse curated wireless audio, tailored fashion, architectural home goods, watches, and botanical skincare.",
};

export default async function ShopPage() {
  const [categories, brands] = await Promise.all([
    prisma.storeCategory.findMany({
      where: { isActive: true, parentId: null },
      include: { children: { where: { isActive: true }, orderBy: { order: "asc" } } },
      orderBy: { order: "asc" },
    }),
    prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen pt-28 pb-20 max-w-7xl mx-auto px-4">
          <div className="h-10 w-64 bg-slate-100 rounded-xl animate-pulse mb-6" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        </div>
      }
    >
      <ShopClient categories={categories} brands={brands} />
    </Suspense>
  );
}
