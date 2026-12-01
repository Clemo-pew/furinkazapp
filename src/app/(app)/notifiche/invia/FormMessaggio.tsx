"use client";
import { useActionState, useState } from "react";
import { DESTINATARI, PAGINE_LINK } from "@/lib/domain/notifiche";
import { inviaMessaggio } from "../azioni";
import { type AtletaScelta, SceltaAtleti } from "./SceltaAtleti";

export function FormMessaggio({ atleti, preselezionati = [] }: { atleti: AtletaScelta[]; preselezionati?: string[] }) {
  const [destinatari, setDestinatari] = useState(preselezionati.length ? "persone" : "tutti");
  const [stato, azione, attesa] = useActionState(inviaMessaggio, undefined);
  const [titolo, setTitolo] = useState("");
  const [testo, setTesto] = useState("");
  return (
    <form action={azione} className="card" key={stato?.ok ?? "modulo"}>
      <div className="griglia">
        <label className="campo tutta">Titolo
          <input id="titolo" name="titolo" required maxLength={120} value={titolo} onChange={(e) => setTitolo(e.target.value)}
            placeholder="Es. Allenamento spostato alle 19:00" />
        </label>
        <label className="campo tutta">Messaggio (facoltativo)
          <textarea id="testo" name="testo" rows={4} maxLength={500} value={testo} onChange={(e) => setTesto(e.target.value)}
            placeholder="Es. Stasera la palestra apre un'ora dopo. Portate le protezioni per il kumite." />
          <span className="hint" style={{ textAlign: "right" }}>{testo.length}/500</span>
        </label>
        <label className="campo">A chi
          <select id="destinatari" name="destinatari" value={destinatari} onChange={(e) => setDestinatari(e.target.value)}>
            {DESTINATARI.map((d) => <option key={d.chiave} value={d.chiave}>{d.nome}</option>)}
          </select>
        </label>
        <label className="campo">Toccandola apre
          <select id="url" name="url" defaultValue="">
            {PAGINE_LINK.map((p) => <option key={p.url} value={p.url}>{p.nome}</option>)}
          </select>
        </label>
      </div>

      {destinatari === "persone" && (
        <div className="griglia"><SceltaAtleti atleti={atleti} iniziali={preselezionati} /></div>
      )}

      <div className="anteprima-notifica" aria-label="Anteprima">
        <img src="/icona-192.png" alt="" width={36} height={36} />
        <div className="stack-s" style={{ gap: 1, minWidth: 0 }}>
          <span className="hint" style={{ fontSize: ".72rem" }}>FurinkazApp · adesso</span>
          <b style={{ overflowWrap: "anywhere" }}>{titolo || "Titolo della notifica"}</b>
          <span className="hint" style={{ overflowWrap: "anywhere" }}>{testo.length > 180 ? `${testo.slice(0, 179)}…` : testo || "Testo del messaggio"}</span>
        </div>
      </div>

      {stato?.errore && <p className="errore" role="alert">{stato.errore}</p>}
      {stato?.ok && <p className="ok" role="status">{stato.ok}</p>}
      <div className="bar">
        <span className="grow" />
        <button className="btn primary" disabled={attesa || !titolo.trim()}>{attesa ? "Invio…" : "Invia notifica"}</button>
      </div>
    </form>
  );
}
