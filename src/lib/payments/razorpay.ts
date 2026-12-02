import crypto from "crypto";
import { timingSafeEqualHex } from "../security";

export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function getRazorpayPublicKey(): string | null {
  return process.env.RAZORPAY_KEY_ID || null;
}

export function isRazorpaySandboxKey(): boolean {
  const key = process.env.RAZORPAY_KEY_ID || "";
  return key.startsWith("rzp_test_");
}

export interface RazorpayOrderResult {
  configured: boolean;
  gatewayOrderId?: string;
  amountPaise: number;
  currency: string;
  keyId?: string | null;
  isSandbox: boolean;
  error?: string;
}

/**
 * Creates a real Razorpay Order via Razorpay Orders REST API when sandbox/live keys are configured.
 */
export async function createRazorpayOrder(params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResult> {
  const amountPaise = Math.round(params.amountInr * 100);
  if (!isRazorpayConfigured()) {
    return {
      configured: false,
      amountPaise,
      currency: "INR",
      keyId: null,
      isSandbox: true,
      error: "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are not configured in environment.",
    };
  }

  const keyId = process.env.RAZORPAY_KEY_ID!;
  const keySecret = process.env.RAZORPAY_KEY_SECRET!;
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: params.receipt,
      notes: params.notes || {},
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    return {
      configured: true,
      amountPaise,
      currency: "INR",
      keyId,
      isSandbox: isRazorpaySandboxKey(),
      error: data?.error?.description || "Razorpay order creation failed.",
    };
  }

  return {
    configured: true,
    gatewayOrderId: data.id,
    amountPaise: data.amount,
    currency: data.currency || "INR",
    keyId,
    isSandbox: isRazorpaySandboxKey(),
  };
}

/**
 * Verifies Razorpay Checkout signature: HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, key_secret)
 */
export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secretOverride?: string;
}): boolean {
  const secret = params.secretOverride || process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");
  return timingSafeEqualHex(expected, params.razorpaySignature);
}

/**
 * Verifies Razorpay Webhook signature from `X-Razorpay-Signature` header against raw request body.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secretOverride?: string
): boolean {
  const secret = secretOverride || process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  return timingSafeEqualHex(expected, signature);
}

/**
 * Initiates a real refund via Razorpay Refunds API when configured.
 */
export async function createRazorpayRefund(params: {
  gatewayPaymentId: string;
  amountInr: number;
  notes?: Record<string, string>;
}): Promise<{ configured: boolean; refundId?: string; status?: string; error?: string }> {
  if (!isRazorpayConfigured()) {
    return {
      configured: false,
      error: "Razorpay API keys are not configured; refund recorded manually in database.",
    };
  }

  const keyId = process.env.RAZORPAY_KEY_ID!;
  const keySecret = process.env.RAZORPAY_KEY_SECRET!;
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.gatewayPaymentId)}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(params.amountInr * 100),
        notes: params.notes || {},
      }),
    }
  );

  const data = await res.json();
  if (!res.ok) {
    return {
      configured: true,
      error: data?.error?.description || "Razorpay refund API call failed.",
    };
  }

  return {
    configured: true,
    refundId: data.id,
    status: data.status,
  };
}
