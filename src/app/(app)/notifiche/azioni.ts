"use server";
import { revalidatePath } from "next/cache";
import { contesto, contestoAdmin } from "@/lib/data/contesto";
import { accountAtleti, inviaProva, notifica, pushConfigurato } from "@/lib/notifiche";
import { destinatariValidi, elencoNomi, linkValido } from "@/lib/domain/notifiche";
import { supabaseServer } from "@/lib/supabase/server";

export type Esito = { errore?: string; ok?: string } | undefined;

/** Registra questo dispositivo per ricevere le notifiche. */
export async function registraDispositivo(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }, dispositivo: string): Promise<Esito> {
  const c = await contesto();
  if (!sub.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return { errore: "Iscrizione non valida." };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("registra_push", {
    p_dojo: c.dojo.id, p_endpoint: sub.endpoint, p_p256dh: sub.keys.p256dh, p_auth: sub.keys.auth, p_dispositivo: dispositivo,
  });
  if (error) return { errore: /registra_push/.test(error.message) ? "Manca la migrazione 0015_notifiche.sql su Supabase." : error.message };
  return { ok: "Notifiche attive su questo dispositivo." };
}

export async function rimuoviDispositivo(endpoint: string) {
  await contesto();
  const supabase = await supabaseServer();
  await supabase.from("iscrizioni_push").delete().eq("endpoint", endpoint);
}

/** Segna come lette tutte le notifiche fino ad ora (toglie il numero dalla campanella). */
export async function segnaLette() {
  const c = await contesto();
  const supabase = await supabaseServer();
  await supabase.from("notifiche_lette").upsert({ user_id: c.userId, dojo_id: c.dojo.id, fino: new Date().toISOString() });
  revalidatePath("/", "layout");
}

/** Prova: manda una notifica solo ai dispositivi di chi la chiede. */
export async function notificaDiProva(): Promise<Esito> {
  const c = await contesto();
  if (!pushConfigurato) return { errore: "Le notifiche non sono ancora configurate su Vercel (chiavi VAPID)." };
  const n = await inviaProva(c.userId, c.dojo.id);
  return n ? { ok: `Notifica di prova inviata a ${n === 1 ? "1 dispositivo" : `${n} dispositivi`}.` } : { errore: "Nessun dispositivo attivo: attiva prima le notifiche qui sopra." };
}

/** Pannello admin: messaggio personalizzato agli iscritti. */
export async function inviaMessaggio(_: Esito, form: FormData): Promise<Esito> {
  const c = await contestoAdmin();
  const titolo = String(form.get("titolo") ?? "").trim();
  const testo = String(form.get("testo") ?? "").trim();
  const url = String(form.get("url") ?? "");
  const destinatari = String(form.get("destinatari") ?? "tutti");
  if (!titolo) return { errore: "Scrivi il titolo." };
  if (titolo.length > 120) return { errore: "Titolo troppo lungo (max 120 caratteri)." };
  if (testo.length > 500) return { errore: "Messaggio troppo lungo (max 500 caratteri)." };
  if (!linkValido(url)) return { errore: "Pagina non valida." };
  if (!destinatariValidi(destinatari)) return { errore: "Destinatari non validi." };
  let persone: { utenti: string[]; nomi: string[] } | undefined;
  if (destinatari === "persone") {
    const atleti = [...new Set(form.getAll("atleti").map(String))].filter((x) => /^[0-9a-f-]{36}$/i.test(x));
    if (!atleti.length) return { errore: "Scegli almeno un atleta." };
    persone = await accountAtleti(c.dojo.id, atleti);
    if (!persone.utenti.length) return { errore: "Gli atleti scelti non hanno un account: non possono ricevere notifiche." };
  }
  const esito = await notifica(
    {
      dojoId: c.dojo.id, tipo: "messaggio", titolo, testo: testo || null, url: url || null, destinatari, autoreNome: c.nomeUtente,
      utenti: persone?.utenti, nomiDestinatari: persone?.nomi.join(", "),
    },
    { escludi: c.userId, attendi: true },
  );
  if (esito.errore) {
    const migrazione = esito.errore.match(/manca la migrazione (\d+)/)?.[1];
    return { errore: migrazione ? `Manca la migrazione ${migrazione === "0015" ? "0015_notifiche.sql" : "0016_notifiche_persone.sql"} su Supabase.` : esito.errore };
  }
  const a = persone ? ` a ${elencoNomi(persone.nomi)}` : "";
  revalidatePath("/notifiche", "layout");
  return {
    ok: pushConfigurato
      ? `Messaggio inviato${a}: arrivato su ${esito.inviati === 1 ? "1 dispositivo" : `${esito.inviati} dispositivi`}. ${persone ? "Lo trova" + (persone.utenti.length > 1 ? "no" : "") : "Tutti lo trovano"} anche in Notifiche.`
      : `Messaggio salvato in Notifiche${a}. Le notifiche sul telefono partiranno dopo aver messo le chiavi VAPID su Vercel.`,
  };
}
