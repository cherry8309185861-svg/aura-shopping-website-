export interface PricingItemInput {
  unitPrice: number;
  quantity: number;
  taxRate: number;
  isDigital?: boolean;
}

export interface CouponInput {
  code: string;
  discountType: "PERCENT" | "FIXED" | string;
  discountValue: number;
  minOrderAmount: number;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  startsAt?: Date | string | null;
  expiresAt?: Date | string | null;
  isActive: boolean;
}

export interface ShippingConfigInput {
  freeShippingThreshold: number;
  standardShippingFee: number;
  expressShippingFee: number;
}

export interface CalculatedTotals {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  couponApplied: string | null;
  couponError: string | null;
  itemBreakdown: Array<{
    unitPrice: number;
    quantity: number;
    lineSubtotal: number;
    taxAmount: number;
    totalPrice: number;
  }>;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Validates a coupon against current timestamp, usage limits, and order subtotal.
 */
export function evaluateCoupon(
  coupon: CouponInput | null | undefined,
  subtotal: number,
  now = new Date()
): { discount: number; error: string | null } {
  if (!coupon) {
    return { discount: 0, error: "Invalid coupon code." };
  }
  if (!coupon.isActive) {
    return { discount: 0, error: "This coupon is no longer active." };
  }
  if (coupon.startsAt && new Date(coupon.startsAt) > now) {
    return { discount: 0, error: "This coupon is not yet active." };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) {
    return { discount: 0, error: "This coupon has expired." };
  }
  if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
    return { discount: 0, error: "This coupon has reached its redemption limit." };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      discount: 0,
      error: `Minimum order of ₹${coupon.minOrderAmount.toLocaleString("en-IN")} required for this coupon.`,
    };
  }

  let discount = 0;
  if (coupon.discountType === "PERCENT") {
    discount = (subtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscount !== null && coupon.maxDiscount !== undefined) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else {
    discount = coupon.discountValue;
  }

  discount = Math.min(subtotal, Math.max(0, roundCurrency(discount)));
  return { discount, error: null };
}

/**
 * Authoritative server-side cart/checkout pricing calculation.
 * Client-submitted totals or discounts must never be trusted.
 */
export function calculateCartTotals(params: {
  items: PricingItemInput[];
  shippingMethod: "STANDARD" | "EXPRESS" | "STUDIO_PICKUP" | string;
  shippingConfig: ShippingConfigInput;
  coupon?: CouponInput | null;
  couponCodeRequested?: string | null;
  now?: Date;
}): CalculatedTotals {
  const { items, shippingMethod, shippingConfig, coupon, couponCodeRequested, now = new Date() } = params;

  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  );

  let discountAmount = 0;
  let couponApplied: string | null = null;
  let couponError: string | null = null;

  if (couponCodeRequested && couponCodeRequested.trim() !== "") {
    const res = evaluateCoupon(coupon, subtotal, now);
    if (res.error) {
      couponError = res.error;
    } else {
      discountAmount = res.discount;
      couponApplied = coupon!.code;
    }
  }

  const discountRatio = subtotal > 0 ? (subtotal - discountAmount) / subtotal : 1;

  const itemBreakdown = items.map((item) => {
    const lineSubtotal = roundCurrency(item.unitPrice * item.quantity);
    const discountedLine = lineSubtotal * discountRatio;
    const taxAmount = roundCurrency((discountedLine * item.taxRate) / 100);
    const totalPrice = roundCurrency(discountedLine + taxAmount);
    return {
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineSubtotal,
      taxAmount,
      totalPrice,
    };
  });

  const taxAmount = roundCurrency(
    itemBreakdown.reduce((sum, item) => sum + item.taxAmount, 0)
  );

  const hasPhysicalItems = items.some((item) => !item.isDigital);
  let shippingAmount = 0;

  if (hasPhysicalItems && subtotal > 0) {
    if (shippingMethod === "STUDIO_PICKUP") {
      shippingAmount = 0;
    } else if (shippingMethod === "EXPRESS") {
      shippingAmount = roundCurrency(shippingConfig.expressShippingFee);
    } else {
      const afterDiscount = subtotal - discountAmount;
      shippingAmount =
        afterDiscount >= shippingConfig.freeShippingThreshold
          ? 0
          : roundCurrency(shippingConfig.standardShippingFee);
    }
  }

  const totalAmount = roundCurrency(
    Math.max(0, subtotal - discountAmount + taxAmount + shippingAmount)
  );

  return {
    subtotal,
    discountAmount,
    taxAmount,
    shippingAmount,
    totalAmount,
    couponApplied,
    couponError,
    itemBreakdown,
  };
}
