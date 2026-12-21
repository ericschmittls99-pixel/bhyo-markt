"use server";

import { revalidatePath } from "next/cache";

import { withDb } from "@/lib/db";
import { RegionAbgewiesen, regionArchivierenInTx, regionWiederherstellenInTx } from "@/lib/region-schreibweg";
import { rechtFuerAction } from "@/lib/rechte/wache";
import type { Handelnder } from "@/lib/strom-schreibweg";
import type { AktionErgebnis } from "@/lib/stroeme-actions";

/**
 * E78: Projekt (Fokusregion) archivieren / wiederherstellen. Wache am Eingang
 * (Rollenstufe, fail closed), dann der Baustein lib/region-schreibweg.ts in
 * EINER Transaktion: darf → Update → protokolliere(tx). Die Oberflaeche
 * (planer.-Tabelle, Karten-Popover, Toast „Rückgängig") ruft nur diese beiden.
 */
function meldung(e: unknown, standard: string): string {
  return e instanceof RegionAbgewiesen ? e.message : standard;
}

function aktualisiere() {
  // Sidebar (Layout), planer., karte. und die Filter lesen die Regionen je Seitenaufruf.
  revalidatePath("/", "layout");
}

export async function regionArchivieren(id: string): Promise<AktionErgebnis> {
  const wache = await rechtFuerAction("region.archivieren");
  if ("fehler" in wache) return wache;
  const handelnder: Handelnder = { id: wache.zugang.id, email: wache.email, rolle: wache.zugang.rolle };
  try {
    await withDb((db) => db.transaction((tx) => regionArchivierenInTx(tx, handelnder, id)));
  } catch (e) {
    return { ok: false, fehler: meldung(e, "Archivieren fehlgeschlagen.") };
  }
  aktualisiere();
  return { ok: true };
}

export async function regionWiederherstellen(id: string): Promise<AktionErgebnis> {
  const wache = await rechtFuerAction("region.wiederherstellen");
  if ("fehler" in wache) return wache;
  const handelnder: Handelnder = { id: wache.zugang.id, email: wache.email, rolle: wache.zugang.rolle };
  try {
    await withDb((db) => db.transaction((tx) => regionWiederherstellenInTx(tx, handelnder, id)));
  } catch (e) {
    return { ok: false, fehler: meldung(e, "Wiederherstellen fehlgeschlagen.") };
  }
  aktualisiere();
  return { ok: true };
}
