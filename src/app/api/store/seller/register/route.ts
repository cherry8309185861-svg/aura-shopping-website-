import { NextRequest, NextResponse } from "next/server";
import { createUserSession, hashPassword, USER_COOKIE_NAME } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, verifySameOrigin } from "@/lib/security";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(`seller-register:${ip}`, 10, 60_000).allowed) {
    return NextResponse.json({ error: "Too many registration attempts." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const password = String(body.password || "");
    const storeName = String(body.storeName || "").trim();
    const description = String(body.description || "").trim();
    const maxProducts = Math.min(500, Math.max(1, Number(body.maxProducts || 10)));

    if (name.length < 2 || !email.includes("@") || storeName.length < 2) {
      return NextResponse.json(
        { error: "Name, valid email, and store name are required." },
        { status: 400 }
      );
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return NextResponse.json(
        { error: "Password must be 8+ characters with at least 1 uppercase letter and 1 number." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "Email is already registered." }, { status: 409 });
    }

    const sellerRole = await prisma.role.findUnique({ where: { name: "SELLER" } });
    const passwordHash = await hashPassword(password);
    let slug = slugify(storeName);
    const slugTaken = await prisma.sellerProfile.findUnique({ where: { slug } });
    if (slugTaken) slug = `${slug}-${Date.now()}`;

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        passwordHash,
        role: "SELLER",
        roleId: sellerRole?.id || null,
        isEmailVerified: true,
        lastLoginAt: new Date(),
        sellerProfile: {
          create: {
            storeName,
            slug,
            description: description || `${storeName} official seller store on AURA.`,
            maxProducts,
            isVerified: true,
            isActive: true,
          },
        },
      },
      include: { sellerProfile: true },
    });

    const { token } = await createUserSession(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      req
    );

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "SELLER_REGISTERED",
      entityType: "SellerProfile",
      entityId: user.sellerProfile?.id,
      details: { storeName, maxProducts },
      ipAddress: ip,
    });

    const res = NextResponse.json(
      {
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          sellerProfile: user.sellerProfile,
        },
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
    console.error("Seller registration error:", error);
    return NextResponse.json({ error: "Seller registration failed." }, { status: 500 });
  }
}
