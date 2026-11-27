-- Modul „Morgenpost“: tägliche Hauszeitung für Hotelgäste (ein A4-Blatt).
--   * morning_templates: 28 Tagesvorlagen (Tag 1–28, danach wieder von vorn) mit Spruch, Titelbild,
--     Tipp des Tages, Veranstaltungen und Weinempfehlung.
--   * morning_issues: Änderungen für ein bestimmtes Datum (überschreiben die Vorlage nur für diesen Tag).
--   * venues.morning_settings: Titel, Startdatum von Tag 1, Ort für das Wetter (nur Admin änderbar).
--   * Bucket „morgenpost“ für Bilder (Pfad <venue_id>/<datei>), hochladen für alle mit Zugriff auf das Modul.
-- Sichtbarkeit über public.module_allowed() (Standard: Empfang, Admin immer).

create or replace function public.module_allowed(v uuid, m text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role(v) = 'admin', false) or exists (
    select 1 from public.venues x where x.id = v and m = any(x.modules)
      and coalesce(x.module_roles -> m, case m when 'bestellliste' then '["kueche"]'::jsonb
                                               when 'pass' then '["service", "kueche"]'::jsonb
                                               when 'garage' then '["empfang"]'::jsonb
                                               when 'massage' then '["empfang"]'::jsonb
                                               when 'fahrrad' then '["empfang"]'::jsonb
                                               when 'faelligkeiten' then '["empfang"]'::jsonb
                                               when 'morgenpost' then '["empfang"]'::jsonb
                                               else '[]'::jsonb end) ? public.my_role(v))
$$;
revoke all on function public.module_allowed(uuid, text) from public;
grant execute on function public.module_allowed(uuid, text) to authenticated;

alter table public.venues add column if not exists morning_settings jsonb not null default '{}';

create table if not exists public.morning_templates (
  id          uuid primary key default gen_random_uuid(),
  venue_id    uuid not null references public.venues(id) on delete cascade,
  day         integer not null check (day between 1 and 28),
  content     jsonb not null default '{}',   -- Spruch, Titelbild, Tipp, Veranstaltungen, Wein
  updated_at  timestamptz not null default now(),
  unique (venue_id, day)
);

create table if not exists public.morning_issues (
  id          uuid primary key default gen_random_uuid(),
  venue_id    uuid not null references public.venues(id) on delete cascade,
  date        date not null,
  content     jsonb not null default '{}',   -- nur die für diesen Tag geänderten Felder
  updated_at  timestamptz not null default now(),
  unique (venue_id, date)
);
create index if not exists morning_issues_venue_idx on public.morning_issues (venue_id, date);

alter table public.morning_templates enable row level security;
alter table public.morning_issues enable row level security;
drop policy if exists morning_templates_all on public.morning_templates;
create policy morning_templates_all on public.morning_templates for all to authenticated
  using (public.module_allowed(venue_id, 'morgenpost')) with check (public.module_allowed(venue_id, 'morgenpost'));
drop policy if exists morning_issues_all on public.morning_issues;
create policy morning_issues_all on public.morning_issues for all to authenticated
  using (public.module_allowed(venue_id, 'morgenpost')) with check (public.module_allowed(venue_id, 'morgenpost'));

do $$
declare t text;
begin
  foreach t in array array['morning_templates', 'morning_issues'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

grant select, insert, update, delete on public.morning_templates, public.morning_issues to authenticated;
revoke all on public.morning_templates, public.morning_issues from anon;

-- Bilder: Bucket „morgenpost“ (öffentlich lesbar für den Druck), schreiben nur mit Zugriff auf das Modul
create or replace function public.is_morning_path(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return public.module_allowed(split_part(p_name, '/', 1)::uuid, 'morgenpost');
exception when others then
  return false;
end $$;
revoke all on function public.is_morning_path(text) from public, anon;
grant execute on function public.is_morning_path(text) to authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public) values ('morgenpost', 'morgenpost', true) on conflict (id) do nothing;
    execute 'drop policy if exists morgenpost_insert on storage.objects';
    execute 'create policy morgenpost_insert on storage.objects for insert to authenticated with check (bucket_id = ''morgenpost'' and public.is_morning_path(name))';
    execute 'drop policy if exists morgenpost_update on storage.objects';
    execute 'create policy morgenpost_update on storage.objects for update to authenticated using (bucket_id = ''morgenpost'' and public.is_morning_path(name))';
    execute 'drop policy if exists morgenpost_delete on storage.objects';
    execute 'create policy morgenpost_delete on storage.objects for delete to authenticated using (bucket_id = ''morgenpost'' and public.is_morning_path(name))';
  end if;
end $$;
