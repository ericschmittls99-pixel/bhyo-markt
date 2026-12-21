"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ClusterStack } from "@/components/ClusterStack";
import { Karte } from "@/components/Karte";
import { type ProjektRef, useProjektArchiv } from "@/components/ProjektArchiv";
import { useUrlZustand } from "@/components/stroeme/useUrlZustand";
import { usePopoverLage } from "@/components/usePopoverLage";
import type { FokusregionZeile, RegionUmriss } from "@/lib/regionen";

const STATUS_LABEL: Record<string, string> = {
  arbeitsfassung: "Arbeitsfassung",
  eingefroren: "eingefroren",
};

/**
 * Bewertungs-Tab: Liste der Fokusregionen mit abgeleitetem Status (Left-Join
 * Region↔Lauf; fehlender Lauf = „nicht gestartet"). „Projekt starten" bietet
 * zwei Wege: bestehende Fokusregion auswaehlen oder eine neue per Karte zeichnen
 * (Weg 2 – wird erst beim Start persistiert).
 *
 * E78: je Zeile ein Zeilenmenue mit „Archivieren"; der Schalter „Archivierte
 * anzeigen" (URL archivierte=1) blendet archivierte Projekte gedimmt mit
 * Pille „archiviert" und „Wiederherstellen" ein. Eine alte URL mit
 * ?region=<archiviert> zeigt das Projekt mit Hinweisleiste.
 */
