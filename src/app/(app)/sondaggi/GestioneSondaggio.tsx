"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { cambiaChiusura, eliminaSondaggio } from "./azioni";

/** Pulsanti dello staff: modifica, chiudi/riapri ed elimina (con conferma). */
export function GestioneSondaggio({ id, chiuso }: { id: string; chiuso: boolean }) {
  const [conferma, setConferma] = useState(false);
  const [attesa, avvia] = useTransition();
  return (
    <div className="bar">
      <Link className="btn small" href={`/sondaggi/${id}/modifica`}>Modifica</Link>
      <button type="button" className="btn small" disabled={attesa} onClick={() => avvia(() => cambiaChiusura(id, !chiuso))}>
        {chiuso ? "Riapri" : "Chiudi sondaggio"}
      </button>
      <button type="button" className="btn small danger" disabled={attesa}
        onClick={() => (conferma ? avvia(() => eliminaSondaggio(id)) : setConferma(true))}>
        {conferma ? "Conferma eliminazione" : "Elimina"}
      </button>
    </div>
  );
}
