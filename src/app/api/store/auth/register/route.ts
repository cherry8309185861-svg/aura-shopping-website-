import { NextRequest, NextResponse } from "next/server";
import { createUserSession, hashPassword, USER_COOKIE_NAME } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { dispatchNotification, isSmtpConfigured } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, generateSecureToken, getClientIp, hashToken, verifySameOrigin } from "@/lib/security";
import { registerSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const ip = getClientIp(req);
    const rate = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400 }
      );
    }

    const { name, email, phone, password } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const customerRole = await prisma.role.findUnique({ where: { name: "CUSTOMER" } });
    const passwordHash = await hashPassword(password);
    const rawVerifyToken = generateSecureToken(24);
    const emailVerifyToken = hashToken(rawVerifyToken);
    const emailVerifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        passwordHash,
        role: "CUSTOMER",
        roleId: customerRole?.id || null,
        isEmailVerified: false,
        emailVerifyToken,
        emailVerifyExpires,
        lastLoginAt: new Date(),
      },
    });

    const { token } = await createUserSession(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      req
    );

    const verifyUrl = `/verify-email?token=${rawVerifyToken}&email=${encodeURIComponent(email)}`;
    await dispatchNotification({
      userId: user.id,
      email: user.email,
      type: "SECURITY",
      title: "Welcome to AURA",
      message: "Please verify your email address to unlock full order alerts and account security.",
      link: verifyUrl,
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: user.id,
      ipAddress: ip,
    });

    const res = NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
        },
        ...(isSmtpConfigured() ? {} : { devVerifyUrl: verifyUrl }),
      },
      { status: 201 }
    );

    res.cookies.set(USER_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return res;
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
