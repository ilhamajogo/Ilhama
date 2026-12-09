begin;
create table if not exists public.players (
 id uuid primary key default gen_random_uuid(), token_hash text not null unique check(length(token_hash)=64),
 name text not null check(char_length(name) between 1 and 40),
 x integer not null default 20 check(x between 0 and 39), y integer not null default 34 check(y between 0 and 39),
 level integer not null default 1 check(level between 1 and 20), xp integer not null default 0 check(xp>=0),
 hp integer not null default 100 check(hp between 0 and 100), hunger integer not null default 100 check(hunger between 0 and 100),
 skills jsonb not null default '{"melee":0,"aim":0,"mining":0,"gathering":0,"smithing":0,"building":0,"taming":0}',
 pk_until timestamptz, stance text not null default 'peaceful' check(stance in ('peaceful','criminal')), updated_at timestamptz not null default now()
);
create table if not exists public.inventory (
 player_id uuid not null references public.players(id) on delete cascade, item_id text not null,
 quantity integer not null check(quantity between 1 and 999), slot_type text not null default 'bag' check(slot_type in ('bag','equipment')),
 primary key(player_id,item_id,slot_type)
);
create table if not exists public.world_buildings (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.players(id) on delete cascade,
 x integer not null check(x between 0 and 39), y integer not null check(y between 0 and 39),
 kind text not null check(kind in ('campfire','shelter','wall','door','chest')), material text not null default 'straw' check(material in ('straw','wood','stone','iron')),
 hp integer not null default 100 check(hp>=0), locked boolean not null default false, unique(x,y)
);
create table if not exists public.tamed_pets (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.players(id) on delete cascade,
 species text not null check(species in ('wolf','bear','boar','horse')), name text not null,
 x integer not null check(x between 0 and 39), y integer not null check(y between 0 and 39),
 hp integer not null default 100 check(hp>=0), role text not null default 'companion' check(role in ('companion','mount','worker','guard'))
);
create index if not exists buildings_owner_idx on public.world_buildings(owner_id);
create index if not exists pets_owner_idx on public.tamed_pets(owner_id);
alter table public.players enable row level security;
alter table public.inventory enable row level security;
alter table public.world_buildings enable row level security;
alter table public.tamed_pets enable row level security;
revoke all on public.players, public.inventory, public.world_buildings, public.tamed_pets from public, anon, authenticated;
grant select,insert,update,delete on public.players, public.inventory, public.world_buildings, public.tamed_pets to service_role;
create or replace function public.save_island_player(p jsonb, bag jsonb, buildings jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare pid uuid := (p->>'id')::uuid;
begin
 update public.players set x=(p->>'x')::integer,y=(p->>'y')::integer,level=(p->>'level')::integer,xp=(p->>'xp')::integer,hp=(p->>'hp')::integer,hunger=(p->>'hunger')::integer,skills=p->'skills',updated_at=now() where id=pid;
 if not found then raise exception 'Player not found'; end if;
 delete from public.inventory where player_id=pid and slot_type='bag';
 insert into public.inventory(player_id,item_id,quantity) select pid,key,value::integer from jsonb_each_text(bag) where value::integer>0;
 if p ? 'gear' then
  if jsonb_typeof(p->'gear') <> 'object' or exists(select 1 from jsonb_each_text(p->'gear') as e(slot,item) where (slot,item) not in (('shirt','cloth_shirt'),('pants','cloth_pants'),('boots','cloth_boots'),('gloves','cloth_gloves'),('head','cloth_head'),('back','cloth_bag'))) then raise exception 'Invalid clothing slots'; end if;
  delete from public.inventory where player_id=pid and slot_type='equipment' and item_id in ('cloth_shirt','cloth_pants','cloth_boots','cloth_gloves','cloth_head','cloth_bag');
  insert into public.inventory(player_id,item_id,quantity,slot_type) select pid,value,1,'equipment' from jsonb_each_text(p->'gear');
 end if;
 insert into public.world_buildings(id,owner_id,x,y,kind,material,hp,locked)
 select b.id,pid,b.x,b.y,b.kind,b.material,b.hp,b.locked from jsonb_to_recordset(buildings) as b(id uuid,x integer,y integer,kind text,material text,hp integer,locked boolean)
 on conflict(id) do update set hp=excluded.hp,locked=excluded.locked where public.world_buildings.owner_id=pid;
end; $$;
revoke all on function public.save_island_player(jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.save_island_player(jsonb,jsonb,jsonb) to service_role;
commit;
