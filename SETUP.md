# Instagram Dashboard — Setup Guide

A private, password-gated dashboard for **@ilaria.ottonello** that tracks:

- Who unfollowed you (and who's new) between snapshots you upload
- Mutuals — who you follow that doesn't follow back, and who follows you that you don't follow back
- Post performance (likes, comments, reach) via Instagram's official Graph API
- Best times to post, based on your own engagement history
- Posting tips + a weekly reminder (sent as a Claude message, not part of this app)

Nothing here scrapes Instagram or uses unofficial APIs — follower data comes from
Instagram's own data export, and post performance comes from the official Graph API.

---

## Step 1 — Create a Supabase project (free)

1. Go to [supabase.com](https://supabase.com) → **New project**
2. Once created, go to **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY`
3. Go to **SQL Editor** and paste the contents of `supabase/schema.sql` → Run

## Step 2 — Pick a login password

Set `ADMIN_PASSWORD` (whatever you want to log into the dashboard with) and
`ADMIN_SECRET` (a random 32+ character string, just used to sign the session
cookie — you'll never type this one in).

## Step 3 — Deploy to Vercel (free)

1. Push this project to GitHub (already done if you're reading this from the repo)
2. Go to [vercel.com](https://vercel.com) → Import the repo
3. Add env vars from `.env.local.example` (Supabase + `ADMIN_PASSWORD` + `ADMIN_SECRET` —
   `META_APP_ID`/`META_APP_SECRET` can be added after Step 4)
4. Deploy → note the URL Vercel gives you, e.g. `instagram-dashboard-abc.vercel.app`

You can log in and use the follower/unfollower/mutuals tracker right away —
nothing below is required for that part.

---

## Step 4 — Connect Instagram for post performance (optional)

This part uses Instagram's official **Graph API**, which only works for a
**Business or Creator** Instagram account linked to a Facebook Page. It's a
one-time, ~15 minute setup.

### 4a. Make your Instagram a Professional account

1. In the Instagram app: **Settings → Account type and tools → Switch to professional account**
2. Choose **Creator** or **Business**
3. When prompted, connect (or create) a **Facebook Page** for it — this can be
   a brand-new, empty Page just for this purpose

### 4b. Create a Meta developer app

1. Go to [developers.facebook.com](https://developers.facebook.com) → **My Apps → Create App**
2. Choose type **Business**, give it any name (e.g. "Ilaria Instagram Dashboard")
3. In the app dashboard, **Add Product → Facebook Login → Set Up**
4. Under **Facebook Login → Settings**, add to **Valid OAuth Redirect URIs**:
   ```
   https://YOUR-VERCEL-DOMAIN/api/instagram/callback
   ```
   (use your real deployed domain; add more than one line if you use both a
   `vercel.app` URL and a custom domain)
5. Under **App Settings → Basic**, copy the **App ID** and **App Secret** →
   set as `META_APP_ID` and `META_APP_SECRET` in Vercel's env vars, then redeploy
6. Under **App Roles → Roles**, make sure the Facebook account you'll log in
   with (the one that manages the Page from step 4a) is listed as an **Admin**
   or **Developer** of the app — this lets you use the integration without
   needing Meta's App Review, since it's just for your own account

### 4c. Connect it

1. Open the dashboard → **Post performance** → **Connect Instagram**
2. Log in with the Facebook account tied to your Page, approve the permissions
3. You'll be redirected back, connected. Click **Sync posts** to pull in your
   recent posts and their stats — do this every so often to keep it current
   (there's no automatic background sync)

If insights (reach/saves) are missing for some posts, that's normal — Instagram
only started reporting Business Insights on posts made after the account went
Professional, and metric availability varies by post type.

---

## Local development

```bash
npm install
cp .env.local.example .env.local   # fill in the values
npm run dev
# → http://localhost:3000
```

For local OAuth testing, add `http://localhost:3000/api/instagram/callback` to
the app's Valid OAuth Redirect URIs too.
