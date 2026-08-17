// Thin wrapper around Meta's Graph API for an Instagram Business/Creator account
// connected to a Facebook Page. See SETUP.md for how to create the Meta app and
// connect the account — no scraping or unofficial endpoints are used anywhere here.

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export const OAUTH_STATE_COOKIE = "ig_oauth_state";

export class GraphApiError extends Error {}

async function graphGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${GRAPH_BASE}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const res = await fetch(url.toString());
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new GraphApiError(data?.error?.message || `Graph API request failed (${res.status})`);
  }
  return data as T;
}

export function getOAuthDialogUrl(appId: string, redirectUri: string, state: string): string {
  const url = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set(
    "scope",
    ["instagram_basic", "pages_show_list", "pages_read_engagement", "instagram_manage_insights"].join(",")
  );
  url.searchParams.set("response_type", "code");
  return url.toString();
}

interface TokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
}

export async function exchangeCodeForToken(
  appId: string,
  appSecret: string,
  redirectUri: string,
  code: string
): Promise<string> {
  const data = await graphGet<TokenResponse>("/oauth/access_token", {
    client_id: appId,
    client_secret: appSecret,
    redirect_uri: redirectUri,
    code,
  });
  return data.access_token;
}

// Short-lived user tokens expire in ~1-2h; exchange for a long-lived one (~60 days).
export async function getLongLivedToken(appId: string, appSecret: string, shortToken: string): Promise<{ token: string; expiresIn: number | null }> {
  const data = await graphGet<TokenResponse>("/oauth/access_token", {
    grant_type: "fb_exchange_token",
    client_id: appId,
    client_secret: appSecret,
    fb_exchange_token: shortToken,
  });
  return { token: data.access_token, expiresIn: data.expires_in ?? null };
}

interface Page {
  id: string;
  name: string;
  access_token: string;
  instagram_business_account?: { id: string };
}

export async function findInstagramBusinessAccount(
  userToken: string
): Promise<{ igUserId: string; pageAccessToken: string; pageName: string } | null> {
  const data = await graphGet<{ data: Page[] }>("/me/accounts", {
    access_token: userToken,
    fields: "id,name,access_token,instagram_business_account",
  });

  for (const page of data.data ?? []) {
    if (page.instagram_business_account?.id) {
      return {
        igUserId: page.instagram_business_account.id,
        pageAccessToken: page.access_token,
        pageName: page.name,
      };
    }
  }
  return null;
}

export async function getIgProfile(igUserId: string, token: string): Promise<{ username: string; followers_count: number; media_count: number }> {
  return graphGet(`/${igUserId}`, {
    access_token: token,
    fields: "username,followers_count,media_count",
  });
}

export interface IgMedia {
  id: string;
  caption?: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_product_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp: string;
  like_count?: number;
  comments_count?: number;
}

export async function listMedia(igUserId: string, token: string, limit = 50): Promise<IgMedia[]> {
  const data = await graphGet<{ data: IgMedia[] }>(`/${igUserId}/media`, {
    access_token: token,
    fields:
      "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count",
    limit: String(limit),
  });
  return data.data ?? [];
}

export interface IgInsights {
  reach: number | null;
  saved: number | null;
  video_views: number | null;
}

// Metric availability varies by media/product type and API version, and can 403 for
// posts made before the account went Business. We degrade gracefully to like/comment
// counts (already on the media object) when insights aren't available.
export async function getMediaInsights(mediaId: string, mediaProductType: string | undefined, token: string): Promise<IgInsights> {
  const isReel = mediaProductType === "REELS";
  const metrics = isReel ? "reach,saved,plays" : "reach,saved";

  try {
    const data = await graphGet<{ data: { name: string; values: { value: number }[] }[] }>(
      `/${mediaId}/insights`,
      { access_token: token, metric: metrics }
    );
    const byName: Record<string, number> = {};
    for (const m of data.data ?? []) {
      byName[m.name] = m.values?.[0]?.value ?? 0;
    }
    return {
      reach: byName.reach ?? null,
      saved: byName.saved ?? null,
      video_views: byName.plays ?? null,
    };
  } catch {
    return { reach: null, saved: null, video_views: null };
  }
}
