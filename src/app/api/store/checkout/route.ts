import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getStoreConfig, resolveOrCreateCart } from "@/lib/cart-server";
import { dispatchNotification } from "@/lib/notifications";
import { createCashfreeOrder, isCashfreeConfigured } from "@/lib/payments/cashfree";
import { createRazorpayOrder, isRazorpayConfigured } from "@/lib/payments/razorpay";
import { calculateCartTotals, roundCurrency } from "@/lib/pricing";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, generateSecureToken, getClientIp, verifySameOrigin } from "@/lib/security";
import { checkoutSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(`checkout:${ip}`, 15, 60_000).allowed) {
    return NextResponse.json({ error: "Too many checkout requests." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout information." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const user = await getCurrentUser();
    const { cartId } = await resolveOrCreateCart(false);

    // Idempotency check to prevent duplicate orders
    if (input.idempotencyKey) {
      const existingOrder = await prisma.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { items: true, payments: true, shipment: true },
      });
      if (existingOrder) {
        return NextResponse.json({
          order: existingOrder,
          idempotentReplay: true,
        });
      }
    }

    if (!cartId) {
      return NextResponse.json({ error: "Your shopping cart is empty." }, { status: 400 });
    }

    const cart = await prisma.cart.findUnique({
      where: { id: cartId },
      include: {
        items: {
          include: {
            product: { include: { images: { take: 1, orderBy: [{ isPrimary: "desc" }, { order: "asc" }] } } },
            variant: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ error: "Your shopping cart is empty." }, { status: 400 });
    }

    const config = await getStoreConfig();
    if (input.paymentMethod === "COD" && !config.codEnabled) {
      return NextResponse.json({ error: "Cash on Delivery is currently disabled." }, { status: 400 });
    }

    const requestedCoupon = (input.couponCode || cart.couponCode || "").trim().toUpperCase() || null;

    // Execute atomic DB transaction for stock verification, reservation, order creation, and cart clearing
    const txResult = await prisma.$transaction(async (tx) => {
      const coupon = requestedCoupon
        ? await tx.coupon.findUnique({ where: { code: requestedCoupon } })
        : null;

      const pricingItems = [];
      for (const item of cart.items) {
        const freshProd = await tx.product.findUnique({ where: { id: item.productId } });
        if (!freshProd || !freshProd.isActive) {
          throw new Error(`PRODUCT_UNAVAILABLE:${item.product.name}`);
        }

        let unitPrice = freshProd.price;
        let sku = freshProd.sku;
        let variantName: string | null = null;

        if (item.variantId) {
          const freshVar = await tx.productVariant.findUnique({ where: { id: item.variantId } });
          if (!freshVar || !freshVar.isActive) {
            throw new Error(`VARIANT_UNAVAILABLE:${item.product.name}`);
          }
          if (freshVar.stock < item.quantity) {
            throw new Error(`INSUFFICIENT_STOCK:${item.product.name} (${freshVar.name}) only has ${freshVar.stock} left`);
          }
          unitPrice = freshVar.price;
          sku = freshVar.sku;
          variantName = freshVar.name;

          await tx.productVariant.update({
            where: { id: freshVar.id },
            data: { stock: { decrement: item.quantity } },
          });
          await tx.inventoryLog.create({
            data: {
              productId: freshProd.id,
              variantId: freshVar.id,
              change: -item.quantity,
              previousStock: freshVar.stock,
              newStock: freshVar.stock - item.quantity,
              reason: "ORDER_RESERVED",
              createdBy: user?.email || input.customerEmail,
            },
          });
        } else {
          if (freshProd.stock < item.quantity) {
            throw new Error(`INSUFFICIENT_STOCK:${freshProd.name} only has ${freshProd.stock} left`);
          }
        }

        const newProdStock = Math.max(0, freshProd.stock - item.quantity);
        await tx.product.update({
          where: { id: freshProd.id },
          data: {
            stock: item.variantId ? freshProd.stock : newProdStock,
            salesCount: { increment: item.quantity },
          },
        });

        if (!item.variantId) {
          await tx.inventoryLog.create({
            data: {
              productId: freshProd.id,
              change: -item.quantity,
              previousStock: freshProd.stock,
              newStock: newProdStock,
              reason: "ORDER_RESERVED",
              createdBy: user?.email || input.customerEmail,
            },
          });
        }

        pricingItems.push({
          cartItem: item,
          unitPrice,
          taxRate: freshProd.taxRate,
          isDigital: freshProd.isDigital,
          sku,
          variantName,
          image:
            item.variant?.image ||
            item.product.images[0]?.url ||
            "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80",
        });
      }

      const totals = calculateCartTotals({
        items: pricingItems.map((p) => ({
          unitPrice: p.unitPrice,
          quantity: p.cartItem.quantity,
          taxRate: p.taxRate,
          isDigital: p.isDigital,
        })),
        shippingMethod: input.shippingMethod,
        shippingConfig: config,
        coupon,
        couponCodeRequested: requestedCoupon,
      });

      if (requestedCoupon && totals.couponError) {
        throw new Error(`COUPON_ERROR:${totals.couponError}`);
      }

      if (coupon && totals.couponApplied) {
        await tx.coupon.update({
          where: { id: coupon.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      const orderNumber = `ORD-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
      const trackingId = `TRK-${orderNumber}`;
      const billingAddr = input.sameAsShipping || !input.billingAddress ? input.shippingAddress : input.billingAddress;

      const order = await tx.order.create({
        data: {
          orderNumber,
          idempotencyKey: input.idempotencyKey || generateSecureToken(16),
          userId: user?.id || null,
          customerEmail: input.customerEmail,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          shippingAddressJson: JSON.stringify(input.shippingAddress),
          billingAddressJson: JSON.stringify(billingAddr),
          shippingMethod: input.shippingMethod,
          paymentMethod: input.paymentMethod,
          status: "ORDER_PLACED",
          paymentStatus: "PENDING",
          subtotal: totals.subtotal,
          discountAmount: totals.discountAmount,
          taxAmount: totals.taxAmount,
          shippingAmount: totals.shippingAmount,
          totalAmount: totals.totalAmount,
          couponId: totals.couponApplied ? coupon?.id || null : null,
          couponCode: totals.couponApplied,
          notes: input.notes || null,
          items: {
            create: pricingItems.map((p, idx) => ({
              productId: p.cartItem.productId,
              variantId: p.cartItem.variantId,
              productName: p.cartItem.product.name,
              variantName: p.variantName,
              sku: p.sku,
              image: p.image,
              unitPrice: p.unitPrice,
              taxRate: p.taxRate,
              taxAmount: totals.itemBreakdown[idx].taxAmount,
              quantity: p.cartItem.quantity,
              totalPrice: roundCurrency(
                p.unitPrice * p.cartItem.quantity + totals.itemBreakdown[idx].taxAmount
              ),
            })),
          },
          payments: {
            create: {
              gateway: input.paymentMethod,
              method: input.paymentMethod === "COD" ? "COD" : null,
              amount: totals.totalAmount,
              currency: "INR",
              status: "CREATED",
              isSandbox: true,
            },
          },
          shipment: {
            create: {
              trackingId,
              carrier:
                input.shippingMethod === "STUDIO_PICKUP"
                  ? "AURA Counter Pickup"
                  : "Development Mode (Manual Studio Dispatch)",
              status: "PENDING_PICKUP",
              isLiveCarrier: false,
              estimatedDelivery: new Date(
                Date.now() + (input.shippingMethod === "EXPRESS" ? 2 : 5) * 24 * 60 * 60 * 1000
              ),
              events: {
                create: {
                  status: "ORDER_PLACED",
                  location: "Bengaluru Studio & Store",
                  description:
                    input.paymentMethod === "COD"
                      ? "Order placed with Cash on Delivery."
                      : "Order placed; awaiting gateway payment verification.",
                  source: "ADMIN_MANUAL",
                },
              },
            },
          },
        },
        include: { items: true, payments: true, shipment: true },
      });

      // Clear cart
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });

      return order;
    },
    { maxWait: 10000, timeout: 30000 }
    );

    // Initialize online gateway order when selected
    let gatewaySession: Record<string, unknown> | null = null;
    const paymentRecord = txResult.payments[0];

    if (input.paymentMethod === "RAZORPAY") {
      const rzp = await createRazorpayOrder({
        amountInr: txResult.totalAmount,
        receipt: txResult.orderNumber,
        notes: { orderId: txResult.id, customerEmail: txResult.customerEmail },
      });

      if (rzp.configured && rzp.gatewayOrderId && paymentRecord) {
        await prisma.payment.update({
          where: { id: paymentRecord.id },
          data: { gatewayOrderId: rzp.gatewayOrderId, isSandbox: rzp.isSandbox },
        });
      }

      gatewaySession = {
        gateway: "RAZORPAY",
        ...rzp,
      };
    } else if (input.paymentMethod === "CASHFREE") {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
      const cf = await createCashfreeOrder({
        orderId: txResult.orderNumber,
        amountInr: txResult.totalAmount,
        customerId: user?.id || `guest_${txResult.id}`,
        customerName: txResult.customerName,
        customerEmail: txResult.customerEmail,
        customerPhone: txResult.customerPhone,
        returnUrl: `${siteUrl}/orders/${txResult.id}?payment=cashfree`,
        notifyUrl: `${siteUrl}/api/webhooks/cashfree`,
      });

      if (cf.configured && cf.cfOrderId && paymentRecord) {
        await prisma.payment.update({
          where: { id: paymentRecord.id },
          data: { gatewayOrderId: cf.cfOrderId, isSandbox: cf.isSandbox },
        });
      }

      gatewaySession = {
        gateway: "CASHFREE",
        ...cf,
      };
    } else {
      gatewaySession = {
        gateway: "COD",
        configured: true,
        isSandbox: false,
      };
    }

    await dispatchNotification({
      userId: user?.id || null,
      email: txResult.customerEmail,
      type: "ORDER",
      title: `Order ${txResult.orderNumber} Placed`,
      message: `Your order totaling ₹${txResult.totalAmount.toLocaleString("en-IN")} has been placed.`,
      link: `/orders/${txResult.id}`,
    });

    await logAudit({
      actorId: user?.id,
      actorEmail: txResult.customerEmail,
      actorRole: user?.role || "GUEST",
      action: "ORDER_CREATED",
      entityType: "Order",
      entityId: txResult.id,
      details: { orderNumber: txResult.orderNumber, totalAmount: txResult.totalAmount, paymentMethod: input.paymentMethod },
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        order: txResult,
        gatewaySession,
        razorpayConfigured: isRazorpayConfigured(),
        cashfreeConfigured: isCashfreeConfigured(),
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Checkout failed.";
    if (
      message.startsWith("INSUFFICIENT_STOCK:") ||
      message.startsWith("PRODUCT_UNAVAILABLE:") ||
      message.startsWith("VARIANT_UNAVAILABLE:") ||
      message.startsWith("COUPON_ERROR:")
    ) {
      return NextResponse.json({ error: message.split(":").slice(1).join(":") }, { status: 409 });
    }
    console.error("Checkout error:", err);
    const errCode =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: string }).code)
        : "";
    return NextResponse.json(
      {
        error: errCode
          ? `Checkout failed (${errCode}). Please try again.`
          : "Checkout failed. Please try again.",
      },
      { status: 500 }
    );
  }
}
