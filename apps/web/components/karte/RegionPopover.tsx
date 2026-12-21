"use client";

import Link from "next/link";
import { type MutableRefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

import type { KarteSteuerung } from "@/components/karte/KarteMap";
import { popoverLage } from "@/lib/karte-modell";

/** Abstand zwischen Klickpunkt und Popover — wie bei der Vorschau-Box am Orb. */
const ABSTAND = 10;

/**
 * E78: kleines Glas-Popover am geklickten Regionsumriss — Name, „Im planer.
 * öffnen" und (ab bearbeiter) „Archivieren". Haengt an einem Geo-Punkt und
 * folgt der Kamera (die Region zoomt gleichzeitig ein); die Lage ist
 * kollisionsbewusst wie die Vorschau-Box (popoverLage aus karte-modell:
 * flip nach unten, shift seitlich, nie hinter die Toolbar). Schliesst mit
 * Escape, dem Schliessen-Knopf und einem Klick daneben.
 */
export function RegionPopover({
  region,
  lngLat,
  steuerung,
  darfArchivieren,
  onArchivieren,
  onSchliessen,
}: {
  region: { id: string; name: string };
  lngLat: [number, number];
  steuerung: MutableRefObject<KarteSteuerung | null>;
  darfArchivieren: boolean;
  onArchivieren: () => void;
  onSchliessen: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [stil, setStil] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const lege = () => {
      const el = ref.current;
      const pkt = steuerung.current?.projiziere(lngLat[0], lngLat[1]);
      const seite = el?.parentElement;
      if (!el || !pkt || !seite) return;
      const fr = seite.getBoundingClientRect();
      const toolbar = seite.querySelector<HTMLElement>(".km-toolbar-bereich")?.getBoundingClientRect();
      const box = { width: el.offsetWidth, height: el.offsetHeight };
      const lage = popoverLage(
        { left: pkt.x, top: pkt.y, width: 0, height: 0 },
        box,
        { width: fr.width, height: fr.height, top: toolbar ? Math.max(0, toolbar.bottom - fr.top) : 0 },
        ABSTAND,
      );
      setStil({
        left: Math.round(pkt.x - box.width / 2 + lage.dx),
        top: Math.round(lage.unten ? pkt.y + ABSTAND : pkt.y - ABSTAND - box.height),
      });
    };
    lege();
    return steuerung.current?.beiBewegung(lege);
  }, [lngLat, steuerung, region.id]);

  useEffect(() => {
    const zu = (ev: MouseEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) onSchliessen();
    };
    const esc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onSchliessen();
    };
    document.addEventListener("mousedown", zu);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", zu);
      document.removeEventListener("keydown", esc);
    };
  }, [onSchliessen]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Projekt ${region.name}`}
      className="km-region-pop"
      // Vor der ersten Messung unsichtbar, damit es nicht an (0,0) aufblitzt.
      style={stil ? { left: stil.left, top: stil.top } : { visibility: "hidden" }}
    >
      <div className="km-region-pop-kopf">
        <span className="km-zd-kicker">projekt.</span>
        <button type="button" className="icon-btn" aria-label="Schließen" onClick={onSchliessen}>
          <i className="ph ph-x" aria-hidden />
        </button>
      </div>
      <strong className="km-region-pop-name" title={region.name}>
        {region.name}
      </strong>
      <div className="km-region-pop-aktionen">
        <Link className="btn btn--sm" href={`/bewertung?region=${region.id}`}>
          Im planer. öffnen
        </Link>
        {darfArchivieren && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={onArchivieren}>
            <i className="ph ph-archive" aria-hidden />
            Archivieren
          </button>
        )}
      </div>
    </div>
  );
}
