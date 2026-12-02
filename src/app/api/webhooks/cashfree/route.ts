import { NextRequest, NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { verifyCashfreeWebhookSignature } from "@/lib/payments/cashfree";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const timestamp = req.headers.get("x-webhook-timestamp") || "";
  const signature = req.headers.get("x-webhook-signature") || "";

  if (!verifyCashfreeWebhookSignature(rawBody, timestamp, signature)) {
    return NextResponse.json({ error: "Invalid Cashfree webhook signature." }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const type = payload.type;
    const orderNumber = payload?.data?.order?.order_id;
    const cfPayment = payload?.data?.payment;

    if (orderNumber) {
      const order = await prisma.order.findUnique({
        where: { orderNumber },
        include: { payments: true },
      });
      if (order) {
        const payment = order.payments[0];
        if (type === "PAYMENT_SUCCESS_WEBHOOK" && payment && payment.status !== "CAPTURED") {
          await prisma.$transaction([
            prisma.payment.update({
              where: { id: payment.id },
              data: {
                gatewayPaymentId: String(cfPayment?.cf_payment_id || ""),
                method: cfPayment?.payment_group || null,
                status: "CAPTURED",
                verifiedAt: new Date(),
                rawPayload: rawBody.slice(0, 4000),
              },
            }),
            prisma.order.update({
              where: { id: order.id },
              data: { paymentStatus: "PAID", status: "PAYMENT_CONFIRMED" },
            }),
          ]);
        } else if (type === "PAYMENT_FAILED_WEBHOOK" && payment) {
          await prisma.$transaction([
            prisma.payment.update({
              where: { id: payment.id },
              data: {
                status: "FAILED",
                failureReason: cfPayment?.payment_message || "Payment failed",
                rawPayload: rawBody.slice(0, 4000),
              },
            }),
            prisma.order.update({
              where: { id: order.id },
              data: { paymentStatus: "FAILED" },
            }),
          ]);
        }
      }
    }

    await logAudit({
      action: `CASHFREE_WEBHOOK_${String(type || "EVENT")}`,
      entityType: "Order",
      entityId: orderNumber || null,
    });

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Cashfree webhook error:", err);
    return NextResponse.json({ error: "Webhook error." }, { status: 500 });
  }
}
