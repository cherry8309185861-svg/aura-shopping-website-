import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { getClientIp, getJwtSecret, hashToken } from "./security";

export const AUTH_COOKIE_NAME = "aura_admin_token";
export const USER_COOKIE_NAME = "aura_user_token";

export interface AdminPayload {
  username: string;
  role: string;
  name: string;
  userId?: string;
}

export interface UserSessionPayload {
  sessionId: string;
  userId: string;
  email: string;
  role: string;
  name: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  permissions: string[];
  sessionId: string;
}

const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  CUSTOMER: ["orders:read_own", "wishlist:manage", "reviews:create", "support:create"],
  SELLER: ["seller:products", "seller:orders", "orders:read_own", "support:create"],
  SUPPORT_AGENT: ["orders:read", "support:manage", "reviews:moderate", "deliveries:read"],
  CATALOG_MANAGER: ["products:write", "categories:write", "inventory:write", "banners:write"],
  ADMIN: [
    "products:write",
    "categories:write",
    "inventory:write",
    "orders:manage",
    "payments:read",
    "refunds:process",
    "deliveries:manage",
    "coupons:manage",
    "customers:manage",
    "reviews:moderate",
    "support:manage",
    "banners:write",
    "settings:write",
    "analytics:read",
    "audit:read",
  ],
  SUPER_ADMIN: ["*"],
};

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function comparePassword(plain: string, hashed: string): Promise<boolean> {
  return bcrypt.compare(plain, hashed);
}

export function signToken(payload: AdminPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

export function verifyToken(token: string): AdminPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as AdminPayload;
  } catch {
    return null;
  }
}

export function signUserToken(payload: UserSessionPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

export function verifyUserToken(token: string): UserSessionPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as UserSessionPayload;
  } catch {
    return null;
  }
}

/**
 * Legacy-compatible admin session reader.
 * Accepts either the existing `aura_admin_token` cookie OR a verified `User` session with an admin/staff role.
 */
export async function getAdminSession(): Promise<AdminPayload | null> {
  const cookieStore = cookies();
  const adminToken = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (adminToken) {
    const parsed = verifyToken(adminToken);
    if (parsed) return parsed;
  }

  const user = await getCurrentUser();
  if (user && ["ADMIN", "SUPER_ADMIN", "CATALOG_MANAGER", "SUPPORT_AGENT"].includes(user.role)) {
    return {
      username: user.email,
      role: user.role,
      name: user.name,
      userId: user.id,
    };
  }
  return null;
}

export async function createUserSession(
  user: { id: string; email: string; role: string; name: string },
  req?: NextRequest
): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const rawSeed = `${user.id}:${Date.now()}:${Math.random()}`;
  const tokenHash = hashToken(rawSeed);

  const session = await prisma.userSession.create({
    data: {
      userId: user.id,
      tokenHash,
      userAgent: req?.headers.get("user-agent") || null,
      ipAddress: req ? getClientIp(req) : null,
      expiresAt,
    },
  });

  const token = signUserToken({
    sessionId: session.id,
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });

  return { token, expiresAt };
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(USER_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = verifyUserToken(token);
    if (!payload?.sessionId || !payload?.userId) return null;

    const session = await prisma.userSession.findUnique({
      where: { id: payload.sessionId },
      include: {
        user: {
          include: {
            roleRef: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      return null;
    }

    if (!session.user || !session.user.isActive) {
      return null;
    }

    const dbPerms =
      session.user.roleRef?.permissions.map((rp) => rp.permission.code) || [];
    const defaultPerms = ROLE_DEFAULT_PERMISSIONS[session.user.role] || [];
    const permissions = Array.from(new Set([...defaultPerms, ...dbPerms]));

    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      phone: session.user.phone,
      role: session.user.role,
      isEmailVerified: session.user.isEmailVerified,
      mfaEnabled: session.user.mfaEnabled,
      permissions,
      sessionId: session.id,
    };
  } catch {
    return null;
  }
}

export async function revokeUserSession(sessionId: string): Promise<void> {
  try {
    await prisma.userSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  } catch {
    // Ignore if session already removed
  }
}

export function hasPermission(
  user: Pick<AuthenticatedUser, "role" | "permissions"> | AdminPayload | null,
  permission: string
): boolean {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") return true;
  if ("permissions" in user) {
    return user.permissions.includes("*") || user.permissions.includes(permission);
  }
  return false;
}

export async function requireAdminPermission(permission: string): Promise<AdminPayload | null> {
  const user = await getCurrentUser();
  if (user && hasPermission(user, permission)) {
    return {
      username: user.email,
      role: user.role,
      name: user.name,
      userId: user.id,
    };
  }
  const legacyAdmin = await getAdminSession();
  if (legacyAdmin && hasPermission(legacyAdmin, permission)) {
    return legacyAdmin;
  }
  return null;
}
