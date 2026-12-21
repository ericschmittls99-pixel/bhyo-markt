import { analyseLauf } from "@bhyo/db/schema";
import { sql } from "drizzle-orm";

import { type AppDb, withDb } from "@/lib/db";
import { protokolliere } from "@/lib/protokoll";
import { pruefeRegionStartbar } from "@/lib/region-schreibweg";
import { fokusregionen, type FokusregionZeile, type LeseOptionen } from "@/lib/regionen";

/** Transaktions-Handle von db.transaction (hat execute/insert/select wie AppDb). */
type Tx = Parameters<Parameters<AppDb["transaction"]>[0]>[0];

/**
 * Fokusregionen fuer planer. — E78: standardmaessig ohne archivierte;
 * `mitArchivierten` fuer den Schalter „Archivierte anzeigen" und den
 * Aufruf einer alten URL mit ?region=<archiviert>. Abfrage in lib/regionen.ts.
 */
export function listFokusregionen(o?: LeseOptionen): Promise<FokusregionZeile[]> {
  return withDb((db) => fokusregionen(db, o));
}

/** Vergibt die naechste Lauf-ID (BW-JJJJ-NNN) kollisionssicher per FOR UPDATE. */
async function naechsteLaufId(tx: Tx, jahr: number): Promise<string> {
  await tx.execute(
    sql`insert into lauf_nummernkreis (jahr, letzte_nummer) values (${jahr}, 0) on conflict (jahr) do nothing`,
  );
  const rows = (await tx.execute(
    sql`select letzte_nummer from lauf_nummernkreis where jahr = ${jahr} for update`,
  )) as unknown as Array<{ letzte_nummer: number }>;
  const naechste = Number(rows[0]?.letzte_nummer ?? 0) + 1;
  await tx.execute(
    sql`update lauf_nummernkreis set letzte_nummer = ${naechste} where jahr = ${jahr}`,
  );
  return `BW-${jahr}-${String(naechste).padStart(3, "0")}`;
}

/** Urheber eines Schreibpfads — die geprueffte Identitaet aus der Wache. */
export interface Urheber {
  id: string;
  email: string;
}

/** Lauf anlegen und protokollieren — in der Transaktion des Aufrufers. */
async function legeLaufAn(tx: Tx, nutzer: Urheber, regionId: string): Promise<string> {
  const laufId = await naechsteLaufId(tx, new Date().getFullYear());
  const [lauf] = await tx.insert(analyseLauf).values({ regionId, laufId }).returning({ id: analyseLauf.id });
  await protokolliere(tx, {
    art: "projekt_angelegt",
    entitaet: "analyse_lauf",
    id: lauf!.id,
    benutzerId: nutzer.id,
    benutzerEmail: nutzer.email,
    text: `Lauf ${laufId} gestartet`,
  });
  return laufId;
}

/**
 * Legt den ersten analyse_lauf (arbeitsfassung) fuer eine bestehende Region an.
 * E78: eine archivierte Region wird abgewiesen (RegionAbgewiesen, 409) — die
 * Pruefung liest die Region in DIESER Transaktion mit Zeilensperre.
 */
export function starteLauf(nutzer: Urheber, regionId: string): Promise<string> {
  return withDb((db) =>
    db.transaction(async (tx) => {
      await pruefeRegionStartbar(tx, regionId);
      return legeLaufAn(tx, nutzer, regionId);
    }),
  );
}

async function insertRegion(
  tx: Tx,
  nutzer: Urheber,
  name: string,
  bbox: [number, number, number, number],
): Promise<string> {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const rows = (await tx.execute(
    sql`insert into region (name, gebiet)
        values (${name}, ST_SetSRID(ST_MakeEnvelope(${minLng}, ${minLat}, ${maxLng}, ${maxLat}), 4326))
        returning id`,
  )) as unknown as Array<{ id: string }>;
  const regionId = rows[0]!.id;
  await protokolliere(tx, {
    art: "region_angelegt",
    entitaet: "region",
    id: regionId,
    benutzerId: nutzer.id,
    benutzerEmail: nutzer.email,
    text: `Region „${name}" angelegt`,
  });
  return regionId;
}

/** Weg 1: Fokusregion sofort anlegen (ohne Lauf). */
export function erstelleRegion(
  nutzer: Urheber,
  name: string,
  bbox: [number, number, number, number],
): Promise<string> {
  return withDb((db) => db.transaction((tx) => insertRegion(tx, nutzer, name, bbox)));
}

/** Weg 2: Region zeichnen UND direkt Projekt starten – nur dann wird persistiert. */
export function erstelleRegionUndStarte(
  nutzer: Urheber,
  name: string,
  bbox: [number, number, number, number],
): Promise<{ regionId: string; laufId: string }> {
  return withDb((db) =>
    db.transaction(async (tx) => {
      const regionId = await insertRegion(tx, nutzer, name, bbox);
      const laufId = await legeLaufAn(tx, nutzer, regionId);
      return { regionId, laufId };
    }),
  );
}
