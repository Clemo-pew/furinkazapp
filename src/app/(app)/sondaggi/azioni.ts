"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { contesto, contestoStaff } from "@/lib/data/contesto";
import { validaOpzioni } from "@/lib/domain/sondaggi";
import { supabaseServer } from "@/lib/supabase/server";
import { notifica } from "@/lib/notifiche";
import { notificaSondaggio } from "@/lib/domain/notifiche";

export type Esito = { errore?: string } | undefined;

const MANCA = "Mancano i sondaggi nel database: esegui supabase/migrations/0014_sondaggi.sql nel SQL Editor di Supabase.";
const manca = (m: string) => /sondagg/.test(m) && /does not exist|Could not find/i.test(m);

function aggiorna(id?: string) {
  revalidatePath("/sondaggi");
  if (id) revalidatePath(`/sondaggi/${id}`);
  revalidatePath("/", "layout");
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Crea un sondaggio o, se il modulo ha un id, lo modifica (testi, foto, opzioni aggiunte o tolte). */
export async function salvaSondaggio(_: Esito, form: FormData): Promise<Esito> {
  const c = await contestoStaff();
  const id = String(form.get("id") ?? "");
  if (id && !UUID.test(id)) return { errore: "Sondaggio non valido." };
  const domanda = String(form.get("domanda") ?? "").trim();
  const descrizione = String(form.get("descrizione") ?? "").trim() || null;
  const chiude_il = String(form.get("chiude_il") ?? "") || null;
  const scelta_multipla = form.get("scelta_multipla") === "on";
  let opzioni: { id: string | null; testo: string; foto: string | null }[];
  try {
    opzioni = (JSON.parse(String(form.get("opzioni") ?? "[]")) as { id?: unknown; testo?: unknown; foto?: unknown }[]).map((o) => ({
      id: typeof o.id === "string" && UUID.test(o.id) ? o.id : null,
      testo: String(o.testo ?? "").trim(),
      foto: typeof o.foto === "string" && o.foto ? o.foto : null,
    }));
  } catch {
    return { errore: "Opzioni non valide." };
  }
  if (!domanda) return { errore: "Scrivi la domanda." };
  if (domanda.length > 300) return { errore: "La domanda è troppo lunga (max 300 caratteri)." };
  if (chiude_il && !/^\d{4}-\d{2}-\d{2}$/.test(chiude_il)) return { errore: "Data non valida." };
  const errore = validaOpzioni(opzioni, c.dojo.id);
  if (errore) return { errore };
  const piene = opzioni.filter((o) => o.testo);
  const supabase = await supabaseServer();

  if (!id) {
    const { data, error } = await supabase
      .from("sondaggi")
      .insert({ dojo_id: c.dojo.id, domanda, descrizione, chiude_il, scelta_multipla })
      .select("id")
      .single();
    if (error) return { errore: manca(error.message) ? MANCA : error.message };
    const { error: e2 } = await supabase
      .from("opzioni_sondaggio")
      .insert(piene.map((o, i) => ({ sondaggio_id: data.id, dojo_id: c.dojo.id, testo: o.testo, foto: o.foto, ordine: i })));
    if (e2) {
      await supabase.from("sondaggi").delete().eq("id", data.id);
      return { errore: e2.message };
    }
    if (form.get("notifica") === "on")
      await notifica({ dojoId: c.dojo.id, ...notificaSondaggio(data.id, domanda, chiude_il), autoreNome: c.nomeUtente }, { escludi: c.userId });
    aggiorna();
    redirect(`/sondaggi/${data.id}`);
  }

  // --- modifica ---
  const { data: attuali, error: e0 } = await supabase.from("opzioni_sondaggio").select("id, foto").eq("sondaggio_id", id).eq("dojo_id", c.dojo.id);
  if (e0) return { errore: e0.message };
  const esistenti = new Map((attuali ?? []).map((o) => [o.id as string, o.foto as string | null]));
  if (piene.some((o) => o.id && !esistenti.has(o.id))) return { errore: "Un'opzione non appartiene a questo sondaggio: ricarica la pagina." };

  if (!scelta_multipla) {
    // passando a scelta singola, nessuno deve avere già più di un voto
    const { data: voti } = await supabase.from("voti_sondaggio").select("user_id").eq("sondaggio_id", id);
    const conteggio = new Map<string, number>();
    for (const v of (voti ?? []) as { user_id: string }[]) conteggio.set(v.user_id, (conteggio.get(v.user_id) ?? 0) + 1);
    if ([...conteggio.values()].some((n) => n > 1))
      return { errore: "Qualcuno ha già votato più opzioni: non si può passare a scelta singola. Lascia la scelta multipla o crea un nuovo sondaggio." };
  }

  const { error: e1 } = await supabase.from("sondaggi").update({ domanda, descrizione, chiude_il, scelta_multipla }).eq("id", id).eq("dojo_id", c.dojo.id);
  if (e1) return { errore: e1.message };

  const tolte = [...esistenti.keys()].filter((k) => !piene.some((o) => o.id === k));
  if (tolte.length) {
    const { error } = await supabase.from("opzioni_sondaggio").delete().in("id", tolte).eq("sondaggio_id", id);
    if (error) return { errore: error.message };
  }
  for (const [i, o] of piene.entries()) {
    const { error } = o.id
      ? await supabase.from("opzioni_sondaggio").update({ testo: o.testo, foto: o.foto, ordine: i }).eq("id", o.id).eq("sondaggio_id", id)
      : await supabase.from("opzioni_sondaggio").insert({ sondaggio_id: id, dojo_id: c.dojo.id, testo: o.testo, foto: o.foto, ordine: i });
    if (error) return { errore: error.message };
  }

  // foto non più usate (opzioni tolte o foto sostituite/rimosse)
  const usate = new Set(piene.map((o) => o.foto).filter(Boolean));
  const vecchie = [...esistenti.values()].filter((f): f is string => Boolean(f) && !usate.has(f));
  if (vecchie.length) await supabase.storage.from("sondaggi").remove(vecchie);

  aggiorna(id);
  redirect(`/sondaggi/${id}`);
}

/** Registra (o sostituisce) i voti dell'utente. */
export async function vota(sondaggioId: string, opzioni: string[]): Promise<Esito> {
  await contesto();
  if (!opzioni.length) return { errore: "Scegli almeno un'opzione." };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("vota_sondaggio", { p_sondaggio: sondaggioId, p_opzioni: opzioni });
  if (error) return { errore: error.message };
  aggiorna(sondaggioId);
}

export async function cambiaChiusura(id: string, chiuso: boolean) {
  const c = await contestoStaff();
  const supabase = await supabaseServer();
  // riaprendo, una data di chiusura già passata bloccherebbe ancora i voti: la si toglie
  const dati = chiuso ? { chiuso } : { chiuso, chiude_il: null };
  const { error } = await supabase.from("sondaggi").update(dati).eq("id", id).eq("dojo_id", c.dojo.id);
  if (error) throw new Error(error.message);
  aggiorna(id);
}

/** Elimina il sondaggio, i voti e le sue foto. */
export async function eliminaSondaggio(id: string) {
  const c = await contestoStaff();
  const supabase = await supabaseServer();
  const { data: opzioni } = await supabase.from("opzioni_sondaggio").select("foto").eq("sondaggio_id", id).eq("dojo_id", c.dojo.id);
  const { error } = await supabase.from("sondaggi").delete().eq("id", id).eq("dojo_id", c.dojo.id);
  if (error) throw new Error(error.message);
  const foto = (opzioni ?? []).map((o) => o.foto as string | null).filter((f): f is string => Boolean(f));
  if (foto.length) await supabase.storage.from("sondaggi").remove(foto);
  aggiorna();
  redirect("/sondaggi");
}

/** Toglie dallo spazio file le foto caricate e poi scartate nel modulo (solo della cartella del dojo). */
export async function scartaFoto(percorsi: string[]) {
  const c = await contestoStaff();
  const miei = percorsi.filter((p) => p.startsWith(`${c.dojo.id}/`));
  if (!miei.length) return;
  const supabase = await supabaseServer();
  await supabase.storage.from("sondaggi").remove(miei);
}
