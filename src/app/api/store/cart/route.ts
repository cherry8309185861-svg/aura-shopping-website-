import { NextRequest, NextResponse } from "next/server";
import { getHydratedCart, GUEST_CART_COOKIE, resolveOrCreateCart } from "@/lib/cart-server";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";
import { cartAddSchema, cartUpdateSchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  const shippingMethod =
    (new URL(req.url).searchParams.get("shippingMethod") as
      | "STANDARD"
      | "EXPRESS"
      | "STUDIO_PICKUP") || "STANDARD";
  const { cartId } = await resolveOrCreateCart(false);
  const data = await getHydratedCart(cartId, shippingMethod);
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    const body = await req.json();
    const parsed = cartAddSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid cart payload." },
        { status: 400 }
      );
    }

    const { productId, variantId, quantity } = parsed.data;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: { where: { isActive: true } } },
    });

    if (!product || !product.isActive) {
      return NextResponse.json({ error: "Product is unavailable." }, { status: 404 });
    }

    let chosenVariant = variantId
      ? product.variants.find((v) => v.id === variantId)
      : product.variants[0] || null;

    if (variantId && !chosenVariant) {
      return NextResponse.json({ error: "Selected variant is unavailable." }, { status: 404 });
    }

    const availableStock = chosenVariant ? chosenVariant.stock : product.stock;
    const variantKey = chosenVariant ? chosenVariant.id : "default";

    const { cartId, newGuestToken } = await resolveOrCreateCart(true);
    if (!cartId) {
      return NextResponse.json({ error: "Unable to create cart." }, { status: 500 });
    }

    const existing = await prisma.cartItem.findUnique({
      where: {
        cartId_productId_variantKey: {
          cartId,
          productId: product.id,
          variantKey,
        },
      },
    });

    const desiredQty = (existing?.quantity || 0) + quantity;
    if (desiredQty > availableStock) {
      return NextResponse.json(
        { error: `Only ${availableStock} unit(s) available in stock.` },
        { status: 409 }
      );
    }

    await prisma.cartItem.upsert({
      where: {
        cartId_productId_variantKey: {
          cartId,
          productId: product.id,
          variantKey,
        },
      },
      update: { quantity: desiredQty },
      create: {
        cartId,
        productId: product.id,
        variantId: chosenVariant?.id || null,
        variantKey,
        quantity: desiredQty,
      },
    });

    const hydrated = await getHydratedCart(cartId);
    const res = NextResponse.json(hydrated, { status: 201 });
    if (newGuestToken) {
      res.cookies.set(GUEST_CART_COOKIE, newGuestToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30,
        path: "/",
      });
    }
    return res;
  } catch (error) {
    console.error("Add to cart error:", error);
    return NextResponse.json({ error: "Failed to add item to cart." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const { cartId } = await resolveOrCreateCart(false);
  if (!cartId) {
    return NextResponse.json({ error: "Cart not found." }, { status: 404 });
  }

  const body = await req.json();

  // Coupon update
  if (body.couponCode !== undefined) {
    const code = body.couponCode ? String(body.couponCode).trim().toUpperCase() : null;
    if (code) {
      const coupon = await prisma.coupon.findUnique({ where: { code } });
      if (!coupon || !coupon.isActive) {
        return NextResponse.json({ error: "Invalid or inactive coupon code." }, { status: 400 });
      }
    }
    await prisma.cart.update({
      where: { id: cartId },
      data: { couponCode: code },
    });
    const hydrated = await getHydratedCart(cartId);
    return NextResponse.json(hydrated);
  }

  const parsed = cartUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart update." }, { status: 400 });
  }

  const item = await prisma.cartItem.findFirst({
    where: { id: parsed.data.itemId, cartId },
    include: { product: true, variant: true },
  });
  if (!item) {
    return NextResponse.json({ error: "Cart item not found." }, { status: 404 });
  }

  if (parsed.data.quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
  } else {
    const stock = item.variant ? item.variant.stock : item.product.stock;
    if (parsed.data.quantity > stock) {
      return NextResponse.json(
        { error: `Only ${stock} unit(s) available in stock.` },
        { status: 409 }
      );
    }
    await prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity: parsed.data.quantity },
    });
  }

  const hydrated = await getHydratedCart(cartId);
  return NextResponse.json(hydrated);
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const { cartId } = await resolveOrCreateCart(false);
  if (!cartId) {
    return NextResponse.json({ items: [] });
  }
  const itemId = new URL(req.url).searchParams.get("itemId");
  if (itemId) {
    await prisma.cartItem.deleteMany({ where: { id: itemId, cartId } });
  } else {
    await prisma.cartItem.deleteMany({ where: { cartId } });
    await prisma.cart.update({ where: { id: cartId }, data: { couponCode: null } });
  }
  const hydrated = await getHydratedCart(cartId);
  return NextResponse.json(hydrated);
}
