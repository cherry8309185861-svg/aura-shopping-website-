"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, Mail, Phone, User } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAuth, showToast } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/store/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      await refreshAuth();
      showToast("Account created successfully!", "success");
      if (data.devVerifyUrl) {
        setDevVerifyUrl(data.devVerifyUrl);
      } else {
        router.push("/account");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950 flex items-center justify-center px-4">
      <div className="glass-card rounded-3xl p-8 max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
            Join Our Store
          </span>
          <h1 className="font-serif text-3xl font-bold text-white">Create Account</h1>
          <p className="text-xs text-zinc-400">
            Save wishlists, manage delivery addresses, and track orders in real time.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/100/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        {devVerifyUrl ? (
          <div className="p-5 rounded-2xl bg-emerald-500/100/10 border border-emerald-500/30 space-y-3 text-xs text-emerald-200">
            <p className="font-bold">Account Created!</p>
            <p>
              SMTP email is not configured in development mode. Click below to verify your email
              directly:
            </p>
            <Link
              href={devVerifyUrl}
              className="block text-center py-2.5 rounded-xl bg-gold-500 text-obsidian-950 font-bold uppercase tracking-wider"
            >
              Verify Email Now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <User className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-obsidian-900 border border-white/15 text-sm text-white"
              />
            </div>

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
              <Phone className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone Number (Optional)"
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
                placeholder="Password (8+ chars, 1 uppercase, 1 number)"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-obsidian-900 border border-white/15 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold uppercase tracking-wider shadow-lg hover:brightness-110"
            >
              {loading ? "Creating Account..." : "Register"}
            </button>
          </form>
        )}

        <p className="text-center text-xs text-zinc-400">
          Already have an account?{" "}
          <Link href="/login" className="text-gold-400 font-semibold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
