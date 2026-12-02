"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Lock } from "lucide-react";

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const email = searchParams.get("email") || "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/store/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Password reset failed.");
      return;
    }
    setDone(true);
    setTimeout(() => router.push("/login"), 1500);
  };

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950 flex items-center justify-center px-4">
      <div className="glass-card rounded-3xl p-8 max-w-md w-full space-y-6">
        <h1 className="font-serif text-3xl font-bold text-white text-center">Set New Password</h1>
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/100/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}
        {done ? (
          <div className="text-center space-y-3 text-sm text-emerald-300">
            <p>Password updated! Redirecting to sign in...</p>
            <Link href="/login" className="text-gold-400 underline">
              Sign In Now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Lock className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="New Strong Password (8+ chars, Uppercase & Number)"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-obsidian-900 border border-white/15 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-obsidian-950" />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
