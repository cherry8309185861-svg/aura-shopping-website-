import { NextRequest, NextResponse } from "next/server";
import { comparePassword, createUserSession, USER_COOKIE_NAME } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, verifySameOrigin, verifyTotpToken } from "@/lib/security";
import { loginSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const ip = getClientIp(req);
    const rate = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    const { email, password, totpCode } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const passwordOk = await comparePassword(password, user.passwordHash);
    if (!passwordOk) {
      await logAudit({
        actorEmail: email,
        action: "USER_LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        ipAddress: ip,
      });
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (user.mfaEnabled && user.mfaSecret) {
      if (!totpCode) {
        return NextResponse.json(
          { mfaRequired: true, error: "Two-factor authentication code required." },
          { status: 401 }
        );
      }
      const totpOk = verifyTotpToken(user.mfaSecret, totpCode);
      if (!totpOk) {
        return NextResponse.json(
          { mfaRequired: true, error: "Invalid authenticator code." },
          { status: 401 }
        );
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Merge guest cart if present
    const guestToken = req.cookies.get("aura_guest_cart")?.value;
    if (guestToken) {
      const guestCart = await prisma.cart.findUnique({
        where: { guestToken },
        include: { items: true },
      });
      if (guestCart && guestCart.items.length > 0) {
        const userCart = await prisma.cart.upsert({
          where: { userId: user.id },
          update: {},
          create: { userId: user.id },
        });
        for (const item of guestCart.items) {
          await prisma.cartItem.upsert({
            where: {
              cartId_productId_variantKey: {
                cartId: userCart.id,
                productId: item.productId,
                variantKey: item.variantKey,
              },
            },
            update: { quantity: { increment: item.quantity } },
            create: {
              cartId: userCart.id,
              productId: item.productId,
              variantId: item.variantId,
              variantKey: item.variantKey,
              quantity: item.quantity,
            },
          });
        }
        await prisma.cart.delete({ where: { id: guestCart.id } }).catch(() => {});
      }
    }

    const { token } = await createUserSession(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      req
    );

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "USER_LOGGED_IN",
      entityType: "User",
      entityId: user.id,
      ipAddress: ip,
    });

    const res = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        mfaEnabled: user.mfaEnabled,
      },
    });

    res.cookies.set(USER_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
