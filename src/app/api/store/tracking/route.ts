import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { fetchShiprocketTrackingByAwb, isShiprocketConfigured } from "@/lib/logistics/shiprocket";
import { dispatchNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { getClientIp, verifySameOrigin } from "@/lib/security";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") || "").trim();
  const listAll = searchParams.get("scope") === "admin";

  if (listAll) {
    const admin = await requireAdminPermission("deliveries:manage");
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const shipments = await prisma.shipment.findMany({
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            customerName: true,
            customerEmail: true,
            customerPhone: true,
            status: true,
            shippingMethod: true,
          },
        },
        events: { orderBy: { occurredAt: "desc" } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      shipments,
      shiprocketConfigured: isShiprocketConfigured(),
    });
  }

  if (!query) {
    return NextResponse.json({ error: "Tracking ID or Order Number is required." }, { status: 400 });
  }

  const shipment = await prisma.shipment.findFirst({
    where: {
      OR: [{ trackingId: query }, { awbCode: query }, { order: { orderNumber: query } }],
    },
    include: {
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          shippingMethod: true,
          createdAt: true,
        },
      },
      events: { orderBy: { occurredAt: "desc" } },
    },
  });

  if (!shipment) {
    return NextResponse.json({ error: "No shipment found for that Tracking ID or Order Number." }, { status: 404 });
  }

  // Sync with Shiprocket live API if configured and AWB is present
  let liveSyncStatus: string | null = null;
  if (shipment.awbCode && isShiprocketConfigured()) {
    const sync = await fetchShiprocketTrackingByAwb(shipment.awbCode);
    if (sync.success && sync.carrierStatus) {
      liveSyncStatus = sync.carrierStatus;
    }
  }

  return NextResponse.json({
    shipment,
    shiprocketConfigured: isShiprocketConfigured(),
    modeLabel: shipment.isLiveCarrier
      ? "Live Carrier Tracking"
      : "Development Mode (Manual Admin Shipment Updates)",
    liveSyncStatus,
  });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("deliveries:manage");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { shipmentId, status, location, description, carrier, awbCode, estimatedDelivery } = body;

  if (!shipmentId || !status) {
    return NextResponse.json({ error: "Shipment ID and status are required." }, { status: 400 });
  }

  const shipment = await prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { order: true },
  });
  if (!shipment) {
    return NextResponse.json({ error: "Shipment not found." }, { status: 404 });
  }

  const orderStatusMap: Record<string, string> = {
    PICKED_UP: "PACKED",
    IN_TRANSIT: "DISPATCHED",
    OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
    DELIVERED: "DELIVERED",
  };

  await prisma.$transaction(async (tx) => {
    await tx.shipment.update({
      where: { id: shipmentId },
      data: {
        status,
        ...(carrier ? { carrier: String(carrier) } : {}),
        ...(awbCode !== undefined ? { awbCode: awbCode || null } : {}),
        ...(estimatedDelivery ? { estimatedDelivery: new Date(estimatedDelivery) } : {}),
        ...(status === "DELIVERED" ? { deliveredAt: new Date() } : {}),
      },
    });

    await tx.deliveryEvent.create({
      data: {
        shipmentId,
        status,
        location: String(location || "Bengaluru Dispatch Center"),
        description: String(description || `Shipment updated to ${status.replace(/_/g, " ")}`),
        source: "ADMIN_MANUAL",
      },
    });

    if (orderStatusMap[status]) {
      await tx.order.update({
        where: { id: shipment.orderId },
        data: { status: orderStatusMap[status] },
      });
    }
  });

  await dispatchNotification({
    userId: shipment.order.userId,
    email: shipment.order.customerEmail,
    type: "DELIVERY",
    title: `Delivery Update (${shipment.trackingId})`,
    message: `${description || status} — ${location || "In Transit"}`,
    link: `/track?q=${encodeURIComponent(shipment.trackingId)}`,
  });

  await logAudit({
    actorId: admin.userId,
    actorEmail: admin.username,
    actorRole: admin.role,
    action: "SHIPMENT_UPDATED",
    entityType: "Shipment",
    entityId: shipmentId,
    details: { status, location },
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ success: true });
}
