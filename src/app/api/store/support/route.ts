import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, requireAdminPermission } from "@/lib/auth";
import { dispatchNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";
import { supportTicketSchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const ticketNumber = searchParams.get("ticketNumber")?.trim();
  const scope = searchParams.get("scope");

  if (scope === "admin") {
    const admin = await requireAdminPermission("support:manage");
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const tickets = await prisma.supportTicket.findMany({
      include: {
        order: { select: { orderNumber: true, status: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ tickets });
  }

  if (ticketNumber) {
    const email = searchParams.get("email")?.trim().toLowerCase();
    const ticket = await prisma.supportTicket.findUnique({
      where: { ticketNumber },
      include: {
        order: { select: { orderNumber: true, status: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!ticket) {
      return NextResponse.json({ error: "Support ticket not found." }, { status: 404 });
    }
    const user = await getCurrentUser();
    const admin = await requireAdminPermission("support:manage");
    const allowed =
      admin ||
      (user && ticket.userId === user.id) ||
      (email && ticket.email.toLowerCase() === email);
    if (!allowed) {
      return NextResponse.json(
        { error: "Provide the ticket email address or sign in to view this ticket." },
        { status: 403 }
      );
    }
    return NextResponse.json({ ticket });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ tickets: [] });
  }

  const tickets = await prisma.supportTicket.findMany({
    where: { userId: user.id },
    include: {
      order: { select: { orderNumber: true, status: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const ip = getClientIp(req);
  if (!checkRateLimit(`support:${ip}`, 10, 60_000).allowed) {
    return NextResponse.json({ error: "Too many support requests." }, { status: 429 });
  }

  const body = await req.json();
  const parsed = supportTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid ticket submission." },
      { status: 400 }
    );
  }

  const user = await getCurrentUser();
  const data = parsed.data;
  let linkedOrderId: string | null = null;
  if (data.orderNumber) {
    const order = await prisma.order.findUnique({ where: { orderNumber: data.orderNumber } });
    if (order) linkedOrderId = order.id;
  }

  const ticketNumber = `TKT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
  const ticket = await prisma.supportTicket.create({
    data: {
      ticketNumber,
      userId: user?.id || null,
      orderId: linkedOrderId,
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      category: data.category,
      priority: data.priority,
      status: "OPEN",
      subject: data.subject,
      messages: {
        create: {
          senderType: "CUSTOMER",
          senderName: data.name,
          message: data.message,
        },
      },
    },
    include: { messages: true },
  });

  await dispatchNotification({
    userId: user?.id || null,
    email: data.email,
    type: "SUPPORT",
    title: `Support Ticket ${ticketNumber} Created`,
    message: `We received your inquiry: "${data.subject}". Our team will respond shortly.`,
    link: `/support?ticket=${ticketNumber}`,
  });

  return NextResponse.json({ ticket }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const user = await getCurrentUser();
  const admin = await requireAdminPermission("support:manage");
  const body = await req.json();

  const { ticketId, replyMessage, status, priority } = body;
  if (!ticketId) {
    return NextResponse.json({ error: "Ticket ID is required." }, { status: 400 });
  }

  const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  const isOwner = user && ticket.userId === user.id;
  if (!admin && !isOwner) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  if (replyMessage && String(replyMessage).trim()) {
    await prisma.supportMessage.create({
      data: {
        ticketId: ticket.id,
        senderType: admin ? "ADMIN" : "CUSTOMER",
        senderName: admin ? `${admin.name} (Support)` : user?.name || ticket.name,
        message: String(replyMessage).trim(),
      },
    });
  }

  const nextStatus =
    admin && status
      ? String(status)
      : admin && replyMessage
      ? "WAITING_CUSTOMER"
      : !admin && replyMessage
      ? "IN_PROGRESS"
      : ticket.status;

  const updated = await prisma.supportTicket.update({
    where: { id: ticket.id },
    data: {
      status: nextStatus,
      ...(admin && priority ? { priority: String(priority) } : {}),
    },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  if (admin) {
    await dispatchNotification({
      userId: ticket.userId,
      email: ticket.email,
      type: "SUPPORT",
      title: `Reply on Ticket ${ticket.ticketNumber}`,
      message: replyMessage
        ? String(replyMessage).slice(0, 140)
        : `Ticket status changed to ${nextStatus}`,
      link: `/support?ticket=${ticket.ticketNumber}`,
    });
  }

  return NextResponse.json({ ticket: updated });
}
