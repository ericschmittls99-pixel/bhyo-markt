import { AuswertungAnsicht } from "@/components/auswertung/AuswertungAnsicht";
import type { FacettenChipDef } from "@/components/stroeme/FacettenChips";
import {
  auswahlZeile,
  belegtypZeilen,
  clusterZeilen,
  jahresBalken,
  kpiKarten,
  outputJahre,
  outputMengen,
  outputPotenzialZeilen,
  outputPreisZeilen,
  potenzialZeilen,
  preisKorridorZeilen,
  qualitaetsDaten,
  saisonDaten,
  statusZeilen,
  verifZeilen,
} from "@/lib/auswertung-modell";
import {
  ALLE_FENSTER_KATEGORIEN,
  wendeFensterAn,
  type FensterKategorie,
} from "@/lib/fenster";
import { leseSortierung } from "@/lib/auswertung-sortierung";
import { kalendertag } from "@/lib/datum";
import { CLUSTER_LABEL, OUTPUT_LABEL } from "@/lib/farben";
import {
  ladeAlleVergaben,
  ladeErsteAenderung,
  ladeHistorie,
  ladeArchivierteRegionen,
  ladeRegionOptionen,
  ladeStroeme,
} from "@/lib/stroeme";
import {
  facettenOptionen,
  filterAusSearchParams,
  filterStroemeMitBericht,
  nichtBeruecksichtigtText,
  ohneArchivierteRegionen,
  type SearchParamsRoh,
  type Strom,
} from "@/lib/stroeme-modell";
import { preisKorridorEinzel } from "@/lib/preiskorridor-einzel";
import { filterHinweis, filterLabel, leiste } from "@/lib/filter-modell";
import { reichereVerfuegbarkeitAn } from "@/lib/verfuegbarkeit";
import { ladeWirdFreiStufen } from "@/lib/wird-frei-server";
import { withDb } from "@/lib/db";
import { heuteBerlin } from "@/lib/datum";
import { fensterAusJahren, leseZeitbezug } from "@/lib/zeitbezug";
import { cookies } from "next/headers";
import { parseUiState, UI_COOKIE } from "@/lib/ui-state";
import { baeumeAus, hierarchienFuer } from "@/lib/leiste-hierarchien";

export const dynamic = "force-dynamic";

function ersterWert(v: string | string[] | undefined): string {
  const s = Array.isArray(v) ? v[0] : v;
  return s ?? "";
}

/**
 * auswertung. (V2, AP1i PR 7): Bento-Dashboard. Der Datenpfad laeuft wie bei
 * karte. ueber die getesteten PR-3-Mapper (ladeStroeme) und die pure
 * Filter-/Kennzahlenlogik (filterStroeme, auswertung-modell) — es gibt keine
 * SQL-Aggregation und keine sql<number>-Behauptung mehr (Schritt 0, PR 7).
 * Zeitpunkte entstehen hier an der Seitengrenze, nie im Modell.
 */
