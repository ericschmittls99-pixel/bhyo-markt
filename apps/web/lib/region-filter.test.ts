/**
 * E78: Eine archivierte Regions-ID in ?region= wirkt nicht und wird benannt;
 * aktive und unbekannte IDs bleiben, wie sie sind. Danach filtert das Modell
 * (filterStroemeMitBericht) ohne die archivierte Region.
 */
import { describe, expect, it } from "vitest";

import { archivRegionHinweis, filterAusSearchParams, ohneArchivierteRegionen } from "@/lib/stroeme-modell";

const ARCHIV = [{ id: "r-alt", name: "Kraichgau" }];

describe("E78 ohneArchivierteRegionen", () => {
  it("entfernt die archivierte ID und nennt sie in der Leiste", () => {
    const { sp, hinweise } = ohneArchivierteRegionen({ region: "r-alt", sicht: "feedstock" }, ARCHIV);
    expect(sp).toEqual({ sicht: "feedstock" });
    expect(hinweise).toEqual(["Region „Kraichgau“ ist archiviert — Filter nicht angewendet"]);
    expect(filterAusSearchParams(sp).region).toEqual([]);
  });
  it("behaelt aktive IDs neben der archivierten", () => {
    const { sp, hinweise } = ohneArchivierteRegionen({ region: "r-aktiv,r-alt" }, ARCHIV);
    expect(sp.region).toBe("r-aktiv");
    expect(hinweise).toEqual([archivRegionHinweis("Kraichgau")]);
  });
  it("ohne archivierte Treffer: Eingabe unveraendert (dasselbe Objekt), keine Hinweise", () => {
    const ein = { region: "r-aktiv,r-unbekannt" };
    expect(ohneArchivierteRegionen(ein, ARCHIV)).toEqual({ sp: ein, hinweise: [] });
    expect(ohneArchivierteRegionen(ein, ARCHIV).sp).toBe(ein);
    expect(ohneArchivierteRegionen({}, ARCHIV)).toEqual({ sp: {}, hinweise: [] });
  });
  it("Array-Form aus searchParams (erster Wert, wie filterAusSearchParams)", () => {
    const { sp } = ohneArchivierteRegionen({ region: ["r-alt"] }, ARCHIV);
    expect(sp.region).toBeUndefined();
  });
});
