import { region } from "@bhyo/db/schema";
import { eq, sql } from "drizzle-orm";

import { protokolliere } from "@/lib/protokoll";
import { darf } from "@/lib/rechte";
import type { Handelnder, Tx } from "@/lib/strom-schreibweg";

/**
 * E78: Projekte (Fokusregionen) archivieren statt loeschen. Baustein in der
 * Transaktion des Aufrufers — Rechte, Zustandspruefung, Update und Protokoll
 * gehoeren zusammen: rollt die Transaktion zurueck, gibt es auch kein
 * Ereignis. Die Server-Actions (lib/region-actions.ts) und die
 * Wegwerf-DB-Probe rufen genau diese Funktionen.
 *
 * Archivieren aendert NUR region.archiviert_am: Stroeme, Belege, Laeufe und
 * akteur_interesse bleiben unberuehrt, die Zugehoerigkeit der Stroeme ist
 * raeumlich und bleibt es.
 */

export const KEIN_RECHT = "Keine Berechtigung für diese Aktion.";
export const REGION_FEHLT = "Dieses Projekt gibt es nicht.";
export const SCHON_ARCHIVIERT = "Das Projekt ist bereits archiviert.";
export const NICHT_ARCHIVIERT = "Das Projekt ist nicht archiviert.";
export const PROJEKT_ARCHIVIERT = "Das Projekt ist archiviert. Erst wiederherstellen, dann starten.";

/** Fachliche Abweisung (Meldung geht unveraendert an die Oberflaeche). */
export class RegionAbgewiesen extends Error {
  constructor(
    meldung: string,
    /** HTTP-Status fuer die Route: 403 Recht, 404 unbekannt, 409 Zustand. */
    readonly status: 403 | 404 | 409,
  ) {
    super(meldung);
    this.name = "RegionAbgewiesen";
  }
}

interface RegionZustand {
  id: string;
  name: string;
  archiviert: boolean;
}

/**
 * Liest die Region mit Zeilensperre. `update` fuer Archivieren/Wiederherstellen,
 * `share` fuer den Projektstart: ein gleichzeitiges Archivieren wartet dann
 * auf den Start (oder umgekehrt) — nie ein Lauf an einer eben archivierten Region.
 */
async function ladeRegionGesperrt(tx: Tx, id: string, modus: "update" | "share"): Promise<RegionZustand> {
  const [zeile] = await tx
    .select({ id: region.id, name: region.name, archiviert: sql<boolean>`${region.archiviertAm} is not null` })
    .from(region)
    .where(eq(region.id, id))
    .for(modus);
  if (!zeile) throw new RegionAbgewiesen(REGION_FEHLT, 404);
  return zeile;
}

export async function regionArchivierenInTx(tx: Tx, handelnder: Handelnder, id: string): Promise<{ name: string }> {
  if (!darf(handelnder, "region.archivieren")) throw new RegionAbgewiesen(KEIN_RECHT, 403);
  const alt = await ladeRegionGesperrt(tx, id, "update");
  if (alt.archiviert) throw new RegionAbgewiesen(SCHON_ARCHIVIERT, 409);
  await tx.update(region).set({ archiviertAm: sql`now()`, updatedAt: sql`now()` }).where(eq(region.id, id));
  await protokolliere(tx, {
    art: "region_archiviert",
    entitaet: "region",
    id,
    benutzerId: handelnder.id,
    benutzerEmail: handelnder.email,
    text: `Projekt „${alt.name}“ archiviert`,
  });
  return { name: alt.name };
}

export async function regionWiederherstellenInTx(tx: Tx, handelnder: Handelnder, id: string): Promise<{ name: string }> {
  if (!darf(handelnder, "region.wiederherstellen")) throw new RegionAbgewiesen(KEIN_RECHT, 403);
  const alt = await ladeRegionGesperrt(tx, id, "update");
  if (!alt.archiviert) throw new RegionAbgewiesen(NICHT_ARCHIVIERT, 409);
  await tx.update(region).set({ archiviertAm: null, updatedAt: sql`now()` }).where(eq(region.id, id));
  await protokolliere(tx, {
    art: "region_wiederhergestellt",
    entitaet: "region",
    id,
    benutzerId: handelnder.id,
    benutzerEmail: handelnder.email,
    text: `Projekt „${alt.name}“ wiederhergestellt`,
  });
  return { name: alt.name };
}

/**
 * E78: projekt.starten auf einer archivierten Region wird abgewiesen — im
 * Server, in der Transaktion des Starts, nicht nur durch Ausblenden.
 */
export async function pruefeRegionStartbar(tx: Tx, id: string): Promise<void> {
  const r = await ladeRegionGesperrt(tx, id, "share");
  if (r.archiviert) throw new RegionAbgewiesen(PROJEKT_ARCHIVIERT, 409);
}
