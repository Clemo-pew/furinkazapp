"use client";
import { useEffect, useState, useTransition } from "react";
import { notificaDiProva, registraDispositivo, rimuoviDispositivo } from "@/app/(app)/notifiche/azioni";

type Stato = "verifica" | "non-configurate" | "non-supportato" | "ios-installa" | "bloccato" | "spento" | "attivo";

function chiaveInByte(base64: string) {
  const b = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
}

function nomeDispositivo() {
  const ua = navigator.userAgent;
  const sistema = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Computer";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return [sistema, browser].filter(Boolean).join(" · ");
}

const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installata = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** Attiva o disattiva le notifiche push su questo dispositivo. `compatto`: solo l'invito ad attivarle (per la Home). */
export function AttivaNotifiche({ chiavePubblica, compatto = false }: { chiavePubblica: string; compatto?: boolean }) {
  const [stato, setStato] = useState<Stato>("verifica");
  const [messaggio, setMessaggio] = useState<{ ok?: string; errore?: string }>();
  const [attesa, avvia] = useTransition();

  useEffect(() => {
    (async () => {
      if (!chiavePubblica) return setStato("non-configurate");
      const supportato = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supportato) return setStato(ios() && !installata() ? "ios-installa" : "non-supportato");
      if (Notification.permission === "denied") return setStato("bloccato");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub && Notification.permission === "granted") {
        setStato("attivo");
        // ricollega il dispositivo all'account attuale (se nel frattempo è cambiato utente)
        void registraDispositivo(sub.toJSON(), nomeDispositivo());
      } else setStato("spento");
    })().catch(() => setStato("non-supportato"));
  }, [chiavePubblica]);

  function attiva() {
    setMessaggio(undefined);
    avvia(async () => {
      try {
        const permesso = await Notification.requestPermission();
        if (permesso !== "granted") return setStato(permesso === "denied" ? "bloccato" : "spento");
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        const sub = (await reg.pushManager.getSubscription())
          ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiaveInByte(chiavePubblica) }));
        const esito = await registraDispositivo(sub.toJSON(), nomeDispositivo());
        if (esito?.errore) { setMessaggio(esito); return; }
        setStato("attivo");
        setMessaggio(compatto ? undefined : esito);
      } catch (e) {
        setMessaggio({ errore: `Non è stato possibile attivarle: ${(e as Error).message}` });
      }
    });
  }

  function disattiva() {
    setMessaggio(undefined);
    avvia(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await rimuoviDispositivo(sub.endpoint);
        await sub.unsubscribe();
      }
      setStato("spento");
    });
  }

  function prova() {
    setMessaggio(undefined);
    avvia(async () => setMessaggio(await notificaDiProva()));
  }

  if (compatto) {
    if (stato !== "spento" && stato !== "ios-installa") return null;
    return (
      <div className="card invito-notifiche">
        <div className="testata" style={{ alignItems: "center" }}>
          <div className="stack-s" style={{ gap: 2 }}>
            <b>🔔 Ricevi le notifiche</b>
            <span className="hint">
              {stato === "ios-installa"
                ? "Su iPhone: tocca Condividi → \"Aggiungi alla schermata Home\", poi apri l'app dall'icona e attivale da Notifiche."
                : "Avvisi in bacheca, nuovi eventi e sondaggi arrivano direttamente sul telefono."}
            </span>
          </div>
          {stato === "spento" && <button type="button" className="btn primary" disabled={attesa} onClick={attiva}>{attesa ? "Attivo…" : "Attiva"}</button>}
        </div>
        {messaggio?.errore && <p className="errore" role="alert">{messaggio.errore}</p>}
      </div>
    );
  }

  return (
    <section className="card">
      <div className="testata" style={{ alignItems: "center" }}>
        <div className="stack-s" style={{ gap: 2 }}>
          <b>Notifiche su questo dispositivo</b>
          <span className="hint">
            {stato === "verifica" && "Verifico…"}
            {stato === "attivo" && "✓ Attive. Ricevi avvisi della bacheca, nuovi eventi, sondaggi e messaggi del dojo."}
            {stato === "spento" && "Spente. Attivale per ricevere avvisi, nuovi eventi e sondaggi anche ad app chiusa."}
            {stato === "bloccato" && "Bloccate nelle impostazioni del browser: consenti le notifiche per questo sito e ricarica la pagina."}
            {stato === "non-configurate" && "Le notifiche non sono ancora configurate sul server."}
            {stato === "non-supportato" && "Questo browser non supporta le notifiche. Prova con Chrome, Edge, Firefox o Safari aggiornati."}
            {stato === "ios-installa" && "Su iPhone e iPad le notifiche funzionano solo dall'app sulla schermata Home (iOS 16.4 o successivo)."}
          </span>
        </div>
        <div className="bar">
          {stato === "spento" && <button type="button" className="btn primary" disabled={attesa} onClick={attiva}>{attesa ? "Attivo…" : "Attiva notifiche"}</button>}
          {stato === "attivo" && (
            <>
              <button type="button" className="btn small" disabled={attesa} onClick={prova}>Invia una prova</button>
              <button type="button" className="btn small" disabled={attesa} onClick={disattiva}>Disattiva</button>
            </>
          )}
        </div>
      </div>
      {stato === "ios-installa" && (
        <ol className="hint" style={{ margin: 0, paddingLeft: 20 }}>
          <li>In Safari tocca il pulsante <b>Condividi</b> (il quadrato con la freccia).</li>
          <li>Scegli <b>Aggiungi alla schermata Home</b>.</li>
          <li>Apri FurinkazApp dall&apos;icona, vai in Notifiche e tocca <b>Attiva notifiche</b>.</li>
        </ol>
      )}
      {messaggio?.ok && <p className="ok" role="status">{messaggio.ok}</p>}
      {messaggio?.errore && <p className="errore" role="alert">{messaggio.errore}</p>}
    </section>
  );
}
