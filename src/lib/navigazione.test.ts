import { expect, it } from "vitest";
import { perNome } from "@/lib/navigazione";
it("ordine", () => {
  expect(perNome(["Squadra", "Impostazioni", "Bacheca", "Il mio profilo", "Valutazioni"].map((etichetta) => ({ etichetta }))).map((v) => v.etichetta))
    .toEqual(["Bacheca", "Il mio profilo", "Squadra", "Valutazioni", "Impostazioni"]);
});
