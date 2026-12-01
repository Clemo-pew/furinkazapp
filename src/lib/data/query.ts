import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import type { Allenamento, Atleta, CertificatoMedico, Comunicazione, Evento, Incontro, KataConosciuto, Misura, Notifica, Sondaggio, Valutazione } from "@/lib/domain/tipi";
import type { RisultatoOpzione } from "@/lib/domain/sondaggi";

// Tutte le letture dal database passano da qui: se cambia lo schema,
// si aggiorna un solo file. I permessi (RLS) filtrano già cosa può vedere l'utente.

export async function elencoAtleti(dojoId: string, { archiviati = false } = {}): Promise<Atleta[]> {
  const supabase = await supabaseServer();
  let q = supabase.from("atleti").select("*").eq("dojo_id", dojoId).order("nome");
  if (!archiviati) q = q.eq("archiviato", false);
  const { data, error } = await q;
  if (error) throw error;
  return data as Atleta[];
}

export async function leggiAtleta(id: string): Promise<Atleta | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("atleti").select("*").eq("id", id).maybeSingle();
  return (data as Atleta) ?? null;
}

/** Misure di uno o più atleti, dalla più vecchia alla più recente. */
export async function misureDi(atletaIds: string[]): Promise<Misura[]> {
  if (!atletaIds.length) return [];
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("misure")
    .select("id, atleta_id, mese, valori, note")
    .in("atleta_id", atletaIds)
    .order("mese");
  if (error) throw error;
  return data as Misura[];
}

/**
 * Legge le valutazioni con un filtro. Se la colonna dei kata non esiste ancora
 * (migrazione 0005 non eseguita) rilegge senza, così il resto dell'app funziona.
 */
async function leggiValutazioni(filtro: (q: any) => any): Promise<Valutazione[]> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const supabase = await supabaseServer();
  const prova = async (campi: string) => filtro(supabase.from("valutazioni").select(campi)).order("mese");
  let { data, error } = await prova("id, atleta_id, mese, valori, kata, note");
  if (error && /kata/.test(error.message)) ({ data, error } = await prova("id, atleta_id, mese, valori, note"));
  if (error) throw error;
  return (data as Valutazione[]).map((v) => ({ ...v, kata: v.kata ?? {} }));
}

/** Valutazioni tecniche di uno o più atleti, dalla più vecchia alla più recente. */
export async function valutazioniDi(atletaIds: string[]): Promise<Valutazione[]> {
  if (!atletaIds.length) return [];
  return leggiValutazioni((q) => q.in("atleta_id", atletaIds));
}

/** Incontri del dojo con i punti, dal più recente. Se indicato, solo quelli di un atleta. */
export async function elencoIncontri(dojoId: string, atletaId?: string): Promise<Incontro[]> {
  const supabase = await supabaseServer();
  let q = supabase
    .from("incontri")
    .select("id, data, tipo, aka_atleta_id, aka_nome, ao_atleta_id, ao_nome, note, punti(ordine, lato, tecnica, zona, parte, situazione, valore)")
    .eq("dojo_id", dojoId)
    .order("data", { ascending: false })
    .order("created_at", { ascending: false });
  if (atletaId) q = q.or(`aka_atleta_id.eq.${atletaId},ao_atleta_id.eq.${atletaId}`);
  const { data, error } = await q;
  if (error) throw error;
  return (data as Incontro[]).map((i) => ({ ...i, punti: [...(i.punti ?? [])].sort((a, b) => a.ordine - b.ordine) }));
}

/** Tutte le misure del dojo (per le pagine che le leggono insieme agli atleti, in parallelo). */
export async function misureDelDojo(dojoId: string): Promise<Misura[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("misure").select("id, atleta_id, mese, valori, note").eq("dojo_id", dojoId).order("mese");
  if (error) throw error;
  return data as Misura[];
}

/** Tutte le valutazioni del dojo (vedi misureDelDojo). */
export async function valutazioniDelDojo(dojoId: string): Promise<Valutazione[]> {
  return leggiValutazioni((q) => q.eq("dojo_id", dojoId));
}

type RigaAllenamento = Omit<Allenamento, "presenti"> & { presenze: { atleta_id: string }[] | null };
const CAMPI_ALLENAMENTO = "id, data, durata_min, argomenti, titolo, descrizione, presenze(atleta_id)";
const daRiga = (r: RigaAllenamento): Allenamento => {
  const { presenze, ...resto } = r;
  return { ...resto, presenti: (presenze ?? []).map((p) => p.atleta_id) };
};

