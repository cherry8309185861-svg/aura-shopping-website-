"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const email = searchParams.get("email") || "";
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Verifying your email...");

  useEffect(() => {
    if (!token || !email) {
      setStatus("error");
      setMessage("Missing verification token or email.");
      return;
    }
    fetch("/api/store/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, email }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) {
          setStatus("success");
          setMessage(data.message || "Email verified!");
        } else {
          setStatus("error");
          setMessage(data.error || "Verification failed.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error during verification.");
      });
  }, [token, email]);

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950 flex items-center justify-center px-4">
      <div className="glass-card rounded-3xl p-8 max-w-md w-full text-center space-y-5">
        {status === "success" ? (
          <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
        ) : status === "error" ? (
          <XCircle className="w-12 h-12 text-rose-400 mx-auto" />
        ) : (
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
        )}
        <h1 className="font-serif text-2xl font-bold text-white">Email Verification</h1>
        <p className="text-sm text-zinc-200">{message}</p>
        <Link
          href="/account"
          className="inline-flex px-6 py-3 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
        >
          Go to My Account
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-obsidian-950" />}>
      <VerifyEmailInner />
    </Suspense>
  );
}
