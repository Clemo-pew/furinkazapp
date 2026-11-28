"use client";
import { useState, useTransition } from "react";
import type { Sondaggio } from "@/lib/domain/tipi";
import { riepilogo, type RisultatoOpzione } from "@/lib/domain/sondaggi";
import { vota } from "./azioni";

interface Props {
  sondaggio: Sondaggio;
  foto: Record<string, string>;
  miei: string[];
  risultati: RisultatoOpzione[];
  nomi: Record<string, string[]>;
  aperto: boolean;
  staff: boolean;
}

/** Opzioni con foto: si scelgono toccando la scheda; dopo il voto mostrano i risultati. */
export function Votazione({ sondaggio, foto, miei, risultati, nomi, aperto, staff }: Props) {
  const haVotato = miei.length > 0;
  const [modifica, setModifica] = useState(!haVotato && aperto);
  const [scelte, setScelte] = useState<string[]>(miei);
  const [errore, setErrore] = useState<string>();
  const [ingrandita, setIngrandita] = useState<string | null>(null);
  const [invio, avvia] = useTransition();
  const { votanti, righe } = riepilogo(risultati);
  const perOpzione = new Map(righe.map((r) => [r.opzione_id, r]));
  const multipla = sondaggio.scelta_multipla;

  function tocca(id: string) {
    if (!modifica) return;
    setErrore(undefined);
    setScelte((s) => (multipla ? (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]) : [id]));
  }

  function invia() {
    avvia(async () => {
      const esito = await vota(sondaggio.id, scelte);
      if (esito?.errore) setErrore(esito.errore);
      else setModifica(false);
    });
  }

  return (
    <>
      {modifica && <p className="hint">{multipla ? "Puoi scegliere più opzioni." : "Scegli una sola opzione."}</p>}
      <div className="opzioni-sondaggio">
        {sondaggio.opzioni.map((o) => {
          const r = perOpzione.get(o.id);
          const scelta = scelte.includes(o.id);
          const url = o.foto ? foto[o.foto] : undefined;
          return (
            <div key={o.id} className={`opzione-sondaggio ${scelta ? "scelta" : ""} ${modifica ? "votabile" : ""} ${r?.inTesta ? "in-testa" : ""}`}
              role={modifica ? (multipla ? "checkbox" : "radio") : undefined} aria-checked={modifica ? scelta : undefined}
              tabIndex={modifica ? 0 : undefined} onClick={() => tocca(o.id)}
              onKeyDown={(e) => { if (modifica && (e.key === " " || e.key === "Enter")) { e.preventDefault(); tocca(o.id); } }}>
              {url && (
                <div className="opzione-immagine">
                  <img src={url} alt={o.testo} loading="lazy" />
                  <button type="button" className="ingrandisci" aria-label="Ingrandisci la foto"
                    onClick={(e) => { e.stopPropagation(); setIngrandita(url); }}>⤢</button>
                </div>
              )}
              <div className="opzione-corpo">
                <div className="bar" style={{ flexWrap: "nowrap", alignItems: "start" }}>
                  {(modifica || scelta) && <span className={`spunta ${multipla ? "" : "tonda"}`} aria-hidden>{scelta ? "✓" : ""}</span>}
                  <b className="grow" style={{ overflowWrap: "anywhere" }}>{o.testo}</b>
                  {r && <span className="num percentuale">{r.percentuale}%</span>}
                </div>
                {r && (
                  <>
                    <div className="barra-voti" aria-hidden><span style={{ width: `${r.percentuale}%` }} /></div>
                    <span className="hint">{r.voti === 1 ? "1 voto" : `${r.voti} voti`}{scelta && !modifica ? " · la tua scelta" : ""}</span>
                    {staff && nomi[o.id]?.length ? <span className="hint nomi-voti">{nomi[o.id].join(", ")}</span> : null}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {errore && <p className="errore" role="alert">{errore}</p>}
      <div className="bar">
        {risultati.length > 0 && <span className="hint">{votanti === 1 ? "1 persona ha votato" : `${votanti} persone hanno votato`}</span>}
        {!risultati.length && !modifica && !aperto && <span className="hint">Nessun voto.</span>}
        <span className="grow" />
        {modifica ? (
          <>
            {haVotato && <button type="button" className="btn" onClick={() => { setScelte(miei); setModifica(false); setErrore(undefined); }}>Annulla</button>}
            <button type="button" className="btn primary" disabled={invio || !scelte.length} onClick={invia}>
              {invio ? "Invio…" : haVotato ? "Salva il voto" : "Vota"}
            </button>
          </>
        ) : (
          aperto && <button type="button" className="btn" onClick={() => setModifica(true)}>{haVotato ? "Cambia voto" : "Vota"}</button>
        )}
      </div>
      {!risultati.length && modifica && <p className="hint">I risultati compaiono dopo il voto.</p>}

      {ingrandita && (
        <div className="foto-grande" role="dialog" aria-label="Foto" onClick={() => setIngrandita(null)}>
          <img src={ingrandita} alt="" />
          <button type="button" className="btn small" onClick={() => setIngrandita(null)}>Chiudi</button>
        </div>
      )}
    </>
  );
}
