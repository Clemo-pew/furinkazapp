import type { Metadata } from "next";
import Link from "next/link";
import { contesto } from "@/lib/data/contesto";
import { elencoSondaggi } from "@/lib/data/query";
import { dataIt, oggi } from "@/lib/domain/date";
import { aperto, ordinaSondaggi } from "@/lib/domain/sondaggi";

export const metadata: Metadata = { title: "Sondaggi" };

export default async function Sondaggi() {
  const c = await contesto();
  const dati = await elencoSondaggi(c.dojo.id, c.userId);
  const oggiStr = oggi();

  if (dati === null) {
    return (
      <div className="card">
        <h1>Sondaggi</h1>
        <p className="errore">Mancano i sondaggi nel database.</p>
        <p className="hint">In Supabase apri SQL Editor → New query, incolla il file <span className="num">supabase/migrations/0014_sondaggi.sql</span> del repository e premi Run. Poi ricarica questa pagina.</p>
      </div>
    );
  }
  const lista = ordinaSondaggi(dati.sondaggi, oggiStr);
  const aperti = lista.filter((s) => aperto(s, oggiStr));
  const chiusi = lista.filter((s) => !aperto(s, oggiStr));
  const riga = (s: (typeof lista)[number]) => {
    const votato = dati.votati.includes(s.id);
    const ap = aperto(s, oggiStr);
    return (
      <Link key={s.id} href={`/sondaggi/${s.id}`} className="riga-sondaggio">
        <div className="stack-s" style={{ gap: 2, minWidth: 0 }}>
          <b style={{ overflowWrap: "anywhere" }}>{s.domanda}</b>
          <span className="hint">
            {s.opzioni.length} opzioni{s.scelta_multipla ? " · scelta multipla" : ""}
            {ap && s.chiude_il ? ` · fino al ${dataIt(s.chiude_il)}` : ""}
          </span>
        </div>
        {ap ? (
          <span className={`chip ${votato ? "votato" : "da-votare"}`}>{votato ? "✓ Votato" : "Da votare"}</span>
        ) : (
          <span className="chip chiuso">Chiuso</span>
        )}
      </Link>
    );
  };

  return (
    <>
      <div className="testata">
        <h1>Sondaggi</h1>
        {c.staff && <Link className="btn primary" href="/sondaggi/nuovo">+ Nuovo sondaggio</Link>}
      </div>
      {!lista.length ? (
        <div className="list"><div className="empty">
          <b>Nessun sondaggio.</b>
          <p className="hint">{c.staff ? "Chiedi al dojo di scegliere: kimono, date, ristorante della cena. Puoi mettere una foto per ogni opzione." : "Qui troverai i sondaggi del dojo."}</p>
        </div></div>
      ) : (
        <>
          {aperti.length > 0 && <div className="list">{aperti.map(riga)}</div>}
          {chiusi.length > 0 && (
            <details className="stack-s" open={!aperti.length}>
              <summary className="hint" style={{ cursor: "pointer" }}>Sondaggi chiusi ({chiusi.length})</summary>
              <div className="list" style={{ marginTop: 10 }}>{chiusi.map(riga)}</div>
            </details>
          )}
        </>
      )}
    </>
  );
}
