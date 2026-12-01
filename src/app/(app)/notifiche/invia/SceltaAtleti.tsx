"use client";
import { useMemo, useState } from "react";
import { CINTURE, cintura } from "@/lib/domain/cinture";

export interface AtletaScelta {
  id: string;
  nome: string;
  cintura: number;
  conAccount: boolean;
}

const nomeCompleto = (a: AtletaScelta) => a.nome;

/** Elenco con caselle per scegliere uno o più atleti; filtri per nome e cintura, "seleziona tutti" sui visibili. */
export function SceltaAtleti({ atleti, iniziali }: { atleti: AtletaScelta[]; iniziali: string[] }) {
  const [scelti, setScelti] = useState<Set<string>>(new Set(iniziali.filter((id) => atleti.some((a) => a.id === id && a.conAccount))));
  const [cerca, setCerca] = useState("");
  const [grado, setGrado] = useState<string>("");

  const visibili = useMemo(() => {
    const q = cerca.trim().toLowerCase();
    return atleti
      .filter((a) => (!q || nomeCompleto(a).toLowerCase().includes(q)) && (grado === "" || a.cintura === Number(grado)))
      .sort((a, b) => Number(b.conAccount) - Number(a.conAccount) || nomeCompleto(a).localeCompare(nomeCompleto(b), "it"));
  }, [atleti, cerca, grado]);
  const sceglibili = visibili.filter((a) => a.conAccount);
  const tuttiVisibili = sceglibili.length > 0 && sceglibili.every((a) => scelti.has(a.id));
  const gradi = [...new Set(atleti.map((a) => a.cintura))].sort((a, b) => a - b);

  function cambia(id: string) {
    setScelti((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function tutti() {
    setScelti((s) => {
      const n = new Set(s);
      for (const a of sceglibili) (tuttiVisibili ? n.delete(a.id) : n.add(a.id));
      return n;
    });
  }

  return (
    <div className="scelta-atleti tutta">
      {[...scelti].map((id) => <input key={id} type="hidden" name="atleti" value={id} />)}
      <div className="bar" style={{ flexWrap: "wrap" }}>
        <input type="search" aria-label="Cerca atleta" placeholder="Cerca per nome…" value={cerca} onChange={(e) => setCerca(e.target.value)} style={{ flex: "1 1 180px" }} />
        <select aria-label="Filtra per cintura" value={grado} onChange={(e) => setGrado(e.target.value)} style={{ flex: "0 1 170px" }}>
          <option value="">Tutte le cinture</option>
          {gradi.map((g) => <option key={g} value={g}>{CINTURE[g]?.nome ?? g}</option>)}
        </select>
      </div>
      <div className="bar">
        <button type="button" className="btn small" onClick={tutti} disabled={!sceglibili.length}>
          {tuttiVisibili ? "Deseleziona" : "Seleziona"} {cerca || grado ? "i visibili" : "tutti"}
        </button>
        {scelti.size > 0 && <button type="button" className="btn small" onClick={() => setScelti(new Set())}>Azzera</button>}
        <span className="grow" />
        <b className="conteggio-scelti" aria-live="polite">{scelti.size === 1 ? "1 atleta scelto" : `${scelti.size} atleti scelti`}</b>
      </div>
      <div className="elenco-atleti" role="group" aria-label="Atleti">
        {visibili.map((a) => {
          const c = cintura(a.cintura);
          return (
            <label key={a.id} className={`voce-atleta ${a.conAccount ? "" : "disattivo"} ${scelti.has(a.id) ? "scelto" : ""}`}>
              <input type="checkbox" checked={scelti.has(a.id)} disabled={!a.conAccount} onChange={() => cambia(a.id)} style={{ width: "auto" }} />
              <span className="pallino-cintura" style={{ background: c.colore }} title={c.nome} />
              <span className="grow" style={{ minWidth: 0, overflowWrap: "anywhere" }}>{nomeCompleto(a)}</span>
              {!a.conAccount && <span className="hint" style={{ fontSize: ".75rem" }}>senza account</span>}
            </label>
          );
        })}
        {!visibili.length && <p className="hint" style={{ padding: 12 }}>Nessun atleta trovato.</p>}
      </div>
      {atleti.some((a) => !a.conAccount) && (
        <p className="hint">Gli atleti senza account non possono ricevere notifiche: crealo da Impostazioni → Accessi.</p>
      )}
    </div>
  );
}
