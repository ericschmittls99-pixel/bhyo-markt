import { describe, expect, it } from "vitest";

import { fall2SpaetererStichtag, type InboxZeile, keinNeuerHinweis } from "./job-probe-faelle";

const P1 = "p1";
const BEZUG = "2026-12-24";
const probeStromNachFall2: InboxZeile[] = [
  { typ: "verifikation_abgelaufen", zustand: "offen", empfaenger_id: P1, bezugsdatum: BEZUG },
  { typ: "verifikation_laeuft_ab", zustand: "erledigt", empfaenger_id: P1, bezugsdatum: BEZUG },
];

describe("Job-Probe Fall 2: spaeterer Stichtag, probe-gebunden", () => {
  it("bleibt gruen, wenn fremde Stroeme mit Frist im Pruefenster Vorab- und Ablauf-Hinweise bekommen", () => {
    // Fixture wie Lauf 50819009549: 16 fremde Vorab-Hinweise, 9 fremde Ablauf-Hinweise.
    const lauf = { laeuftAb: 16, abgelaufen: 10, vorabErledigt: 10 };
    expect(fall2SpaetererStichtag(lauf, probeStromNachFall2, P1)).toBe(true);
  });

  it("Gegenprobe: rot, wenn der Probe-Strom selbst einen offenen Vorab-Hinweis bekommt", () => {
    const lauf = { laeuftAb: 1, abgelaufen: 1, vorabErledigt: 1 };
    const mitVorab: InboxZeile[] = [
      { typ: "verifikation_abgelaufen", zustand: "offen", empfaenger_id: P1, bezugsdatum: BEZUG },
      { typ: "verifikation_laeuft_ab", zustand: "offen", empfaenger_id: P1, bezugsdatum: BEZUG },
    ];
    expect(fall2SpaetererStichtag(lauf, mitVorab, P1)).toBe(false);
    // Auch als dritte Zeile neben dem erwarteten Paar.
    const dritte = [...probeStromNachFall2, { typ: "verifikation_laeuft_ab", zustand: "offen", empfaenger_id: P1, bezugsdatum: "2026-12-30" }];
    expect(fall2SpaetererStichtag(lauf, dritte, P1)).toBe(false);
  });

  it("rot, wenn der Ablauf-Hinweis am Probe-Strom fehlt oder der Vorab-Hinweis nicht erledigt ist", () => {
    const lauf = { laeuftAb: 0, abgelaufen: 3, vorabErledigt: 3 };
    expect(fall2SpaetererStichtag(lauf, probeStromNachFall2.slice(1), P1)).toBe(false);
    expect(fall2SpaetererStichtag(lauf, [probeStromNachFall2[0]!, { ...probeStromNachFall2[1]!, zustand: "offen" }], P1)).toBe(false);
    expect(fall2SpaetererStichtag(lauf, probeStromNachFall2, "anderer")).toBe(false);
  });

  it("rot, wenn die Bezugsdaten am Probe-Strom auseinanderlaufen", () => {
    const lauf = { laeuftAb: 0, abgelaufen: 1, vorabErledigt: 1 };
    const zwei = [probeStromNachFall2[0]!, { ...probeStromNachFall2[1]!, bezugsdatum: "2026-12-25" }];
    expect(fall2SpaetererStichtag(lauf, zwei, P1)).toBe(false);
  });
});

describe("Job-Probe Fall 4: kein neuer Hinweis am Probe-Strom", () => {
  it("gruen ohne neue offene Zeile (fremde Zaehler spielen keine Rolle)", () => {
    expect(keinNeuerHinweis(probeStromNachFall2, probeStromNachFall2)).toBe(true);
    expect(keinNeuerHinweis(probeStromNachFall2, [])).toBe(true);
  });

  it("Gegenprobe: rot bei einem neuen offenen Hinweis am Probe-Strom", () => {
    const neu = [...probeStromNachFall2, { typ: "verifikation_abgelaufen", zustand: "offen", empfaenger_id: P1, bezugsdatum: "2026-12-19" }];
    expect(keinNeuerHinweis(probeStromNachFall2, neu)).toBe(false);
  });
});
