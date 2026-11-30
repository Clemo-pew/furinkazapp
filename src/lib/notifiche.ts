import "server-only";
import { after } from "next/server";
import * as webpush from "web-push";
import { adminConfigurato, supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { type Destinatari, type TipoNotifica, testoBreve } from "@/lib/domain/notifiche";

// Chiavi delle notifiche push (VAPID). Su Vercel:
//   VAPID_PUBLIC_KEY   chiave pubblica (la usa anche il browser per iscriversi)
//   VAPID_PRIVATE_KEY  chiave privata, solo sul server
const PUBBLICA = (process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
const PRIVATA = (process.env.VAPID_PRIVATE_KEY ?? "").trim();
const SOGGETTO = (process.env.VAPID_SUBJECT ?? "https://furinkazapp.vercel.app").trim();

export const pushConfigurato = Boolean(PUBBLICA && PRIVATA && adminConfigurato);
export const chiavePubblicaPush = () => PUBBLICA;

export interface NuovaNotifica {
  dojoId: string;
  tipo: TipoNotifica;
  titolo: string;
  testo?: string | null;
  url?: string | null;
  destinatari?: Destinatari;
  autoreNome?: string | null;
}

/**
 * Salva la notifica (la vedono tutti nella pagina Notifiche) e la invia come push ai dispositivi
 * dei destinatari, escluso chi la manda. Va chiamata dopo aver verificato che l'utente è staff:
 * il database rifiuta comunque chi non ne ha il permesso.
 * Con `attendi` aspetta l'invio e dice a quanti dispositivi è arrivata; altrimenti invia
 * dopo aver risposto, così il salvataggio di avvisi, eventi e sondaggi non rallenta.
 */
export async function notifica(
  n: NuovaNotifica,
  { escludi, attendi = false }: { escludi?: string; attendi?: boolean } = {},
): Promise<{ inviati: number; errore?: string }> {
  const riga = {
    dojo_id: n.dojoId,
    tipo: n.tipo,
    titolo: testoBreve(n.titolo, 120),
    testo: n.testo ? testoBreve(n.testo, 500) : null,
    url: n.url ?? null,
    destinatari: n.destinatari ?? "tutti",
    autore_nome: n.autoreNome ?? null,
  };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("notifiche").insert(riga).select("id").single();
  if (error) return { inviati: 0, errore: /notifiche/.test(error.message) && /does not exist|Could not find/i.test(error.message) ? "manca la migrazione 0015" : error.message };
  if (!pushConfigurato) return { inviati: 0 };
  if (!attendi) {
    after(() => inviaPush(riga, data.id as string, escludi).catch((e) => console.error("Invio notifiche non riuscito", e)));
    return { inviati: 0 };
  }
  return { inviati: await inviaPush(riga, data.id as string, escludi) };
}

/** Invia la push a tutti i dispositivi iscritti dei destinatari; toglie quelli non più validi. */
async function inviaPush(
  r: { dojo_id: string; titolo: string; testo: string | null; url: string | null; destinatari: Destinatari },
  id: string,
  escludi?: string,
): Promise<number> {
  const admin = supabaseAdmin();
  const ruoli = r.destinatari === "staff" ? ["admin", "istruttore"] : r.destinatari === "allievi" ? ["atleta", "atleta_plus"] : null;
  let membri = admin.from("membri").select("user_id").eq("dojo_id", r.dojo_id);
  if (ruoli) membri = membri.in("ruolo", ruoli);
  const { data: m } = await membri;
  const utenti = (m ?? []).map((x) => x.user_id as string).filter((u) => u !== escludi);
  if (!utenti.length) return 0;
  const { data: iscrizioni } = await admin
    .from("iscrizioni_push")
    .select("endpoint, p256dh, auth")
    .eq("dojo_id", r.dojo_id)
    .in("user_id", utenti);
  if (!iscrizioni?.length) return 0;

  const payload = JSON.stringify({ id, titolo: r.titolo, testo: testoBreve(r.testo ?? "", 180), url: r.url ?? "/notifiche" });
  const scadute: string[] = [];
  const esiti = await Promise.allSettled(
    iscrizioni.map((s) =>
      webpush
        .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          vapidDetails: { subject: SOGGETTO, publicKey: PUBBLICA, privateKey: PRIVATA },
          TTL: 60 * 60 * 24 * 3, // se il telefono è spento, la consegna resta valida per 3 giorni
          urgency: "normal",
        })
        .catch((e: { statusCode?: number }) => {
          // 404/410: il dispositivo ha disattivato le notifiche o l'app è stata disinstallata
          if (e.statusCode === 404 || e.statusCode === 410) scadute.push(s.endpoint);
          throw e;
        }),
    ),
  );
  if (scadute.length) await admin.from("iscrizioni_push").delete().in("endpoint", scadute);
  return esiti.filter((e) => e.status === "fulfilled").length;
}

/** Numero di dispositivi iscritti nel dojo, per destinatari (per il pannello dell'admin). */
export async function dispositiviIscritti(dojoId: string): Promise<{ persone: number; dispositivi: number } | null> {
  if (!adminConfigurato) return null;
  const { data, error } = await supabaseAdmin().from("iscrizioni_push").select("user_id").eq("dojo_id", dojoId);
  if (error) return null;
  return { persone: new Set(data.map((d) => d.user_id)).size, dispositivi: data.length };
}

/** Notifica di prova ai soli dispositivi dell'utente (non resta nello storico). */
export async function inviaProva(userId: string, dojoId: string): Promise<number> {
  if (!pushConfigurato) return 0;
  const { data } = await supabaseAdmin().from("iscrizioni_push").select("endpoint, p256dh, auth").eq("dojo_id", dojoId).eq("user_id", userId);
  const payload = JSON.stringify({ id: "prova", titolo: "FurinkazApp", testo: "Le notifiche funzionano su questo dispositivo. Osu! 🥋", url: "/notifiche" });
  const esiti = await Promise.allSettled(
    (data ?? []).map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        vapidDetails: { subject: SOGGETTO, publicKey: PUBBLICA, privateKey: PRIVATA },
        TTL: 600,
      }),
    ),
  );
  return esiti.filter((e) => e.status === "fulfilled").length;
}
