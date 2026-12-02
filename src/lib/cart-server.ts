import { cookies } from "next/headers";
import { getCurrentUser } from "./auth";
import { calculateCartTotals } from "./pricing";
import { prisma } from "./prisma";
import { generateSecureToken } from "./security";

export const GUEST_CART_COOKIE = "aura_guest_cart";

export async function getStoreConfig() {
  const cfg = await prisma.storeConfig.findUnique({ where: { id: "singleton" } });
  return (
    cfg || {
      storeName: "AURA",
      currency: "INR",
      currencySymbol: "₹",
      freeShippingThreshold: 1999,
      standardShippingFee: 99,
      expressShippingFee: 249,
      defaultTaxRate: 18,
      codEnabled: true,
    }
  );
}

export async function resolveOrCreateCart(createIfMissing = false): Promise<{
  cartId: string | null;
  newGuestToken: string | null;
}> {
  const user = await getCurrentUser();
  if (user) {
    let cart = await prisma.cart.findUnique({ where: { userId: user.id } });
    if (!cart && createIfMissing) {
      cart = await prisma.cart.create({ data: { userId: user.id } });
    }
    return { cartId: cart?.id || null, newGuestToken: null };
  }

  const cookieStore = cookies();
  let guestToken = cookieStore.get(GUEST_CART_COOKIE)?.value || null;
  let newGuestToken: string | null = null;

  if (!guestToken) {
    if (!createIfMissing) return { cartId: null, newGuestToken: null };
    guestToken = generateSecureToken(16);
    newGuestToken = guestToken;
  }

  let cart = await prisma.cart.findUnique({ where: { guestToken } });
  if (!cart && createIfMissing) {
    cart = await prisma.cart.create({ data: { guestToken } });
  }
  return { cartId: cart?.id || null, newGuestToken };
}

export async function getHydratedCart(
  cartId: string | null,
  shippingMethod: "STANDARD" | "EXPRESS" | "STUDIO_PICKUP" = "STANDARD"
) {
  const config = await getStoreConfig();
  if (!cartId) {
    return {
      items: [],
      couponCode: null,
      config,
      totals: calculateCartTotals({
        items: [],
        shippingMethod,
        shippingConfig: config,
      }),
    };
  }

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        include: {
          product: {
            include: {
              images: { orderBy: [{ isPrimary: "desc" }, { order: "asc" }], take: 1 },
              category: true,
            },
          },
          variant: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!cart) {
    return {
      items: [],
      couponCode: null,
      config,
      totals: calculateCartTotals({
        items: [],
        shippingMethod,
        shippingConfig: config,
      }),
    };
  }

  const coupon = cart.couponCode
    ? await prisma.coupon.findUnique({ where: { code: cart.couponCode } })
    : null;

  const formattedItems = cart.items.map((item) => {
    const unitPrice = item.variant ? item.variant.price : item.product.price;
    const compareAtPrice = item.variant ? item.variant.compareAtPrice : item.product.compareAtPrice;
    const availableStock = item.variant ? item.variant.stock : item.product.stock;
    const image =
      item.variant?.image ||
      item.product.images[0]?.url ||
      "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80";

    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      slug: item.product.slug,
      name: item.product.name,
      variantName: item.variant?.name || null,
      sku: item.variant?.sku || item.product.sku,
      image,
      unitPrice,
      compareAtPrice,
      taxRate: item.product.taxRate,
      isDigital: item.product.isDigital,
      quantity: item.quantity,
      availableStock,
      inStock: item.product.isActive && availableStock >= item.quantity,
    };
  });

  const totals = calculateCartTotals({
    items: formattedItems.map((i) => ({
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      taxRate: i.taxRate,
      isDigital: i.isDigital,
    })),
    shippingMethod,
    shippingConfig: config,
    coupon,
    couponCodeRequested: cart.couponCode,
  });

  return {
    items: formattedItems,
    couponCode: totals.couponApplied,
    couponError: totals.couponError,
    config,
    totals,
  };
}
