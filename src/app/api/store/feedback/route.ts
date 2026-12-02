import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, requireAdminPermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifySameOrigin } from "@/lib/security";
import { feedbackSchema } from "@/lib/validations";

export async function GET() {
  const admin = await requireAdminPermission("support:manage");
  if (!admin) {
    const publicFeedbacks = await prisma.customerFeedback.findMany({
      where: { isPublic: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    });
    return NextResponse.json({ feedbacks: publicFeedbacks });
  }
  const feedbacks = await prisma.customerFeedback.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ feedbacks });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const body = await req.json();
  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid feedback." },
      { status: 400 }
    );
  }
  const user = await getCurrentUser();
  const data = parsed.data;
  const feedback = await prisma.customerFeedback.create({
    data: {
      userId: user?.id || null,
      orderId: data.orderNumber || null,
      name: data.name,
      email: data.email || null,
      csatRating: data.csatRating,
      npsScore: data.npsScore ?? null,
      category: data.category,
      comment: data.comment,
      isPublic: false,
    },
  });
  return NextResponse.json({ feedback }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const admin = await requireAdminPermission("support:manage");
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "Feedback ID required." }, { status: 400 });
  const updated = await prisma.customerFeedback.update({
    where: { id: body.id },
    data: { isPublic: Boolean(body.isPublic) },
  });
  return NextResponse.json({ feedback: updated });
}
