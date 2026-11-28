-- =====================================================================
-- FurinkazApp · 0014 sondaggi con foto e scelta multipla
-- Esegui questo file una volta nel SQL Editor di Supabase, dopo 0013.
-- =====================================================================

create table public.sondaggi (
  id              uuid primary key default gen_random_uuid(),
  dojo_id         uuid not null references public.dojos (id) on delete cascade,
  domanda         text not null check (length(trim(domanda)) > 0),
  descrizione     text,
  scelta_multipla boolean not null default true,
  -- ultimo giorno in cui si può votare (compreso); null = finché lo staff non lo chiude
  chiude_il       date,
  chiuso          boolean not null default false,
  created_by      uuid default auth.uid(),
  created_at      timestamptz not null default now(),
  unique (id, dojo_id)
);
create index on public.sondaggi (dojo_id, created_at desc);

create table public.opzioni_sondaggio (
  id           uuid primary key default gen_random_uuid(),
  sondaggio_id uuid not null,
  dojo_id      uuid not null,
  testo        text not null check (length(trim(testo)) > 0),
  -- percorso della foto nello spazio "sondaggi": <dojo_id>/<file>
  foto         text check (foto is null or foto ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$'),
  ordine       smallint not null default 0,
  unique (id, sondaggio_id),
  foreign key (sondaggio_id, dojo_id) references public.sondaggi (id, dojo_id) on delete cascade
);
create index on public.opzioni_sondaggio (sondaggio_id, ordine);

create table public.voti_sondaggio (
  sondaggio_id uuid not null,
  opzione_id   uuid not null,
  dojo_id      uuid not null,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (opzione_id, user_id),
  foreign key (opzione_id, sondaggio_id) references public.opzioni_sondaggio (id, sondaggio_id) on delete cascade,
  foreign key (sondaggio_id, dojo_id) references public.sondaggi (id, dojo_id) on delete cascade
);
create index on public.voti_sondaggio (sondaggio_id, user_id);

-- Il sondaggio accetta voti?
create or replace function public.sondaggio_aperto(s uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select not chiuso and (chiude_il is null or chiude_il >= (now() at time zone 'Europe/Rome')::date)
    from public.sondaggi where id = s
  ), false)
$$;

alter table public.sondaggi enable row level security;
alter table public.opzioni_sondaggio enable row level security;
alter table public.voti_sondaggio enable row level security;

-- Sondaggi e opzioni: tutto il dojo legge, lo staff gestisce.
create policy sondaggi_leggi on public.sondaggi for select using (public.is_membro(dojo_id));
create policy sondaggi_inserisci on public.sondaggi for insert with check (public.is_staff(dojo_id));
create policy sondaggi_modifica on public.sondaggi for update using (public.is_staff(dojo_id)) with check (public.is_staff(dojo_id));
create policy sondaggi_elimina on public.sondaggi for delete using (public.is_staff(dojo_id));

create policy opzioni_leggi on public.opzioni_sondaggio for select using (public.is_membro(dojo_id));
create policy opzioni_inserisci on public.opzioni_sondaggio for insert with check (public.is_staff(dojo_id));
create policy opzioni_modifica on public.opzioni_sondaggio for update using (public.is_staff(dojo_id)) with check (public.is_staff(dojo_id));
create policy opzioni_elimina on public.opzioni_sondaggio for delete using (public.is_staff(dojo_id));

-- Voti: ognuno vede e cambia solo i propri (finché il sondaggio è aperto); lo staff vede tutti i voti.
create policy voti_leggi on public.voti_sondaggio for select
  using (user_id = auth.uid() or public.is_staff(dojo_id));
create policy voti_inserisci on public.voti_sondaggio for insert
  with check (user_id = auth.uid() and public.is_membro(dojo_id) and public.sondaggio_aperto(sondaggio_id));
create policy voti_elimina on public.voti_sondaggio for delete
  using (user_id = auth.uid() and public.sondaggio_aperto(sondaggio_id));

-- Vota: sostituisce i propri voti in quel sondaggio con le opzioni scelte.
create or replace function public.vota_sondaggio(p_sondaggio uuid, p_opzioni uuid[]) returns void
language plpgsql security invoker set search_path = public as $$
declare s public.sondaggi;
begin
  select * into s from public.sondaggi where id = p_sondaggio;
  if not found then raise exception 'Sondaggio non trovato'; end if;
  if not public.sondaggio_aperto(p_sondaggio) then raise exception 'Il sondaggio è chiuso'; end if;
  if coalesce(array_length(p_opzioni, 1), 0) = 0 then raise exception 'Scegli almeno un''opzione'; end if;
  if not s.scelta_multipla and array_length(p_opzioni, 1) > 1 then raise exception 'In questo sondaggio si sceglie una sola opzione'; end if;
  if exists (select 1 from unnest(p_opzioni) o
             where not exists (select 1 from public.opzioni_sondaggio x where x.id = o and x.sondaggio_id = p_sondaggio))
    then raise exception 'Opzione non valida'; end if;

  delete from public.voti_sondaggio where sondaggio_id = p_sondaggio and user_id = auth.uid();
  insert into public.voti_sondaggio (sondaggio_id, opzione_id, dojo_id)
    select p_sondaggio, o, s.dojo_id from (select distinct unnest(p_opzioni) as o) t;
end $$;

-- Risultati: voti per opzione e numero di votanti. Li vede lo staff, chi ha già votato e tutti a sondaggio chiuso.
create or replace function public.risultati_sondaggio(p_sondaggio uuid)
returns table (opzione_id uuid, voti integer, votanti integer)
language plpgsql stable security definer set search_path = public as $$
declare d uuid;
begin
  select dojo_id into d from public.sondaggi where id = p_sondaggio;
  if d is null or public.mio_ruolo(d) is null then return; end if;
  if not (public.is_staff(d)
          or not public.sondaggio_aperto(p_sondaggio)
          or exists (select 1 from public.voti_sondaggio v where v.sondaggio_id = p_sondaggio and v.user_id = auth.uid()))
    then return; end if;
  return query
    select o.id,
           (select count(*)::int from public.voti_sondaggio v where v.opzione_id = o.id),
           (select count(distinct v.user_id)::int from public.voti_sondaggio v where v.sondaggio_id = p_sondaggio)
    from public.opzioni_sondaggio o where o.sondaggio_id = p_sondaggio
    order by o.ordine;
end $$;

revoke all on function public.vota_sondaggio(uuid, uuid[]), public.risultati_sondaggio(uuid) from public, anon;
grant execute on function public.vota_sondaggio(uuid, uuid[]), public.risultati_sondaggio(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Foto delle opzioni: spazio privato "sondaggi", cartella = id del dojo.
-- Leggono i membri del dojo, caricano ed eliminano solo lo staff.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sondaggi', 'sondaggi', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.dojo_da_percorso(p text) returns uuid
language sql immutable as $$
  select case when split_part(p, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(p, '/', 1)::uuid end
$$;

create policy sondaggi_foto_leggi on storage.objects for select to authenticated
  using (bucket_id = 'sondaggi' and public.is_membro(public.dojo_da_percorso(name)));
create policy sondaggi_foto_carica on storage.objects for insert to authenticated
  with check (bucket_id = 'sondaggi' and public.is_staff(public.dojo_da_percorso(name)));
create policy sondaggi_foto_elimina on storage.objects for delete to authenticated
  using (bucket_id = 'sondaggi' and public.is_staff(public.dojo_da_percorso(name)));
