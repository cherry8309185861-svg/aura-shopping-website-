"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, Mail, Package, Phone, Store, User } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

export default function SellerRegisterPage() {
  const router = useRouter();
  const { refreshAuth, showToast } = useStore();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    storeName: "",
    description: "",
    maxProducts: "25",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/store/seller/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          maxProducts: Number(form.maxProducts),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Seller registration failed.");
        return;
      }
      await refreshAuth();
      showToast("Seller account created! Welcome to AURA Seller Portal.", "success");
      router.push("/seller/dashboard");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-28 pb-20 bg-obsidian-950 flex items-center justify-center px-4">
      <div className="bg-obsidian-900 rounded-3xl border border-white/10 shadow-xl p-8 max-w-lg w-full space-y-6">
        <div className="text-center space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/10 text-gold-300 text-xs font-bold uppercase tracking-wider">
            <Store className="w-3.5 h-3.5" />
            Phase 2 • Seller Onboarding
          </span>
          <h1 className="text-3xl font-extrabold text-white">Register as a Seller</h1>
          <p className="text-xs text-zinc-400">
            Declare how many products you can supply, list items, and accept incoming customer
            orders directly.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="relative">
              <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                required
                placeholder="Your Full Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white"
              />
            </div>
            <div className="relative">
              <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                placeholder="Phone Number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white"
              />
            </div>
          </div>

          <div className="relative">
            <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              placeholder="Business Email Address"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              placeholder="Password (8+ chars, 1 uppercase, 1 number)"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="relative">
              <Store className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                required
                placeholder="Seller Store Name"
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white"
              />
            </div>
            <div className="relative">
              <Package className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={1}
                max={500}
                required
                placeholder="Max Products Capacity"
                value={form.maxProducts}
                onChange={(e) => setForm({ ...form, maxProducts: e.target.value })}
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-gold-500/30 text-sm text-white"
              />
            </div>
          </div>
          <p className="text-[11px] text-zinc-400 -mt-2">
            * Declare how many products your store can list &amp; fulfill (1–500). Customers see
            live stock urgency based on your inventory.
          </p>

          <textarea
            rows={2}
            placeholder="Brief store description (optional)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-sm text-white"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-xs font-bold uppercase tracking-wider shadow-sm"
          >
            {loading ? "Creating Seller Store..." : "Create Seller Account"}
          </button>
        </form>

        <div className="p-3.5 rounded-xl bg-obsidian-950 border border-white/10 text-[11px] text-zinc-300 space-y-1">
          <p className="font-bold text-zinc-100">Demo Seller Account:</p>
          <p>Email: seller@example.com | Password: Seller@2026</p>
        </div>

        <p className="text-center text-xs text-zinc-400">
          Already registered?{" "}
          <Link href="/login" className="text-gold-400 font-semibold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
