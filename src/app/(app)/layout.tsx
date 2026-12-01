import Link from "next/link";
import { redirect } from "next/navigation";
import { contesto } from "@/lib/data/contesto";
import { contaNonLette } from "@/lib/data/query";
import { MENU, perNome } from "@/lib/navigazione";
import { Menu } from "@/components/Menu";
import { Logo } from "@/components/Logo";
import { MenuMobile } from "@/components/MenuMobile";
import { nomeRuolo } from "@/lib/domain/ruoli";

// Struttura comune a tutte le pagine dopo l'accesso.
export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const c = await contesto();
  // Prima di usare l'app va accettata l'informativa privacy (di nuovo, se è cambiata la versione).
  if (!c.privacy) redirect("/privacy/accetta");
  const nonLette = await contaNonLette(c.dojo.id, c.userId, c.staff);
  // Chi ha una scheda atleta (anche se istruttore) ha la voce "Il mio profilo".
  const voci = [
    { href: "/", etichetta: "Home" },
    ...perNome([
      ...(c.atletaId ? [{ href: `/atleti/${c.atletaId}`, etichetta: "Il mio profilo" }] : []),
      ...MENU.filter((v) => v.ruoli.includes(c.ruolo)),
    ]),
  ];

  return (
    <>
      <header className="header">
        <div className="wrap">
          <div className="top">
            <Link href="/" style={{ textDecoration: "none" }} aria-label="FurinkazApp, pagina iniziale"><Logo altezza={30} /></Link>
            <div className="bar" style={{ flexWrap: "nowrap", minWidth: 0 }}>
              <div className="bar solo-largo" style={{ flexWrap: "nowrap", minWidth: 0 }}>
                <span className="chip" title={c.dojo.nome}>{c.dojo.nome}</span>
              </div>
              <Link href="/notifiche" className="campanella" aria-label={nonLette ? `Notifiche, ${nonLette} nuove` : "Notifiche"} title="Notifiche">
                <span aria-hidden>🔔</span>
                {nonLette > 0 && <span className="conteggio">{nonLette}</span>}
              </Link>
              <form action="/auth/esci" method="post" className="solo-largo"><button className="linkbtn">Esci</button></form>
              <MenuMobile voci={voci} dojo={c.dojo.nome} ruolo={nomeRuolo(c.ruolo)} />
            </div>
          </div>
          <div className="solo-largo"><Menu voci={voci} /></div>
        </div>
      </header>
      <main className="wrap stack">{children}</main>
      <footer className="wrap piede"><Link href="/privacy">Privacy</Link><span>FurinkazApp</span></footer>
    </>
  );
}
