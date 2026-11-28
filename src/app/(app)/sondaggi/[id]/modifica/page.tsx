import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { contestoStaff } from "@/lib/data/contesto";
import { leggiSondaggio } from "@/lib/data/query";
import { FormSondaggio } from "../../FormSondaggio";

export const metadata: Metadata = { title: "Modifica sondaggio" };

export default async function ModificaSondaggio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const c = await contestoStaff();
  const d = await leggiSondaggio(id, c.userId, true);
  if (!d || d.sondaggio.dojo_id !== c.dojo.id) notFound();
  return (
    <>
      <h1>Modifica sondaggio</h1>
      <FormSondaggio dojoId={c.dojo.id} sondaggio={d.sondaggio} foto={d.foto} votanti={d.risultati[0]?.votanti ?? 0} />
    </>
  );
}