export function BewertungPanel({
  fokusregionen,
  regionUmrisse,
  archivierteAn = false,
  aufgerufenArchiviert = null,
  darfArchivieren = false,
  darfWiederherstellen = false,
}: {
  fokusregionen: FokusregionZeile[];
  regionUmrisse: RegionUmriss[];
  /** E78: Schalter „Archivierte anzeigen" (URL archivierte=1). */
  archivierteAn?: boolean;
  /** E78: ?region= zeigt auf ein archiviertes Projekt — Hinweisleiste. */
  aufgerufenArchiviert?: ProjektRef | null;
  darfArchivieren?: boolean;
  darfWiederherstellen?: boolean;
}) {
  const router = useRouter();
  const { setze } = useUrlZustand();
  const [modus, setModus] = useState<null | "auswahl" | "definieren">(null);
  const [auswahlRegion, setAuswahlRegion] = useState("");
  const [busy, setBusy] = useState(false);
  const archiv = useProjektArchiv();

  // Archivierte lassen sich nicht starten (Server weist ab) — gar nicht erst anbieten.
  const ohneLauf = fokusregionen.filter((f) => !f.laufId && f.archiviertAm == null);

  function archivierteUmschalten() {
    setze({ archivierte: archivierteAn ? null : "1" });
  }

  async function starteExisting(regionId: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/projekte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regionId }),
      });
      if (res.ok) {
        setModus(null);
        router.refresh();
        return;
      }
      // Review #243: die Abweisung des Servers zeigen (z. B. 409 „Das Projekt ist
      // archiviert …", wenn jemand anderes es inzwischen archiviert hat) und die
      // Liste neu lesen, damit die veraltete Zeile verschwindet.
      const daten = (await res.json().catch(() => null)) as { error?: string } | null;
      archiv.meldeFehler(daten?.error ?? "Projekt konnte nicht gestartet werden.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function starteNeu(name: string, bbox: [number, number, number, number]) {
    const res = await fetch("/api/projekte", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, bbox }),
    });
    if (res.ok) {
      setModus(null);
      router.refresh();
    }
  }

  return (
    <>
      <div className="toolbar">
        <h1>Bewertung</h1>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setModus("auswahl")}
        >
          Projekt starten
        </button>
      </div>

      {modus && (
        <div className="card">
          <div className="row" style={{ gap: 8, marginBottom: 12 }}>
            <button
              type="button"
              className={`btn${modus === "auswahl" ? " btn--primary" : ""}`}
              onClick={() => setModus("auswahl")}
            >
              Projekt auswählen
            </button>
            <button
              type="button"
              className={`btn${modus === "definieren" ? " btn--primary" : ""}`}
              onClick={() => setModus("definieren")}
            >
              Region definieren
            </button>
            <span className="spacer" />
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setModus(null)}
            >
              Schließen
            </button>
          </div>

          {modus === "auswahl" && (
            <div className="row" style={{ gap: 8 }}>
              <select
                value={auswahlRegion}
                onChange={(e) => setAuswahlRegion(e.target.value)}
              >
                <option value="">Fokusregion wählen…</option>
                {ohneLauf.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!auswahlRegion || busy}
                onClick={() => starteExisting(auswahlRegion)}
              >
                Starten
              </button>
              {!ohneLauf.length && (
                <span className="muted">
                  Alle Fokusregionen sind bereits gestartet.
                </span>
              )}
            </div>
          )}

          {modus === "definieren" && (
            <>
              <p className="hint">
                Rechteck über den gewünschten Ausschnitt ziehen, benennen und
                starten. Die Region wird erst beim Start gespeichert.
              </p>
              <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                <Karte
                  punkte={[]}
                  regionGebiet={null}
                  regionUmrisse={regionUmrisse}
                  basisStr=""
                  zeichnenAktiv
                  erstellenLabel="Projekt starten"
                  onErstellen={starteNeu}
                />
              </div>
            </>
          )}
        </div>
      )}

      {aufgerufenArchiviert && (
        <div className="hinweis-box bw-archiv-hinweis" role="status">
          <i className="ph ph-archive" aria-hidden />
          <span>
            Projekt „{aufgerufenArchiviert.name}“ ist <strong>archiviert</strong> — es erscheint nicht in Karte,
            Seitenleiste und Filtern. Ströme, Belege und Läufe sind erhalten.
          </span>
          {darfWiederherstellen && (
            <button
              type="button"
              className="btn btn--sm"
              disabled={archiv.laeuft}
              onClick={() => void archiv.wiederherstellen(aufgerufenArchiviert)}
            >
              Wiederherstellen
            </button>
          )}
        </div>
      )}

      <div className="card">
        <div className="row bw-tabellenkopf">
          <div className="card-title">Fokusregionen</div>
          <span className="spacer" />
          <button
            type="button"
            className="bw-schalter"
            role="switch"
            aria-checked={archivierteAn}
            onClick={archivierteUmschalten}
          >
            <span className="lbl">Archivierte anzeigen</span>
            <span className="toggle toggle--sm" role="presentation" aria-checked={archivierteAn} />
          </button>
        </div>
        <div className="table-wrap bw-tabelle">
          <table className="register">
            <thead>
              <tr>
                <th>Fokusregion</th>
                <th className="bw-cluster">Cluster</th>
                <th>Lauf-ID</th>
                <th>Status</th>
                <th className="bw-aktionen" aria-label="Aktionen" />
              </tr>
            </thead>
            <tbody>
              {fokusregionen.length ? (
                fokusregionen.map((f) => {
                  const archiviert = f.archiviertAm != null;
                  return (
                  <tr key={f.id} className={archiviert ? "einst-inaktiv" : undefined}>
                    <td className="bw-name">
                      <span className="bw-name-zeile">
                        <strong className="bw-name-text" title={f.name}>
                          {f.name}
                        </strong>
                        {archiviert && <span className="pill pill--muted bw-archiv-pill">archiviert</span>}
                      </span>
                    </td>
                    <td className="bw-cluster">
                      <ClusterStack verteilung={f.clusterVerteilung} />
                    </td>
                    <td className="muted">{f.laufId ?? "—"}</td>
                    <td>
                      {f.laufStatus ? (
                        <span className="pill">
                          {STATUS_LABEL[f.laufStatus] ?? f.laufStatus}
                        </span>
                      ) : (
                        <span className="pill pill--muted">nicht gestartet</span>
                      )}
                    </td>
                    <td className="bw-aktionen">
                      {archiviert ? (
                        darfWiederherstellen && (
                          <button
                            type="button"
                            className="btn btn--sm bw-aktion"
                            aria-label={`„${f.name}“ wiederherstellen`}
                            title="Wiederherstellen"
                            disabled={archiv.laeuft}
                            onClick={() => void archiv.wiederherstellen({ id: f.id, name: f.name })}
                          >
                            <i className="ph ph-arrow-counter-clockwise" aria-hidden />
                            <span className="bw-aktion-lbl">Wiederherstellen</span>
                          </button>
                        )
                      ) : (
                        <>
                          {!f.laufId && (
                            <button
                              type="button"
                              className="btn bw-aktion"
                              aria-label={`Projekt „${f.name}“ starten`}
                              title="Projekt starten"
                              disabled={busy}
                              onClick={() => starteExisting(f.id)}
                            >
                              <i className="ph ph-play" aria-hidden />
                              <span className="bw-aktion-lbl">Projekt starten</span>
                            </button>
                          )}
                          {darfArchivieren && (
                            <ZeilenMenue
                              name={f.name}
                              onArchivieren={() => archiv.frageArchivieren({ id: f.id, name: f.name })}
                            />
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="empty">
                    Noch keine Fokusregionen. Über die Karte („Fokusregion
                    zeichnen") oder „Projekt starten → Region definieren" anlegen.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {archiv.ui}
    </>
  );
}

/**
 * E78: Zeilenmenue (⋯) der planer.-Tabelle — Glas-Popover wie Inbox und
 * Export, kollisionsbewusst ueber usePopoverLage; schliesst bei Klick
 * daneben und mit Escape. Als Portal am Body (fixiert, wie die Facetten-
 * Popover E77 R2): `.table-wrap` scrollt horizontal und wuerde ein Menue
 * unter der letzten Zeile abschneiden (Review #243).
 */
function ZeilenMenue({ name, onArchivieren }: { name: string; onArchivieren: () => void }) {
  const [offen, setOffen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const menueRef = useRef<HTMLDivElement | null>(null);
  const anker = useCallback(() => ref.current, []);
  const lage = usePopoverLage(offen, { fixiert: true, anker });
  useEffect(() => {
    if (!offen) return;
    const zu = (ev: MouseEvent) => {
      const ziel = ev.target as Node;
      if (ref.current?.contains(ziel) || menueRef.current?.contains(ziel)) return;
      setOffen(false);
    };
    const esc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOffen(false);
    };
    document.addEventListener("mousedown", zu);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", zu);
      document.removeEventListener("keydown", esc);
    };
  }, [offen]);
  return (
    <span className="pop-anchor" ref={ref}>
      <button
        type="button"
        className="icon-btn"
        aria-label={`Weitere Aktionen für „${name}“`}
        title="Weitere Aktionen"
        aria-haspopup="menu"
        aria-expanded={offen}
        onClick={() => setOffen((o) => !o)}
      >
        <i className="ph ph-dots-three" aria-hidden />
      </button>
      {offen && createPortal(
        <div
          role="menu"
          aria-label={`Aktionen für „${name}“`}
          className="pop pop--fixiert bw-menue"
          ref={(el) => {
            menueRef.current = el;
            lage.popRef(el);
          }}
          style={lage.popStil}
        >
          <button
            type="button"
            role="menuitem"
            className="pop-item"
            onClick={() => {
              setOffen(false);
              onArchivieren();
            }}
          >
            <i className="ph ph-archive" aria-hidden />
            <span className="lbl">Archivieren</span>
          </button>
        </div>,
        document.body,
      )}
    </span>
  );
}
