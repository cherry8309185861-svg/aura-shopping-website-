import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { buildTotpUri, generateTotpSecret, getClientIp, verifySameOrigin, verifyTotpToken } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const action = body.action;

  if (action === "setup") {
    const secret = generateTotpSecret();
    await prisma.user.update({
      where: { id: user.id },
      data: { mfaSecret: secret, mfaEnabled: false },
    });
    return NextResponse.json({
      secret,
      otpauthUri: buildTotpUri(user.email, secret),
    });
  }

  if (action === "enable") {
    const code = typeof body.code === "string" ? body.code : "";
    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser?.mfaSecret || !verifyTotpToken(dbUser.mfaSecret, code)) {
      return NextResponse.json({ error: "Invalid 6-digit authenticator code." }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: true },
    });
    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "MFA_ENABLED",
      entityType: "User",
      entityId: user.id,
      ipAddress: getClientIp(req),
    });
    return NextResponse.json({ success: true, mfaEnabled: true });
  }

  if (action === "disable") {
    await prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: false, mfaSecret: null },
    });
    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "MFA_DISABLED",
      entityType: "User",
      entityId: user.id,
      ipAddress: getClientIp(req),
    });
    return NextResponse.json({ success: true, mfaEnabled: false });
  }

  return NextResponse.json({ error: "Unsupported MFA action." }, { status: 400 });
}
