import { describe, expect, it } from "vitest";
import { calcolaAndamento, percorso, tendenza } from "./andamento";

describe("andamento", () => {
  it("tendenza su ultimi mesi contro i precedenti", () => {
    expect(tendenza([0.1])).toBe("inizio");
    expect(tendenza([-1, -0.5, 0, 0.5, 1, 1.2])).toBe("crescita");
    expect(tendenza([0.2, 0.1, 0.2, 0.1])).toBe("stabile");
    expect(tendenza([1, null, 0.2])).toBe("da-curare");
  });

  it("curve, punto forte e debole senza voti", () => {
    const r = calcolaAndamento([
      { mese: "2026-10-01", voce: "calci", scarto: 0.5 },
      { mese: "2026-10-01", voce: "controllo", scarto: -0.5 },
      { mese: "2026-11-01", voce: "calci", scarto: 1.5 },
      { mese: "2026-11-01", voce: "controllo", scarto: -1.5 },
    ])!;
    expect(r.mesi).toEqual(["2026-10-01", "2026-11-01"]);
    expect(r.voci.map((v) => [v.chiave, v.tendenza])).toEqual([["calci", "crescita"], ["controllo", "da-curare"]]);
    expect(r.generale).toEqual([0, 0]);
    expect(r).toMatchObject({ forte: "Calci", debole: "Controllo", generaleTendenza: "stabile" });
    expect(calcolaAndamento([])).toBeNull();
  });

  it("niente punto forte se le voci sono tutte uguali", () => {
    const r = calcolaAndamento([{ mese: "2026-11-01", voce: "calci", scarto: 0.1 }, { mese: "2026-11-01", voce: "pugni", scarto: 0 }])!;
    expect(r.forte).toBeNull();
  });

  it("scala minima: piccole oscillazioni restano vicine al centro", () => {
    const { d } = percorso([0, 0.15], 100, 40, { pad: 0 });
    expect(d).toBe("M0 20 L100 18");
    expect(percorso([null, 1], 100, 40).ultimo).toEqual({ x: 96, y: 9.3 });
  });
});
