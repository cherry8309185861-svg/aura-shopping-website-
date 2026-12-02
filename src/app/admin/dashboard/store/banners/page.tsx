"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";

interface BannerRow {
  id: string;
  title: string;
  subtitle?: string | null;
  placement: string;
  isActive: boolean;
}

interface AuditRow {
  id: string;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  createdAt: string;
}

export default function AdminBannersAndConfigPage() {
  const [banners, setBanners] = useState<BannerRow[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [config, setConfig] = useState({
    storeName: "AURA",
    freeShippingThreshold: 1999,
    standardShippingFee: 99,
    expressShippingFee: 249,
    defaultTaxRate: 18,
    codEnabled: true,
  });
  const [integrations, setIntegrations] = useState({
    razorpayConfigured: false,
    cashfreeConfigured: false,
    shiprocketConfigured: false,
    smtpConfigured: false,
  });
  const [bannerForm, setBannerForm] = useState({
    title: "",
    subtitle: "",
    badgeText: "NEW OFFER",
    ctaText: "Shop Now",
    ctaLink: "/shop",
    imageUrl:
      "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1600&q=85",
  });
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const [bRes, cRes, aRes] = await Promise.all([
      fetch("/api/store/banners", { cache: "no-store" }),
      fetch("/api/store/config", { cache: "no-store" }),
      fetch("/api/store/admin/overview?section=audit", { cache: "no-store" }),
    ]);
    if (bRes.ok) setBanners((await bRes.json()).banners || []);
    if (cRes.ok) {
      const cd = await cRes.json();
      if (cd.config) setConfig(cd.config);
      if (cd.integrations) setIntegrations(cd.integrations);
    }
    if (aRes.ok) setLogs((await aRes.json()).logs || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/store/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    if (res.ok) setMsg("Store configuration saved.");
  };

  const addBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/store/banners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bannerForm),
    });
    setBannerForm((f) => ({ ...f, title: "", subtitle: "" }));
    load();
  };

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl font-bold text-white">
        Banners, Store Configuration &amp; Audit Logs
      </h1>
      {msg && (
        <div className="p-3 rounded-xl bg-gold-500/10 border border-gold-500/30 text-xs text-gold-400">
          {msg}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Store Config */}
        <form onSubmit={saveConfig} className="glass-card rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-xl font-bold text-white">Website &amp; Store Config</h2>
          <input
            value={config.storeName}
            onChange={(e) => setConfig({ ...config, storeName: e.target.value })}
            placeholder="Store Name"
            className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-zinc-400">Free Shipping Above (₹)</span>
              <input
                type="number"
                value={config.freeShippingThreshold}
                onChange={(e) =>
                  setConfig({ ...config, freeShippingThreshold: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Standard Shipping (₹)</span>
              <input
                type="number"
                value={config.standardShippingFee}
                onChange={(e) =>
                  setConfig({ ...config, standardShippingFee: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Express Shipping (₹)</span>
              <input
                type="number"
                value={config.expressShippingFee}
                onChange={(e) =>
                  setConfig({ ...config, expressShippingFee: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Default GST (%)</span>
              <input
                type="number"
                value={config.defaultTaxRate}
                onChange={(e) => setConfig({ ...config, defaultTaxRate: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-white"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-200">
            <input
              type="checkbox"
              checked={config.codEnabled}
              onChange={(e) => setConfig({ ...config, codEnabled: e.target.checked })}
            />
            <span>Enable Cash on Delivery (COD)</span>
          </label>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            Save Store Config
          </button>

          <div className="pt-4 border-t border-white/10 text-xs space-y-1">
            <p className="font-semibold text-zinc-200">External Environment Integration Status:</p>
            <p>Razorpay Keys: {integrations.razorpayConfigured ? "Configured" : "Not Configured (.env)"}</p>
            <p>Cashfree Keys: {integrations.cashfreeConfigured ? "Configured" : "Not Configured (.env)"}</p>
            <p>Shiprocket API: {integrations.shiprocketConfigured ? "Configured" : "Development Mode"}</p>
            <p>SMTP Relay: {integrations.smtpConfigured ? "Configured" : "Console Log Mode"}</p>
          </div>
        </form>

        {/* Banners */}
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-xl font-bold text-white">Promotional Banners</h2>
          <form onSubmit={addBanner} className="space-y-2.5">
            <input
              required
              placeholder="Banner Headline"
              value={bannerForm.title}
              onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <input
              placeholder="Subtitle"
              value={bannerForm.subtitle}
              onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <input
              required
              placeholder="Image URL"
              value={bannerForm.imageUrl}
              onChange={(e) => setBannerForm({ ...bannerForm, imageUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold"
            >
              Add Banner
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {banners.map((b) => (
              <div
                key={b.id}
                className="p-3 rounded-xl bg-obsidian-950 border border-white/10 flex justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-white">{b.title}</p>
                  <p className="text-zinc-400">{b.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/store/banners?id=${b.id}`, { method: "DELETE" });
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

      {/* Audit Logs */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="font-serif text-xl font-bold text-white">Security &amp; Admin Audit Logs</h2>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-zinc-400 uppercase">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Action</th>
                <th className="p-3">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 text-zinc-400">
                    {new Date(l.createdAt).toLocaleString("en-IN")}
                  </td>
                  <td className="p-3 text-white">{l.actorEmail || "System"}</td>
                  <td className="p-3 font-semibold text-gold-400">{l.action}</td>
                  <td className="p-3 text-zinc-200">
                    {l.entityType} {l.entityId ? `(${l.entityId})` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
