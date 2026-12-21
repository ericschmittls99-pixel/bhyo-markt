/**
 * E78: Baustein Archivieren/Wiederherstellen ohne Datenbank — Rechte je Rolle
 * (fail closed), Zustandspruefung, genau ein Protokoll-Ereignis je Aktion,
 * und dass ausschliesslich region.archiviert_am geschrieben wird. Gegen echte
 * Zeilen (Lesepfade, Zaehlvergleich, Zeilensperre) prueft
 * scripts/region-archiv-probe.ts in der Wegwerf-DB.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const protokolliere = vi.fn(async () => ({ id: "p" }));
vi.mock("@/lib/protokoll", async (orig) => ({ ...(await orig<typeof import("@/lib/protokoll")>()), protokolliere }));

const {
  KEIN_RECHT,
  NICHT_ARCHIVIERT,
  PROJEKT_ARCHIVIERT,
  REGION_FEHLT,
  SCHON_ARCHIVIERT,
  pruefeRegionStartbar,
  regionArchivierenInTx,
  regionWiederherstellenInTx,
} = await import("@/lib/region-schreibweg");

const R = "00000000-0000-4000-8000-0000000078a1";
const nutzer = (rolle: "betrachter" | "bearbeiter" | "pruefer" | "admin") => ({ id: `u-${rolle}`, email: `${rolle}@bhyo.de`, rolle });

/** Attrappe einer Transaktion: liefert die Region (oder keine) und zeichnet Updates und Sperrmodus auf. */
function attrappe(zeile: { id: string; name: string; archiviert: boolean } | null) {
  const updates: Record<string, unknown>[] = [];
  const sperren: string[] = [];
  const tx = {
    select: () => ({
      from: () => ({
        where: () => ({
          for: async (modus: string) => {
            sperren.push(modus);
            return zeile ? [zeile] : [];
          },
        }),
      }),
    }),
    update: () => ({
      set: (werte: Record<string, unknown>) => ({
        where: async () => {
          updates.push(werte);
        },
      }),
    }),
  };
  return { tx: tx as never, updates, sperren };
}

beforeEach(() => protokolliere.mockClear());

describe("E78 regionArchivierenInTx", () => {
  it.each(["bearbeiter", "pruefer", "admin"] as const)("%s archiviert: nur archiviert_am (+ updated_at), ein Ereignis region_archiviert", async (rolle) => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: false });
    expect(await regionArchivierenInTx(a.tx, nutzer(rolle), R)).toEqual({ name: "Kraichgau" });
    expect(a.sperren).toEqual(["update"]);
    expect(a.updates).toHaveLength(1);
    expect(Object.keys(a.updates[0]!).sort()).toEqual(["archiviertAm", "updatedAt"]);
    expect(protokolliere).toHaveBeenCalledTimes(1);
    expect((protokolliere.mock.calls[0] as unknown[])[1]).toMatchObject({
      art: "region_archiviert",
      entitaet: "region",
      id: R,
      benutzerId: `u-${rolle}`,
      text: "Projekt „Kraichgau“ archiviert",
    });
  });
  it("Betrachter → abgewiesen, ohne Lesen, Update oder Ereignis", async () => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: false });
    await expect(regionArchivierenInTx(a.tx, nutzer("betrachter"), R)).rejects.toMatchObject({ message: KEIN_RECHT, status: 403 });
    expect(a.sperren).toEqual([]);
    expect(a.updates).toEqual([]);
    expect(protokolliere).not.toHaveBeenCalled();
  });
  it("unbekannte Rolle (fail closed) → abgewiesen", async () => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: false });
    await expect(regionArchivierenInTx(a.tx, { id: "x", email: "x@bhyo.de", rolle: "gast" as never }, R)).rejects.toMatchObject({ status: 403 });
    expect(protokolliere).not.toHaveBeenCalled();
  });
  it("schon archiviert → 409, kein Update, kein Ereignis", async () => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: true });
    await expect(regionArchivierenInTx(a.tx, nutzer("admin"), R)).rejects.toMatchObject({ message: SCHON_ARCHIVIERT, status: 409 });
    expect(a.updates).toEqual([]);
    expect(protokolliere).not.toHaveBeenCalled();
  });
  it("unbekannte Region → 404", async () => {
    const a = attrappe(null);
    await expect(regionArchivierenInTx(a.tx, nutzer("admin"), R)).rejects.toMatchObject({ message: REGION_FEHLT, status: 404 });
    expect(protokolliere).not.toHaveBeenCalled();
  });
});

describe("E78 regionWiederherstellenInTx", () => {
  it("bearbeiter stellt wieder her: archiviert_am = null, ein Ereignis region_wiederhergestellt", async () => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: true });
    await regionWiederherstellenInTx(a.tx, nutzer("bearbeiter"), R);
    expect(a.updates[0]).toMatchObject({ archiviertAm: null });
    expect(protokolliere).toHaveBeenCalledTimes(1);
    expect((protokolliere.mock.calls[0] as unknown[])[1]).toMatchObject({ art: "region_wiederhergestellt", entitaet: "region", id: R });
  });
  it("Betrachter → abgewiesen", async () => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: true });
    await expect(regionWiederherstellenInTx(a.tx, nutzer("betrachter"), R)).rejects.toMatchObject({ message: KEIN_RECHT, status: 403 });
    expect(a.updates).toEqual([]);
    expect(protokolliere).not.toHaveBeenCalled();
  });
  it("nicht archiviert → 409", async () => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: false });
    await expect(regionWiederherstellenInTx(a.tx, nutzer("admin"), R)).rejects.toMatchObject({ message: NICHT_ARCHIVIERT, status: 409 });
    expect(protokolliere).not.toHaveBeenCalled();
  });
});

describe("E78 pruefeRegionStartbar (projekt.starten)", () => {
  it("archivierte Region → 409 mit Zeilensperre share", async () => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: true });
    await expect(pruefeRegionStartbar(a.tx, R)).rejects.toMatchObject({ message: PROJEKT_ARCHIVIERT, status: 409 });
    expect(a.sperren).toEqual(["share"]);
  });
  it("aktive Region → startbar", async () => {
    const a = attrappe({ id: R, name: "Kraichgau", archiviert: false });
    await expect(pruefeRegionStartbar(a.tx, R)).resolves.toBeUndefined();
  });
  it("unbekannte Region → 404 statt FK-Fehler", async () => {
    await expect(pruefeRegionStartbar(attrappe(null).tx, R)).rejects.toMatchObject({ status: 404 });
  });
});
