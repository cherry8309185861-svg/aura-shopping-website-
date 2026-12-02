import { NextRequest, NextResponse } from "next/server";
import { dispatchNotification, isSmtpConfigured } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, generateSecureToken, getClientIp, hashToken, verifySameOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const ip = getClientIp(req);
  const rate = checkRateLimit(`forgot:${ip}`, 8, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many requests. Please wait." }, { status: 429 });
  }

  const body = await req.json();
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) {
    return NextResponse.json({ error: "Email address is required." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  let devResetUrl: string | undefined;

  if (user && user.isActive) {
    const rawToken = generateSecureToken(24);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: hashToken(rawToken),
        resetTokenExpires: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      },
    });
    const resetPath = `/reset-password?token=${rawToken}&email=${encodeURIComponent(email)}`;
    await dispatchNotification({
      userId: user.id,
      email: user.email,
      type: "SECURITY",
      title: "Password Reset Request",
      message: "A password reset was requested for your account. This link expires in 1 hour.",
      link: resetPath,
    });
    if (!isSmtpConfigured()) {
      devResetUrl = resetPath;
    }
  }

  return NextResponse.json({
    success: true,
    message: "If an account exists for that email, a password reset link has been generated.",
    ...(devResetUrl ? { devResetUrl } : {}),
  });
}
