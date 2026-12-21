/**
 * E78: Projekte archivieren statt loeschen — Probe gegen die Wegwerf-DB
 * (Migration 0061), alles in einer zurueckgerollten Transaktion. Gerufen
 * werden die ECHTEN Bausteine: die Lesepfade aus lib/regionen.ts (dieselben,
 * die Sidebar, Karte, Filter, Suche und planer. nutzen) und der Schreibweg
 * aus lib/region-schreibweg.ts (Rechte → Update → Protokoll).
 *
 * Faelle:
 *  1. Ausgangslage: Region A (mit Lauf, akteur_interesse, Strom im Gebiet) in
 *     allen Standard-Lesepfaden.
 *  2. Betrachter archiviert → abgewiesen (403), kein Ereignis, A unveraendert.
 *  3. Bearbeiter archiviert → genau ein Ereignis region_archiviert; A fehlt in
 *     allen Standard-Lesepfaden (Optionen, Umrisse, Fokusregionen, Karten-
 *     Suche), steht mit Schalter (mitArchivierten) und in archivierteRegionen;
 *     der Regionsfilter ignoriert die ID mit Hinweis.
 *  4. Zaehlvergleich: Laeufe, Interessen, Stroeme, Belege unveraendert; der
 *     Strom liegt raeumlich weiter in A (Zugehoerigkeit bleibt).
 *  5. projekt.starten auf A → abgewiesen (409), kein neuer Lauf.
 *  6. Doppelt archivieren → 409 (Rot-Fall der Zustandspruefung).
 *  7. Wiederherstellen → ein Ereignis region_wiederhergestellt, A wieder
 *     ueberall da, Zaehlung weiter unveraendert.
 */
import { createSql } from "@bhyo/db";
import * as schema from "@bhyo/db/schema";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";

import type { AppDb } from "../lib/db";
import { sucheKarte } from "../lib/karte-modell";
import {
  RegionAbgewiesen,
  pruefeRegionStartbar,
  regionArchivierenInTx,
  regionWiederherstellenInTx,
} from "../lib/region-schreibweg";
import { ARCHIVIERT_SUFFIX, archivierteRegionen, fokusregionen, regionIdsAm, regionNamenAm, regionOptionen, regionUmrisse } from "../lib/regionen";
import { ohneArchivierteRegionen } from "../lib/stroeme-modell";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL fehlt.");
  process.exit(2);
}
const verbindung = createSql(url, { max: 1 });
const db = drizzle(verbindung, { schema });
const ROLLBACK = "__rollback__";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const BEARB = "00000000-0000-4000-8000-0000000078b1";
const BETR = "00000000-0000-4000-8000-0000000078b2";
const AKTEUR = "00000000-0000-4000-8000-0000000078b3";
const REGION_A = "00000000-0000-4000-8000-0000000078b4";
const REGION_B = "00000000-0000-4000-8000-0000000078b5";
const STROM = "00000000-0000-4000-8000-0000000078b6";
const NAME_A = "E78 Probe Archivregion";
const NAME_B = "E78 Probe Nachbarregion";

const bearbeiter = { id: BEARB, email: "e78probe-bearb@example.invalid", rolle: "bearbeiter" as const };
const betrachterin = { id: BETR, email: "e78probe-betr@example.invalid", rolle: "betrachter" as const };

