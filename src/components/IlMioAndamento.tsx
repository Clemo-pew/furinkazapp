import { calcolaAndamento, ETICHETTA_TENDENZA, percorso, type RigaAndamento, type Tendenza } from "@/lib/domain/andamento";

const COLORE: Record<Tendenza, string> = {
  crescita: "var(--good)",
  stabile: "var(--muted)",
  "da-curare": "var(--warn)",
  inizio: "var(--muted)",
};

const meseBreve = (m: string) =>
  new Intl.DateTimeFormat("it-IT", { month: "short", timeZone: "UTC" }).format(new Date(`${m}T00:00:00Z`)).replace(".", "");

/**
 * Andamento delle valutazioni per l'allievo: curve senza scala né numeri, in rapporto alla sua
 * media personale. Non mostra voti e non permette confronti con altri atleti.
 */
export function IlMioAndamento({ righe, mio = true, avvisaSeManca = false }: { righe: RigaAndamento[] | null; mio?: boolean; avvisaSeManca?: boolean }) {
  if (righe === null) {
    // migrazione 0017/0018 non ancora eseguita: agli allievi non si mostra niente, allo staff si spiega cosa fare
    return avvisaSeManca ? (
      <section className="card">
        <h3 style={{ margin: 0 }}>Andamento</h3>
        <p className="hint">Per vedere questo grafico esegui <span className="num">supabase/migrations/0018_andamento_squadra.sql</span> nel SQL Editor di Supabase.</p>
      </section>
    ) : null;
  }
  const a = calcolaAndamento(righe);
  const W = 560, H = 120;
  const g = a ? percorso(a.generale, W, H, { pad: 10 }) : null;

  return (
    <section className="card andamento">
      <div className="stack-s" style={{ gap: 2 }}>
        <h3 style={{ margin: 0 }}>{mio ? "Il mio andamento" : "Andamento"}</h3>
        <span className="hint">{mio ? "Come stai crescendo rispetto a te stesso, mese dopo mese." : "Come sta crescendo rispetto a sé stesso, mese dopo mese."}</span>
      </div>
      {!a ? (
        <p className="hint">{mio ? "Quando l'istruttore inserirà le prime valutazioni, qui vedrai il tuo andamento." : "Ancora nessuna valutazione."}</p>
      ) : (
        <>
          <div className="andamento-grafico" role="img" aria-label={`Andamento generale: ${ETICHETTA_TENDENZA[a.generaleTendenza].toLowerCase()}`}>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
              <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--line)" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
              {g?.d && <path d={g.d} fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
            </svg>
            {g?.ultimo && <span className="pallino-fine" style={{ left: `${(g.ultimo.x / W) * 100}%`, top: `${(g.ultimo.y / H) * 100}%` }} />}
          </div>
          <div className="andamento-mesi" aria-hidden>
            {a.mesi.map((m, i) => (
              <span key={m} style={{ visibility: a.mesi.length <= 6 || i % 2 === (a.mesi.length - 1) % 2 ? "visible" : "hidden" }}>{meseBreve(m)}</span>
            ))}
          </div>
          <p className="hint" style={{ margin: 0 }}>
            Andamento generale: <b style={{ color: COLORE[a.generaleTendenza] }}>{ETICHETTA_TENDENZA[a.generaleTendenza].toLowerCase()}</b>
          </p>

          {(a.forte || a.debole) && (
            <div className="andamento-punti">
              {a.forte && <div className="punto forte"><span>{mio ? "Il tuo punto forte" : "Punto forte"}</span><b>{a.forte}</b></div>}
              {a.debole && <div className="punto debole"><span>Su cui lavorare</span><b>{a.debole}</b></div>}
            </div>
          )}

          <div className="andamento-voci">
            {a.voci.map((v) => {
              const p = percorso(v.serie, 64, 32, { pad: 3 });
              return (
                <div key={v.chiave} className="voce-andamento">
                  <svg viewBox="0 0 64 32" width="64" height="32" aria-hidden style={{ flex: "none" }}>
                    <line x1="0" x2="64" y1="16" y2="16" stroke="var(--line)" strokeDasharray="2 4" />
                    {p.d && <path d={p.d} fill="none" stroke={COLORE[v.tendenza]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
                    {p.ultimo && <circle cx={p.ultimo.x} cy={p.ultimo.y} r="2.5" fill={COLORE[v.tendenza]} />}
                  </svg>
                  <div className="stack-s" style={{ gap: 0, minWidth: 0 }}>
                    <b>{v.nome}</b>
                    <span style={{ color: COLORE[v.tendenza], fontSize: ".85rem" }}>{ETICHETTA_TENDENZA[v.tendenza]}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="hint" style={{ margin: 0, fontSize: ".8rem" }}>
            {mio
              ? "La linea tratteggiata è il tuo livello abituale: sopra vai meglio del solito, sotto peggio. Non mostra voti."
              : "La linea tratteggiata è il suo livello abituale: mostra se migliora rispetto a sé stesso, non i voti né il confronto con gli altri."}
          </p>
        </>
      )}
    </section>
  );
}
