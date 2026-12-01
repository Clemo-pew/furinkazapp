import { describe, expect, it } from "vitest";
import { linkValido, notificaEvento, testoBreve } from "./notifiche";

describe("notifiche", () => {
  it("taglia i testi lunghi su una parola", () => {
    expect(testoBreve("ciao  a\ntutti", 50)).toBe("ciao a tutti");
    expect(testoBreve("Lunedì la palestra resta chiusa per manutenzione", 30)).toBe("Lunedì la palestra resta…");
    expect(testoBreve("x".repeat(40), 10)).toBe("xxxxxxxxx…");
  });
  it("descrive l'evento", () => {
    expect(notificaEvento({ titolo: "Coppa Sicilia", tipo: "gara", data_inizio: "2026-12-13", data_fine: null, ora: "09:00", luogo: "Palermo" }))
      .toEqual({ tipo: "evento", titolo: "Nuovo evento: Coppa Sicilia", testo: "Gara il 13/12/2026 alle 09:00 · Palermo", url: "/eventi?mese=2026-12" });
    expect(notificaEvento({ titolo: "Stage", tipo: "stage", data_inizio: "2026-12-13", data_fine: "2026-12-14", ora: null, luogo: null }).testo)
      .toBe("Stage / seminario dal 13/12/2026 al 14/12/2026");
  });
  it("accetta solo pagine dell'app come link", () => {
    expect(linkValido("/bacheca")).toBe(true);
    expect(linkValido("https://esempio.it")).toBe(false);
  });
});

import { quando } from "./notifiche";
describe("quando", () => {
  const ora = new Date("2026-11-30T22:00:00Z"); // 23:00 a Roma
  it("oggi, ieri, data", () => {
    expect(quando("2026-11-30T13:05:00Z", ora)).toBe("oggi 14:05");
    expect(quando("2026-11-29T23:30:00Z", ora)).toBe("oggi 00:30");
    expect(quando("2026-11-29T08:30:00Z", ora)).toBe("ieri 09:30");
    expect(quando("2026-11-12T08:30:00Z", ora)).toBe("12/11/2026");
  });
});

import { elencoNomi } from "./notifiche";
describe("elencoNomi", () => {
  it("riassume i destinatari", () => {
    expect(elencoNomi(["Marco"])).toBe("Marco");
    expect(elencoNomi(["Marco", "Anna"])).toBe("Marco e Anna");
    expect(elencoNomi(["Marco", "Anna", "Luca"])).toBe("Marco, Anna e Luca");
    expect(elencoNomi(["Marco", "Anna", "Luca", "Sara", "Pia"])).toBe("Marco, Anna e altri 3");
  });
});
