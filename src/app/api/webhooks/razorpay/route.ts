import { NextRequest, NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid Razorpay webhook signature." }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const event = payload.event;
    const paymentEntity = payload?.payload?.payment?.entity;

    if (event === "payment.captured" && paymentEntity) {
      const payment = await prisma.payment.findFirst({
        where: { gatewayOrderId: paymentEntity.order_id },
      });
      if (payment && payment.status !== "CAPTURED") {
        await prisma.$transaction([
          prisma.payment.update({
            where: { id: payment.id },
            data: {
              gatewayPaymentId: paymentEntity.id,
              method: (paymentEntity.method || "").toUpperCase() || null,
              status: "CAPTURED",
              verifiedAt: new Date(),
              rawPayload: rawBody.slice(0, 4000),
            },
          }),
          prisma.order.update({
            where: { id: payment.orderId },
            data: {
              paymentStatus: "PAID",
              status: "PAYMENT_CONFIRMED",
            },
          }),
        ]);
      }
    } else if (event === "payment.failed" && paymentEntity) {
      const payment = await prisma.payment.findFirst({
        where: { gatewayOrderId: paymentEntity.order_id },
      });
      if (payment) {
        await prisma.$transaction([
          prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: "FAILED",
              failureReason: paymentEntity.error_description || "Payment failed",
              rawPayload: rawBody.slice(0, 4000),
            },
          }),
          prisma.order.update({
            where: { id: payment.orderId },
            data: { paymentStatus: "FAILED" },
          }),
        ]);
      }
    }

    await logAudit({
      action: `RAZORPAY_WEBHOOK_${String(event).toUpperCase()}`,
      entityType: "Payment",
      entityId: paymentEntity?.id || null,
    });

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    return NextResponse.json({ error: "Webhook processing error." }, { status: 500 });
  }
}
