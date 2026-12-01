-- =====================================================================
-- FurinkazApp · 0016 notifiche a singoli atleti o a gruppi scelti
-- Esegui questo file una volta nel SQL Editor di Supabase, dopo 0015.
-- =====================================================================

-- nuovo tipo di destinatari: 'persone' (elenco in notifiche_destinatari), solo per i messaggi dell'admin
alter table public.notifiche drop constraint if exists notifiche_destinatari_check;
alter table public.notifiche add constraint notifiche_destinatari_check
  check (destinatari in ('tutti', 'allievi', 'staff', 'persone'));
alter table public.notifiche add constraint notifiche_persone_solo_messaggi
  check (destinatari <> 'persone' or tipo = 'messaggio');
-- nomi dei destinatari scelti, per lo storico dell'admin
alter table public.notifiche add column if not exists destinatari_nomi text check (length(destinatari_nomi) <= 2000);

create table public.notifiche_destinatari (
  notifica_id uuid not null references public.notifiche (id) on delete cascade,
  dojo_id     uuid not null references public.dojos (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  primary key (notifica_id, user_id)
);
create index on public.notifiche_destinatari (user_id);

alter table public.notifiche_destinatari enable row level security;
create policy destinatari_leggi on public.notifiche_destinatari for select
  using (user_id = auth.uid() or public.is_admin(dojo_id));
-- solo l'admin, solo per un messaggio 'persone' del suo dojo e solo verso membri del dojo
create policy destinatari_inserisci on public.notifiche_destinatari for insert
  with check (
    public.is_admin(dojo_id)
    and exists (select 1 from public.notifiche n where n.id = notifica_id and n.dojo_id = notifiche_destinatari.dojo_id and n.destinatari = 'persone')
    and exists (select 1 from public.membri m where m.dojo_id = notifiche_destinatari.dojo_id and m.user_id = notifiche_destinatari.user_id)
  );

-- un messaggio 'persone' lo vede solo chi è nell'elenco (e l'admin)
drop policy if exists notifiche_leggi on public.notifiche;
create policy notifiche_leggi on public.notifiche for select using (
  public.notifica_per_me(dojo_id, destinatari)
  or public.is_admin(dojo_id)
  or (destinatari = 'persone' and exists (
        select 1 from public.notifiche_destinatari d where d.notifica_id = notifiche.id and d.user_id = auth.uid()))
);