/** Diario degli allenamenti del dojo, dal più recente. */
export async function elencoAllenamenti(dojoId: string): Promise<Allenamento[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("allenamenti")
    .select(CAMPI_ALLENAMENTO)
    .eq("dojo_id", dojoId)
    .order("data", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as unknown as RigaAllenamento[]).map(daRiga);
}

export async function leggiAllenamento(id: string): Promise<(Allenamento & { dojo_id: string }) | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("allenamenti").select(`dojo_id, ${CAMPI_ALLENAMENTO}`).eq("id", id).maybeSingle();
  if (!data) return null;
  const r = data as unknown as RigaAllenamento & { dojo_id: string };
  return { ...daRiga(r), dojo_id: r.dojo_id };
}

/** Kata conosciuti dagli atleti del dojo (o di un solo atleta). Vuoto se la tabella non esiste ancora. */
export async function kataConosciuti(dojoId: string, atletaId?: string): Promise<KataConosciuto[]> {
  const supabase = await supabaseServer();
  let q = supabase.from("kata_conosciuti").select("atleta_id, kata, dal").eq("dojo_id", dojoId);
  if (atletaId) q = q.eq("atleta_id", atletaId);
  const { data, error } = await q;
  if (error) return [];
  return data as KataConosciuto[];
}

/** Video dei kata scelti dal dojo (kata → ID YouTube). Vuoto se la tabella non esiste ancora. */
export async function videoKataDelDojo(dojoId: string): Promise<Record<string, string>> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("kata_video").select("kata, youtube_id").eq("dojo_id", dojoId);
  if (error || !data) return {};
  return Object.fromEntries(data.map((r) => [r.kata as string, r.youtube_id as string]));
}

/**
 * Certificati medici visibili all'utente: tutti per lo staff, solo il proprio per un allievo
 * (lo decidono i permessi del database). Vuoto se la tabella non esiste ancora.
 */
export async function certificatiMedici(dojoId: string, atletaId?: string): Promise<CertificatoMedico[]> {
  const supabase = await supabaseServer();
  let q = supabase.from("certificati_medici").select("atleta_id, tipo, scadenza").eq("dojo_id", dojoId);
  if (atletaId) q = q.eq("atleta_id", atletaId);
  const { data, error } = await q;
  if (error) return [];
  return data as CertificatoMedico[];
}

const CAMPI_EVENTO = "id, titolo, tipo, data_inizio, data_fine, ora, luogo, descrizione, link";

/**
 * Eventi del dojo che toccano l'intervallo [da, a] (date AAAA-MM-GG), in ordine di data.
 * Senza intervallo: tutti. `null` se la tabella non esiste ancora (migrazione 0010).
 */
export async function elencoEventi(dojoId: string, da?: string, a?: string): Promise<Evento[] | null> {
  const supabase = await supabaseServer();
  let q = supabase.from("eventi").select(CAMPI_EVENTO).eq("dojo_id", dojoId);
  if (a) q = q.lte("data_inizio", a);
  if (da) q = q.or(`data_fine.gte.${da},and(data_fine.is.null,data_inizio.gte.${da})`);
  const { data, error } = await q.order("data_inizio").order("ora", { nullsFirst: true });
  if (error) return null;
  return data as Evento[];
}

export async function leggiEvento(id: string): Promise<(Evento & { dojo_id: string }) | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("eventi").select(`dojo_id, ${CAMPI_EVENTO}`).eq("id", id).maybeSingle();
  return (data as (Evento & { dojo_id: string }) | null) ?? null;
}

const CAMPI_COMUNICAZIONE = "id, titolo, testo, in_evidenza, scade_il, autore_nome, created_at";

/** Comunicazioni della bacheca, dalla più recente. `null` se la tabella non esiste ancora (migrazione 0011). */
export async function elencoComunicazioni(dojoId: string): Promise<Comunicazione[] | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("comunicazioni").select(CAMPI_COMUNICAZIONE).eq("dojo_id", dojoId).order("created_at", { ascending: false }).limit(200);
  if (error) return null;
  return data as Comunicazione[];
}

export async function leggiComunicazione(id: string): Promise<(Comunicazione & { dojo_id: string }) | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("comunicazioni").select(`dojo_id, ${CAMPI_COMUNICAZIONE}`).eq("id", id).maybeSingle();
  return (data as (Comunicazione & { dojo_id: string }) | null) ?? null;
}

