alter table public.players add column if not exists account_id uuid references auth.users(id) on delete cascade;
create unique index if not exists players_account_id_unique on public.players(account_id);
