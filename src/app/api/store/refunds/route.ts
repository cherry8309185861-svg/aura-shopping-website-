import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { dispatchNotification } from "@/lib/notifications";
import { createRazorpayRefund } from "@/lib/payments/razorpay";
import { prisma } from "@/lib/prisma";
import { getClientIp, verifySameOrigin } from "@/lib/security";

export async function GET() {
  const admin = await requireAdminPermission("refunds:process");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const refunds = await prisma.refund.findMany({
    include: {
      order: { select: { orderNumber: true, customerName: true, customerEmail: true, totalAmount: true } },
      payment: { select: { gateway: true, gatewayPaymentId: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ refunds });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("refunds:process");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { id, status, notes } = body;
  if (!id || !["APPROVED", "PROCESSING", "COMPLETED", "REJECTED"].includes(status)) {
    return NextResponse.json({ error: "Valid refund ID and status required." }, { status: 400 });
  }

  const refund = await prisma.refund.findUnique({
    where: { id },
    include: { order: true, payment: true },
  });
  if (!refund) {
    return NextResponse.json({ error: "Refund record not found." }, { status: 404 });
  }

  let gatewayRefundId = refund.gatewayRefundId;
  let gatewayNote = notes || "";

  if (
    status === "COMPLETED" &&
    refund.payment?.gateway === "RAZORPAY" &&
    refund.payment.gatewayPaymentId &&
    !gatewayRefundId
  ) {
    const rzpRefund = await createRazorpayRefund({
      gatewayPaymentId: refund.payment.gatewayPaymentId,
      amountInr: refund.amount,
      notes: { orderNumber: refund.order.orderNumber, reason: refund.reason },
    });
    if (rzpRefund.refundId) {
      gatewayRefundId = rzpRefund.refundId;
    } else if (rzpRefund.error) {
      gatewayNote = `${gatewayNote} [${rzpRefund.error}]`.trim();
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.refund.update({
      where: { id },
      data: {
        status,
        gatewayRefundId,
        processedBy: admin.username,
        notes: gatewayNote || refund.notes,
      },
    });

    if (status === "COMPLETED") {
      await tx.order.update({
        where: { id: refund.orderId },
        data: { status: "REFUNDED", paymentStatus: "REFUNDED" },
      });
      if (refund.paymentId) {
        await tx.payment.update({
          where: { id: refund.paymentId },
          data: { status: "REFUNDED" },
        });
      }
    }
    return rec;
  });

  await dispatchNotification({
    userId: refund.order.userId,
    email: refund.order.customerEmail,
    type: "PAYMENT",
    title: `Refund ${status} for ${refund.order.orderNumber}`,
    message: `Your refund of ₹${refund.amount.toLocaleString("en-IN")} is now ${status}.`,
    link: `/orders/${refund.orderId}`,
  });

  await logAudit({
    actorId: admin.userId,
    actorEmail: admin.username,
    actorRole: admin.role,
    action: "REFUND_UPDATED",
    entityType: "Refund",
    entityId: id,
    details: { status, amount: refund.amount },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ refund: updated });
}
