import { NextRequest, NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase";
import {
  OAUTH_STATE_COOKIE,
  exchangeCodeForToken,
  getLongLivedToken,
  findInstagramBusinessAccount,
  getIgProfile,
} from "@/lib/instagram-graph";

export async function GET(req: NextRequest) {
  if (!isLoggedIn()) return NextResponse.redirect(new URL("/login", req.url));

  const url = req.nextUrl;
  const error = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (error) {
    return NextResponse.redirect(new URL(`/dashboard?ig_error=${encodeURIComponent(error)}`, req.url));
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/dashboard?ig_error=Invalid+OAuth+state", req.url));
  }

  const appId = process.env.META_APP_ID!;
  const appSecret = process.env.META_APP_SECRET!;
  const redirectUri = new URL("/api/instagram/callback", req.url).toString();

  try {
    const shortToken = await exchangeCodeForToken(appId, appSecret, redirectUri, code);
    const { token: longToken, expiresIn } = await getLongLivedToken(appId, appSecret, shortToken);

    const account = await findInstagramBusinessAccount(longToken);
    if (!account) {
      return NextResponse.redirect(
        new URL(
          "/dashboard?ig_error=No+Instagram+Business+account+found+on+any+of+your+Pages",
          req.url
        )
      );
    }

    const profile = await getIgProfile(account.igUserId, account.pageAccessToken);

    const supabase = createServerSupabaseClient();
    await supabase.from("ig_connection").upsert({
      id: 1,
      ig_user_id: account.igUserId,
      ig_username: profile.username,
      access_token: account.pageAccessToken,
      token_expires_at: expiresIn ? new Date(Date.now() + expiresIn * 1000).toISOString() : null,
      connected_at: new Date().toISOString(),
    });

    const res = NextResponse.redirect(new URL("/dashboard?ig_connected=1", req.url));
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Connection failed";
    return NextResponse.redirect(new URL(`/dashboard?ig_error=${encodeURIComponent(msg)}`, req.url));
  }
}