export default async function AuswertungPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRoh>;
}) {
  const spRoh = await searchParams;
  // E78: archivierte Regions-IDs wirken nicht, die Leiste benennt sie.
  const { sp, hinweise: archivHinweise } = ohneArchivierteRegionen(
    spRoh,
    spRoh.region ? await ladeArchivierteRegionen() : [],
  );
  const filter = filterAusSearchParams(sp);
  // Kein Alle-Tab (Spec-Aenderung Eric): die Kacheln sind artrein, ohne
  // Parameter (z. B. von karte. kommend) gilt Feedstock.
  const sichtRoh = ersterWert(sp.sicht);
  const sicht = sichtRoh === "outputs" ? ("outputs" as const) : ("feedstock" as const);
  const art = sicht === "outputs" ? ("output" as const) : ("biomasse" as const);

  const [poolRoh, regionen, vergabenMap] = await Promise.all([
    ladeStroeme(art),
    ladeRegionOptionen(),
    ladeAlleVergaben(art),
  ]);

  const jetzt = new Date();
  const heuteIso = kalendertag(jetzt);
  // E62: der Verifikationszustand kommt aus dem Loader (strom_verifikation).
  const pool = poolRoh;
  const aktuellesJahr = Number(heuteIso.slice(0, 4));
  // E39: Sortierung der Akkordeon-Eintraege (Standard = Modellreihenfolge).
  const sortierung = leseSortierung(ersterWert(sp.awsort) || undefined);

  // Zeitbezug (AP1j PR 4), seit E41 aus lib/zeitbezug.ts — dieselbe
  // Ableitung nutzt der Export aus auswertung.
  const { zeitmodus, agg, jahre, poolAchse } = leseZeitbezug(sp, pool, aktuellesJahr);

  // E41: Der Verfuegbarkeitsstatus wird gegen das FENSTER abgeleitet (Jahr
  // bzw. Zeitraum aus E39), nicht gegen heute — dieselbe Ableitung wie in
  // stroeme./karte. (dort ist der Bezug der Stichtag), derselbe Filter aus
  // dem Modell. Danach skaliert wendeFensterAn die Mengen monatsscharf; die
  // Status-Auswahl bestimmt dort nur noch, welche Monatskategorien zaehlen.
  // E70: Staffel aus den Parametern (Stichtag heute), damit die Pille ueberall gleich urteilt.
  const stufen = await withDb((db) => ladeWirdFreiStufen(db, heuteBerlin()));
  const poolImFenster = reichereVerfuegbarkeitAn(pool, vergabenMap, fensterAusJahren(jahre), stufen);
  const { stroeme: recsHeute, nichtBeruecksichtigt } = filterStroemeMitBericht(
    poolImFenster,
    filter,
    "auswertung",
  );
  const recs = wendeFensterAn(
    recsHeute,
    vergabenMap,
    jahre,
    filter.verfuegbarkeit,
    agg,
  );
  const fensterKats: ReadonlySet<FensterKategorie> | null =
    filter.verfuegbarkeit.length
      ? new Set(
          ALLE_FENSTER_KATEGORIEN.filter((k) =>
            filter.verfuegbarkeit.includes(k),
          ),
        )
      : null;

  // Facetten identisch zu karte. (geteiltes Filterschema, Delta 1.4),
  // je sicht: Feedstock -> Cluster/Materialart, Outputs -> Gruppe/Output.
  const opt = facettenOptionen(art, recs, regionen, CLUSTER_LABEL);
  const gruppeOptionen = Object.entries(OUTPUT_LABEL).map(([wert, label]) => ({
    wert,
    label,
  }));

  // E32: Leiste aus dem Filtermodell statt einer eigenen Liste.
  const optionen: Record<string, { wert: string; label: string }[]> = {
    region: opt.region ?? [],
    cluster: opt.cluster ?? [],
    materialart: opt.materialart ?? [],
    gruppe: gruppeOptionen,
    produkt: opt.produkt ?? [],
    qualitaet: opt.qualitaet ?? [],
    status: opt.status ?? [],
    verfuegbarkeit: opt.verfuegbarkeit ?? [],
    belegtyp: opt.belegtyp ?? [],
  };
  // Auf-/Zuklappzustand der Filterleiste wie in den anderen Ansichten.
  const ui = parseUiState((await cookies()).get(UI_COOKIE)?.value);
  const lst = leiste(
    "auswertung",
    sicht,
    filter as unknown as Record<string, unknown>,
    optionen,
  );
  // F5 PR B: Die Baeume kommen aus dem UNGEFILTERTEN Pool — der Baum zeigt
  // den Bestand, nicht die aktuelle Auswahl; sonst verschwaenden beim
  // Filtern die Aeste, ueber die man zurueckwaehlen wollte.
  const baeume = baeumeAus(pool);
  const hierarchien = hierarchienFuer(baeume, filter as unknown as Record<string, unknown>);

  const facetten: FacettenChipDef[] = [...lst.haupt, ...lst.weitere]
    .filter((e) => e.def.typ === "facette" || e.def.typ === "hierarchie")
    .map((e) => ({
      key: e.def.params[0]!,
      label: filterLabel(e.def, "auswertung"),
      hinweis: filterHinweis(e.def, "auswertung"),
      optionen: e.optionen,
      hierarchie: hierarchien[e.def.key],
    }));
  const { auswahl, bereich, irgendeinFilter } = lst;
  const bereichKeys = lst.bereichParams;

  // Detail wie karte. (eine Detailansicht, zwei Einstiegspunkte): Strom nicht
  // im Pool (Filter/500er-Limit) -> gezielt nachladen, Art unbekannt.
  const detailId = ersterWert(sp.detail);
  let detailStrom: Strom | null = detailId
    ? (pool.find((s) => s.id === detailId) ?? null)
    : null;
  if (detailId && !detailStrom)
    detailStrom =
      (await ladeStroeme("biomasse", detailId))[0] ??
      (await ladeStroeme("output", detailId))[0] ??
      null;
  const [historie, ersteAenderung] = detailStrom
    ? await Promise.all([
        ladeHistorie(detailStrom.art, detailStrom.id),
        ladeErsteAenderung(detailStrom.art, detailStrom.id),
      ])
    : [[], null];
  const begruendung =
    ersteAenderung && ersteAenderung.includes(": ")
      ? ersteAenderung.slice(ersteAenderung.indexOf(": ") + 2)
      : null;

  return (
    <AuswertungAnsicht
      kpis={kpiKarten(recs, sicht, agg === "summe")}
      auswahlText={auswahlZeile(recs)}
      anzahl={recs.length}
      cluster={sicht === "feedstock" ? clusterZeilen(pool, recs, sicht, sortierung) : null}
      qualitaet={qualitaetsDaten(recs)}
      status={statusZeilen(recs)}
      saison={saisonDaten(recs)}
      belegtypen={belegtypZeilen(recs)}
      jahre={
        sicht === "feedstock"
          ? jahresBalken(recsHeute, aktuellesJahr, vergabenMap, fensterKats)
          : null
      }
      potenzial={sicht === "feedstock" ? potenzialZeilen(pool, recs) : []}
      preisKorridore={sicht === "feedstock" ? preisKorridorZeilen(pool, recs) : []}
      outMengen={sicht === "outputs" ? outputMengen(pool, recs, sortierung) : null}
      outPotenzial={sicht === "outputs" ? outputPotenzialZeilen(pool, recs) : null}
      outPreise={sicht === "outputs" ? outputPreisZeilen(pool, recs) : null}
      outJahre={
        sicht === "outputs"
          ? outputJahre(recsHeute, aktuellesJahr, vergabenMap, fensterKats)
          : null
      }
      verif={verifZeilen(recs)}
      facetten={facetten}
      auswahl={auswahl}
      bereich={bereich}
      bereichKeys={bereichKeys}
      ruecksetzParams={lst.ruecksetzParams}
      offenInitial={!!ui.filterOffen?.auswertung}
      zurueckgehalten={lst.zurueckgehalten.map((f) => f.label)}
      hinweise={[...archivHinweise, ...nichtBeruecksichtigt.map(nichtBeruecksichtigtText)]}
      sicht={sicht}
      zeitmodus={zeitmodus}
      agg={agg}
      jahreAuswahl={jahre}
      poolAchse={poolAchse}
      sortierung={sortierung}
      irgendeinFilter={irgendeinFilter}
      detailStrom={detailStrom}
      historie={historie}
      begruendung={begruendung}
      preisKorridor={detailStrom ? preisKorridorEinzel(detailStrom, pool, { cluster: CLUSTER_LABEL }) : null}
    />
  );
}
