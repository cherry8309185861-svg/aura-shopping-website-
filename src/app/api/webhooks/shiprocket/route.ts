import { NextRequest, NextResponse } from "next/server";
import { verifyShiprocketWebhookToken } from "@/lib/logistics/shiprocket";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const token = req.headers.get("x-api-key");
  if (!verifyShiprocketWebhookToken(token)) {
    return NextResponse.json({ error: "Invalid Shiprocket webhook token." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const awb = body.awb;
    const currentStatus = String(body.current_status || "").toUpperCase();
    const scans = Array.isArray(body.scans) ? body.scans : [];

    if (!awb) {
      return NextResponse.json({ error: "AWB code missing." }, { status: 400 });
    }

    const shipment = await prisma.shipment.findFirst({ where: { awbCode: awb } });
    if (!shipment) {
      return NextResponse.json({ received: true, matched: false });
    }

    let mappedShipmentStatus = shipment.status;
    let mappedOrderStatus: string | null = null;
    if (currentStatus.includes("DELIVERED")) {
      mappedShipmentStatus = "DELIVERED";
      mappedOrderStatus = "DELIVERED";
    } else if (currentStatus.includes("OUT FOR DELIVERY")) {
      mappedShipmentStatus = "OUT_FOR_DELIVERY";
      mappedOrderStatus = "OUT_FOR_DELIVERY";
    } else if (currentStatus.includes("IN TRANSIT")) {
      mappedShipmentStatus = "IN_TRANSIT";
      mappedOrderStatus = "DISPATCHED";
    } else if (currentStatus.includes("PICKED")) {
      mappedShipmentStatus = "PICKED_UP";
    }

    await prisma.shipment.update({
      where: { id: shipment.id },
      data: {
        status: mappedShipmentStatus,
        isLiveCarrier: true,
        ...(mappedShipmentStatus === "DELIVERED" ? { deliveredAt: new Date() } : {}),
      },
    });

    if (mappedOrderStatus) {
      await prisma.order.update({
        where: { id: shipment.orderId },
        data: { status: mappedOrderStatus },
      });
    }

    const latestScan = scans[0];
    await prisma.deliveryEvent.create({
      data: {
        shipmentId: shipment.id,
        status: mappedShipmentStatus,
        location: latestScan?.location || "Carrier Facility",
        description: latestScan?.activity || `Carrier update: ${currentStatus}`,
        source: "CARRIER_WEBHOOK",
      },
    });

    return NextResponse.json({ received: true, matched: true });
  } catch (err) {
    console.error("Shiprocket webhook error:", err);
    return NextResponse.json({ error: "Webhook error." }, { status: 500 });
  }
}
