import crypto from "crypto";

export function isCashfreeConfigured(): boolean {
  return Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
}

export function isCashfreeSandbox(): boolean {
  return (process.env.CASHFREE_ENV || "SANDBOX").toUpperCase() !== "PRODUCTION";
}

function getCashfreeBaseUrl(): string {
  return isCashfreeSandbox()
    ? "https://sandbox.cashfree.com/pg"
    : "https://api.cashfree.com/pg";
}

export async function createCashfreeOrder(params: {
  orderId: string;
  amountInr: number;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  returnUrl: string;
  notifyUrl: string;
}): Promise<{
  configured: boolean;
  cfOrderId?: string;
  paymentSessionId?: string;
  isSandbox: boolean;
  error?: string;
}> {
  if (!isCashfreeConfigured()) {
    return {
      configured: false,
      isSandbox: isCashfreeSandbox(),
      error: "CASHFREE_APP_ID and CASHFREE_SECRET_KEY are not configured in environment.",
    };
  }

  const res = await fetch(`${getCashfreeBaseUrl()}/orders`, {
    method: "POST",
    headers: {
      "x-client-id": process.env.CASHFREE_APP_ID!,
      "x-client-secret": process.env.CASHFREE_SECRET_KEY!,
      "x-api-version": "2023-08-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      order_id: params.orderId,
      order_amount: params.amountInr,
      order_currency: "INR",
      customer_details: {
        customer_id: params.customerId,
        customer_name: params.customerName,
        customer_email: params.customerEmail,
        customer_phone: params.customerPhone.replace(/\D/g, "").slice(-10) || "9999999999",
      },
      order_meta: {
        return_url: params.returnUrl,
        notify_url: params.notifyUrl,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    return {
      configured: true,
      isSandbox: isCashfreeSandbox(),
      error: data?.message || "Cashfree order creation failed.",
    };
  }

  return {
    configured: true,
    cfOrderId: data.cf_order_id,
    paymentSessionId: data.payment_session_id,
    isSandbox: isCashfreeSandbox(),
  };
}

/**
 * Verifies Cashfree Webhook signature using `x-webhook-timestamp` + rawBody HMAC-SHA256 base64.
 */
export function verifyCashfreeWebhookSignature(
  rawBody: string,
  timestamp: string,
  signature: string,
  secretOverride?: string
): boolean {
  const secret = secretOverride || process.env.CASHFREE_WEBHOOK_SECRET || process.env.CASHFREE_SECRET_KEY;
  if (!secret || !timestamp || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}${rawBody}`)
    .digest("base64");
  const expectedBuf = Buffer.from(expected);
  const sigBuf = Buffer.from(signature);
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}
