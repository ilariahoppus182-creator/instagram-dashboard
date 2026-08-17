-- Run this in your Supabase project's SQL Editor to set up the database.
-- Everything here is private data accessed only via the service role key
-- from server-side API routes — RLS is enabled with no public policies.

create table if not exists snapshots (
  id               uuid        default gen_random_uuid() primary key,
  label            text,
  follower_count   integer     not null default 0,
  following_count  integer     not null default 0,
  followers        jsonb       not null default '[]'::jsonb,
  following        jsonb       not null default '[]'::jsonb,
  created_at       timestamptz default now()
);
create index if not exists snapshots_created_idx on snapshots(created_at desc);
alter table snapshots enable row level security;

-- Single-row table holding the connected Instagram Business account's Graph API token
create table if not exists ig_connection (
  id                integer     primary key default 1,
  ig_user_id        text        not null,
  ig_username       text,
  access_token      text        not null,
  token_expires_at  timestamptz,
  connected_at      timestamptz default now(),
  constraint ig_connection_singleton check (id = 1)
);
alter table ig_connection enable row level security;

create table if not exists posts (
  id                  text        primary key, -- Instagram media id
  caption             text,
  media_type          text        not null,
  media_product_type  text,
  media_url           text,
  thumbnail_url       text,
  permalink           text,
  posted_at           timestamptz not null,
  like_count          integer     not null default 0,
  comments_count      integer     not null default 0,
  reach               integer,
  saved               integer,
  video_views         integer,
  fetched_at          timestamptz default now()
);
create index if not exists posts_posted_idx on posts(posted_at desc);
alter table posts enable row level security;
