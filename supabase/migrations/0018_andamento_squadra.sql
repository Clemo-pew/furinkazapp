-- =====================================================================
-- FurinkazApp · 0018 andamento visibile a tutta la squadra
-- Esegui questo file una volta nel SQL Editor di Supabase, dopo 0017.
--
-- Come mio_andamento, ma per qualsiasi atleta del dojo: ogni membro può vedere l'andamento
-- degli altri. Restano esclusi i voti: solo lo scarto di ogni voce dalla media personale
-- di quell'atleta, quindi si vede chi migliora ma non chi è più bravo.
-- =====================================================================

create or replace function public.andamento_atleta(p_dojo uuid, p_atleta uuid)
returns table (mese date, voce text, scarto numeric)
language sql stable security definer set search_path = public as $$
  with mie as (
    select v.mese, e.key as voce, (e.value #>> '{}')::numeric as valore
    from public.valutazioni v
    cross join lateral jsonb_each(v.valori) e
    where public.is_membro(p_dojo)
      and v.dojo_id = p_dojo
      and v.atleta_id = p_atleta
      and jsonb_typeof(e.value) = 'number'
      and v.mese >= (date_trunc('month', now() at time zone 'Europe/Rome') - interval '23 months')::date
  ), media as (
    select avg(valore) as m from mie
  )
  select mie.mese, mie.voce, round(mie.valore - media.m, 2)
  from mie, media
  order by 1, 2
$$;

revoke all on function public.andamento_atleta(uuid, uuid) from public, anon;
grant execute on function public.andamento_atleta(uuid, uuid) to authenticated;
