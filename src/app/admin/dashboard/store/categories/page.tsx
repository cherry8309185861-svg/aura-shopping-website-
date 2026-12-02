"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  children?: CategoryRow[];
  _count?: { products: number };
}

interface BrandRow {
  id: string;
  name: string;
  slug: string;
  _count?: { products: number };
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [catName, setCatName] = useState("");
  const [parentId, setParentId] = useState("");
  const [brandName, setBrandName] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/store/categories", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setCategories(d.categories || []);
      setBrands(d.brands || []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/store/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: catName, parentId: parentId || null }),
    });
    setCatName("");
    load();
  };

  const addBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/store/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "brand", name: brandName }),
    });
    setBrandName("");
    load();
  };

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl font-bold text-white">Categories &amp; Brands</h1>
      <div className="grid lg:grid-cols-2 gap-8">
        <div className="glass-card rounded-2xl p-6 space-y-5">
          <h2 className="font-serif text-xl font-bold text-white">Store Categories</h2>
          <form onSubmit={addCategory} className="flex flex-col sm:flex-row gap-2">
            <input
              required
              placeholder="Category Name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            >
              <option value="">Top-Level Category</option>
              {categories
                .filter((c) => !c.parentId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    Subcategory of {c.name}
                  </option>
                ))}
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold"
            >
              Add
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between p-3 rounded-xl bg-obsidian-950 border border-white/10"
              >
                <div>
                  <span className="font-bold text-white">{c.name}</span>
                  <span className="text-zinc-400 ml-2">({c._count?.products || 0} products)</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/store/categories?id=${c.id}`, { method: "DELETE" });
                    load();
                  }}
                  className="text-zinc-400 hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 space-y-5">
          <h2 className="font-serif text-xl font-bold text-white">Brands</h2>
          <form onSubmit={addBrand} className="flex gap-2">
            <input
              required
              placeholder="Brand Name"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold"
            >
              Add
            </button>
          </form>
          <div className="space-y-2 text-xs">
            {brands.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between p-3 rounded-xl bg-obsidian-950 border border-white/10"
              >
                <div>
                  <span className="font-bold text-white">{b.name}</span>
                  <span className="text-zinc-400 ml-2">({b._count?.products || 0} products)</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/store/categories?id=${b.id}&type=brand`, {
                      method: "DELETE",
                    });
                    load();
                  }}
                  className="text-zinc-400 hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
