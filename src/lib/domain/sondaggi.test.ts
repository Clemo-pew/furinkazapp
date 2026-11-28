import { describe, expect, it } from "vitest";
import { aperto, ordinaSondaggi, riepilogo, validaOpzioni } from "./sondaggi";

const s = (id: string, x: { chiuso?: boolean; chiude_il?: string | null; created_at?: string }) =>
  ({ id, chiuso: false, chiude_il: null, created_at: "2026-11-01T10:00:00Z", ...x });

describe("sondaggi", () => {
  it("aperto fino al giorno di chiusura compreso", () => {
    expect(aperto(s("a", { chiude_il: "2026-11-28" }), "2026-11-28")).toBe(true);
    expect(aperto(s("a", { chiude_il: "2026-11-27" }), "2026-11-28")).toBe(false);
    expect(aperto(s("a", { chiuso: true }), "2026-11-28")).toBe(false);
    expect(aperto(s("a", {}), "2026-11-28")).toBe(true);
  });

  it("ordina: aperti per scadenza, poi chiusi dal più recente", () => {
    const lista = [
      s("chiusoVecchio", { chiuso: true, created_at: "2026-10-01T00:00:00Z" }),
      s("senzaData", { created_at: "2026-11-20T00:00:00Z" }),
      s("scadeTardi", { chiude_il: "2026-12-20" }),
      s("chiusoNuovo", { chiude_il: "2026-11-01", created_at: "2026-10-20T00:00:00Z" }),
      s("scadePresto", { chiude_il: "2026-12-01" }),
    ];
    expect(ordinaSondaggi(lista, "2026-11-28").map((x) => x.id)).toEqual(["scadePresto", "scadeTardi", "senzaData", "chiusoNuovo", "chiusoVecchio"]);
  });

  it("percentuali sui votanti e opzioni in testa", () => {
    const r = riepilogo([
      { opzione_id: "a", voti: 3, votanti: 4 },
      { opzione_id: "b", voti: 3, votanti: 4 },
      { opzione_id: "c", voti: 1, votanti: 4 },
    ]);
    expect(r.votanti).toBe(4);
    expect(r.righe.map((x) => x.percentuale)).toEqual([75, 75, 25]);
    expect(r.righe.map((x) => x.inTesta)).toEqual([true, true, false]);
    expect(riepilogo([{ opzione_id: "a", voti: 0, votanti: 0 }]).righe[0]).toMatchObject({ percentuale: 0, inTesta: false });
  });

  it("valida le opzioni", () => {
    const d = "11111111-1111-1111-1111-111111111111";
    expect(validaOpzioni([{ testo: "A", foto: null }, { testo: "", foto: null }], d)).toMatch(/almeno due/);
    expect(validaOpzioni([{ testo: "A", foto: null }, { testo: "", foto: `${d}/x.jpg` }], d)).toMatch(/testo/);
    expect(validaOpzioni([{ testo: "A", foto: "altro/x.jpg" }, { testo: "B", foto: null }], d)).toMatch(/Foto/);
    expect(validaOpzioni([{ testo: "A", foto: `${d}/x.jpg` }, { testo: "B", foto: null }, { testo: " ", foto: null }], d)).toBeNull();
  });
});
