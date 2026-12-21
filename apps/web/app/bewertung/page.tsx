import { BewertungPanel } from "@/components/BewertungPanel";
import { listFokusregionen } from "@/lib/bewertung";
import { listRegionGebiete } from "@/lib/register";
import { darfRolle } from "@/lib/rechte";
import { aktuellerZugang } from "@/lib/rechte/wache";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
const erster = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * planer. — E78: standardmaessig ohne archivierte Projekte; `?archivierte=1`
 * (Schalter „Archivierte anzeigen") liefert sie gedimmt mit. Eine alte URL
 * `?region=<archiviert>` stuerzt nicht ab: Das Projekt erscheint mit
 * Hinweisleiste „archiviert" und „Wiederherstellen".
 */
export default async function BewertungPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const archivierteAn = erster(sp.archivierte) === "1";
  const regionParam = erster(sp.region);
  const [alle, regionUmrisse, zugang] = await Promise.all([
    // Archivierte nur lesen, wenn sie gebraucht werden (Schalter oder alte URL).
    listFokusregionen({ mitArchivierten: archivierteAn || !!regionParam }),
    listRegionGebiete(),
    aktuellerZugang(),
  ]);
  const aufgerufen = alle.find((f) => f.id === regionParam && f.archiviertAm != null) ?? null;
  const fokusregionen = alle.filter((f) => f.archiviertAm == null || archivierteAn || f.id === aufgerufen?.id);

  return (
    <main className="app-main">
      <BewertungPanel
        fokusregionen={fokusregionen}
        regionUmrisse={regionUmrisse}
        archivierteAn={archivierteAn}
        aufgerufenArchiviert={aufgerufen ? { id: aufgerufen.id, name: aufgerufen.name } : null}
        darfArchivieren={darfRolle(zugang, "region.archivieren")}
        darfWiederherstellen={darfRolle(zugang, "region.wiederherstellen")}
      />
    </main>
  );
}
