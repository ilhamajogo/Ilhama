-- Applied to the existing database; no map or art records are overwritten.
begin;
alter table public.ilhama_map_revisions drop constraint ilhama_map_revisions_snapshot_check, add constraint ilhama_map_revisions_snapshot_check check (jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=case when sector='06/23' and jsonb_typeof(snapshot->'sectors')='array' then 8000000 else 500000 end);
alter table public.ilhama_art_assets drop constraint ilhama_art_assets_id_check, add constraint ilhama_art_assets_id_check check (id in ('crab-hq-v1','nature-v2-tree','nature-v2-palm','nature-v2-rock','nature-v2-stone','mountain-modules-v1'));
alter table public.ilhama_art_assets drop constraint ilhama_art_assets_data_url_check, add constraint ilhama_art_assets_data_url_check check (case when id='mountain-modules-v1' then length(data_url)=2947310 and left(data_url,22)='data:image/png;base64,' else length(data_url)<=1500000 and left(data_url,23)='data:image/webp;base64,' end);
commit;
