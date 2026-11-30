-- =====================================================================
-- FurinkazApp · 0015 notifiche
-- Esegui questo file una volta nel SQL Editor di Supabase, dopo 0014.
--
-- notifiche          : storico delle notifiche del dojo (avvisi, eventi, sondaggi, messaggi dell'admin)
-- iscrizioni_push    : i dispositivi (telefono, computer) su cui ognuno ha attivato le notifiche
-- notifiche_lette    : fino a quando ognuno ha letto le notifiche (per il numero sulla campanella)
-- =====================================================================

create table public.notifiche (
  id          uuid primary key default gen_random_uuid(),
  dojo_id     uuid not null references public.dojos (id) on delete cascade,
  tipo        text not null check (tipo in ('bacheca', 'evento', 'sondaggio', 'messaggio')),
  titolo      text not null check (length(trim(titolo)) between 1 and 120),
  testo       text check (length(testo) <= 500),
  -- solo pagine dell'app, mai indirizzi esterni
  url         text check (url is null or url ~ '^/[A-Za-z0-9/_?=&%.-]*$'),
  destinatari text not null default 'tutti' check (destinatari in ('tutti', 'allievi', 'staff')),
  autore_nome text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index on public.notifiche (dojo_id, created_at desc);

-- La notifica è rivolta a me?
create or replace function public.notifica_per_me(d uuid, destinatari text) returns boolean
language sql stable security definer set search_path = public as $$
  select case destinatari
    when 'tutti' then public.is_membro(d)
    when 'staff' then public.is_staff(d)
    when 'allievi' then public.is_membro(d) and not public.is_staff(d)
    else false end
$$;

alter table public.notifiche enable row level security;
-- ognuno legge quelle rivolte a lui; l'admin vede anche lo storico completo
create policy notifiche_leggi on public.notifiche for select
  using (public.notifica_per_me(dojo_id, destinatari) or public.is_admin(dojo_id));
-- lo staff crea le notifiche automatiche; i messaggi personalizzati solo l'admin
create policy notifiche_inserisci on public.notifiche for insert
  with check (public.is_staff(dojo_id) and (tipo <> 'messaggio' or public.is_admin(dojo_id)) and created_by = auth.uid());
create policy notifiche_elimina on public.notifiche for delete using (public.is_admin(dojo_id));

create table public.iscrizioni_push (
  endpoint    text primary key check (endpoint ~ '^https://'),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dojo_id     uuid not null references public.dojos (id) on delete cascade,
  p256dh      text not null,
  auth        text not null,
  dispositivo text,
  created_at  timestamptz not null default now()
);
create index on public.iscrizioni_push (dojo_id, user_id);

alter table public.iscrizioni_push enable row level security;
-- ognuno vede ed elimina solo i propri dispositivi (l'invio usa la chiave segreta, sul server)
create policy push_leggi on public.iscrizioni_push for select using (user_id = auth.uid());
create policy push_elimina on public.iscrizioni_push for delete using (user_id = auth.uid());

-- Registra questo dispositivo per l'utente corrente. Se il dispositivo era di un altro account
-- (stesso telefono, utente diverso) passa al nuovo: le notifiche arrivano a chi è collegato ora.
create or replace function public.registra_push(p_dojo uuid, p_endpoint text, p_p256dh text, p_auth text, p_dispositivo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_membro(p_dojo) then raise exception 'Non autorizzato'; end if;
  insert into public.iscrizioni_push (endpoint, user_id, dojo_id, p256dh, auth, dispositivo)
  values (p_endpoint, auth.uid(), p_dojo, p_p256dh, p_auth, left(p_dispositivo, 120))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, dojo_id = excluded.dojo_id, p256dh = excluded.p256dh,
        auth = excluded.auth, dispositivo = excluded.dispositivo, created_at = now();
end $$;
revoke all on function public.registra_push(uuid, text, text, text, text) from public, anon;
grant execute on function public.registra_push(uuid, text, text, text, text) to authenticated;

create table public.notifiche_lette (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dojo_id uuid not null references public.dojos (id) on delete cascade,
  fino    timestamptz not null default now(),
  primary key (user_id, dojo_id)
);
alter table public.notifiche_lette enable row level security;
create policy lette_leggi on public.notifiche_lette for select using (user_id = auth.uid());
create policy lette_inserisci on public.notifiche_lette for insert with check (user_id = auth.uid() and public.is_membro(dojo_id));
create policy lette_modifica on public.notifiche_lette for update using (user_id = auth.uid()) with check (user_id = auth.uid());
