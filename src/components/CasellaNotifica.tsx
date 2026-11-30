/** Casella "Avvisa tutti con una notifica" nei moduli di creazione (bacheca, eventi, sondaggi). */
export function CasellaNotifica({ cosa }: { cosa: string }) {
  return (
    <label className="bar casella-notifica" style={{ fontSize: ".95rem", flexWrap: "nowrap" }}>
      <input id="notifica" name="notifica" type="checkbox" defaultChecked style={{ width: "auto" }} />
      <span><b>🔔 Avvisa tutti con una notifica</b> <span className="hint">· {cosa}</span></span>
    </label>
  );
}
