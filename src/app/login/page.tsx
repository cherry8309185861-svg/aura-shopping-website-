"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, Mail, ShieldCheck } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth, refreshCart, refreshWishlist, showToast } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/store/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, totpCode: totpCode || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.mfaRequired) setMfaRequired(true);
        setError(data.error || "Invalid credentials.");
        return;
      }
      await Promise.all([refreshAuth(), refreshCart(), refreshWishlist()]);
      showToast(`Welcome back, ${data.user.name}!`, "success");
      router.push("/account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950 flex items-center justify-center px-4">
      <div className="glass-card rounded-3xl p-8 max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
            Customer Portal
          </span>
          <h1 className="font-serif text-3xl font-bold text-white">Sign In</h1>
          <p className="text-xs text-zinc-400">
            Access your orders, wishlist, saved addresses, and support tickets.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/100/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-obsidian-900 border border-white/15 text-sm text-white"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-obsidian-900 border border-white/15 text-sm text-white"
            />
          </div>

          {mfaRequired && (
            <div className="relative">
              <ShieldCheck className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="6-Digit Authenticator Code"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-obsidian-900 border border-gold-500/40 text-sm text-white"
              />
            </div>
          )}

          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs text-gold-400 hover:underline">
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold uppercase tracking-wider shadow-lg hover:brightness-110"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <div className="p-3.5 rounded-xl bg-obsidian-900/70 border border-white/10 text-[11px] text-zinc-400 space-y-1">
          <p className="font-semibold text-gold-400">Demo Customer Account:</p>
          <p>Email: customer@example.com | Password: Customer@2026</p>
        </div>

        <p className="text-center text-xs text-zinc-400">
          New to AURA?{" "}
          <Link href="/register" className="text-gold-400 font-semibold hover:underline">
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}
