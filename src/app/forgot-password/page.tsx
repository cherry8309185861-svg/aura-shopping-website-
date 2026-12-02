"use client";

import Link from "next/link";
import { useState } from "react";
import { Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/store/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setMessage(data.message || "Check your email for reset instructions.");
      if (data.devResetUrl) setDevResetUrl(data.devResetUrl);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950 flex items-center justify-center px-4">
      <div className="glass-card rounded-3xl p-8 max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-serif text-3xl font-bold text-white">Reset Password</h1>
          <p className="text-xs text-zinc-400">
            Enter your account email to generate a secure 1-hour reset link.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Account Email"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-obsidian-900 border border-white/15 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            {loading ? "Generating..." : "Send Reset Link"}
          </button>
        </form>

        {message && (
          <div className="p-4 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-zinc-200 space-y-2">
            <p>{message}</p>
            {devResetUrl && (
              <Link href={devResetUrl} className="block text-gold-400 font-semibold underline">
                Development Reset Link (Click to Reset)
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
