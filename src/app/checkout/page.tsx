"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Tag,
  Truck,
} from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, totals, couponCode, user, applyCoupon, refreshCart, showToast } = useStore();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [shippingAddress, setShippingAddress] = useState({
    label: "Home",
    fullName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "Andhra Pradesh",
    postalCode: "",
    country: "India",
  });
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [billingAddress, setBillingAddress] = useState({
    label: "Billing",
    fullName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "Andhra Pradesh",
    postalCode: "",
    country: "India",
  });

  const [shippingMethod, setShippingMethod] = useState<"STANDARD" | "EXPRESS" | "STUDIO_PICKUP">(
    "STANDARD"
  );
  const [paymentMethod, setPaymentMethod] = useState<"RAZORPAY" | "CASHFREE" | "COD">("RAZORPAY");
  const [couponInput, setCouponInput] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  const [integrations, setIntegrations] = useState({
    razorpayConfigured: false,
    cashfreeConfigured: false,
  });

  const [liveTotals, setLiveTotals] = useState(totals);
  const idempotencyKey = useMemo(
    () => `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    []
  );

  useEffect(() => {
    fetch("/api/store/config")
      .then((r) => r.json())
      .then((d) => {
        if (d.integrations) setIntegrations(d.integrations);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch(`/api/store/cart?shippingMethod=${shippingMethod}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.totals) setLiveTotals(d.totals);
      })
      .catch(() => {});
  }, [shippingMethod, totals]);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone || "");
      fetch("/api/store/addresses")
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d.addresses) && d.addresses.length > 0) {
            setSavedAddresses(d.addresses);
            const def = d.addresses[0];
            setShippingAddress({
              label: def.label,
              fullName: def.fullName,
              phone: def.phone,
              line1: def.line1,
              line2: def.line2 || "",
              city: def.city,
              state: def.state,
              postalCode: def.postalCode,
              country: def.country,
            });
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/store/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress: {
            ...shippingAddress,
            fullName: shippingAddress.fullName || customerName,
            phone: shippingAddress.phone || customerPhone,
          },
          billingAddress: sameAsShipping ? undefined : billingAddress,
          sameAsShipping,
          shippingMethod,
          paymentMethod,
          couponCode,
          notes,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.error || "Checkout failed.";
        setCheckoutError(errMsg);
        showToast(errMsg, "error");
        return;
      }

      const order = data.order;
      const gw = data.gatewaySession;

      // Real Razorpay Checkout flow when configured
      if (paymentMethod === "RAZORPAY" && gw?.configured && gw?.gatewayOrderId && gw?.keyId) {
        const loaded = await loadRazorpayScript();
        if (loaded && window.Razorpay) {
          const rzp = new window.Razorpay({
            key: gw.keyId,
            amount: gw.amountPaise,
            currency: gw.currency,
            name: "AURA",
            description: `Order ${order.orderNumber}`,
            order_id: gw.gatewayOrderId,
            prefill: {
              name: customerName,
              email: customerEmail,
              contact: customerPhone,
            },
            handler: async (response: {
              razorpay_order_id: string;
              razorpay_payment_id: string;
              razorpay_signature: string;
            }) => {
              const verifyRes = await fetch("/api/store/payments/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  orderId: order.id,
                  gateway: "RAZORPAY",
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                }),
              });
              if (verifyRes.ok) {
                showToast("Payment verified! Order confirmed.", "success");
              } else {
                showToast("Payment verification failed.", "error");
              }
              await refreshCart();
              router.push(`/orders/${order.id}`);
            },
          });
          rzp.open();
          return;
        }
      }

      await refreshCart();
      showToast(`Order ${order.orderNumber} created!`, "success");
      router.push(`/orders/${order.id}?email=${encodeURIComponent(customerEmail)}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen pt-28 pb-24 bg-obsidian-950 flex items-center justify-center px-4">
        <div className="glass-card rounded-2xl p-10 max-w-md w-full text-center space-y-4">
          <h1 className="font-serif text-2xl text-white">Your Bag is Empty</h1>
          <p className="text-sm text-zinc-400">Add products before proceeding to checkout.</p>
          <Link
            href="/shop"
            className="inline-flex px-6 py-3 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            Browse Store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
            Encrypted Checkout
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white mt-1">
            Complete Your Order
          </h1>
        </div>

        <form onSubmit={handlePlaceOrder} className="grid lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-6">
            {/* Customer Contact */}
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-white">1. Customer Details</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                <input
                  required
                  type="text"
                  placeholder="Full Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
                />
                <input
                  required
                  type="email"
                  placeholder="Email Address"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
                />
                <input
                  required
                  type="tel"
                  placeholder="Phone Number"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            {/* Shipping Address */}
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-gold-400" />
                  <span>2. Shipping Address</span>
                </h2>
                {savedAddresses.length > 0 && (
                  <select
                    onChange={(e) => {
                      const found = savedAddresses.find((a) => a.id === e.target.value);
                      if (found) {
                        setShippingAddress({
                          label: found.label,
                          fullName: found.fullName,
                          phone: found.phone,
                          line1: found.line1,
                          line2: found.line2 || "",
                          city: found.city,
                          state: found.state,
                          postalCode: found.postalCode,
                          country: found.country,
                        });
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-obsidian-950 border border-white/15 text-xs text-gold-400"
                  >
                    <option value="">Saved Addresses ({savedAddresses.length})</option>
                    {savedAddresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.city}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  required
                  type="text"
                  placeholder="Recipient Full Name"
                  value={shippingAddress.fullName}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, fullName: e.target.value })
                  }
                  className="px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
                />
                <input
                  required
                  type="tel"
                  placeholder="Delivery Phone"
                  value={shippingAddress.phone}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, phone: e.target.value })
                  }
                  className="px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
                />
              </div>

              <input
                required
                type="text"
                placeholder="Address Line 1 (House No, Street, Landmark)"
                value={shippingAddress.line1}
                onChange={(e) =>
                  setShippingAddress({ ...shippingAddress, line1: e.target.value })
                }
                className="w-full px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
              />
              <input
                type="text"
                placeholder="Address Line 2 (Optional)"
                value={shippingAddress.line2}
                onChange={(e) =>
                  setShippingAddress({ ...shippingAddress, line2: e.target.value })
                }
                className="w-full px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
              />

              <div className="grid sm:grid-cols-3 gap-4">
                <input
                  required
                  type="text"
                  placeholder="City"
                  value={shippingAddress.city}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, city: e.target.value })
                  }
                  className="px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
                />
                <input
                  required
                  type="text"
                  placeholder="State"
                  value={shippingAddress.state}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, state: e.target.value })
                  }
                  className="px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
                />
                <input
                  required
                  type="text"
                  placeholder="PIN Code"
                  value={shippingAddress.postalCode}
                  onChange={(e) =>
                    setShippingAddress({ ...shippingAddress, postalCode: e.target.value })
                  }
                  className="px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-200 pt-2">
                <input
                  type="checkbox"
                  checked={sameAsShipping}
                  onChange={(e) => setSameAsShipping(e.target.checked)}
                />
                <span>Billing address is the same as shipping address</span>
              </label>

              {!sameAsShipping && (
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <p className="text-xs font-semibold text-gold-400 uppercase tracking-wider">
                    Billing Address
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      required
                      type="text"
                      placeholder="Billing Name"
                      value={billingAddress.fullName}
                      onChange={(e) =>
                        setBillingAddress({ ...billingAddress, fullName: e.target.value })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                    />
                    <input
                      required
                      type="tel"
                      placeholder="Billing Phone"
                      value={billingAddress.phone}
                      onChange={(e) =>
                        setBillingAddress({ ...billingAddress, phone: e.target.value })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <input
                    required
                    type="text"
                    placeholder="Billing Address Line 1"
                    value={billingAddress.line1}
                    onChange={(e) =>
                      setBillingAddress({ ...billingAddress, line1: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                  />
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      required
                      type="text"
                      placeholder="City"
                      value={billingAddress.city}
                      onChange={(e) =>
                        setBillingAddress({ ...billingAddress, city: e.target.value })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                    />
                    <input
                      required
                      type="text"
                      placeholder="State"
                      value={billingAddress.state}
                      onChange={(e) =>
                        setBillingAddress({ ...billingAddress, state: e.target.value })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                    />
                    <input
                      required
                      type="text"
                      placeholder="PIN Code"
                      value={billingAddress.postalCode}
                      onChange={(e) =>
                        setBillingAddress({ ...billingAddress, postalCode: e.target.value })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Shipping Method */}
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-white flex items-center gap-2">
                <Truck className="w-5 h-5 text-gold-400" />
                <span>3. Shipping Method</span>
              </h2>
              <div className="grid sm:grid-cols-3 gap-3">
                {[
                  { id: "STANDARD" as const, title: "Standard Courier", sub: "3–5 days • Free ≥ ₹1,999" },
                  { id: "EXPRESS" as const, title: "Express Insured Air", sub: "1–2 days • ₹249" },
                  { id: "STUDIO_PICKUP" as const, title: "Bengaluru Studio Pickup", sub: "Free • Same/Next Day" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setShippingMethod(m.id)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      shippingMethod === m.id
                        ? "bg-gold-500/10 border-indigo-500 text-white"
                        : "bg-obsidian-950 border-white/10 text-zinc-200"
                    }`}
                  >
                    <p className="text-xs font-bold uppercase tracking-wider">{m.title}</p>
                    <p className="text-[11px] text-zinc-400 mt-1">{m.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Payment Method */}
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-gold-400" />
                <span>4. Payment Method</span>
              </h2>

              <div className="space-y-3">
                <label
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${
                    paymentMethod === "RAZORPAY"
                      ? "bg-gold-500/10 border-indigo-500"
                      : "bg-obsidian-950 border-white/10"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "RAZORPAY"}
                    onChange={() => setPaymentMethod("RAZORPAY")}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">
                        Razorpay (UPI, Credit/Debit Cards, Netbanking, Wallets)
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full ${
                          integrations.razorpayConfigured
                            ? "bg-emerald-500/100/15 text-emerald-400"
                            : "bg-amber-500/100/15 text-amber-300"
                        }`}
                      >
                        {integrations.razorpayConfigured ? "Gateway Connected" : "Keys Not Configured"}
                      </span>
                    </div>
                    {!integrations.razorpayConfigured && (
                      <p className="text-[11px] text-amber-300/90 mt-1 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Set RAZORPAY_KEY_ID &amp; RAZORPAY_KEY_SECRET in .env for live/sandbox modal. Orders placed now stay in Pending Payment status (never simulated as paid).
                        </span>
                      </p>
                    )}
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${
                    paymentMethod === "CASHFREE"
                      ? "bg-gold-500/10 border-indigo-500"
                      : "bg-obsidian-950 border-white/10"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "CASHFREE"}
                    onChange={() => setPaymentMethod("CASHFREE")}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">
                        Cashfree Payments (UPI, Cards, Netbanking, Wallets)
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full ${
                          integrations.cashfreeConfigured
                            ? "bg-emerald-500/100/15 text-emerald-400"
                            : "bg-amber-500/100/15 text-amber-300"
                        }`}
                      >
                        {integrations.cashfreeConfigured ? "Gateway Connected" : "Keys Not Configured"}
                      </span>
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${
                    paymentMethod === "COD"
                      ? "bg-gold-500/10 border-indigo-500"
                      : "bg-obsidian-950 border-white/10"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "COD"}
                    onChange={() => setPaymentMethod("COD")}
                    className="mt-1"
                  />
                  <div>
                    <span className="text-sm font-bold text-white">
                      Cash / UPI on Delivery or Studio Pickup
                    </span>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Pay upon delivery or at our Bengaluru studio counter.
                    </p>
                  </div>
                </label>
              </div>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Order notes (e.g., frame engraving text or delivery instructions)"
                className="w-full px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
              />
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <div className="glass-card rounded-2xl p-6 space-y-5 sticky top-28">
            <h2 className="font-serif text-xl font-bold text-white">Order Summary</h2>
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.id} className="flex justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="text-white font-medium truncate">
                      {item.name} × {item.quantity}
                    </p>
                    {item.variantName && <p className="text-zinc-400">{item.variantName}</p>}
                  </div>
                  <span className="text-zinc-200 shrink-0">
                    ₹{(item.unitPrice * item.quantity).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-2 border-t border-white/10">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-gold-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder={couponCode || "Coupon code"}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => applyCoupon(couponInput || null)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 text-xs font-semibold text-white"
              >
                Apply
              </button>
            </div>

            <div className="space-y-2 text-xs border-t border-white/10 pt-4">
              <div className="flex justify-between text-zinc-200">
                <span>Subtotal</span>
                <span>₹{liveTotals.subtotal.toLocaleString("en-IN")}</span>
              </div>
              {liveTotals.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Coupon Discount</span>
                  <span>-₹{liveTotals.discountAmount.toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-200">
                <span>GST Tax</span>
                <span>₹{liveTotals.taxAmount.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-zinc-200">
                <span>Shipping ({shippingMethod})</span>
                <span>
                  {liveTotals.shippingAmount === 0
                    ? "FREE"
                    : `₹${liveTotals.shippingAmount.toLocaleString("en-IN")}`}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-white border-t border-white/10 pt-3">
                <span>Grand Total</span>
                <span className="text-gold-400">
                  ₹{liveTotals.totalAmount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {checkoutError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300">
                {checkoutError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-xs font-bold uppercase tracking-wider shadow-lg disabled:opacity-50"
            >
              <Lock className="w-4 h-4" />
              <span>{submitting ? "Placing Order..." : "Confirm & Place Order"}</span>
            </button>

            <p className="text-[11px] text-zinc-400 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-gold-400" />
              <span>Server-verified pricing, tax &amp; stock reservation</span>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
