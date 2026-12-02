import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";

export async function GET(req: NextRequest) {
  const admin = await requireAdminPermission("analytics:read");
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const section = new URL(req.url).searchParams.get("section") || "summary";

  if (section === "customers") {
    const customers = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isEmailVerified: true,
        mfaEnabled: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        _count: { select: { orders: true, supportTickets: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ customers });
  }

  if (section === "audit") {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ logs });
  }

  if (section === "payments") {
    const payments = await prisma.payment.findMany({
      include: {
        order: { select: { orderNumber: true, customerName: true, customerEmail: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ payments });
  }

  if (section === "sellers") {
    const sellers = await prisma.sellerProfile.findMany({
      include: {
        user: { select: { name: true, email: true, phone: true } },
        _count: { select: { products: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ sellers });
  }

  const [
    totalOrders,
    paidOrdersAgg,
    allOrdersAgg,
    totalCustomers,
    totalProducts,
    lowStockProducts,
    openTickets,
    pendingRefunds,
    recentOrders,
    inventoryLogs,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.aggregate({
      where: { paymentStatus: "PAID" },
      _sum: { totalAmount: true },
    }),
    prisma.order.aggregate({
      where: { status: { not: "CANCELLED" } },
      _sum: { totalAmount: true },
    }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.product.findMany({
      where: { isActive: true, stock: { lte: 10 } },
      select: { id: true, name: true, sku: true, stock: true, lowStockThreshold: true },
      orderBy: { stock: "asc" },
      take: 10,
    }),
    prisma.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    prisma.refund.count({ where: { status: "REQUESTED" } }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { shipment: true },
    }),
    prisma.inventoryLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { product: { select: { name: true, sku: true } } },
    }),
  ]);

  return NextResponse.json({
    metrics: {
      totalOrders,
      totalSalesVolume: allOrdersAgg._sum.totalAmount || 0,
      verifiedPaidRevenue: paidOrdersAgg._sum.totalAmount || 0,
      totalCustomers,
      totalProducts,
      lowStockCount: lowStockProducts.length,
      openTickets,
      pendingRefunds,
    },
    lowStockProducts,
    recentOrders,
    inventoryLogs,
  });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("customers:manage");
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.userId) return NextResponse.json({ error: "User ID required." }, { status: 400 });

  const updated = await prisma.user.update({
    where: { id: body.userId },
    data: {
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      ...(body.role ? { role: String(body.role) } : {}),
    },
    select: { id: true, email: true, role: true, isActive: true },
  });

  return NextResponse.json({ user: updated });
}
