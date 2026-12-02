import { NextRequest, NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { dispatchNotification } from "@/lib/notifications";
import { verifyRazorpayPaymentSignature } from "@/lib/payments/razorpay";
import { prisma } from "@/lib/prisma";
import { getClientIp, verifySameOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { orderId, gateway, razorpayOrderId, razorpayPaymentId, razorpaySignature, action, failureReason } = body;

    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required." }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true, shipment: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (action === "fail") {
      const payment = order.payments[0];
      if (payment) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: "FAILED",
            failureReason: String(failureReason || "Payment declined or cancelled by user."),
          },
        });
      }
      await prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: "FAILED" },
      });
      return NextResponse.json({ success: true, status: "FAILED" });
    }

    if (gateway === "RAZORPAY") {
      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        return NextResponse.json(
          { error: "Missing Razorpay payment verification parameters." },
          { status: 400 }
        );
      }

      const valid = verifyRazorpayPaymentSignature({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      });

      if (!valid) {
        await logAudit({
          actorEmail: order.customerEmail,
          action: "PAYMENT_SIGNATURE_INVALID",
          entityType: "Order",
          entityId: order.id,
          details: { razorpayOrderId, razorpayPaymentId },
          ipAddress: getClientIp(req),
        });
        return NextResponse.json(
          { error: "Payment signature verification failed." },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        const payment = order.payments.find((p) => p.gatewayOrderId === razorpayOrderId) || order.payments[0];
        if (payment) {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              gatewayOrderId: razorpayOrderId,
              gatewayPaymentId: razorpayPaymentId,
              gatewaySignature: razorpaySignature,
              status: "CAPTURED",
              verifiedAt: new Date(),
            },
          });
        }
        await tx.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: "PAID",
            status: order.status === "ORDER_PLACED" ? "PAYMENT_CONFIRMED" : order.status,
          },
        });
        if (order.shipment) {
          await tx.deliveryEvent.create({
            data: {
              shipmentId: order.shipment.id,
              status: "PAYMENT_CONFIRMED",
              location: "Online Payment Gateway",
              description: `Razorpay payment ${razorpayPaymentId} verified via cryptographic signature.`,
              source: "CARRIER_SYNC",
            },
          });
        }
      });

      await dispatchNotification({
        userId: order.userId,
        email: order.customerEmail,
        type: "PAYMENT",
        title: `Payment Confirmed for ${order.orderNumber}`,
        message: `We received ₹${order.totalAmount.toLocaleString("en-IN")} via Razorpay. Your order is now being prepared.`,
        link: `/orders/${order.id}`,
      });

      return NextResponse.json({ success: true, verified: true, paymentStatus: "PAID" });
    }

    return NextResponse.json(
      { error: "Unsupported or unverified payment gateway action." },
      { status: 400 }
    );
  } catch (error) {
    console.error("Payment verification error:", error);
    return NextResponse.json({ error: "Payment verification failed." }, { status: 500 });
  }
}
