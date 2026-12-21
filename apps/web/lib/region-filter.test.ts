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
  it("Array-Form aus searchParams: nur archivierte Werte → Schluessel weg", () => {
    const { sp } = ohneArchivierteRegionen({ region: ["r-alt"] }, ARCHIV);
    expect(sp.region).toBeUndefined();
  });
  // Review #243: akteure. liest alle Werte und trimmt — die Regel muss jeden Wert pruefen.
  it("wiederholter Schluessel: archivierte ID im zweiten Wert wird entfernt, Form bleibt Array", () => {
    const { sp, hinweise } = ohneArchivierteRegionen({ region: ["r-aktiv", "r-alt"] }, ARCHIV);
    expect(sp.region).toEqual(["r-aktiv"]);
    expect(hinweise).toEqual([archivRegionHinweis("Kraichgau")]);
  });
  it("wiederholter Schluessel: aktive ID im zweiten Wert bleibt erhalten", () => {
    const { sp } = ohneArchivierteRegionen({ region: ["r-alt", "r-aktiv2"] }, ARCHIV);
    expect(sp.region).toEqual(["r-aktiv2"]);
  });
  it("Leerzeichen nach dem Komma: archivierte ID wird trotzdem erkannt", () => {
    const { sp, hinweise } = ohneArchivierteRegionen({ region: "r-aktiv, r-alt" }, ARCHIV);
    expect(sp.region).toBe("r-aktiv");
    expect(hinweise).toHaveLength(1);
  });
  it("dieselbe archivierte ID zweimal: ein Hinweis", () => {
    const { sp, hinweise } = ohneArchivierteRegionen({ region: ["r-alt", "r-alt,r-aktiv"] }, ARCHIV);
    expect(sp.region).toEqual(["r-aktiv"]);
    expect(hinweise).toHaveLength(1);
  });
});
