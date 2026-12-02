import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dispatchNotification, isSmtpConfigured } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { generateSecureToken, hashToken, verifySameOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const body = await req.json();

  // Resend verification email
  if (body.action === "resend") {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.isEmailVerified) {
      return NextResponse.json({ message: "Email is already verified." });
    }
    const rawToken = generateSecureToken(24);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifyToken: hashToken(rawToken),
        emailVerifyExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    const verifyUrl = `/verify-email?token=${rawToken}&email=${encodeURIComponent(user.email)}`;
    await dispatchNotification({
      userId: user.id,
      email: user.email,
      type: "SECURITY",
      title: "Verify your email address",
      message: "Use the verification link to confirm your email.",
      link: verifyUrl,
    });
    return NextResponse.json({
      success: true,
      ...(isSmtpConfigured() ? {} : { devVerifyUrl: verifyUrl }),
    });
  }

  // Verify token
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!token || !email) {
    return NextResponse.json({ error: "Verification token and email are required." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (
    !user ||
    !user.emailVerifyToken ||
    user.emailVerifyToken !== hashToken(token) ||
    !user.emailVerifyExpires ||
    user.emailVerifyExpires < new Date()
  ) {
    return NextResponse.json({ error: "Invalid or expired verification link." }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      isEmailVerified: true,
      emailVerifyToken: null,
      emailVerifyExpires: null,
    },
  });

  return NextResponse.json({ success: true, message: "Email verified successfully." });
}
