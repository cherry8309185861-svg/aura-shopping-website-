"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Plus, Search, Trash2, Upload } from "lucide-react";

interface AdminProduct {
  id: string;
  sku: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  category: { id: string; name: string };
}

interface CatOption {
  id: string;
  name: string;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<CatOption[]>([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [msg, setMsg] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    name: "",
    sku: "",
    shortDesc: "",
    description: "",
    price: "1999",
    compareAtPrice: "",
    stock: "15",
    categoryId: "",
    imageUrl:
      "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=85",
  });

  const loadData = useCallback(async () => {
    const [pRes, cRes] = await Promise.all([
      fetch(`/api/store/products?includeInactive=true&limit=15&page=${page}&q=${encodeURIComponent(q)}`),
      fetch("/api/store/categories"),
    ]);
    if (pRes.ok) {
      const pd = await pRes.json();
      setProducts(pd.products || []);
      setTotalPages(pd.pagination?.totalPages || 1);
    }
    if (cRes.ok) {
      const cd = await cRes.json();
      const cats = cd.categories || [];
      setCategories(cats);
      if (cats[0] && !form.categoryId) {
        setForm((f) => ({ ...f, categoryId: cats[0].id }));
      }
    }
  }, [page, q, form.categoryId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/store/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        sku: form.sku,
        shortDesc: form.shortDesc,
        description: form.description || form.shortDesc,
        price: Number(form.price),
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        stock: Number(form.stock),
        categoryId: form.categoryId,
        images: [{ url: form.imageUrl, isPrimary: true }],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || "Failed to create product.");
      return;
    }
    setShowForm(false);
    setMsg("Product created successfully.");
    setForm((f) => ({ ...f, name: "", sku: "", shortDesc: "", description: "" }));
    loadData();
  };

  const updateStockOrPrice = async (id: string, stock: number, price: number) => {
    const res = await fetch(`/api/store/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stock, price }),
    });
    if (res.ok) {
      setMsg("Inventory/Price updated.");
      loadData();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete or archive this product?")) return;
    await fetch(`/api/store/products/${id}`, { method: "DELETE" });
    loadData();
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed.products || [];
      const res = await fetch("/api/store/products/import-export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: list }),
      });
      const d = await res.json();
      setMsg(`Imported: ${d.created || 0} created, ${d.updated || 0} updated.`);
      loadData();
    } catch {
      setMsg("Invalid JSON import file.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-white">Products &amp; Inventory</h1>
          <p className="text-xs text-zinc-400">
            Manage catalog, stock levels, pricing, and bulk import/export.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/store/products/import-export?format=csv"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 text-xs text-white"
          >
            <Download className="w-3.5 h-3.5 text-gold-400" />
            <span>Export CSV</span>
          </a>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 text-xs text-white cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-gold-400" />
            <span>Import JSON</span>
            <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-gold-500/10 border border-gold-500/30 text-xs text-gold-300">
          {msg}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="glass-card rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-xl font-bold text-white">New Product</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Product Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <input
              required
              placeholder="Unique SKU"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              required
              type="number"
              placeholder="Price (₹)"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <input
              type="number"
              placeholder="Compare At Price (Optional)"
              value={form.compareAtPrice}
              onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <input
              required
              type="number"
              placeholder="Initial Stock"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
          </div>
          <input
            required
            placeholder="Image URL"
            value={form.imageUrl}
            onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <input
            required
            placeholder="Short Summary"
            value={form.shortDesc}
            onChange={(e) => setForm({ ...form, shortDesc: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <textarea
            rows={3}
            placeholder="Full Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            Save Product
          </button>
        </form>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search products by name, SKU, or category..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/15 text-xs text-white"
        />
      </div>

      {/* Table */}
      <div className="glass-card rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-zinc-400 uppercase tracking-wider">
            <tr>
              <th className="p-4">Product</th>
              <th className="p-4">SKU</th>
              <th className="p-4">Category</th>
              <th className="p-4">Price (₹)</th>
              <th className="p-4">Stock</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-obsidian-900/[0.02]">
                <td className="p-4 font-semibold text-white">{p.name}</td>
                <td className="p-4 text-zinc-400">{p.sku}</td>
                <td className="p-4 text-zinc-200">{p.category?.name}</td>
                <td className="p-4 text-gold-400 font-bold">
                  ₹{p.price.toLocaleString("en-IN")}
                </td>
                <td className="p-4">
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      p.stock <= 5
                        ? "bg-rose-500/100/15 text-rose-300"
                        : "bg-emerald-500/100/15 text-emerald-300"
                    }`}
                  >
                    {p.stock}
                  </span>
                </td>
                <td className="p-4">{p.isActive ? "Active" : "Archived"}</td>
                <td className="p-4 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => updateStockOrPrice(p.id, p.stock + 5, p.price)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-obsidian-900/15 text-white"
                  >
                    +5 Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    className="p-1.5 text-zinc-400 hover:text-rose-400"
                    aria-label="Delete"
                  >
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex gap-2 justify-end text-xs">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded-lg border border-white/10 disabled:opacity-40"
          >
            Prev
          </button>
          <span className="px-2 py-1.5">
            {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg border border-white/10 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
