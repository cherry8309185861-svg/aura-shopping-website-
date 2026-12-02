import Link from "next/link";
import { ArrowRight, Flame, ShieldCheck, ShoppingBag, Store, Truck } from "lucide-react";
import StoreHomepageSections from "@/components/store/StoreHomepageSections";
import { prisma } from "@/lib/prisma";

export const revalidate = 0;

export default async function HomePage() {
  const [storeProducts, storeCategories, banners] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      include: {
        category: true,
        brand: true,
        seller: { select: { id: true, storeName: true, slug: true, maxProducts: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { order: "asc" }] },
        variants: { where: { isActive: true }, orderBy: { price: "asc" } },
      },
      orderBy: [{ isFeatured: "desc" }, { salesCount: "desc" }],
      take: 16,
    }),
    prisma.storeCategory.findMany({
      where: { isActive: true, parentId: null },
      orderBy: { order: "asc" },
    }),
    prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
    }),
  ]);

  return (
    <div className="bg-obsidian-950">
      {/* Dark Golden Luxury Hero */}
      <section className="relative pt-28 pb-16 lg:pt-36 lg:pb-24 overflow-hidden border-b border-white/10">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1800&q=85')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-obsidian-950 via-obsidian-950/90 to-[#1a1506]/90" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold-500/15 border border-gold-500/35 text-gold-300 text-xs font-bold uppercase tracking-widest">
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              <span>AURA • 3-Phase Verified Marketplace</span>
            </span>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight leading-[1.08]">
              Curated Luxury,{" "}
              <span className="text-gold-gradient">Direct from Verified Sellers.</span>
            </h1>

            <p className="text-base text-zinc-300 max-w-2xl leading-relaxed">
              Explore flagship electronics, tailored fashion, home living, watches, and wellness—with
              real-time seller stock urgency while booking, seller order acceptance, and full admin
              delivery tracking.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#F9E79F] via-[#D4AF37] to-[#B38E46] text-obsidian-950 text-xs font-bold uppercase tracking-wider shadow-[0_0_25px_rgba(212,175,55,0.3)] hover:brightness-110 transition-all"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Explore Catalog</span>
              </Link>
              <Link
                href="/seller/register"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-obsidian-900/5 border border-gold-500/35 hover:border-gold-400 text-gold-200 text-xs font-semibold uppercase tracking-wider transition-all"
              >
                <Store className="w-4 h-4 text-gold-400" />
                <span>Sell on AURA</span>
              </Link>
              <Link
                href="/track"
                className="inline-flex items-center gap-1.5 px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gold-400 hover:text-gold-300"
              >
                <span>Track Order</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 pt-6 border-t border-white/10 max-w-2xl text-xs text-zinc-300">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-gold-400 shrink-0" />
                <span>Free Shipping ≥ ₹1,999</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Seller + Admin Verified</span>
              </div>
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Live Stock Urgency</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="glass-card rounded-3xl p-4 border border-gold-500/30 shadow-2xl">
              <img
                src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=85"
                alt="Featured Wireless Audio"
                className="w-full aspect-[4/3] object-cover rounded-2xl"
              />
              <div className="pt-4 px-2 flex items-center justify-between gap-3">
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-rose-300 bg-rose-500/100/15 border border-rose-500/30 px-2.5 py-0.5 rounded-full">
                    Hurry • Limited Seller Stock
                  </span>
                  <p className="font-serif text-lg font-bold text-white mt-1">
                    Studio ANC Wireless Headphones
                  </p>
                </div>
                <Link
                  href="/products/studio-anc-wireless-headphones"
                  className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-xs font-bold uppercase shrink-0"
                >
                  Buy Now
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <StoreHomepageSections
        products={storeProducts}
        categories={storeCategories}
        banners={banners}
      />
    </div>
  );
}
