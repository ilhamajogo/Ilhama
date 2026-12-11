-- Align database appearance validation with server/appearance.js.
begin;
alter table public.players drop constraint if exists players_appearance_valid;
alter table public.players add constraint players_appearance_valid check (jsonb_typeof(appearance)='object' and appearance ?& array['body','skin','hairColor','hairStyle'] and (appearance - array['body','skin','hairColor','hairStyle'])='{}'::jsonb and appearance->>'body' in ('male','female') and appearance->>'skin' in ('original','light','warm','medium','brown','deep') and appearance->>'hairColor' in ('original','black','brown','blond','red','gray') and appearance->>'hairStyle' in ('original','very_short','short','medium','spiky','long','bald') and jsonb_typeof(appearance->'body')='string' and jsonb_typeof(appearance->'skin')='string' and jsonb_typeof(appearance->'hairColor')='string' and jsonb_typeof(appearance->'hairStyle')='string');
commit;
