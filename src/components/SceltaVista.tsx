"use client";
import { type ReactNode, useEffect, useState } from "react";

type Vista = "numeri" | "andamento";
const CHIAVE = "furinkazapp:vista-valutazioni";

/**
 * Pulsante a due posizioni tra le valutazioni con i numeri e l'andamento come lo vedono gli allievi.
 * La scelta resta ricordata su questo dispositivo.
 */
export function SceltaVista({ numeri, andamento }: { numeri: ReactNode; andamento: ReactNode }) {
  const [vista, setVista] = useState<Vista>("numeri");
  useEffect(() => {
    try {
      if (localStorage.getItem(CHIAVE) === "andamento") setVista("andamento");
    } catch {}
  }, []);
  function scegli(v: Vista) {
    setVista(v);
    try {
      localStorage.setItem(CHIAVE, v);
    } catch {}
  }
  return (
    <div className="stack-s">
      <div className="bar">
        <span className="hint">Valutazioni:</span>
        <div className="interruttore" role="group" aria-label="Tipo di grafico">
          <button type="button" className="opt" aria-pressed={vista === "numeri"} onClick={() => scegli("numeri")}>Con i voti</button>
          <button type="button" className="opt" aria-pressed={vista === "andamento"} onClick={() => scegli("andamento")}>Come lo vede l&apos;allievo</button>
        </div>
      </div>
      {vista === "numeri" ? numeri : andamento}
    </div>
  );
}
