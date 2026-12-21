"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { regionArchivieren, regionWiederherstellen } from "@/lib/region-actions";

export interface ProjektRef {
  id: string;
  name: string;
}

interface Toast {
  text: string;
  /** Projekt, das „Rückgängig" wiederherstellt (nur nach dem Archivieren). */
  rueckgaengig?: ProjektRef;
  fehler?: boolean;
}

/**
 * E78: Archivieren mit Bestaetigung und Toast „Rückgängig" — EIN Ablauf fuer
 * planer.-Tabelle und Karten-Popover. Kein window.confirm: das Modal ist das
 * bekannte `modal`-Muster (wie „strom verwerfen."). Nach jeder Aktion
 * router.refresh(): Sidebar, Karte, Filter und Tabelle lesen die Regionen
 * je Seitenaufruf neu. Die Rechte prueft der Server (region-actions.ts); die
 * Oberflaeche blendet nur aus.
 */
export function useProjektArchiv(): {
  frageArchivieren: (p: ProjektRef) => void;
  wiederherstellen: (p: ProjektRef) => Promise<void>;
  /** Abweisung eines anderen Schreibwegs am Projekt (z. B. „Projekt starten" → 409) im selben Toast. */
  meldeFehler: (text: string) => void;
  laeuft: boolean;
  ui: ReactNode;
} {
  const router = useRouter();
  const [frage, setFrage] = useState<ProjektRef | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function zeige(t: Toast) {
    setToast(t);
    if (timer.current) clearTimeout(timer.current);
    // Mit „Rückgängig" etwas laenger stehen lassen — man soll ihn noch treffen.
    timer.current = setTimeout(() => setToast(null), t.rueckgaengig ? 8000 : 4000);
  }

  useEffect(() => {
    if (!frage) return;
    const esc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !laeuft) setFrage(null);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [frage, laeuft]);

  async function archivieren() {
    if (!frage) return;
    const p = frage;
    setLaeuft(true);
    try {
      const r = await regionArchivieren(p.id);
      setFrage(null);
      if (!r.ok) return zeige({ text: r.fehler ?? "Archivieren fehlgeschlagen.", fehler: true });
      zeige({ text: "Projekt archiviert", rueckgaengig: p });
      router.refresh();
    } finally {
      setLaeuft(false);
    }
  }

  async function wiederherstellen(p: ProjektRef) {
    setLaeuft(true);
    try {
      const r = await regionWiederherstellen(p.id);
      if (!r.ok) return zeige({ text: r.fehler ?? "Wiederherstellen fehlgeschlagen.", fehler: true });
      zeige({ text: "Projekt wiederhergestellt" });
      router.refresh();
    } finally {
      setLaeuft(false);
    }
  }

  const ui = (
    <>
      {frage && (
        <div className="modal-scrim" role="presentation" onClick={() => !laeuft && setFrage(null)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="projekt-archiv-titel"
            aria-describedby="projekt-archiv-text"
            className="modal"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="projekt-archiv-titel">projekt archivieren.</h2>
            <p id="projekt-archiv-text" className="projekt-archiv-text">
              Projekt „{frage.name}“ archivieren? Es verschwindet aus Karte, Seitenleiste und Filtern. Ströme, Belege
              und Läufe bleiben erhalten. Wiederherstellen unter planer. → Archivierte anzeigen.
            </p>
            <div className="modal-aktionen">
              <button type="button" className="btn btn--sm" onClick={() => setFrage(null)} disabled={laeuft} autoFocus>
                Abbrechen
              </button>
              <button type="button" className="btn btn--sm btn--ink" onClick={() => void archivieren()} disabled={laeuft}>
                Archivieren
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <i className={`ph ${toast.fehler ? "ph-warning-circle" : "ph-archive"}`} aria-hidden />
          {toast.text}
          {toast.rueckgaengig && (
            <button
              type="button"
              className="btn btn--ghost btn--sm toast-aktion"
              disabled={laeuft}
              onClick={() => void wiederherstellen(toast.rueckgaengig!)}
            >
              Rückgängig
            </button>
          )}
        </div>
      )}
    </>
  );

  const meldeFehler = (text: string) => zeige({ text, fehler: true });

  return { frageArchivieren: setFrage, wiederherstellen, meldeFehler, laeuft, ui };
}
