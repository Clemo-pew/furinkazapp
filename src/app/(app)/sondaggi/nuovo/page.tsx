import type { Metadata } from "next";
import { contestoStaff } from "@/lib/data/contesto";
import { FormSondaggio } from "../FormSondaggio";

export const metadata: Metadata = { title: "Nuovo sondaggio" };

export default async function NuovoSondaggio() {
  const c = await contestoStaff();
  return (
    <>
      <h1>Nuovo sondaggio</h1>
      <FormSondaggio dojoId={c.dojo.id} />
    </>
  );
}
