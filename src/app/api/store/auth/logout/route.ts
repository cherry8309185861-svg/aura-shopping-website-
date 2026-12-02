import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, revokeUserSession, USER_COOKIE_NAME } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (user?.sessionId) {
    await revokeUserSession(user.sessionId);
  }
  const res = NextResponse.json({ success: true });
  res.cookies.set(USER_COOKIE_NAME, "", { maxAge: 0, path: "/" });
  return res;
}
