/**
 * Betrieb 21.12.2026: Bewertung der Job-Probe-Faelle, die an einem ANDEREN
 * Stichtag laufen als der Vorlauf — als reine Funktionen, damit Gruen und Rot
 * ohne Datenbank pruefbar sind (job-probe-faelle.test.ts).
 *
 * Regel: Ein Fall prueft den Probe-Strom (seine Inbox-Zeilen), nicht die
 * globalen Zaehler des Laufs. Die Zaehler zaehlen den ganzen Preview-Bestand
 * mit: Bestands-Stroeme, deren Frist in das Fenster des spaeteren Stichtags
 * faellt, liefern dort eigene Vorab- und Ablauf-Hinweise (Rot 07.10.2026 bei
 * `abgelaufen`, Rot 21.12.2026 bei `laeuftAb`, Lauf 50819009549). Global
 * bleibt nur, was an demselben Stichtag wie ein vorheriger Vollauf geprueft
 * wird — dort ist der Bestand schon zugestellt (Idempotenz).
 */

export interface InboxZeile {
  typ: string;
  zustand: string;
  empfaenger_id: string;
  bezugsdatum: string | null;
}

/**
 * Fall 2 „spaeterer Stichtag": am Probe-Strom genau zwei Zeilen — Ablauf-
 * Hinweis offen, Vorab-Hinweis erledigt, beide an den Pruefer, gleiches
 * Bezugsdatum. Kein offener Vorab-Hinweis am Probe-Strom. Die Zaehler des
 * Laufs nur als Untergrenze fuer das, was der Probe-Strom selbst beitraegt.
 */
export function fall2SpaetererStichtag(
  lauf: { abgelaufen: number; vorabErledigt: number },
  probeStrom: InboxZeile[],
  pruefer: string,
): boolean {
  return (
    lauf.abgelaufen >= 1 &&
    lauf.vorabErledigt >= 1 &&
    probeStrom.length === 2 &&
    probeStrom.some((z) => z.typ === "verifikation_abgelaufen" && z.zustand === "offen" && z.empfaenger_id === pruefer) &&
    probeStrom.some((z) => z.typ === "verifikation_laeuft_ab" && z.zustand === "erledigt" && z.empfaenger_id === pruefer) &&
    !probeStrom.some((z) => z.typ === "verifikation_laeuft_ab" && z.zustand === "offen") &&
    new Set(probeStrom.map((z) => z.bezugsdatum)).size === 1
  );
}

/**
 * Fall 4 (D3 / ohne Beleg): kein neuer Hinweis am Probe-Strom — die offenen
 * Verifikations-Zeilen nach dem Lauf sind keine anderen als vorher. Der Lauf
 * davor (Fall 3) ist bedingt; ohne ihn waere Fall 4 der erste Lauf an `heute`
 * nach dem spaeteren Stichtag und zaehlte den Bestand mit.
 */
export function keinNeuerHinweis(vorher: InboxZeile[], nachher: InboxZeile[]): boolean {
  const schluessel = (z: InboxZeile) => `${z.typ}|${z.empfaenger_id}|${z.bezugsdatum ?? ""}`;
  const alt = new Set(vorher.filter((z) => z.zustand === "offen").map(schluessel));
  return nachher.filter((z) => z.zustand === "offen").every((z) => alt.has(schluessel(z)));
}
