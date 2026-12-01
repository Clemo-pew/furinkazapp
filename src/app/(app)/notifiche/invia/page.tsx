import type { Metadata } from "next";
import Link from "next/link";
import { contestoAdmin } from "@/lib/data/contesto";
import { elencoAtleti, messaggiInviati } from "@/lib/data/query";
import { atletiConAccount, dispositiviIscritti, pushConfigurato } from "@/lib/notifiche";
import { DESTINATARI, quando } from "@/lib/domain/notifiche";
import { FormMessaggio } from "./FormMessaggio";

export const metadata: Metadata = { title: "Invia un messaggio" };

export default async function InviaMessaggio({ searchParams }: { searchParams: Promise<{ atleta?: string | string[] }> }) {
  const c = await contestoAdmin();
  const q = await searchParams;
  const preselezionati = [q.atleta ?? []].flat().filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  const [inviati, iscritti, atleti, conAccount] = await Promise.all([
    messaggiInviati(c.dojo.id), dispositiviIscritti(c.dojo.id), elencoAtleti(c.dojo.id), atletiConAccount(c.dojo.id),
  ]);
  const account = new Set(conAccount);
  const scelta = atleti.map((a) => ({ id: a.id, nome: a.nome, cintura: a.cintura, conAccount: account.has(a.id) }));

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
      <FormMessaggio atleti={scelta} preselezionati={preselezionati} />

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
                    {quando(n.created_at)} · {n.destinatari === "persone" ? `A: ${n.destinatari_nomi ?? "atleti scelti"}` : DESTINATARI.find((d) => d.chiave === n.destinatari)?.nome}{n.autore_nome ? ` · ${n.autore_nome}` : ""}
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