/**
 * Note dell'allenatore su un atleta (solo staff). Dalla migrazione 0012 stanno in note_atleti;
 * prima di eseguirla si usa ancora il vecchio campo atleti.note (`riserva`).
 */
export async function noteAtleta(atletaId: string, riserva: string | null): Promise<string | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("note_atleti").select("note").eq("atleta_id", atletaId).maybeSingle();
  if (error) return riserva;
  return (data?.note as string | undefined) ?? riserva;
}

const CAMPI_SONDAGGIO = "id, domanda, descrizione, scelta_multipla, chiude_il, chiuso, created_at, opzioni:opzioni_sondaggio(id, testo, foto, ordine)";
const ordinaOpzioni = (s: Sondaggio) => ({ ...s, opzioni: [...(s.opzioni ?? [])].sort((a, b) => a.ordine - b.ordine) });

/**
 * Sondaggi del dojo con le opzioni e gli id di quelli in cui l'utente ha già votato.
 * `null` se le tabelle non esistono ancora (migrazione 0014).
 */
export async function elencoSondaggi(dojoId: string, userId: string): Promise<{ sondaggi: Sondaggio[]; votati: string[] } | null> {
  const supabase = await supabaseServer();
  const [{ data, error }, { data: voti }] = await Promise.all([
    supabase.from("sondaggi").select(CAMPI_SONDAGGIO).eq("dojo_id", dojoId).order("created_at", { ascending: false }).limit(100),
    supabase.from("voti_sondaggio").select("sondaggio_id").eq("dojo_id", dojoId).eq("user_id", userId),
  ]);
  if (error) return null;
  return {
    sondaggi: (data as unknown as Sondaggio[]).map(ordinaOpzioni),
    votati: [...new Set((voti ?? []).map((v) => v.sondaggio_id as string))],
  };
}

export interface DettaglioSondaggio {
  sondaggio: Sondaggio & { dojo_id: string };
  /** Opzioni scelte dall'utente. */
  miei: string[];
  /** Vuoto finché l'utente non vota (tranne per lo staff e a sondaggio chiuso). */
  risultati: RisultatoOpzione[];
  /** Indirizzi temporanei (1 ora) delle foto, per percorso. */
  foto: Record<string, string>;
  /** Solo per lo staff: nomi di chi ha votato ogni opzione. */
  nomi: Record<string, string[]>;
}

export async function leggiSondaggio(id: string, userId: string, staff: boolean): Promise<DettaglioSondaggio | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("sondaggi").select(`dojo_id, ${CAMPI_SONDAGGIO}`).eq("id", id).maybeSingle();
  if (!data) return null;
  const sondaggio = ordinaOpzioni(data as unknown as Sondaggio) as Sondaggio & { dojo_id: string };
  const percorsi = sondaggio.opzioni.map((o) => o.foto).filter((f): f is string => Boolean(f));

  const [{ data: voti }, { data: risultati }, firmate] = await Promise.all([
    supabase.from("voti_sondaggio").select("opzione_id, user_id").eq("sondaggio_id", id),
    supabase.rpc("risultati_sondaggio", { p_sondaggio: id }),
    percorsi.length ? supabase.storage.from("sondaggi").createSignedUrls(percorsi, 3600) : Promise.resolve({ data: [] }),
  ]);
  const tutti = (voti ?? []) as { opzione_id: string; user_id: string }[];
  const foto: Record<string, string> = {};
  for (const f of firmate.data ?? []) if (f.path && f.signedUrl) foto[f.path] = f.signedUrl;

  const nomi: Record<string, string[]> = {};
  if (staff && tutti.length) {
    const ids = [...new Set(tutti.map((v) => v.user_id))];
    const { data: profili } = await supabase.from("profili").select("id, nome").in("id", ids);
    const nome = new Map((profili ?? []).map((p) => [p.id as string, (p.nome as string | null) || "Senza nome"]));
    for (const v of tutti) (nomi[v.opzione_id] ??= []).push(nome.get(v.user_id) ?? "Senza nome");
    for (const k in nomi) nomi[k].sort((a, b) => a.localeCompare(b, "it"));
  }
  return {
    sondaggio,
    miei: tutti.filter((v) => v.user_id === userId).map((v) => v.opzione_id),
    risultati: (risultati ?? []) as RisultatoOpzione[],
    foto,
    nomi,
  };
}

const CAMPI_NOTIFICA = "id, tipo, titolo, testo, url, destinatari, autore_nome, created_by, created_at";

