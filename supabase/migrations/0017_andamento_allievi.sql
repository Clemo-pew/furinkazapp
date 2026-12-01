-- =====================================================================
-- FurinkazApp · 0017 andamento delle valutazioni per gli allievi
-- Esegui questo file una volta nel SQL Editor di Supabase, dopo 0016.
--
-- Gli allievi non leggono la tabella valutazioni (niente voti). Questa funzione restituisce
-- solo l'andamento del proprio atleta, come scarto dalla propria media personale:
-- dice "sopra/sotto il tuo solito" ma non il livello, quindi non permette confronti con altri.
-- =====================================================================

create or replace function public.mio_andamento(p_dojo uuid)
returns table (mese date, voce text, scarto numeric)
language sql stable security definer set search_path = public as $$
  with mie as (
    select v.mese, e.key as voce, (e.value #>> '{}')::numeric as valore
    from public.valutazioni v
    cross join lateral jsonb_each(v.valori) e
    where v.dojo_id = p_dojo
      and v.atleta_id = public.mio_atleta(p_dojo)
      and jsonb_typeof(e.value) = 'number'
      and v.mese >= (date_trunc('month', now() at time zone 'Europe/Rome') - interval '23 months')::date
  ), media as (
    select avg(valore) as m from mie
  )
  select mie.mese, mie.voce, round(mie.valore - media.m, 2)
  from mie, media
  order by 1, 2
$$;

revoke all on function public.mio_andamento(uuid) from public, anon;
grant execute on function public.mio_andamento(uuid) to authenticated;
