import { VOCI_VALUTAZIONE } from "./valutazioni";

// Andamento delle valutazioni per gli allievi, senza voti: si lavora solo sullo "scarto",
// cioè quanto ogni voce è sopra o sotto la media personale dell'atleta (calcolato dal database).

export interface RigaAndamento {
  mese: string;
  voce: string;
  scarto: number;
}

export type Tendenza = "crescita" | "stabile" | "da-curare" | "inizio";

export const ETICHETTA_TENDENZA: Record<Tendenza, string> = {
  crescita: "In crescita",
  stabile: "Stabile",
  "da-curare": "Da curare",
  inizio: "Primi dati",
};

/** Sotto questa differenza (in punti) un cambiamento conta come "stabile". */
const SOGLIA = 0.3;
const MAX_MESI = 12;

const media = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : null);

/** Confronta gli ultimi (fino a) 3 mesi con i 3 prima. */
export function tendenza(serie: (number | null)[]): Tendenza {
  const valori = serie.filter((v): v is number => v != null);
  if (valori.length < 2) return "inizio";
  const k = Math.min(3, Math.floor(valori.length / 2));
  const recenti = media(valori.slice(-k))!;
  const prima = media(valori.slice(-2 * k, -k))!;
  const d = recenti - prima;
  return d > SOGLIA ? "crescita" : d < -SOGLIA ? "da-curare" : "stabile";
}

export interface Andamento {
  mesi: string[];
  generale: (number | null)[];
  voci: { chiave: string; nome: string; serie: (number | null)[]; tendenza: Tendenza }[];
  generaleTendenza: Tendenza;
  forte: string | null;
  debole: string | null;
}

/** Prepara curve, tendenze, punto forte e punto debole dagli scarti (ultimi 12 mesi con dati). */
export function calcolaAndamento(righe: RigaAndamento[]): Andamento | null {
  const mesi = [...new Set(righe.map((r) => r.mese))].sort().slice(-MAX_MESI);
  if (!mesi.length) return null;
  const valore = new Map(righe.map((r) => [`${r.mese}|${r.voce}`, Number(r.scarto)]));
  const voci = VOCI_VALUTAZIONE.map((v) => {
    const serie = mesi.map((m) => valore.get(`${m}|${v.chiave}`) ?? null);
    return { chiave: v.chiave, nome: v.breve, serie, tendenza: tendenza(serie) };
  }).filter((v) => v.serie.some((x) => x != null));
  const generale = mesi.map((_, i) => {
    const m = media(voci.map((v) => v.serie[i]).filter((x): x is number => x != null));
    return m == null ? null : Math.round(m * 100) / 100;
  });

  // punto forte / debole: media degli ultimi 3 mesi rispetto alla media personale
  const recenti = voci
    .map((v) => ({ nome: v.nome as string, m: media(v.serie.slice(-3).filter((x): x is number => x != null)) }))
    .filter((v): v is { nome: string; m: number } => v.m != null)
    .sort((a, b) => b.m - a.m);
  const primo = recenti[0], ultimo = recenti.at(-1);
  const distinti = primo && ultimo && primo.m - ultimo.m >= SOGLIA;
  return {
    mesi,
    generale,
    voci,
    generaleTendenza: tendenza(generale),
    forte: distinti ? primo.nome : null,
    debole: distinti ? ultimo!.nome : null,
  };
}

/**
 * Percorso SVG di una curva in un riquadro largo `w` e alto `h`, con margine `pad`.
 * La scala verticale copre almeno ±`minimo` punti, così piccole oscillazioni restano piccole.
 * Restituisce anche l'ultimo punto (per il pallino finale).
 */
export function percorso(serie: (number | null)[], w: number, h: number, { pad = 4, minimo = 1.5 } = {}) {
  const valori = serie.filter((v): v is number => v != null);
  const ampiezza = Math.max(minimo, ...valori.map(Math.abs));
  const x = (i: number) => (serie.length === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (serie.length - 1));
  const y = (v: number) => h / 2 - (v / ampiezza) * (h / 2 - pad);
  let d = "";
  let nuovo = true;
  let ultimo: { x: number; y: number } | null = null;
  serie.forEach((v, i) => {
    if (v == null) { nuovo = true; return; }
    const p = { x: Math.round(x(i) * 10) / 10, y: Math.round(y(v) * 10) / 10 };
    d += `${nuovo ? "M" : "L"}${p.x} ${p.y} `;
    nuovo = false;
    ultimo = p;
  });
  return { d: d.trim(), ultimo: ultimo as { x: number; y: number } | null };
}
