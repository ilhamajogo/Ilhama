create table if not exists public.ilhama_sprite_overrides (
 frame_key text primary key check (length(frame_key) between 8 and 80),
 revision text not null check (revision ~ '^[0-9a-f]{64}$'),
 adjustment jsonb not null,
 image_base64 text not null check (length(image_base64) between 10 and 2000000),
 updated_at timestamptz not null default now()
);
alter table public.ilhama_sprite_overrides enable row level security;
revoke all on public.ilhama_sprite_overrides from public, anon, authenticated;
grant select,insert,update,delete on public.ilhama_sprite_overrides to service_role;
