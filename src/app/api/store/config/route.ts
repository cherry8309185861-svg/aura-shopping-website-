import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { getStoreConfig } from "@/lib/cart-server";
import { isShiprocketConfigured } from "@/lib/logistics/shiprocket";
import { isSmtpConfigured } from "@/lib/notifications";
import { isCashfreeConfigured } from "@/lib/payments/cashfree";
import { isRazorpayConfigured } from "@/lib/payments/razorpay";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";

export async function GET() {
  const config = await getStoreConfig();
  return NextResponse.json({
    config,
    integrations: {
      razorpayConfigured: isRazorpayConfigured(),
      cashfreeConfigured: isCashfreeConfigured(),
      shiprocketConfigured: isShiprocketConfigured(),
      smtpConfigured: isSmtpConfigured(),
    },
  });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("settings:write");
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const updated = await prisma.storeConfig.upsert({
    where: { id: "singleton" },
    update: {
      ...(body.storeName ? { storeName: String(body.storeName) } : {}),
      ...(body.freeShippingThreshold !== undefined
        ? { freeShippingThreshold: Number(body.freeShippingThreshold) }
        : {}),
      ...(body.standardShippingFee !== undefined
        ? { standardShippingFee: Number(body.standardShippingFee) }
        : {}),
      ...(body.expressShippingFee !== undefined
        ? { expressShippingFee: Number(body.expressShippingFee) }
        : {}),
      ...(body.defaultTaxRate !== undefined ? { defaultTaxRate: Number(body.defaultTaxRate) } : {}),
      ...(body.codEnabled !== undefined ? { codEnabled: Boolean(body.codEnabled) } : {}),
    },
    create: {
      id: "singleton",
      storeName: String(body.storeName || "AURA"),
      freeShippingThreshold: Number(body.freeShippingThreshold ?? 1999),
      standardShippingFee: Number(body.standardShippingFee ?? 99),
      expressShippingFee: Number(body.expressShippingFee ?? 249),
      defaultTaxRate: Number(body.defaultTaxRate ?? 18),
      codEnabled: body.codEnabled !== undefined ? Boolean(body.codEnabled) : true,
    },
  });

  return NextResponse.json({ config: updated });
}
