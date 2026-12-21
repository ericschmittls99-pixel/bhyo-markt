import { biomassestrom, materialart, region } from "@bhyo/db/schema";
import { asc, type Column, eq, isNull, sql, type SQL } from "drizzle-orm";

import type { AppDb } from "@/lib/db";
import { geojsonOderNull } from "@/lib/karte-modell";

/**
 * E78: Lesepfade der Regionen (Projekte/Fokusregionen) an EINER Stelle. Eine
 * archivierte Region verschwindet aus Karte, Seitenleiste, Filtern und Suche,
 * bleibt aber als Zeile stehen — Laeufe, Interessen und Belege haengen per FK
 * an ihr. Statt verstreuter WHERE-Klauseln gibt es genau eine Bedingung,
 * `regionAktiv()`; jeder Standard-Leser hier wendet sie an, nur ein
 * ausdrueckliches `mitArchivierten` laesst sie weg.
 *
 * Die Leser nehmen die Verbindung entgegen (kein withDb hier), damit die
 * Wegwerf-DB-Probe (scripts/region-archiv-probe.ts) GENAU diese Abfragen
 * gegen echte Zeilen ausfuehrt — eine nachgebaute SQL in der Probe waere eine
 * zweite Wahrheit.
 */
export function regionAktiv(): SQL {
  return isNull(region.archiviertAm);
}

/**
 * E78: Anzeige einer archivierten Region an einem bestehenden Bezug (Strom-
 * Tabelle, Strom-Detail „Regionen", Freitext) — wie der deaktivierte Sektor
 * als „Name (archiviert)": der Bezug bleibt sichtbar und ehrlich benannt.
 */
export const ARCHIVIERT_SUFFIX = " (archiviert)";

/**
 * Raeumliche Zugehoerigkeit eines Standorts (ST_Contains) — die Regions-IDs
 * und -Namen am Strom. Bewusst OHNE Archiv-Bedingung: die Zugehoerigkeit ist
 * raeumlich und bleibt es (E78). Eine archivierte ID wirkt trotzdem nicht als
 * Filter (ohneArchivierteRegionen entfernt sie vorher), ihr Name traegt den
 * Zusatz „(archiviert)". Treiber-Form offen (json) — Konvertierung in
 * stroeme-zeilen.ts.
 */
export function regionIdsAm(geom: Column | SQL): SQL<unknown> {
  return sql<unknown>`coalesce((select json_agg(r.id::text order by r.name) from region r where ${geom} is not null and ST_Contains(r.gebiet, ${geom})), '[]'::json)`;
}
export function regionNamenAm(geom: Column | SQL): SQL<unknown> {
  return sql<unknown>`coalesce((select json_agg(case when r.archiviert_am is null then r.name else r.name || ${ARCHIVIERT_SUFFIX} end order by r.name) from region r where ${geom} is not null and ST_Contains(r.gebiet, ${geom})), '[]'::json)`;
}

export interface LeseOptionen {
  /** Archivierte mitliefern (planer. „Archivierte anzeigen", Detailanzeigen bestehender Bezuege). */
  mitArchivierten?: boolean;
}

const bedingung = (o?: LeseOptionen): SQL | undefined => (o?.mitArchivierten ? undefined : regionAktiv());

export interface RegionOption {
  id: string;
  name: string;
}

/** Auswahl-Liste (Sidebar planer., Regionsfilter, Export, Karten-Suche) — standardmaessig ohne Archivierte. */
export function regionOptionen(db: AppDb, o?: LeseOptionen): Promise<RegionOption[]> {
  return db.select({ id: region.id, name: region.name }).from(region).where(bedingung(o)).orderBy(asc(region.name));
}

/** Nur die archivierten Regionen — fuer den Filterhinweis (eine gemerkte ID wird ignoriert und benannt). */
export function archivierteRegionen(db: AppDb): Promise<RegionOption[]> {
  return db
    .select({ id: region.id, name: region.name })
    .from(region)
    .where(sql`${region.archiviertAm} is not null`)
    .orderBy(asc(region.name));
}

/** Umriss (id, name, Polygon-GeoJSON) fuer Karten-Layer und Zeichnen-Karte. */
export interface RegionUmriss {
  id: string;
  name: string;
  geojson: unknown;
}

