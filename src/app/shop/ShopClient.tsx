"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Filter, Search, SlidersHorizontal, Star, X } from "lucide-react";
import ProductCard, { ProductCardData } from "@/components/store/ProductCard";

interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  children?: Array<{ id: string; name: string; slug: string }>;
}

interface BrandNode {
  id: string;
  name: string;
  slug: string;
}

interface SuggestionData {
  products: Array<{
    id: string;
    name: string;
    slug: string;
    price: number;
    images: Array<{ url: string }>;
    category?: { name: string };
  }>;
  categories: Array<{ id: string; name: string; slug: string }>;
  brands: Array<{ id: string; name: string; slug: string }>;
}

export default function ShopClient({
  categories,
  brands,
}: {
  categories: CategoryNode[];
  brands: BrandNode[];
}) {
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [brand, setBrand] = useState(searchParams.get("brand") || "all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState(searchParams.get("sort") || "popular");
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [suggestions, setSuggestions] = useState<SuggestionData | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (category !== "all") params.set("category", category);
      if (brand !== "all") params.set("brand", brand);
      if (minPrice) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);
      if (minRating) params.set("minRating", minRating);
      if (inStock) params.set("inStock", "true");
      params.set("sort", sort);
      params.set("page", String(page));
      params.set("limit", "9");

      const res = await fetch(`/api/store/products?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      setProducts(data.products || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [query, category, brand, minPrice, maxPrice, minRating, inStock, sort, page]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Real-time search suggestions
  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/store/products/suggestions?q=${encodeURIComponent(query.trim())}`
        );
        if (res.ok) {
          setSuggestions(await res.json());
        }
      } catch {
        // ignore
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const resetFilters = () => {
    setQuery("");
    setCategory("all");
    setBrand("all");
    setMinPrice("");
    setMaxPrice("");
    setMinRating("");
    setInStock(false);
    setSort("popular");
    setPage(1);
  };

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header & Search */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-8">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
              AURA Catalog
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white mt-1">
              Shop All Products
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Curated sample multi-category catalog • Real-time stock &amp; GST invoices
            </p>
          </div>

          <div className="relative w-full lg:w-96">
            <Search className="w-4 h-4 text-gold-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search products, categories, brands..."
              className="w-full pl-11 pr-10 py-3 rounded-xl bg-obsidian-900 border border-white/15 text-sm text-white placeholder:text-zinc-400 focus:outline-none focus:border-gold-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Real-time Suggestions Dropdown */}
            {showSuggestions && suggestions && (
              <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-obsidian-900 border border-white/15 shadow-2xl z-30 p-3 space-y-2 max-h-96 overflow-y-auto">
                {suggestions.categories.length > 0 && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400 px-2 pb-1">
                      Categories
                    </p>
                    <div className="flex flex-wrap gap-1.5 px-2">
                      {suggestions.categories.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={() => {
                            setCategory(c.slug);
                            setShowSuggestions(false);
                            setPage(1);
                          }}
                          className="text-xs px-2.5 py-1 rounded-full bg-gold-500/10 text-gold-400 border border-gold-500/30"
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {suggestions.products.length > 0 ? (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400 px-2 pb-1">
                      Products
                    </p>
                    {suggestions.products.map((p) => (
                      <Link
                        key={p.id}
                        href={`/products/${p.slug}`}
                        className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-100 transition-colors"
                      >
                        <img
                          src={p.images[0]?.url || ""}
                          alt={p.name}
                          className="w-10 h-10 rounded-lg object-cover"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{p.name}</p>
                          <p className="text-[11px] text-gold-400">
                            ₹{p.price.toLocaleString("en-IN")}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400 px-2 py-1">No instant matches found.</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              className="lg:hidden inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-obsidian-900 border border-white/15 text-xs font-semibold text-white"
            >
              <Filter className="w-4 h-4 text-gold-400" />
              <span>Filters</span>
            </button>
            <p className="text-xs text-zinc-400">
              Showing <span className="text-white font-semibold">{products.length}</span> of{" "}
              <span className="text-white font-semibold">{total}</span> products
            </p>
          </div>

          <div className="flex items-center gap-3">
            <SlidersHorizontal className="w-4 h-4 text-gold-400" />
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort products"
              className="px-3.5 py-2 rounded-xl bg-obsidian-900 border border-white/15 text-xs text-white focus:outline-none focus:border-gold-500"
            >
              <option value="popular">Sort: Popularity</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Arrivals</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-8 items-start">
          {/* Filters Sidebar */}
          <aside
            className={`${
              mobileFiltersOpen ? "block" : "hidden"
            } lg:block glass-card rounded-2xl p-5 space-y-6`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-white">Filters</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs text-gold-400 hover:underline"
              >
                Reset All
              </button>
            </div>

            {/* Categories */}
            <div className="space-y-2">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-zinc-400">
                Categories
              </h3>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setCategory("all");
                    setPage(1);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs ${
                    category === "all"
                      ? "bg-gold-500/10 text-gold-400 font-semibold"
                      : "text-zinc-200 hover:bg-slate-100"
                  }`}
                >
                  All Departments
                </button>
                {categories.map((cat) => (
                  <div key={cat.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCategory(cat.slug);
                        setPage(1);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs ${
                        category === cat.slug
                          ? "bg-gold-500/10 text-gold-400 font-semibold"
                          : "text-zinc-200 hover:bg-slate-100"
                      }`}
                    >
                      {cat.name}
                    </button>
                    {cat.children?.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setCategory(sub.slug);
                          setPage(1);
                        }}
                        className={`w-full text-left pl-6 pr-3 py-1 rounded-lg text-[11px] ${
                          category === sub.slug
                            ? "text-gold-400 font-semibold"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        ↳ {sub.name}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Brand */}
            <div className="space-y-2">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-zinc-400">
                Brand
              </h3>
              <select
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
              >
                <option value="all">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Price Range */}
            <div className="space-y-2">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-zinc-400">
                Price Range (₹)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
                />
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            {/* Rating */}
            <div className="space-y-2">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-zinc-400">
                Minimum Rating
              </h3>
              <div className="flex flex-wrap gap-2">
                {["", "4", "4.5"].map((r) => (
                  <button
                    key={r || "any"}
                    type="button"
                    onClick={() => {
                      setMinRating(r);
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs border ${
                      minRating === r
                        ? "bg-gold-500/10 border-gold-500/40 text-gold-400"
                        : "bg-obsidian-950 border-white/10 text-zinc-400"
                    }`}
                  >
                    {r ? (
                      <>
                        <span>{r}+</span>
                        <Star className="w-3 h-3 fill-gold-400 text-gold-400" />
                      </>
                    ) : (
                      "Any"
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Availability */}
            <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer pt-2 border-t border-white/10">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => {
                  setInStock(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-white/20 bg-obsidian-950 text-gold-500 focus:ring-gold-500"
              />
              <span>In Stock Only</span>
            </label>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-3 space-y-8">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="h-80 rounded-2xl bg-obsidian-900 border border-white/10 animate-pulse"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="glass-card rounded-2xl p-12 text-center space-y-4">
                <p className="font-serif text-2xl text-white">No Matching Products</p>
                <p className="text-sm text-zinc-400">
                  Try clearing some filters or searching another term.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-5 py-2.5 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-2.5 rounded-xl border border-white/10 text-zinc-200 hover:text-white disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs text-zinc-200">
                  Page <strong className="text-white">{page}</strong> of{" "}
                  <strong className="text-white">{totalPages}</strong>
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-2.5 rounded-xl border border-white/10 text-zinc-200 hover:text-white disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
