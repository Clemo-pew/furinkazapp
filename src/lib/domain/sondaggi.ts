import type { Sondaggio } from "./tipi";

/** Si può ancora votare: non chiuso dallo staff e data di chiusura non passata (compresa). */
export const aperto = (s: Pick<Sondaggio, "chiuso" | "chiude_il">, oggi: string) => !s.chiuso && (!s.chiude_il || s.chiude_il >= oggi);

/** Prima gli aperti (quelli che chiudono prima in cima), poi i chiusi dal più recente. */
export function ordinaSondaggi<T extends Pick<Sondaggio, "chiuso" | "chiude_il" | "created_at">>(lista: T[], oggi: string): T[] {
  return [...lista].sort((a, b) => {
    const ap = Number(aperto(b, oggi)) - Number(aperto(a, oggi));
    if (ap) return ap;
    if (aperto(a, oggi) && (a.chiude_il || b.chiude_il) && a.chiude_il !== b.chiude_il)
      return (a.chiude_il ?? "9999") < (b.chiude_il ?? "9999") ? -1 : 1;
    return b.created_at.localeCompare(a.created_at);
  });
}

export interface RisultatoOpzione {
  opzione_id: string;
  voti: number;
  votanti: number;
}

/**
 * Percentuale di votanti che ha scelto ogni opzione (con la scelta multipla la somma può superare 100)
 * e quale opzione è in testa (più d'una in caso di pari merito; nessuna se non ci sono voti).
 */
export function riepilogo(risultati: RisultatoOpzione[]) {
  const votanti = risultati[0]?.votanti ?? 0;
  const max = Math.max(0, ...risultati.map((r) => r.voti));
  return {
    votanti,
    righe: risultati.map((r) => ({
      ...r,
      percentuale: votanti ? Math.round((r.voti / votanti) * 100) : 0,
      inTesta: max > 0 && r.voti === max,
    })),
  };
}

/** Controlla le opzioni del modulo: testo obbligatorio, almeno due, foto solo nella cartella del dojo. */
export function validaOpzioni(opzioni: { testo: string; foto: string | null }[], dojoId: string): string | null {
  const piene = opzioni.filter((o) => o.testo.trim() || o.foto);
  if (piene.some((o) => !o.testo.trim())) return "Ogni opzione con la foto deve avere anche un testo.";
  if (piene.length < 2) return "Servono almeno due opzioni.";
  if (piene.length > 20) return "Al massimo 20 opzioni.";
  if (piene.some((o) => o.testo.trim().length > 200)) return "Il testo di un'opzione è troppo lungo (max 200 caratteri).";
  const fotoOk = new RegExp(`^${dojoId}/[A-Za-z0-9._-]{1,120}$`);
  if (piene.some((o) => o.foto && !fotoOk.test(o.foto))) return "Foto non valida: ricaricala.";
  return null;
}
