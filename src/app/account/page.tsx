"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

interface AddressItem {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function AccountPage() {
  const router = useRouter();
  const { user, refreshAuth, showToast } = useStore();
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [verifyDevUrl, setVerifyDevUrl] = useState<string | null>(null);

  const [newAddr, setNewAddr] = useState({
    label: "Home",
    fullName: "",
    phone: "",
    line1: "",
    city: "",
    state: "Andhra Pradesh",
    postalCode: "",
  });

  const loadAccountData = useCallback(async () => {
    const [addrRes, notifRes] = await Promise.all([
      fetch("/api/store/addresses"),
      fetch("/api/store/notifications"),
    ]);
    if (addrRes.ok) {
      const d = await addrRes.json();
      setAddresses(d.addresses || []);
    }
    if (notifRes.ok) {
      const d = await notifRes.json();
      setNotifications(d.notifications || []);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || "");
      loadAccountData();
    }
  }, [user, loadAccountData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/store/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone }),
    });
    if (res.ok) {
      await refreshAuth();
      showToast("Profile updated.", "success");
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/store/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAddr),
    });
    if (res.ok) {
      setNewAddr({
        label: "Home",
        fullName: "",
        phone: "",
        line1: "",
        city: "",
        state: "Andhra Pradesh",
        postalCode: "",
      });
      loadAccountData();
      showToast("Address saved.", "success");
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await fetch(`/api/store/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    loadAccountData();
  };

  const handleSetupMfa = async () => {
    const res = await fetch("/api/store/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setup" }),
    });
    const data = await res.json();
    if (res.ok) setMfaSecret(data.secret);
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/store/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "enable", code: mfaCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Invalid code.", "error");
      return;
    }
    setMfaSecret(null);
    setMfaCode("");
    await refreshAuth();
    showToast("Two-Factor Authentication enabled!", "success");
  };

  const handleDisableMfa = async () => {
    await fetch("/api/store/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disable" }),
    });
    await refreshAuth();
    showToast("2FA disabled.", "info");
  };

  const handleLogout = async () => {
    await fetch("/api/store/auth/logout", { method: "POST" });
    await refreshAuth();
    router.push("/");
  };

  if (!user) {
    return (
      <div className="min-h-screen pt-28 pb-24 bg-obsidian-950 flex items-center justify-center px-4">
        <div className="glass-card rounded-2xl p-10 max-w-md w-full text-center space-y-4">
          <User className="w-10 h-10 text-gold-400 mx-auto" />
          <h1 className="font-serif text-2xl font-bold text-white">Sign In Required</h1>
          <p className="text-sm text-zinc-400">
            Access your orders, saved addresses, security settings, and alerts.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/login"
              className="px-6 py-2.5 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="px-6 py-2.5 rounded-full border border-white/15 text-xs font-semibold text-white"
            >
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
              Account Dashboard
            </span>
            <h1 className="font-serif text-3xl font-bold text-white mt-1">
              Welcome, {user.name}
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              {user.email} • Role: {user.role}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/orders"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white hover:border-gold-500/40"
            >
              <Package className="w-4 h-4 text-gold-400" />
              <span>My Orders</span>
            </Link>
            <Link
              href="/wishlist"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-obsidian-900 border border-white/10 text-xs text-white hover:border-gold-500/40"
            >
              <Heart className="w-4 h-4 text-rose-400" />
              <span>Wishlist</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/100/10 border border-rose-500/30 text-xs text-rose-300"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Profile & Security */}
          <div className="space-y-6">
            <form onSubmit={handleSaveProfile} className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-white">Profile Details</h2>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone"
                className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
              >
                Save Profile
              </button>

              <div className="pt-3 border-t border-white/10 text-xs">
                {user.isEmailVerified ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" /> Email Verified
                  </span>
                ) : (
                  <div className="space-y-2">
                    <p className="text-amber-300">Email not yet verified.</p>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await fetch("/api/store/auth/verify-email", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "resend" }),
                        });
                        const d = await r.json();
                        if (d.devVerifyUrl) setVerifyDevUrl(d.devVerifyUrl);
                        showToast("Verification link generated.", "info");
                      }}
                      className="text-gold-400 underline"
                    >
                      Generate Verification Link
                    </button>
                    {verifyDevUrl && (
                      <Link href={verifyDevUrl} className="block text-emerald-400 underline">
                        Verify Email Now (Dev Link)
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </form>

            {/* 2FA MFA */}
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-gold-400" />
                <span>Two-Factor Auth (TOTP)</span>
              </h2>
              {user.mfaEnabled ? (
                <div className="space-y-3">
                  <p className="text-xs text-emerald-400">2FA is active on your account.</p>
                  <button
                    type="button"
                    onClick={handleDisableMfa}
                    className="px-4 py-2 rounded-xl border border-rose-500/40 text-xs text-rose-300"
                  >
                    Disable 2FA
                  </button>
                </div>
              ) : mfaSecret ? (
                <form onSubmit={handleEnableMfa} className="space-y-3">
                  <p className="text-xs text-zinc-200">
                    Add this secret key to Google Authenticator / Authy:
                  </p>
                  <code className="block p-2.5 rounded-lg bg-obsidian-950 border border-gold-500/30 text-xs text-gold-400 break-all">
                    {mfaSecret}
                  </code>
                  <input
                    type="text"
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
                  >
                    Verify &amp; Enable 2FA
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={handleSetupMfa}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-xs font-semibold text-white hover:bg-obsidian-900/15"
                >
                  Set Up Authenticator 2FA
                </button>
              )}
            </div>
          </div>

          {/* Saved Addresses */}
          <div className="glass-card rounded-2xl p-6 space-y-5">
            <h2 className="font-serif text-xl font-bold text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-gold-400" />
              <span>Saved Addresses</span>
            </h2>

            <div className="space-y-3">
              {addresses.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl bg-obsidian-950 border border-white/10 flex justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="text-gold-400 font-bold uppercase">{a.label}</span>
                    <p className="text-white font-semibold mt-0.5">{a.fullName}</p>
                    <p className="text-zinc-400">
                      {a.line1}, {a.city}, {a.state} - {a.postalCode}
                    </p>
                    <p className="text-zinc-400">{a.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(a.id)}
                    className="text-zinc-400 hover:text-rose-400 self-start"
                    aria-label="Delete address"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAddress} className="space-y-2.5 pt-3 border-t border-white/10">
              <p className="text-xs font-semibold text-gold-400 flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Add New Address
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Label (Home/Work)"
                  value={newAddr.label}
                  onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-white"
                />
                <input
                  required
                  placeholder="Full Name"
                  value={newAddr.fullName}
                  onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-white"
                />
              </div>
              <input
                required
                placeholder="Phone"
                value={newAddr.phone}
                onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-white"
              />
              <input
                required
                placeholder="Street Address"
                value={newAddr.line1}
                onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  placeholder="City"
                  value={newAddr.city}
                  onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-white"
                />
                <input
                  required
                  placeholder="State"
                  value={newAddr.state}
                  onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-white"
                />
                <input
                  required
                  placeholder="PIN"
                  value={newAddr.postalCode}
                  onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-obsidian-950 border border-white/10 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-obsidian-900/15 text-xs font-semibold text-white"
              >
                Save Address
              </button>
            </form>
          </div>

          {/* Notifications */}
          <div className="glass-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-white flex items-center gap-2">
                <Bell className="w-5 h-5 text-gold-400" />
                <span>Notifications</span>
              </h2>
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/store/notifications", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ markAllRead: true }),
                    });
                    loadAccountData();
                  }}
                  className="text-[11px] text-gold-400 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="space-y-3 max-h-[420px] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-xs text-zinc-400">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                      n.isRead
                        ? "bg-obsidian-950/60 border-white/5 text-zinc-400"
                        : "bg-indigo-600/5 border-gold-500/30 text-white"
                    }`}
                  >
                    <p className="font-semibold text-gold-400">{n.title}</p>
                    <p>{n.message}</p>
                    {n.link && (
                      <Link href={n.link} className="text-[11px] text-gold-400 underline block pt-1">
                        View Details
                      </Link>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