/**
 * Lo staff (l'admin in particolare) può leggere tutte le notifiche: qui si tengono solo quelle
 * rivolte a lui — per tutti, per lo staff, o un messaggio personale in cui è tra i destinatari.
 */
async function filtroStaff(dojoId: string, userId: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("notifiche_destinatari").select("notifica_id").eq("dojo_id", dojoId).eq("user_id", userId).limit(200);
  const miei = (data ?? []).map((d) => d.notifica_id as string);
  return miei.length ? `destinatari.in.(tutti,staff),id.in.(${miei.join(",")})` : "destinatari.in.(tutti,staff)";
}

/**
 * Notifiche rivolte all'utente (le ultime 60) e da quando sono "lette".
 * Lo staff non vede qui i messaggi rivolti ai soli allievi (l'admin li ritrova nel pannello di invio).
 * `null` se le tabelle non esistono ancora (migrazione 0015).
 */
export async function elencoNotifiche(dojoId: string, userId: string, staff: boolean): Promise<{ notifiche: Notifica[]; lettoFino: string | null } | null> {
  const supabase = await supabaseServer();
  let q = supabase.from("notifiche").select(CAMPI_NOTIFICA).eq("dojo_id", dojoId).order("created_at", { ascending: false }).limit(60);
  if (staff) q = q.or(await filtroStaff(dojoId, userId));
  const [{ data, error }, { data: letto }] = await Promise.all([
    q,
    supabase.from("notifiche_lette").select("fino").eq("dojo_id", dojoId).eq("user_id", userId).maybeSingle(),
  ]);
  if (error) return null;
  return { notifiche: data as Notifica[], lettoFino: (letto?.fino as string | undefined) ?? null };
}

/** Quante notifiche non lette (escluse quelle mandate da me), per la campanella. 0 se la migrazione manca. */
export async function contaNonLette(dojoId: string, userId: string, staff: boolean): Promise<number> {
  const supabase = await supabaseServer();
  const { data: letto, error: e0 } = await supabase.from("notifiche_lette").select("fino").eq("dojo_id", dojoId).eq("user_id", userId).maybeSingle();
  if (e0) return 0;
  let q = supabase.from("notifiche").select("id", { count: "exact", head: true }).eq("dojo_id", dojoId).or(`created_by.is.null,created_by.neq.${userId}`);
  if (staff) q = q.or(await filtroStaff(dojoId, userId));
  // chi non ha mai aperto le notifiche: contano solo quelle degli ultimi 14 giorni
  const da = (letto?.fino as string | undefined) ?? new Date(Date.now() - 14 * 864e5).toISOString();
  const { count } = await q.gt("created_at", da);
  return Math.min(count ?? 0, 99);
}

/** Pannello admin: ultimi messaggi personalizzati inviati. */
export async function messaggiInviati(dojoId: string): Promise<Notifica[]> {
  const supabase = await supabaseServer();
  const elenco = (campi: string) =>
    supabase.from("notifiche").select(campi).eq("dojo_id", dojoId).eq("tipo", "messaggio").order("created_at", { ascending: false }).limit(30);
  const { data, error } = await elenco(`${CAMPI_NOTIFICA}, destinatari_nomi`);
  if (!error) return (data ?? []) as unknown as Notifica[];
  const { data: senzaNomi } = await elenco(CAMPI_NOTIFICA); // migrazione 0016 non ancora eseguita
  return (senzaNomi ?? []) as unknown as Notifica[];
}

/** Andamento delle proprie valutazioni (solo scarti dalla media personale, mai i voti). `null` se manca la migrazione 0017. */
export async function mioAndamento(dojoId: string): Promise<import("@/lib/domain/andamento").RigaAndamento[] | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("mio_andamento", { p_dojo: dojoId });
  if (error) return null;
  return (data ?? []) as import("@/lib/domain/andamento").RigaAndamento[];
}

/**
 * Andamento di un atleta del dojo (solo scarti dalla sua media personale, mai i voti), visibile a tutti i membri.
 * Se manca la migrazione 0018 ripiega sul proprio andamento (0017); `null` se non disponibile.
 */
export async function andamentoAtleta(dojoId: string, atletaId: string, mio: boolean): Promise<import("@/lib/domain/andamento").RigaAndamento[] | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("andamento_atleta", { p_dojo: dojoId, p_atleta: atletaId });
  if (!error) return (data ?? []) as import("@/lib/domain/andamento").RigaAndamento[];
  return mio ? mioAndamento(dojoId) : null;
}
