import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, comparePassword, signToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    const admin = await prisma.adminUser.findUnique({
      where: { username },
    });

    let isValid = false;
    if (admin) {
      isValid = await comparePassword(password, admin.passwordHash);
    } else if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
      if (
        username === process.env.ADMIN_USERNAME &&
        password === process.env.ADMIN_PASSWORD
      ) {
        isValid = true;
      }
    }

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const token = signToken({
      username,
      role: "ADMIN",
      name: admin?.name || "AURA Admin",
    });

    const response = NextResponse.json({
      success: true,
      user: {
        username,
        role: "ADMIN",
        name: admin?.name || "AURA Admin",
      },
    });

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
