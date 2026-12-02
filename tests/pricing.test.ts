import { describe, expect, it } from "vitest";
import { calculateCartTotals, evaluateCoupon } from "@/lib/pricing";

const defaultShipping = {
  freeShippingThreshold: 1999,
  standardShippingFee: 99,
  expressShippingFee: 249,
};

describe("Pricing & Coupon Engine", () => {
  it("calculates subtotal, GST tax, and free standard shipping above threshold", () => {
    const result = calculateCartTotals({
      items: [{ unitPrice: 2499, quantity: 1, taxRate: 12, isDigital: false }],
      shippingMethod: "STANDARD",
      shippingConfig: defaultShipping,
    });

    expect(result.subtotal).toBe(2499);
    expect(result.discountAmount).toBe(0);
    expect(result.taxAmount).toBe(299.88);
    expect(result.shippingAmount).toBe(0);
    expect(result.totalAmount).toBe(2798.88);
  });

  it("charges standard shipping below threshold and express fee for EXPRESS", () => {
    const std = calculateCartTotals({
      items: [{ unitPrice: 1000, quantity: 1, taxRate: 18, isDigital: false }],
      shippingMethod: "STANDARD",
      shippingConfig: defaultShipping,
    });
    expect(std.shippingAmount).toBe(99);
    expect(std.totalAmount).toBe(1279);

    const exp = calculateCartTotals({
      items: [{ unitPrice: 5000, quantity: 1, taxRate: 18, isDigital: false }],
      shippingMethod: "EXPRESS",
      shippingConfig: defaultShipping,
    });
    expect(exp.shippingAmount).toBe(249);
  });

  it("waives shipping for digital-only orders and STUDIO_PICKUP", () => {
    const digital = calculateCartTotals({
      items: [{ unitPrice: 999, quantity: 1, taxRate: 18, isDigital: true }],
      shippingMethod: "STANDARD",
      shippingConfig: defaultShipping,
    });
    expect(digital.shippingAmount).toBe(0);

    const pickup = calculateCartTotals({
      items: [{ unitPrice: 500, quantity: 1, taxRate: 18, isDigital: false }],
      shippingMethod: "STUDIO_PICKUP",
      shippingConfig: defaultShipping,
    });
    expect(pickup.shippingAmount).toBe(0);
  });

  it("applies percentage coupon with maxDiscount cap and proportionally adjusts tax", () => {
    const coupon = {
      code: "PALLAVI10",
      discountType: "PERCENT",
      discountValue: 10,
      minOrderAmount: 1500,
      maxDiscount: 500,
      usageLimit: 100,
      usedCount: 5,
      isActive: true,
    };

    const result = calculateCartTotals({
      items: [{ unitPrice: 10000, quantity: 1, taxRate: 18, isDigital: false }],
      shippingMethod: "STANDARD",
      shippingConfig: defaultShipping,
      coupon,
      couponCodeRequested: "PALLAVI10",
    });

    expect(result.discountAmount).toBe(500);
    expect(result.taxAmount).toBe(1710); // 18% of (10000 - 500)
    expect(result.totalAmount).toBe(11210);
  });

  it("rejects expired or minimum-unmet coupons", () => {
    const expired = evaluateCoupon(
      {
        code: "OLD",
        discountType: "FIXED",
        discountValue: 100,
        minOrderAmount: 0,
        usedCount: 0,
        isActive: true,
        expiresAt: new Date("2020-01-01"),
      },
      1000,
      new Date("2026-01-01")
    );
    expect(expired.error).toContain("expired");

    const minUnmet = evaluateCoupon(
      {
        code: "BIG",
        discountType: "FIXED",
        discountValue: 500,
        minOrderAmount: 4000,
        usedCount: 0,
        isActive: true,
      },
      2000
    );
    expect(minUnmet.error).toContain("Minimum order");
  });
});
