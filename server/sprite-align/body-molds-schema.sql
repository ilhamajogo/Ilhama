create table if not exists public.ilhama_body_molds (
 frame_key text not null check (length(frame_key)<=120),
 source_sha text not null check (source_sha ~ '^[0-9a-f]{64}$'),
 width integer not null check (width between 1 and 2048),
 height integer not null check (height between 1 and 2048),
 mold jsonb not null check (jsonb_typeof(mold)='object'),
 descriptor jsonb not null check (jsonb_typeof(descriptor)='object'),
 updated_at timestamptz not null default now(),
 primary key (frame_key,source_sha)
);
alter table public.ilhama_body_molds enable row level security;
revoke all on table public.ilhama_body_molds from public,anon,authenticated;
grant select,insert,update on table public.ilhama_body_molds to service_role;
