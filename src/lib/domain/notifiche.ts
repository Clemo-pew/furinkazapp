import { dataIt } from "./date";
import { infoTipo } from "./eventi";

export type TipoNotifica = "bacheca" | "evento" | "sondaggio" | "messaggio";
export type Destinatari = "tutti" | "allievi" | "staff" | "persone";

export const DESTINATARI: { chiave: Destinatari; nome: string }[] = [
  { chiave: "tutti", nome: "Tutti gli iscritti" },
  { chiave: "allievi", nome: "Solo allievi" },
  { chiave: "staff", nome: "Solo staff (admin e istruttori)" },
  { chiave: "persone", nome: "Atleti scelti…" },
];

/** "Marco Rossi", "Marco Rossi e Anna Bianchi", "Marco Rossi, Anna Bianchi e altri 3". */
export function elencoNomi(nomi: string[], max = 3) {
  if (nomi.length <= 1) return nomi[0] ?? "";
  if (nomi.length <= max) return `${nomi.slice(0, -1).join(", ")} e ${nomi[nomi.length - 1]}`;
  const altri = nomi.length - (max - 1);
  return `${nomi.slice(0, max - 1).join(", ")} e altri ${altri}`;
}
export const destinatariValidi = (d: string): d is Destinatari => DESTINATARI.some((x) => x.chiave === d);

/** Pagine dell'app a cui può portare un messaggio personalizzato. */
export const PAGINE_LINK = [
  { url: "", nome: "Notifiche" },
  { url: "/", nome: "Home" },
  { url: "/bacheca", nome: "Bacheca" },
  { url: "/eventi", nome: "Eventi" },
  { url: "/sondaggi", nome: "Sondaggi" },
  { url: "/diario", nome: "Diario" },
  { url: "/misure", nome: "Misure" },
  { url: "/kata", nome: "Kata" },
] as const;
export const linkValido = (u: string) => PAGINE_LINK.some((p) => p.url === u);

export const ICONA_TIPO: Record<TipoNotifica, string> = { bacheca: "📌", evento: "📅", sondaggio: "🗳️", messaggio: "📣" };

/** Taglia un testo a `max` caratteri, su una parola intera, con i puntini. */
export function testoBreve(t: string, max: number) {
  const s = t.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const taglio = s.slice(0, max - 1);
  const spazio = taglio.lastIndexOf(" ");
  return `${(spazio > max * 0.6 ? taglio.slice(0, spazio) : taglio).trimEnd()}…`;
}

export const notificaBacheca = (titolo: string, testo: string) => ({
  tipo: "bacheca" as const, titolo: `Bacheca: ${titolo}`, testo: testo || "Nuovo avviso in bacheca.", url: "/bacheca",
});

export function notificaEvento(e: { titolo: string; tipo: string; data_inizio: string; data_fine: string | null; ora: string | null; luogo: string | null }) {
  const quando = e.data_fine ? `dal ${dataIt(e.data_inizio)} al ${dataIt(e.data_fine)}` : `il ${dataIt(e.data_inizio)}${e.ora ? ` alle ${e.ora}` : ""}`;
  return {
    tipo: "evento" as const,
    titolo: `Nuovo evento: ${e.titolo}`,
    testo: `${infoTipo(e.tipo).nome} ${quando}${e.luogo ? ` · ${e.luogo}` : ""}`,
    url: `/eventi?mese=${e.data_inizio.slice(0, 7)}`,
  };
}

export const notificaSondaggio = (id: string, domanda: string, chiude_il: string | null) => ({
  tipo: "sondaggio" as const,
  titolo: `Nuovo sondaggio: ${domanda}`,
  testo: chiude_il ? `Vota entro il ${dataIt(chiude_il)}.` : "Entra e vota.",
  url: `/sondaggi/${id}`,
});

/** "oggi 14:05", "ieri 09:30", "12/11/2026" — nel fuso italiano. */
export function quando(iso: string, ora = new Date()) {
  const giorno = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(d);
  const d = new Date(iso);
  const orario = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" }).format(d);
  const ieri = new Date(ora.getTime() - 864e5);
  if (giorno(d) === giorno(ora)) return `oggi ${orario}`;
  if (giorno(d) === giorno(ieri)) return `ieri ${orario}`;
  return dataIt(giorno(d));
}
