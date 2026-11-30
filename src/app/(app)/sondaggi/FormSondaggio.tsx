"use client";
import Link from "next/link";
import { CasellaNotifica } from "@/components/CasellaNotifica";
import { useActionState, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Sondaggio } from "@/lib/domain/tipi";
import { salvaSondaggio, scartaFoto } from "./azioni";

interface Riga {
  chiave: number;
  /** Opzione già salvata (in modifica). */
  id?: string;
  /** La foto attuale è stata caricata in questo modulo (e va tolta se scartata). */
  fotoNuova?: boolean;
  testo: string;
  foto: string | null;
  anteprima: string | null;
  caricamento: boolean;
  errore?: string;
}

const LATO_MAX = 1280;

/** Riduce la foto (max 1280 px sul lato lungo) e la converte in JPEG: pesa poco e carica in fretta. */
async function ridimensiona(file: File): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, LATO_MAX / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error("Conversione non riuscita"))), "image/jpeg", 0.82));
}

interface Props {
  dojoId: string;
  /** In modifica: il sondaggio con gli indirizzi delle sue foto. */
  sondaggio?: Sondaggio;
  foto?: Record<string, string>;
  /** Numero di persone che hanno già votato (in modifica). */
  votanti?: number;
}

export function FormSondaggio({ dojoId, sondaggio, foto = {}, votanti = 0 }: Props) {
  const [stato, azione, attesa] = useActionState(salvaSondaggio, undefined);
  const nuova = (chiave: number): Riga => ({ chiave, testo: "", foto: null, anteprima: null, caricamento: false });
  const iniziali: Riga[] = sondaggio
    ? sondaggio.opzioni.map((o, i) => ({ chiave: i + 1, id: o.id, testo: o.testo, foto: o.foto, anteprima: o.foto ? foto[o.foto] ?? null : null, caricamento: false }))
    : [nuova(1), nuova(2)];
  const prossima = useRef(iniziali.length + 1);
  const [righe, setRighe] = useState<Riga[]>(iniziali);
  const cambia = (chiave: number, dati: Partial<Riga>) => setRighe((rr) => rr.map((r) => (r.chiave === chiave ? { ...r, ...dati } : r)));

  async function scegliFoto(r: Riga, file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return cambia(r.chiave, { errore: "Scegli un'immagine." });
    cambia(r.chiave, { caricamento: true, errore: undefined });
    try {
      const blob = await ridimensiona(file);
      const percorso = `${dojoId}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabaseBrowser().storage.from("sondaggi").upload(percorso, blob, { contentType: "image/jpeg" });
      if (error) throw new Error(/bucket|not found/i.test(error.message) ? "Spazio foto mancante: esegui la migrazione 0014." : error.message);
      lascia(r);
      cambia(r.chiave, { foto: percorso, fotoNuova: true, anteprima: URL.createObjectURL(blob), caricamento: false });
    } catch (e) {
      cambia(r.chiave, { caricamento: false, errore: `Foto non caricata: ${(e as Error).message}` });
    }
  }

  /** Lascia la foto attuale: se caricata ora la si toglie subito, se già salvata la toglie il server al salvataggio. */
  function lascia(r: Riga) {
    if (!r.foto) return;
    if (r.fotoNuova) {
      void scartaFoto([r.foto]);
      if (r.anteprima) URL.revokeObjectURL(r.anteprima);
    }
  }

  function togliFoto(r: Riga) {
    lascia(r);
    cambia(r.chiave, { foto: null, fotoNuova: false, anteprima: null });
  }

  function togliRiga(r: Riga) {
    lascia(r);
    setRighe((rr) => rr.filter((x) => x.chiave !== r.chiave));
  }

  function annulla() {
    const nuove = righe.filter((r) => r.fotoNuova && r.foto).map((r) => r.foto!);
    if (nuove.length) void scartaFoto(nuove);
  }

  const inCaricamento = righe.some((r) => r.caricamento);

  return (
    <form action={azione} className="card">
      {sondaggio && <input type="hidden" name="id" value={sondaggio.id} />}
      <input type="hidden" name="opzioni" value={JSON.stringify(righe.map((r) => ({ id: r.id ?? null, testo: r.testo, foto: r.foto })))} />
      {votanti > 0 && (
        <p className="hint" role="note">
          ⚠ Hanno già votato {votanti === 1 ? "1 persona" : `${votanti} persone`}. Correggere testi e foto non tocca i voti;
          se rimuovi un&apos;opzione, i voti dati a quella opzione vengono cancellati.
        </p>
      )}
      <div className="griglia">
        <label className="campo tutta">Domanda
          <input id="domanda" name="domanda" required maxLength={300} defaultValue={sondaggio?.domanda} placeholder="Es. Quale kimono ordiniamo per la squadra?" />
        </label>
        <label className="campo tutta">Descrizione (facoltativa)
          <textarea id="descrizione" name="descrizione" rows={3} defaultValue={sondaggio?.descrizione ?? ""} placeholder="Dettagli, prezzi, scadenze…" />
        </label>
      </div>

      <div className="stack-s">
        <b>Opzioni</b>
        {righe.map((r, i) => (
          <div key={r.chiave} className="opzione-modulo">
            <div className="opzione-foto">
              {r.anteprima ? (
                <img src={r.anteprima} alt="" />
              ) : (
                <span className="hint">{r.caricamento ? "Carico…" : "Nessuna foto"}</span>
              )}
            </div>
            <div className="stack-s" style={{ flex: 1, minWidth: 0 }}>
              <input aria-label={`Opzione ${i + 1}`} value={r.testo} maxLength={200} placeholder={`Opzione ${i + 1}`}
                onChange={(e) => cambia(r.chiave, { testo: e.target.value })} />
              <div className="bar">
                <label className="btn small">
                  {r.foto ? "Cambia foto" : "📷 Aggiungi foto"}
                  <input type="file" accept="image/*" hidden disabled={r.caricamento}
                    onChange={(e) => { void scegliFoto(r, e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {r.foto && <button type="button" className="btn small" onClick={() => togliFoto(r)}>Togli foto</button>}
                <span className="grow" />
                {righe.length > 2 && <button type="button" className="btn small danger" onClick={() => togliRiga(r)}>Rimuovi</button>}
              </div>
              {r.errore && <p className="errore" role="alert">{r.errore}</p>}
            </div>
          </div>
        ))}
        {righe.length < 20 && (
          <button type="button" className="btn" style={{ alignSelf: "start" }} onClick={() => setRighe((rr) => [...rr, nuova(prossima.current++)])}>
            + Aggiungi opzione
          </button>
        )}
      </div>

      <div className="griglia">
        <label className="bar tutta" style={{ fontSize: ".95rem", flexWrap: "nowrap" }}>
          <input id="scelta_multipla" name="scelta_multipla" type="checkbox" defaultChecked={sondaggio?.scelta_multipla ?? true} style={{ width: "auto" }} />
          <span><b>Scelta multipla</b> <span className="hint">· ognuno può votare più opzioni</span></span>
        </label>
        <label className="campo">Si vota fino al (facoltativo)
          <input id="chiude_il" name="chiude_il" type="date" defaultValue={sondaggio?.chiude_il ?? ""} />
        </label>
        <p className="hint" style={{ alignSelf: "end" }}>Senza data resta aperto finché non lo chiudi tu.</p>
      </div>

      {!sondaggio && <CasellaNotifica cosa="arriva sul telefono di chi ha attivato le notifiche" />}
      {stato?.errore && <p className="errore" role="alert">{stato.errore}</p>}
      <div className="bar">
        <span className="grow" />
        <Link className="btn" href={sondaggio ? `/sondaggi/${sondaggio.id}` : "/sondaggi"} onClick={annulla}>Annulla</Link>
        <button className="btn primary" disabled={attesa || inCaricamento}>
          {inCaricamento ? "Carico le foto…" : attesa ? "Salvo…" : sondaggio ? "Salva modifiche" : "Pubblica sondaggio"}
        </button>
      </div>
    </form>
  );
}