export async function regionUmrisse(db: AppDb, o?: LeseOptionen): Promise<RegionUmriss[]> {
  const rows = await db
    .select({
      id: region.id,
      name: region.name,
      // Treiber-Form offen (Text ODER geparstes Objekt) — Konvertierung
      // an genau einer Stelle in geojsonOderNull (PR 6, Lehre aus PR 3).
      geojson: sql<unknown>`ST_AsGeoJSON(${region.gebiet})`,
    })
    .from(region)
    .where(bedingung(o))
    .orderBy(asc(region.name));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    geojson: geojsonOderNull(r.geojson, `region ${r.id}`),
  }));
}

export interface ClusterAnteil {
  cluster: string;
  anteil: number;
}

/** Eine Fokusregion mit abgeleitetem Lauf-Status (Platzhalter, falls kein Lauf). */
export interface FokusregionZeile {
  id: string;
  name: string;
  laufId: string | null;
  laufStatus: string | null;
  /** E78: Zeitpunkt der Archivierung als ISO-Text; null = aktiv. */
  archiviertAm: string | null;
  /** Cluster-Vielfalt der raeumlich zugeordneten Stroeme, absteigend nach Anteil. */
  clusterVerteilung: ClusterAnteil[];
}

/**
 * Prozentuale Cluster-Verteilung je Region: biomassestrom (mit materialart fuer
 * cluster) ueber ST_Contains gegen region.gebiet, nach region + cluster
 * gruppiert; Anteil = menge_atro-Summe je Cluster / Gesamtsumme der Region.
 * Mit derselben Archiv-Bedingung wie fokusregionen(): der raeumliche Join
 * laeuft nur fuer die Regionen, die angezeigt werden (Review #243).
 */
async function verteilungJeRegion(db: AppDb, o?: LeseOptionen): Promise<Map<string, ClusterAnteil[]>> {
  const rows = await db
    .select({
      regionId: region.id,
      cluster: materialart.cluster,
      menge: sql<number>`sum(${biomassestrom.mengeAtro})::float8`,
    })
    .from(region)
    .innerJoin(
      biomassestrom,
      sql`${biomassestrom.standortGeom} is not null and ST_Contains(${region.gebiet}, ${biomassestrom.standortGeom})`,
    )
    .innerJoin(materialart, eq(materialart.code, biomassestrom.materialartCode))
    .where(bedingung(o))
    .groupBy(region.id, materialart.cluster);

  const proRegion = new Map<string, { cluster: string; menge: number }[]>();
  for (const r of rows) {
    const liste = proRegion.get(r.regionId) ?? [];
    liste.push({ cluster: r.cluster, menge: r.menge });
    proRegion.set(r.regionId, liste);
  }

  const ergebnis = new Map<string, ClusterAnteil[]>();
  for (const [regionId, liste] of proRegion) {
    const gesamt = liste.reduce((a, x) => a + x.menge, 0);
    const verteilung = liste
      .map((x) => ({
        cluster: x.cluster,
        anteil: gesamt ? Math.round((x.menge / gesamt) * 100) : 0,
      }))
      .sort((a, b) => b.anteil - a.anteil);
    ergebnis.set(regionId, verteilung);
  }
  return ergebnis;
}

/**
 * Fokusregionen mit ihrem juengsten analyse_lauf (falls vorhanden) und der
 * Cluster-Verteilung. Regionen ohne Lauf bleiben als abgeleiteter Platzhalter
 * ("nicht gestartet"), ohne Biomasse-Zuordnung ein leeres Verteilungs-Array.
 */
export async function fokusregionen(db: AppDb, o?: LeseOptionen): Promise<FokusregionZeile[]> {
  const zeilen = await db
    .select({
      id: region.id,
      name: region.name,
      laufId: sql<string | null>`(select lauf_id from analyse_lauf where region_id = ${region.id} order by created_at desc limit 1)`,
      laufStatus: sql<string | null>`(select status::text from analyse_lauf where region_id = ${region.id} order by created_at desc limit 1)`,
      // Als Text: der Worker-Treiber liefert timestamptz nicht verlaesslich als Date.
      archiviertAm: sql<string | null>`${region.archiviertAm}::text`,
    })
    .from(region)
    .where(bedingung(o))
    .orderBy(asc(region.name));

  const verteilung = await verteilungJeRegion(db, o);
  return zeilen.map((z) => ({
    ...z,
    clusterVerteilung: verteilung.get(z.id) ?? [],
  }));
}
