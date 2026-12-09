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
