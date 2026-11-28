import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { contesto } from "@/lib/data/contesto";
import { leggiSondaggio } from "@/lib/data/query";
import { dataIt, oggi } from "@/lib/domain/date";
import { aperto } from "@/lib/domain/sondaggi";
import { Votazione } from "../Votazione";
import { GestioneSondaggio } from "../GestioneSondaggio";

export const metadata: Metadata = { title: "Sondaggio" };

export default async function PaginaSondaggio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const c = await contesto();
  const d = await leggiSondaggio(id, c.userId, c.staff);
  if (!d || d.sondaggio.dojo_id !== c.dojo.id) notFound();
  const s = d.sondaggio;
  const ap = aperto(s, oggi());

  return (
    <>
      <Link className="hint" href="/sondaggi">← Sondaggi</Link>
      <article className="card">
        <div className="testata">
          <div className="stack-s" style={{ gap: 2, minWidth: 0 }}>
            <span className={`chip ${ap ? "" : "chiuso"}`} style={{ alignSelf: "start" }}>
              {ap ? (s.chiude_il ? `Aperto fino al ${dataIt(s.chiude_il)}` : "Aperto") : "Chiuso"}
            </span>
            <h1 style={{ margin: 0, overflowWrap: "anywhere" }}>{s.domanda}</h1>
          </div>
          {c.staff && <GestioneSondaggio id={s.id} chiuso={!ap} />}
        </div>
        {s.descrizione && <p className="descrizione">{s.descrizione}</p>}
        <Votazione sondaggio={s} foto={d.foto} miei={d.miei} risultati={d.risultati} nomi={d.nomi} aperto={ap} staff={c.staff} />
      </article>
    </>
  );
}
