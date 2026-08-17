import { NextRequest, NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { getOAuthDialogUrl, OAUTH_STATE_COOKIE } from "@/lib/instagram-graph";

export async function GET(req: NextRequest) {
  if (!isLoggedIn()) return NextResponse.redirect(new URL("/login", req.url));

  const appId = process.env.META_APP_ID;
  if (!appId) {
    return NextResponse.json(
      { error: "META_APP_ID is not set. See SETUP.md to create a Meta app first." },
      { status: 500 }
    );
  }

  const redirectUri = new URL("/api/instagram/callback", req.url).toString();
  const state = crypto.randomUUID();

  const res = NextResponse.redirect(getOAuthDialogUrl(appId, redirectUri, state));
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 10,
    path: "/",
  });
  return res;
}
