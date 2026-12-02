import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email address required").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,18}$/, "Valid phone number required")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include at least one uppercase letter")
    .regex(/[0-9]/, "Password must include at least one number"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  totpCode: z.string().trim().optional(),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(20),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(4).max(12),
  country: z.string().trim().min(2).max(60).default("India"),
  isDefaultShipping: z.boolean().optional().default(false),
  isDefaultBilling: z.boolean().optional().default(false),
});

export const cartAddSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).optional().nullable(),
  quantity: z.number().int().min(1).max(50).default(1),
});

export const cartUpdateSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(0).max(50),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerEmail: z.string().trim().email().toLowerCase(),
  customerPhone: z.string().trim().min(7).max(20),
  shippingAddress: addressSchema.omit({ isDefaultShipping: true, isDefaultBilling: true }),
  billingAddress: addressSchema.omit({ isDefaultShipping: true, isDefaultBilling: true }).optional(),
  sameAsShipping: z.boolean().default(true),
  shippingMethod: z.enum(["STANDARD", "EXPRESS", "STUDIO_PICKUP"]).default("STANDARD"),
  paymentMethod: z.enum(["RAZORPAY", "CASHFREE", "COD"]).default("RAZORPAY"),
  couponCode: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).optional(),
  sku: z.string().trim().min(2).max(60),
  shortDesc: z.string().trim().min(5).max(400),
  description: z.string().trim().min(10).max(8000),
  specifications: z.record(z.string(), z.string()).optional().default({}),
  price: z.number().positive(),
  compareAtPrice: z.number().positive().optional().nullable(),
  taxRate: z.number().min(0).max(50).default(18),
  stock: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(5),
  categoryId: z.string().min(1),
  brandId: z.string().optional().nullable(),
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isSpecialOffer: z.boolean().default(false),
  isActive: z.boolean().default(true),
  isDigital: z.boolean().default(false),
  weightGrams: z.number().int().min(0).default(500),
  tags: z.string().max(400).optional().nullable(),
  images: z
    .array(
      z.object({
        url: z.string().url(),
        altText: z.string().optional().nullable(),
        isPrimary: z.boolean().optional(),
      })
    )
    .min(1, "At least one product image is required"),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        sku: z.string().min(2),
        name: z.string().min(1),
        size: z.string().optional().nullable(),
        color: z.string().optional().nullable(),
        colorHex: z.string().optional().nullable(),
        material: z.string().optional().nullable(),
        price: z.number().positive(),
        compareAtPrice: z.number().positive().optional().nullable(),
        stock: z.number().int().min(0).default(0),
        image: z.string().url().optional().nullable(),
      })
    )
    .optional()
    .default([]),
});

export const couponSchema = z.object({
  code: z.string().trim().min(3).max(32).toUpperCase(),
  description: z.string().trim().max(300).optional().nullable(),
  discountType: z.enum(["PERCENT", "FIXED"]),
  discountValue: z.number().positive(),
  minOrderAmount: z.number().min(0).default(0),
  maxDiscount: z.number().positive().optional().nullable(),
  usageLimit: z.number().int().positive().optional().nullable(),
  startsAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().nullable(),
  comment: z.string().trim().min(5).max(2000),
});

export const supportTicketSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().max(20).optional().nullable(),
  orderNumber: z.string().trim().max(40).optional().nullable(),
  category: z.enum([
    "ORDER_ISSUE",
    "DELIVERY",
    "RETURN_REFUND",
    "PAYMENT",
    "PRODUCT_INQUIRY",
    "STUDIO_BOOKING",
    "OTHER",
  ]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  subject: z.string().trim().min(4).max(200),
  message: z.string().trim().min(10).max(4000),
});

export const feedbackSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  orderNumber: z.string().trim().max(40).optional().nullable(),
  csatRating: z.number().int().min(1).max(5),
  npsScore: z.number().int().min(0).max(10).optional().nullable(),
  category: z.string().trim().max(60).default("GENERAL"),
  comment: z.string().trim().min(3).max(2000),
});
