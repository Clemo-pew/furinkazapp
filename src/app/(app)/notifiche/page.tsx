import type { Metadata } from "next";
import Link from "next/link";
import { contesto } from "@/lib/data/contesto";
import { elencoNotifiche } from "@/lib/data/query";
import { chiavePubblicaPush } from "@/lib/notifiche";
import { ICONA_TIPO, quando } from "@/lib/domain/notifiche";
import { AttivaNotifiche } from "@/components/AttivaNotifiche";
import { SegnaLette } from "./SegnaLette";

export const metadata: Metadata = { title: "Notifiche" };

export default async function Notifiche() {
  const c = await contesto();
  const dati = await elencoNotifiche(c.dojo.id, c.userId, c.staff);

  if (dati === null) {
    return (
      <div className="card">
        <h1>Notifiche</h1>
        <p className="errore">Mancano le notifiche nel database.</p>
        <p className="hint">In Supabase apri SQL Editor → New query, incolla il file <span className="num">supabase/migrations/0015_notifiche.sql</span> del repository e premi Run. Poi ricarica questa pagina.</p>
      </div>
    );
  }
  const { notifiche, lettoFino } = dati;
  const nuova = (n: (typeof notifiche)[number]) => n.created_by !== c.userId && (!lettoFino || n.created_at > lettoFino);

  return (
    <>
      <div className="testata">
        <h1>Notifiche</h1>
        {c.ruolo === "admin" && <Link className="btn primary" href="/notifiche/invia">📣 Invia un messaggio</Link>}
      </div>
      <AttivaNotifiche chiavePubblica={chiavePubblicaPush()} />
      <SegnaLette daSegnare={notifiche.some(nuova)} />
      {!notifiche.length ? (
        <div className="list"><div className="empty">
          <b>Nessuna notifica.</b>
          <p className="hint">Qui arrivano i nuovi avvisi della bacheca, gli eventi in calendario, i sondaggi e i messaggi del dojo.</p>
        </div></div>
      ) : (
        <div className="list">
          {notifiche.map((n) => {
            const contenuto = (
              <>
                <span className="icona-notifica" aria-hidden>{ICONA_TIPO[n.tipo]}</span>
                <span className="stack-s" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                  <b style={{ overflowWrap: "anywhere" }}>{n.titolo}</b>
                  {n.testo && <span className="descrizione">{n.testo}</span>}
                  <span className="hint">{quando(n.created_at)}{n.autore_nome ? ` · ${n.autore_nome}` : ""}</span>
                </span>
                {nuova(n) && <span className="pallino-nuova" aria-label="Nuova" />}
              </>
            );
            return n.url ? (
              <Link key={n.id} href={n.url} className={`riga-notifica ${nuova(n) ? "nuova" : ""}`}>{contenuto}</Link>
            ) : (
              <div key={n.id} className={`riga-notifica ${nuova(n) ? "nuova" : ""}`}>{contenuto}</div>
            );
          })}
        </div>
      )}
    </>
  );
}
