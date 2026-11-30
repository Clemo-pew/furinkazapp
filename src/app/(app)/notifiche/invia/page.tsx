import type { Metadata } from "next";
import Link from "next/link";
import { contestoAdmin } from "@/lib/data/contesto";
import { messaggiInviati } from "@/lib/data/query";
import { dispositiviIscritti, pushConfigurato } from "@/lib/notifiche";
import { DESTINATARI, quando } from "@/lib/domain/notifiche";
import { FormMessaggio } from "./FormMessaggio";

export const metadata: Metadata = { title: "Invia un messaggio" };

export default async function InviaMessaggio() {
  const c = await contestoAdmin();
  const [inviati, iscritti] = await Promise.all([messaggiInviati(c.dojo.id), dispositiviIscritti(c.dojo.id)]);

  return (
    <>
      <Link className="hint" href="/notifiche">← Notifiche</Link>
      <h1>Invia un messaggio</h1>
      <p className="hint">
        Il messaggio arriva come notifica sul telefono di chi le ha attivate e resta nella pagina Notifiche per tutti.
        {iscritti && ` Al momento ${iscritti.persone === 1 ? "1 persona ha" : `${iscritti.persone} persone hanno`} attivato le notifiche (${iscritti.dispositivi === 1 ? "1 dispositivo" : `${iscritti.dispositivi} dispositivi`}).`}
      </p>
      {!pushConfigurato && (
        <p className="errore">Le notifiche sul telefono non sono ancora configurate su Vercel (chiavi VAPID): per ora il messaggio resta solo nella pagina Notifiche.</p>
      )}
      <FormMessaggio />

      {inviati.length > 0 && (
        <section className="stack-s">
          <h3>Messaggi inviati</h3>
          <div className="list">
            {inviati.map((n) => (
              <div key={n.id} className="riga-notifica">
                <span className="icona-notifica" aria-hidden>📣</span>
                <span className="stack-s" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                  <b style={{ overflowWrap: "anywhere" }}>{n.titolo}</b>
                  {n.testo && <span className="descrizione">{n.testo}</span>}
                  <span className="hint">
                    {quando(n.created_at)} · {DESTINATARI.find((d) => d.chiave === n.destinatari)?.nome}{n.autore_nome ? ` · ${n.autore_nome}` : ""}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
