import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, requireAdminPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { escapeHtml } from "@/lib/security";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  const admin = await requireAdminPermission("orders:manage");

  const order = await prisma.order.findFirst({
    where: { OR: [{ id: params.id }, { orderNumber: params.id }] },
    include: { items: true, payments: true },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  if (!admin && (!user || (order.userId && order.userId !== user.id))) {
    // Allow invoice if matching guest email query param
    const emailParam = new URL(req.url).searchParams.get("email")?.toLowerCase();
    if (!emailParam || emailParam !== order.customerEmail.toLowerCase()) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let shippingAddr: Record<string, string> = {};
  try {
    shippingAddr = JSON.parse(order.shippingAddressJson);
  } catch {
    shippingAddr = {};
  }

  const rowsHtml = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;">
          <strong>${escapeHtml(item.productName)}</strong>
          ${item.variantName ? `<br><small style="color:#6b7280;">${escapeHtml(item.variantName)}</small>` : ""}
          <br><small style="color:#9ca3af;">SKU: ${escapeHtml(item.sku)}</small>
        </td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;text-align:center;">${item.quantity}</td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;text-align:right;">&#8377;${item.unitPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;text-align:right;">&#8377;${item.taxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })} (${item.taxRate}%)</td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;text-align:right;"><strong>&#8377;${item.totalPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong></td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice - ${escapeHtml(order.orderNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #111827; margin: 40px; line-height: 1.5; }
    .header { display:flex; justify-content:space-between; border-bottom:2px solid #D4AF37; padding-bottom:16px; margin-bottom:24px; }
    .brand { font-size:22px; font-weight:bold; letter-spacing:1px; color:#111827; }
    .badge { display:inline-block; padding:4px 10px; border-radius:4px; background:#fef3c7; color:#92400e; font-size:12px; font-weight:bold; }
    table { width:100%; border-collapse:collapse; margin-top:20px; }
    th { background:#f9fafb; padding:10px; text-align:left; font-size:12px; text-transform:uppercase; color:#4b5563; border-bottom:2px solid #e5e7eb; }
    .totals { width:320px; margin-left:auto; margin-top:20px; }
    .totals td { padding:6px 0; }
    @media print { .no-print { display:none; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:20px;">
    <button onclick="window.print()" style="padding:8px 16px;background:#D4AF37;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">Print / Save as PDF</button>
  </div>
  <div class="header">
    <div>
      <div class="brand">AURA</div>
      <div style="font-size:12px;color:#4b5563;">Near Old Police Station, Beside Hanumantharaya College, Bengaluru, AP<br>Phone: +91-9948473174 | Email: support@AURA.example.com</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:18px;font-weight:bold;">TAX INVOICE</div>
      <div style="font-size:13px;">Invoice #: <strong>${escapeHtml(order.orderNumber)}</strong></div>
      <div style="font-size:12px;color:#6b7280;">Date: ${new Date(order.createdAt).toLocaleDateString("en-IN")}</div>
      <div style="margin-top:6px;"><span class="badge">${escapeHtml(order.paymentStatus)}</span></div>
    </div>
  </div>

  <div style="display:flex;justify-content:space-between;gap:24px;margin-bottom:20px;">
    <div>
      <div style="font-size:12px;text-transform:uppercase;color:#6b7280;font-weight:bold;">Billed &amp; Shipped To</div>
      <div><strong>${escapeHtml(shippingAddr.fullName || order.customerName)}</strong></div>
      <div style="font-size:13px;">${escapeHtml(shippingAddr.line1 || "")}${shippingAddr.line2 ? ", " + escapeHtml(shippingAddr.line2) : ""}</div>
      <div style="font-size:13px;">${escapeHtml(shippingAddr.city || "")}, ${escapeHtml(shippingAddr.state || "")} - ${escapeHtml(shippingAddr.postalCode || "")}</div>
      <div style="font-size:13px;">Phone: ${escapeHtml(order.customerPhone)} | Email: ${escapeHtml(order.customerEmail)}</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:12px;text-transform:uppercase;color:#6b7280;font-weight:bold;">Order Details</div>
      <div style="font-size:13px;">Order Status: ${escapeHtml(order.status)}</div>
      <div style="font-size:13px;">Payment Method: ${escapeHtml(order.paymentMethod)}</div>
      <div style="font-size:13px;">Shipping: ${escapeHtml(order.shippingMethod)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Item &amp; SKU</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Unit Price</th>
        <th style="text-align:right;">GST Tax</th>
        <th style="text-align:right;">Line Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <table class="totals">
    <tr><td>Subtotal</td><td style="text-align:right;">&#8377;${order.subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td></tr>
    <tr><td>Discount ${order.couponCode ? `(${escapeHtml(order.couponCode)})` : ""}</td><td style="text-align:right;color:#059669;">-&#8377;${order.discountAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td></tr>
    <tr><td>Tax (GST)</td><td style="text-align:right;">&#8377;${order.taxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td></tr>
    <tr><td>Shipping</td><td style="text-align:right;">&#8377;${order.shippingAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td></tr>
    <tr style="border-top:2px solid #111827;font-size:16px;font-weight:bold;">
      <td style="padding-top:10px;">Grand Total</td>
      <td style="padding-top:10px;text-align:right;">&#8377;${order.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
    </tr>
  </table>
</body>
</html>`;

  const download = new URL(req.url).searchParams.get("download") === "1";
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...(download
        ? { "Content-Disposition": `attachment; filename="invoice-${order.orderNumber}.html"` }
        : {}),
    },
  });
}
