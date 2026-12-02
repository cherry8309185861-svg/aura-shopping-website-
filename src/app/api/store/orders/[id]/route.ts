import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, requireAdminPermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { dispatchNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { getClientIp, verifySameOrigin } from "@/lib/security";

const ALLOWED_ORDER_STATUSES = [
  "ORDER_PLACED",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "PACKED",
  "DISPATCHED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "REPLACEMENT_REQUESTED",
  "REFUNDED",
];

const ORDER_TO_SHIPMENT_STATUS: Record<string, string> = {
  PACKED: "PENDING_PICKUP",
  DISPATCHED: "IN_TRANSIT",
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  CANCELLED: "EXCEPTION",
};

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  const admin = await requireAdminPermission("orders:manage");
  const emailParam = new URL(req.url).searchParams.get("email")?.toLowerCase();

  const order = await prisma.order.findFirst({
    where: { OR: [{ id: params.id }, { orderNumber: params.id }] },
    include: {
      items: true,
      payments: true,
      refunds: true,
      shipment: {
        include: { events: { orderBy: { occurredAt: "desc" } } },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const isOwner = user && order.userId === user.id;
  const isGuestLookup = emailParam && order.customerEmail.toLowerCase() === emailParam;
  // Allow guest viewing right after checkout via order UUID (cuid) or owner/admin
  if (!admin && !isOwner && !isGuestLookup && order.userId !== null) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ order });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const user = await getCurrentUser();
  const admin = await requireAdminPermission("orders:manage");
  const body = await req.json();
  const action = body.action as string | undefined;

  const order = await prisma.order.findFirst({
    where: { OR: [{ id: params.id }, { orderNumber: params.id }] },
    include: { items: true, payments: true, shipment: true },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const isOwner = user && order.userId === user.id;

  // Customer self-service actions: cancel / return / replacement
  if (action === "cancel") {
    if (!admin && !isOwner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    if (["DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"].includes(order.status)) {
      return NextResponse.json(
        { error: "Order can no longer be cancelled after dispatch. Please request a return after delivery." },
        { status: 400 }
      );
    }

    const reason = String(body.reason || "Cancelled by customer").slice(0, 400);

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED", cancellationReason: reason },
      });

      // Restore reserved inventory
      for (const item of order.items) {
        if (item.variantId) {
          const v = await tx.productVariant.findUnique({ where: { id: item.variantId } });
          if (v) {
            await tx.productVariant.update({
              where: { id: v.id },
              data: { stock: { increment: item.quantity } },
            });
            await tx.inventoryLog.create({
              data: {
                productId: item.productId,
                variantId: item.variantId,
                change: item.quantity,
                previousStock: v.stock,
                newStock: v.stock + item.quantity,
                reason: "ORDER_CANCELLED",
                referenceId: order.orderNumber,
                createdBy: user?.email || admin?.username || "system",
              },
            });
          }
        } else {
          const p = await tx.product.findUnique({ where: { id: item.productId } });
          if (p) {
            await tx.product.update({
              where: { id: p.id },
              data: { stock: { increment: item.quantity } },
            });
            await tx.inventoryLog.create({
              data: {
                productId: item.productId,
                change: item.quantity,
                previousStock: p.stock,
                newStock: p.stock + item.quantity,
                reason: "ORDER_CANCELLED",
                referenceId: order.orderNumber,
                createdBy: user?.email || admin?.username || "system",
              },
            });
          }
        }
      }

      if (order.paymentStatus === "PAID") {
        await tx.refund.create({
          data: {
            orderId: order.id,
            paymentId: order.payments[0]?.id || null,
            amount: order.totalAmount,
            reason: `Order cancelled: ${reason}`,
            status: "REQUESTED",
          },
        });
      }

      if (order.shipment) {
        await tx.shipment.update({
          where: { id: order.shipment.id },
          data: { status: "EXCEPTION" },
        });
        await tx.deliveryEvent.create({
          data: {
            shipmentId: order.shipment.id,
            status: "CANCELLED",
            location: "Order System",
            description: `Order cancelled: ${reason}`,
            source: "ADMIN_MANUAL",
          },
        });
      }
    });

    await dispatchNotification({
      userId: order.userId,
      email: order.customerEmail,
      type: "ORDER",
      title: `Order ${order.orderNumber} Cancelled`,
      message:
        order.paymentStatus === "PAID"
          ? "Your order was cancelled and a refund request has been queued."
          : "Your order has been cancelled.",
      link: `/orders/${order.id}`,
    });

    return NextResponse.json({ success: true, status: "CANCELLED" });
  }

  if (action === "request_return" || action === "request_replacement") {
    if (!admin && !isOwner) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    if (order.status !== "DELIVERED") {
      return NextResponse.json(
        { error: "Returns or replacements can only be requested for delivered orders." },
        { status: 400 }
      );
    }

    const reason = String(body.reason || "Customer requested return/replacement").slice(0, 500);
    const nextStatus = action === "request_return" ? "RETURN_REQUESTED" : "REPLACEMENT_REQUESTED";

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus,
          returnReason: reason,
          returnType: action === "request_return" ? "RETURN" : "REPLACEMENT",
        },
      });
      if (action === "request_return" && order.paymentStatus === "PAID") {
        await tx.refund.create({
          data: {
            orderId: order.id,
            paymentId: order.payments[0]?.id || null,
            amount: order.totalAmount,
            reason,
            status: "REQUESTED",
          },
        });
      }
    });

    return NextResponse.json({ success: true, status: nextStatus });
  }

  // Admin lifecycle update
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const nextStatus = String(body.status || "");
  if (!ALLOWED_ORDER_STATUSES.includes(nextStatus)) {
    return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
  }

  const location = String(body.location || "Bengaluru Fulfillment Hub");
  const description = String(
    body.note || `Order status updated to ${nextStatus.replace(/_/g, " ")}.`
  );

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        ...(nextStatus === "PAYMENT_CONFIRMED" ? { paymentStatus: "PAID" } : {}),
      },
    });

    if (order.shipment) {
      const mappedShipStatus = ORDER_TO_SHIPMENT_STATUS[nextStatus];
      if (mappedShipStatus) {
        await tx.shipment.update({
          where: { id: order.shipment.id },
          data: {
            status: mappedShipStatus,
            ...(mappedShipStatus === "DELIVERED" ? { deliveredAt: new Date() } : {}),
          },
        });
      }
      await tx.deliveryEvent.create({
        data: {
          shipmentId: order.shipment.id,
          status: nextStatus,
          location,
          description,
          source: "ADMIN_MANUAL",
        },
      });
    }
  });

  await dispatchNotification({
    userId: order.userId,
    email: order.customerEmail,
    type: "ORDER",
    title: `Order ${order.orderNumber}: ${nextStatus.replace(/_/g, " ")}`,
    message: description,
    link: `/orders/${order.id}`,
  });

  await logAudit({
    actorId: admin.userId,
    actorEmail: admin.username,
    actorRole: admin.role,
    action: "ORDER_STATUS_UPDATED",
    entityType: "Order",
    entityId: order.id,
    details: { from: order.status, to: nextStatus },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ success: true, status: nextStatus });
}
