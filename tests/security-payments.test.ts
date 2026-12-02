import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { verifyCashfreeWebhookSignature } from "@/lib/payments/cashfree";
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "@/lib/payments/razorpay";
import {
  checkRateLimit,
  escapeHtml,
  generateTotpCode,
  generateTotpSecret,
  hashToken,
  verifyTotpToken,
} from "@/lib/security";

describe("Payment Cryptographic Verification & Security", () => {
  it("verifies valid Razorpay payment signature and rejects tampered payloads", () => {
    const secret = "rzp_test_secret_12345";
    const orderId = "order_TestABC123";
    const paymentId = "pay_TestXYZ999";
    const sig = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: sig,
        secretOverride: secret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: "pay_Tampered",
        razorpaySignature: sig,
        secretOverride: secret,
      })
    ).toBe(false);
  });

  it("verifies Razorpay and Cashfree webhook signatures", () => {
    const rawBody = JSON.stringify({ event: "payment.captured" });
    const rzpSecret = "whsec_test";
    const rzpSig = crypto.createHmac("sha256", rzpSecret).update(rawBody).digest("hex");
    expect(verifyRazorpayWebhookSignature(rawBody, rzpSig, rzpSecret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(rawBody, "0".repeat(64), rzpSecret)).toBe(false);

    const cfSecret = "cf_secret";
    const ts = "1700000000";
    const cfSig = crypto
      .createHmac("sha256", cfSecret)
      .update(`${ts}${rawBody}`)
      .digest("base64");
    expect(verifyCashfreeWebhookSignature(rawBody, ts, cfSig, cfSecret)).toBe(true);
    expect(verifyCashfreeWebhookSignature(rawBody, ts, "invalid", cfSecret)).toBe(false);
  });

  it("generates and validates RFC 6238 TOTP MFA tokens", () => {
    const secret = generateTotpSecret();
    const code = generateTotpCode(secret, 0);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpToken(secret, code)).toBe(true);
    expect(verifyTotpToken(secret, "abcdef")).toBe(false);
  });

  it("enforces rate limiting, HTML escaping, and deterministic token hashing", () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
    );
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toBe(hashToken("abcd"));

    const key = `test-rate-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});