async function main() {
  const ziel = new URL(url!);
  console.log(`REGIONARCHIVPROBE host=${ziel.hostname} db=${ziel.pathname.slice(1)}`);
  const fehler: string[] = [];
  const pruefe = (name: string, ok: boolean, ist: unknown) => {
    console.log(`${ok ? "OK " : "ROT"} ${name}: ${JSON.stringify(ist)}`);
    if (!ok) fehler.push(name);
  };
  /** Erwartete Abweisung im Savepoint: Status der RegionAbgewiesen oder null (= durchgekommen). */
  const abgewiesen = async (tx: Tx, fn: (sp: Tx) => Promise<unknown>): Promise<number | string | null> => {
    try {
      await tx.transaction(async (sp) => {
        await fn(sp);
      });
      return null;
    } catch (e) {
      return e instanceof RegionAbgewiesen ? e.status : e instanceof Error ? e.message : String(e);
    }
  };

  try {
    await db.transaction(async (tx) => {
      const x = async <T,>(q: ReturnType<typeof sql>) => (await tx.execute(q)) as unknown as T[];
      const lese = tx as unknown as AppDb;
      await x(sql`insert into benutzer (id, email, name, rolle, aktiv) values
        (${BEARB}, ${bearbeiter.email}, 'E78 Probe Bearbeiter', 'bearbeiter', true),
        (${BETR}, ${betrachterin.email}, 'E78 Probe Betrachterin', 'betrachter', true)`);
      await x(sql`insert into akteur (id, name, sektor, status, sitz_plz, sitz_ort) values
        (${AKTEUR}, 'E78 Probe Akteur', 'ohne_sektor', 'entwurf', '00000', 'Probe')`);
      // Abseits jeder echten Region (Golf von Guinea), damit keine Fremdzeile mitzaehlt.
      await x(sql`insert into region (id, name, gebiet) values
        (${REGION_A}, ${NAME_A}, ST_SetSRID(ST_MakeEnvelope(0.10, 0.10, 0.20, 0.20), 4326)),
        (${REGION_B}, ${NAME_B}, ST_SetSRID(ST_MakeEnvelope(0.30, 0.10, 0.40, 0.20), 4326))`);
      await x(sql`insert into analyse_lauf (region_id, lauf_id) values (${REGION_A}, 'E78-PROBE-001')`);
      await x(sql`insert into akteur_interesse (akteur_id, region_id, status) values (${AKTEUR}, ${REGION_A}, 'entwurf')`);
      const [mat] = await x<{ code: string }>(sql`select code from materialart order by code limit 1`);
      await x(sql`insert into biomassestrom (id, akteur_id, materialart_code, menge_roh_fm, zeitraum_von, zeitraum_bis, saisonalitaet, status, standort_geom)
        values (${STROM}, ${AKTEUR}, ${mat!.code}, 100, '2026-01-01', null, '[100,100,100,100,100,100,100,100,100,100,100,100]'::jsonb, 'entwurf',
                ST_SetSRID(ST_MakePoint(0.15, 0.15), 4326))`);

      const zaehle = async () =>
        (
          await x<{ laeufe: number; interessen: number; stroeme: number; belege: number; regionen: number; im_gebiet: number }>(sql`select
            (select count(*)::int from analyse_lauf) as laeufe,
            (select count(*)::int from akteur_interesse) as interessen,
            (select count(*)::int from biomassestrom) as stroeme,
            (select count(*)::int from beleg) as belege,
            (select count(*)::int from region) as regionen,
            (select count(*)::int from biomassestrom s join region r on ST_Contains(r.gebiet, s.standort_geom) where r.id = ${REGION_A}) as im_gebiet`)
        )[0]!;
      const ereignisse = async (art: string) =>
        (await x<{ n: number }>(sql`select count(*)::int as n from aenderung where entitaet_id = ${REGION_A} and art::text = ${art}`))[0]!.n;
      /** Raeumliche Zugehoerigkeit am Strom — dieselben Teilabfragen wie ladeStroeme (lib/stroeme.ts). */
      const amStrom = async () => {
        const [z] = await tx
          .select({ ids: regionIdsAm(schema.biomassestrom.standortGeom), namen: regionNamenAm(schema.biomassestrom.standortGeom) })
          .from(schema.biomassestrom)
          .where(eq(schema.biomassestrom.id, STROM));
        const liste = (v: unknown) => (typeof v === "string" ? (JSON.parse(v) as string[]) : (v as string[]));
        return { ids: liste(z!.ids), namen: liste(z!.namen) };
      };
      /** Wo steht A? — je Standard-Lesepfad und mit Schalter. */
      const sichtbarkeit = async () => {
        const optionen = await regionOptionen(lese);
        return {
          optionen: optionen.some((r) => r.id === REGION_A),
          umrisse: (await regionUmrisse(lese)).some((r) => r.id === REGION_A),
          fokus: (await fokusregionen(lese)).some((r) => r.id === REGION_A),
          suche: sucheKarte([], optionen, NAME_A).some((t) => t.typ === "region" && t.id === REGION_A),
          nachbarB: optionen.some((r) => r.id === REGION_B),
          mitSchalterOptionen: (await regionOptionen(lese, { mitArchivierten: true })).some((r) => r.id === REGION_A),
          mitSchalterUmrisse: (await regionUmrisse(lese, { mitArchivierten: true })).some((r) => r.id === REGION_A),
          // null = aktiv, Text = archiviert seit, "fehlt" = Zeile nicht geliefert.
          mitSchalterFokus: ((z) => (z ? z.archiviertAm : "fehlt"))((await fokusregionen(lese, { mitArchivierten: true })).find((r) => r.id === REGION_A)),
          archiviertListe: (await archivierteRegionen(lese)).some((r) => r.id === REGION_A),
        };
      };

      // 1. Ausgangslage
      const vorher = await zaehle();
      const s1 = await sichtbarkeit();
      pruefe(
        "1 Ausgangslage: A in Optionen, Umrissen, Fokusregionen und Karten-Suche; nicht archiviert",
        s1.optionen && s1.umrisse && s1.fokus && s1.suche && s1.nachbarB && !s1.archiviertListe && s1.mitSchalterFokus === null && vorher.im_gebiet === 1,
        { ...s1, imGebiet: vorher.im_gebiet },
      );

      const z1 = await amStrom();
      pruefe("1b Strom: Region A mit Namen ohne Zusatz", JSON.stringify(z1) === JSON.stringify({ ids: [REGION_A], namen: [NAME_A] }), z1);

      // 2. Betrachter → abgewiesen
      const r2 = await abgewiesen(tx, (sp) => regionArchivierenInTx(sp, betrachterin, REGION_A));
      const s2 = await sichtbarkeit();
      pruefe("2 Betrachter archiviert → 403, kein Ereignis, A weiter sichtbar", r2 === 403 && (await ereignisse("region_archiviert")) === 0 && s2.optionen, { r2, optionen: s2.optionen });

      // 3. Bearbeiter archiviert
      await regionArchivierenInTx(tx, bearbeiter, REGION_A);
      const s3 = await sichtbarkeit();
      const n3 = await ereignisse("region_archiviert");
      const [urheber] = await x<{ benutzer_id: string }>(sql`select benutzer_id::text from aenderung where entitaet_id = ${REGION_A} and art::text = 'region_archiviert'`);
      pruefe("3a genau ein Ereignis region_archiviert, Urheber Bearbeiter", n3 === 1 && urheber?.benutzer_id === BEARB, { n3, urheber });
      pruefe(
        "3b A fehlt in allen Standard-Lesepfaden (Optionen, Umrisse, Fokusregionen, Karten-Suche), Nachbar B bleibt",
        !s3.optionen && !s3.umrisse && !s3.fokus && !s3.suche && s3.nachbarB,
        s3,
      );
      pruefe(
        "3c mit Schalter (mitArchivierten) und in archivierteRegionen steht A, mit Zeitpunkt",
        s3.mitSchalterOptionen && s3.mitSchalterUmrisse && typeof s3.mitSchalterFokus === "string" && s3.mitSchalterFokus !== "fehlt" && s3.archiviertListe,
        s3,
      );
      const filter = ohneArchivierteRegionen({ region: `${REGION_A},${REGION_B}` }, await archivierteRegionen(lese));
      pruefe(
        "3d Regionsfilter ignoriert die archivierte ID mit Hinweis, B bleibt",
        filter.sp.region === REGION_B && filter.hinweise.length === 1 && filter.hinweise[0]!.includes(NAME_A),
        filter,
      );

      // 4. Zaehlvergleich
      const nachArchiv = await zaehle();
      pruefe("4 Zaehlvergleich nach Archivieren: alles unveraendert, Strom liegt raeumlich weiter in A", JSON.stringify(nachArchiv) === JSON.stringify(vorher), { vorher, nachArchiv });

      const z4 = await amStrom();
      pruefe(
        "4b Strom: Zugehoerigkeit bleibt (ID), Name traegt „(archiviert)“",
        JSON.stringify(z4) === JSON.stringify({ ids: [REGION_A], namen: [NAME_A + ARCHIVIERT_SUFFIX] }),
        z4,
      );

      // 5. projekt.starten auf A
      const r5 = await abgewiesen(tx, (sp) => pruefeRegionStartbar(sp, REGION_A));
      const r5b = await abgewiesen(tx, (sp) => pruefeRegionStartbar(sp, REGION_B));
      pruefe("5 projekt.starten: archivierte A → 409, aktive B startbar", r5 === 409 && r5b === null, { r5, r5b });

      // 6. Doppelt archivieren
      const r6 = await abgewiesen(tx, (sp) => regionArchivierenInTx(sp, bearbeiter, REGION_A));
      pruefe("6 doppelt archivieren → 409, weiter genau ein Ereignis", r6 === 409 && (await ereignisse("region_archiviert")) === 1, { r6 });

      // 7. Wiederherstellen
      const r7a = await abgewiesen(tx, (sp) => regionWiederherstellenInTx(sp, betrachterin, REGION_A));
      await regionWiederherstellenInTx(tx, bearbeiter, REGION_A);
      const s7 = await sichtbarkeit();
      const nachher = await zaehle();
      pruefe("7a Betrachter stellt wieder her → 403", r7a === 403, { r7a });
      pruefe(
        "7b wiederhergestellt: ein Ereignis, A wieder ueberall, nicht mehr in archivierteRegionen",
        (await ereignisse("region_wiederhergestellt")) === 1 && s7.optionen && s7.umrisse && s7.fokus && s7.suche && !s7.archiviertListe && s7.mitSchalterFokus === null,
        s7,
      );
      pruefe("7c Zaehlvergleich nach Wiederherstellen: unveraendert", JSON.stringify(nachher) === JSON.stringify(vorher), { vorher, nachher });
      const z7 = await amStrom();
      pruefe("7d Strom: Name wieder ohne Zusatz", JSON.stringify(z7) === JSON.stringify(z1), z7);

      throw new Error(ROLLBACK);
    });
  } catch (e) {
    if (!(e instanceof Error) || e.message !== ROLLBACK) {
      console.error("::error::REGIONARCHIVPROBE abgebrochen: " + (e instanceof Error ? e.message : String(e)));
      await verbindung.end();
      process.exit(1);
    }
  }
  await verbindung.end();
  if (fehler.length) {
    console.error("::error::REGIONARCHIVPROBE ROT: " + fehler.join(" · "));
    process.exit(1);
  }
  console.log("REGIONARCHIVPROBE OK — alle Faelle zurueckgerollt.");
}

main();
