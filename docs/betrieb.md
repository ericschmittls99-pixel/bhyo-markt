# Betrieb — Einstellungen außerhalb des Repos, die der Code voraussetzt

Hier stehen Konfigurationen in Cloudflare und Neon, die nicht im Repo
leben, von denen der Code aber abhängt. Jeder Eintrag nennt Grund, Datum
und den Wächter, der die Einstellung im Deploy prüft. Was keinen Wächter
hat, steht als solches dabei.

## Hyperdrive: Abfrage-Cache aus (Production-Fehler, 29.09.2026)

**Einstellung:** `caching.disabled = true` an beiden Hyperdrive-Configs:

| Umgebung   | Hyperdrive-Config                 | ID                                 |
|------------|-----------------------------------|------------------------------------|
| Production | `bhyo-markt-db`                   | `2a873aa18f654dc4897b145cb24db7d7` |
| Preview    | `bhyo-markt-db-preview`           | `7bf0712cc8224c32a061ef0abea561f9` |

**Grund.** Hyperdrive cacht standardmäßig Ergebnisse lesender Abfragen
(`caching.disabled = false`, Voreinstellung beim Anlegen). Für dieses
Werkzeug ist das falsch: Jede Server-Aktion liest den aktuellen Stand und
schreibt dann. Mit Cache las die Benutzerverwaltung nach dem Anlegen einen
veralteten Stand — der neue Eintrag fehlte in der sofort neu gerenderten
Liste, und ein zweiter Versuch mit derselben Adresse ging an der
Vorprüfung vorbei ins INSERT: Unique-Verletzung (SQLSTATE 23505), beim
Nutzer ein 500er. Beobachtet auf Production am 28./29.09.2026 („neuer
Eintrag erst nach dem nächsten Seitenaufruf da").

**Umstellung** per `wrangler hyperdrive update <id> --caching-disabled true`
(Eric, OAuth-Login, PR #116):

- Preview: 29.09.2026 08:47 UTC (`modified_on` 08:47:46Z)
- Production: 29.09.2026 08:51 UTC (`modified_on` 08:51:12Z), Freigabe Eric
  nach dem Preview-Beleg

**Messung auf der Preview** (Benutzer anlegen in einstellungen., Code-Stand
12d60f2 ohne 23505-Behandlung, Screenshots in
`docs/screenshots/hyperdrive-cache/`):

| | Anlegen, sofort Liste lesen | Gleiche Adresse sofort noch einmal |
|---|---|---|
| Cache an (vorher) | Formular zurückgesetzt, **Zeile fehlt** | **Fehlerseite** „etwas ist schiefgelaufen" (Kennung 1871839046), Unique-Verletzung ungefangen |
| Cache aus (nachher) | **Zeile sofort da** | Vorprüfung greift: „Diese Adresse ist bereits eingetragen — dort die Rolle ändern." |

Damit ist der Cache als Ursache der Beobachtung „neuer Eintrag erst nach
dem nächsten Seitenaufruf da" belegt.

**Wächter.** Schritt „Hyperdrive-Waechter (Abfrage-Cache aus)" im Job
`deploy` von `.github/workflows/deploy.yml`: liest die Konfiguration der
Zielumgebung (PR → Preview, main → Production) über die Cloudflare-API
mit dem vorhandenen Deploy-Token und bricht ab, wenn `caching.disabled`
nicht `true` ist oder die Konfiguration nicht lesbar ist. Die geprüfte ID
muss in `apps/web/wrangler.jsonc` stehen, damit Wächter und Bindung nicht
auseinanderlaufen. Der Token braucht dafür das Recht **Hyperdrive: Read**
(Account-Ebene) — ohne das Recht ist der Wächter rot, nicht grün.

**Code-Seite.** Die Datenbank-Constraints bleiben die Wahrheit über
Eindeutigkeit. Schreibpfade, die vor dem INSERT/UPDATE per SELECT auf
Eindeutigkeit prüfen, fangen 23505 ab (`apps/web/lib/db-fehler.ts`) und
melden klar. Bestandsaufnahme 29.09.2026 aller Schreibpfade gegen
Unique-Constraints:

| Pfad | Unique-Constraint | Vorprüfung per SELECT? | Behandlung |
|------|-------------------|------------------------|------------|
| `lib/benutzer-actions.ts` `benutzerAnlegen` | `benutzer.email` (PK) | ja (`pruefeNeuanlage`) | 23505 → „Diese Adresse ist bereits eingetragen …" (Test) |
| `lib/beleg-server.ts` `erstelleBeleg` | `beleg.beleg_nr` | nein — Nummer aus DB-Sequenz (E29) | keine nötig |
| `lib/bewertung.ts` `naechsteLaufId` | `analyse_lauf.lauf_id`, `lauf_nummernkreis.jahr` | nein — Zähler in Transaktion mit `FOR UPDATE`, `ON CONFLICT DO NOTHING` | keine nötig |
| `lib/sperre-actions.ts` `stromZuweisen` | `strom_zuweisung_*_nutzer_uidx` | nein — `ON CONFLICT DO NOTHING` | `RETURNING` leer → „… ist bereits zugewiesen.", kein Protokolleintrag (Test); vorher stiller Erfolg mit falschem Protokoll |
| `app/api/materialarten` POST | `materialart.code` (PK) | — | Route am 29.09.2026 entfernt (AP2.2 PR a, kein Aufrufer) |
| `app/api/akteure` POST | keine Unique-Constraint auf `akteur` | — | — |
| `akteur_interesse (akteur_id, region_id)` | unique | kein Schreibpfad im Code | — |

Die Prüfungen auf den „letzten aktiven Admin" (`rolleSetzen`,
`aktivSetzen`) sind keine Eindeutigkeitsprüfungen, lesen aber ebenfalls
den aktuellen Stand vor dem Schreiben — auch sie sind auf einen Cache-
freien Lesepfad angewiesen. Das ist der zweite Grund, den Cache ganz
abzuschalten statt einzelne Abfragen zu markieren.

## GitHub-Environments: Aufteilung und Regel „nur main" (Härtung, 30.09.2026)

| Environment | Secrets (nur Namen, Zielstand nach Schritt 6 der Härtung) | Nutzer |
|---|---|---|
| `production` | DATABASE_URL_PRODUCTION | migrate-production.yml (schreibend, nur von main; ziel-wache davor) |
| `production-lesend` | DATABASE_URL_PRODUCTION_LESEND (Rolle bhyo_leser, nur SELECT) | lese-diagnose.yml (manuell), Job lese-diagnose in deploy.yml (nach jedem main-Deploy), job-wache.yml (mehrfach täglich, AP2.4 PR b / Betrieb 04.10.2026) |
| `neon-restore` | NEON_API_KEY, NEON_PROJECT_ID, NEON_PARENT_BRANCH_ID | restore-woechentlich.yml (montags 03:41 UTC und manuell) |

**Regel „nur main" auf allen dreien** (custom branch policy `main`, per
API gesetzt 30.09.2026; Rot-Nachweis: Dispatch von einem Wegwerf-Branch
ohne Runner abgewiesen). **Folge:** Production-Messungen laufen nur von
main; eine neue Messung wird erst gemergt (nur lesend), dann gestartet. Ein
Diagnose-Workflow ohne dauerhafte Wirkung wird nicht angelegt (Entscheidung
Eric). Wer Schreibrechte am Repo hat, kommt über einen Merge nach main an
die Secrets — das ist die bewusst verbleibende Grenze; Merges laufen über
`scripts/merge-sicher.sh` nach Freigabe.

**Neon-Key:** `NEON_API_KEY` in neon-restore ist ein Organisations-Key,
projektbezogen auf das Projekt bhyogenics (Eric, 30.09.2026). Der frühere
persönliche Account-Key wird nach dem grünen Nachweislauf von Eric
widerrufen. Was der Key können muss, belegt der
Nachweislauf von restore-woechentlich (Branch anlegen, Endpoints und Rollen
lesen, Connection-URI, Branch löschen). `RESTORE_DATABASE_URL` ist mit
restore-test.yml entfallen. `packages/db/src/workflow-wachen.test.ts` hält
die Zuordnung Workflow → Environment → Secret fest.

## Täglicher Verifikations-Job (Cloudflare Cron) und Job-Wache (AP2.4 PR b, 01.10.2026)

**Im Repo, keine Einstellung außerhalb:** Die Cron-Trigger stehen in
`apps/web/wrangler.jsonc` (`triggers.crons`: 03:00 und 04:00 UTC,
inheritable — gilt auch für `env.preview`) und werden mit jedem
`wrangler deploy` gesetzt. Der Worker-Einstieg ist `apps/web/worker.ts`
(OpenNext-Handler plus `scheduled`); der Job läuft nur um 05:00 Berlin
weiter, protokolliert sich in `job_lauf` und schreibt Hinweise in
`inbox_eintrag` (nur lib/inbox). Preview und Production laufen beide täglich
— die Preview gegen die Preview-DB.

**Beobachten:** Workers-Logs (Observability ist an) mit Präfix
`JOB verifikation`; in der Datenbank `job_lauf` (nur lesend über den
Leseweg; die JOB_LAUF-Zeile der Protokoll-Messung nennt Stichtag, Ergebnis,
Anzahl, gestartet_am, beendet_am und Dauer des letzten Laufs).
`job-wache.yml` (Environment production-lesend, nur main) läuft mehrfach
täglich (Cron 04:17, 06:43, 10:29, 15:11 UTC — krumme Minuten, weil GitHub
volle Stunden am stärksten verzögert; am 02./03.10.2026 kamen die geplanten
Läufe fünf bis sechs Stunden zu spät) und prüft bei **jedem** Lauf, dass für
den fälligen Stichtag ein Lauf mit ergebnis = ok steht: ab 05:30 Berlin heute,
davor gestern (`packages/db/src/job-wache-stichtag.ts`, reine Funktion mit
Tests über Sommer-/Winterzeit). Es gibt keinen Ausgang „prüft nicht" mehr;
nicht prüfbar (keine Verbindung) ist rot. Doppelläufe sind lesend und
harmlos. Rot = GitHub benachrichtigt per Mail (bei geplanten Läufen das
Konto des letzten Commits an der Workflow-Datei, bei manuellen Läufen den
Auslöser). Manuell mit Stichtag startbar (Rot-Nachweis).
`bhyo_leser` liest `job_lauf` über die Standardrechte von neondb_owner
(Leseweg STANDARDRECHTE: `bhyo_leser=r/neondb_owner` auf public) — kein
zusätzlicher GRANT nötig.

**Wenn die Wache rot ist:** erst den Lauf ansehen (ergebnis `fehler` mit
Fehlertext, oder gar kein Lauf → Cron nicht gefeuert / Worker-Fehler vor
dem Insert in den Logs). Ein Nachholen braucht keine Sonderaktion: der
nächste Lauf stellt zustandsbasiert zu, was fällig ist. Kein manuelles
Ausführen gegen Production ohne Freigabe.

## Kontaktpersonen, echtes Löschen und Backups (AP2.5 PR b, E57, 01.10.2026)

Kontaktpersonen werden **wirklich gelöscht** (DSGVO): die Zeile verschwindet,
Inbox-Hinweise zur Person gehen per CASCADE mit, Protokoll und Inbox tragen
nur die ID der Person (Namen werden erst bei der Anzeige aufgelöst). Der
`kontaktperson-check` im Deploy-CI prüft nach einem Probe-Löschen, dass der
Name in keiner Text- oder JSON-Spalte des Schemas mehr auffindbar ist.
Exporte werden nicht gespeichert (CSV und Druckansicht entstehen je Aufruf).

**Backups halten gelöschte Daten noch 30 Tage:** Der tägliche Backup-Job
(backup.yml) bewahrt Dumps 30 Tage im R2-Bucket auf; danach sind gelöschte
Personen auch dort nicht mehr enthalten. Eine Wiederherstellung aus einem
Backup innerhalb dieser Frist bringt gelöschte Personen zurück — vor einem
Restore ist das zu bedenken. Die Auskunft nach Art. 15 (Druckansicht je
Person, nur Admin) nennt diese Frist.

## Freigabe-Ablauf als ein Skript und Warteschlange statt Abbruch (Betriebs-PR, 05.10.2026)

Anlass: Am 05.10.2026 hatte eine Befehlskette mit Semikolon nach einem am
Skript gescheiterten Merge trotzdem migrate-production und einen Deploy
ausgelöst (beides wirkungslos, aber falsch). Außerdem brach `ready_for_review`
dreimal den Push-Lauf desselben Heads ab und hinterließ einen „cancelled"-Check,
an dem das Merge-Skript scheiterte.

**`scripts/freigabe.sh <pr> <head-sha> "<betreff>"`** (set -euo pipefail):
a) PR offen, Head = freigegebene SHA; ein abgebrochener Deploy-Lauf am Head
wird einmal neu gestartet und abgewartet; b) Merge über `merge-sicher.sh`
(MERGEABLE/CLEAN, grüne Checks, `--match-head-commit`); c) main steht auf dem
Squash-Commit; d) nur bei neuer Migrationsdatei im PR: migrate-production
starten, abwarten, Zählbeweis ausgeben; e) den Push-Deploy von main abwarten,
Jobs, Leseweg und Links ausgeben; bricht GitHub den Lauf ab (Job „cancelled",
z. B. kein Runner zugeteilt wie am 05.10.2026), wird er einmal neu gestartet,
wie in a); f) die in a) umgehängten gestapelten PRs angleichen: main (Squash)
hineinmergen, Patch-ID des PR-Diffs vorher (gegen den Basis-Baum, der dem
neuen main-Baum entsprechen muss) und nachher (`main...HEAD`) vergleichen;
gleich → pushen und neuen Head ausgeben, sonst melden und nicht pushen.
Jeder Fehlschlag bis einschließlich b) bricht sofort ab. Nach dem Merge
(Punkt ohne Wiederkehr) bricht nichts mehr ab: `merge-sicher.sh` merged ohne
`--delete-branch` und löscht Remote- und lokalen Branch anschließend nur
noch als Aufräumen mit Hinweis (am 06.10.2026 scheiterte gh am lokalen
Löschen eines in einem Worktree ausgecheckten Branches, und freigabe.sh
brach vor Migration und Deploy ab).

**Wächter-Tests** (`scripts/tests/freigabe-test.sh`, Schritt „freigabe-test"
im Job typen-und-tests): `gh` wird durch `scripts/tests/fake-gh.sh` ersetzt,
die den GitHub-Zustand aus Dateien beantwortet und den Squash-Merge echt in
einem lokalen Bare-Repo ausführt; freigabe.sh läuft unverändert in einem Klon.
Geprüft wird das Verhalten, nicht die Ausgabe allein: Neustarts werden in der
Aufrufliste gezählt, der Kind-Branch im Bare-Repo gemessen. Fälle: e) grün →
kein Neustart; von GitHub abgebrochen → genau ein Neustart (`rerun --failed`),
nach erneutem Abbruch kein zweiter, Abbruch; roter Job → kein Neustart;
roter Check am Head → kein Merge; Entwurf → Abbruch vor dem Umhängen (Befund
aus dem Probelauf mit #184: GitHub merged keinen Entwurf, (a) hatte den
Kind-PR schon umgehängt). f) gestapelter PR wird in a) umgehängt
(API-Aufruf), danach ist der neue Head ein Merge mit genau zwei Eltern (alter
Head, Squash) und Patch-ID vorher = nachher (unabhängig nachgerechnet);
Konflikt mechanisch zur Branch-Seite aufgelöst und gemeldet; abweichende
Patch-ID oder Squash-Baum ≠ Basis-Baum → kein Push, Head bleibt. Rot-Nachweis
06.10.2026: gegen die Skripte von main vor diesem PR
(`FREIGABE_SKRIPT_DIR=<alt>`) 17 von 47 Prüfungen rot, genau die neuen
Verhalten; gegen die neuen Skripte 47 grün. Läuft mit bash 3.2 (macOS) und 5
(CI), braucht `jq` und git ≥ 2.38 (`merge-tree --write-tree`).

**Warteschlange** (überholt durch die CI-Diät vom 08.10.2026, siehe unten):
`deploy.yml` brach nur überholte PR-Läufe ab (`cancel-in-progress` nur bei
`synchronize`); das `schema-gate` wartete bis zu 20 Minuten auf die
Production-Migration; `migrate-production.yml` löste keinen zweiten Deploy aus.

## Läufe-Wache, krumme Minuten, Label preview-migrieren, Migrations-Runner (Betriebs-PR 2, 05.10.2026)

- **Läufe-Wache:** `job-wache.yml` prüft zusätzlich über die GitHub-API (nur
  lesend, `actions: read`): letzter erfolgreicher Backup-Lauf höchstens 26 h,
  letzter erfolgreicher Restore-Test höchstens 8 Tage alt, sonst rot
  (`packages/db/src/laeufe-wache.ts`, reine Prüfung mit Test). Rot-Nachweis:
  Dispatch mit `restore_max_tage=0`.
- **Krumme Minuten:** Backup 02:23 UTC, Restore-Test montags 03:41 UTC —
  GitHub startet volle Stunden stark verzögert (05.10.2026: 02:00 lief 08:45).
- **Label `preview-migrieren`:** Der Schritt „Migrate Preview-DB" in `deploy.yml`
  läuft nur, wenn der PR das Label trägt (das Label löst den Lauf aus). Alle
  DB-Checks laufen ohne Label; ein PR mit neuer Migration ohne Label wird im
  Journal-Vergleich rot („Journal voraus"), bis er das Label bekommt. Damit
  migriert nur der nächste zu mergende PR die geteilte Preview.
- **Migrations-Runner:** `pnpm --filter @bhyo/db migrate` = `src/migrieren.ts`
  (drizzle-orm/postgres-js/migrator, gleiche Tabelle und Hashes wie drizzle-kit).
  NOTICE-Zeilen der Zählbeweise erscheinen als `NOTICE …`; ein Fehler endet mit
  Statement, Postgres-Code, Meldung, Detail und Exit 1 — `drizzle-kit migrate`
  verschluckte das.

## Hinweise zustandsbasiert abräumen (Betrieb, 05.10.2026)

Der tägliche Verifikations-Job räumt jeden offenen `verifikation_laeuft_ab`- und
`verifikation_abgelaufen`-Hinweis ab, dessen Bedingung zum Stichtag nicht mehr
gilt — abgeleitet aus `strom_verifikation(stichtag)` (Zustand und
`verifiziert_bis` müssen zum Hinweis passen), ohne Ereignisliste: fachliche
Änderung (in Prüfung), verschobene Frist, verworfener Strom. Idempotent, im
selben Lauf nach dem Zustellen (eine verschobene Frist liefert den neuen
Hinweis und räumt den alten). Gezählt in `job_lauf.abgeraeumt` (Migration 0041,
Leseweg-Zeile JOB_LAUF `letzte_abgeraeumt`). Job-Probe Fall 7 (a–e).
Messung vor der Regel (Preview, 05.10.2026): 30 offene Job-Hinweise, alle mit
gültiger Bedingung — kein Nachholbedarf im Bestand.

## Import-Roh-Uploads in R2 (AP2.7 PR b, 06.10.2026)

Der Roh-Upload eines Import-Laufs liegt im BELEGE-Bucket unter
`import/<env>/<lauf>/roh.<ext>` und kann Personen-Spalten enthalten (E67).
Die Zuordnung löscht ihn sofort nach dem Übernehmen der Zeilen; was liegen
bleibt (abgebrochener Lauf, Löschen gescheitert), räumt der Cron im
05:00-Berlin-Lauf nach dem Verifikations-Job weg
(`lib/jobs/import-aufraeumen.ts`, älter als 24 h, Log-Zeile
`JOB import-aufraeumen <env> {"gesehen","geloescht","fehler"}`). Die
bereinigte Kopie (ohne Personen-Spalten) liegt dauerhaft unter
`belege/<env>/import/<lauf>/bereinigt.csv` als Datei des Lauf-Belegs.

## Import-Zeilen: Aufbewahrung (AP2.7 PR c, 06.10.2026)

Zeilen abgeschlossener Import-Läufe (`import_zeile`, Zwischendaten) löscht der
05:00-Berlin-Lauf nach `import.zeilen_aufbewahrung_tage` Tagen (Parameter,
Startwert 30, einstellungen. → Parameter) ab `abgeschlossen_am`; nur Läufe
`ausgefuehrt` oder `zurueckgenommen`. Zähler und Protokoll bleiben am Lauf.
Log-Zeile `JOB import-zeilen <env> {"laeufe","zeilen"}` nach dem
Verifikations-Job (`lib/jobs/import-aufraeumen.ts`).
- **Wird frei (AP2.8, E70, 07.10.2026):** derselbe tägliche Job stellt je
  Angebot mit endender Vergabekette einen Hinweis je Stufe (Parameter
  `hinweis.wird_frei_stufe_1…4` = 180/60/30/0 Tage) an den letzten Prüfer
  (sonst alle Prüfer/Admins) zu und räumt Vorstufen bzw. überholte frei_ab-
  Werte ab (Schritte `wird_frei`, `wird_frei_abraeumen` in `job_lauf.schritte`,
  Zähler `wirdFrei`/`wirdFreiAbgeraeumt`). Probe im CI: `scripts/wird-frei-probe.ts`.
- **Liegengebliebene Läufe (AP2.7 PR g, 07.10.2026):** nie ausgeführte Läufe
  (angelegt … probelauf, fehler) ohne Aktivität seit
  `import.lauf_inaktiv_tage` Tagen (Startwert 30, Migration 0049) verwirft
  derselbe Job: Zeilen gelöscht, Status `verworfen`, Ereignis im Namen des
  Erstellers („vom täglichen Job …"), bereinigte Kopie in R2 weg. Log-Zeile
  `JOB import-verwerfen <env> {"laeufe","zeilen"}`. Von Hand: Abschnitt
  „verwerfen." am Lauf (Ersteller, Prüfer, Admin).

## Inbox-Aufbewahrung (AP2.6 PR d, E71 D14, 08.10.2026)

Der 05:00-Berlin-Lauf löscht nach dem Verifikations-Job Inbox-Einträge, die
ihre Aufbewahrung erreicht haben (`lib/inbox/aufbewahrung.ts`, ein
Statement): erledigt oder verworfen nach `inbox.aufbewahrung_erledigt_tage`
Tagen ab `zustand_seit` (Startwert 14), offen und gelesen nach
`inbox.aufbewahrung_gelesen_tage` Tagen ab `gelesen_am` (Startwert 60) —
tagesgenau in Europe/Berlin, Fristen aus `parameter_wert` am Stichtag
(einstellungen. → Parameter, Gruppe „Inbox"). Ungelesene Einträge bleiben.
Zustandsbasierte Hinweise des Jobs (Verifikation, verwaist, Löschprüfung,
Wird frei) sind ausgenommen, weil ihre Idempotenz-Indizes über alle Zustände
gelten (§45, entschieden 08.10.2026). Log-Zeile `JOB inbox-aufbewahrung
<env> {"erledigt","gelesen"}`; dieselben Zahlen stehen als
`inbox_aufbewahrung_erledigt` / `inbox_aufbewahrung_gelesen` in
`job_lauf.schritte` des Tageslaufs (Leseweg JOB_LAUF `letzte_schritte`). Probe im CI (wegwerf-db):
`scripts/inbox-aufbewahrung-probe.ts`. Backups halten gelöschte Einträge
wie alles andere 30 Tage.

## PLZ-Gebiete lokal: Import-Workflow und Wegwerf-Postgres (E68 PR 1, 07.10.2026)

- **`import-plz.yml`** befüllt `plz_gebiet` und `plz_ort` (Migration 0048) aus
  yetzt/postleitzahlen 2026.02 (ODbL) und dem Schnitt mit den
  VG250-Gemeinden (dieselbe BKG-Lieferung wie `import-vg250.yml`). Nur
  manuell, Zielumgebung wörtlich bestätigen, Host-Prüfung, SHA-256 beider
  Quellen, Ersetzung in einer Transaktion, Sollwert 8.175 PLZ. Production
  nur nach Freigabe von Eric. Reihenfolge nach dem Merge: Label migriert
  die Preview → Workflow auf `preview` → Stichprobe „PLZ aus Pin" →
  später `production`. Bis der Import gelaufen ist, antworten
  `/api/geocode?lat&lon` und `/api/plz` mit 503 und Klartext.
- **Zielumgebung `wegwerf`:** PostGIS 18 als Service-Container im Runner,
  alle Migrationen auf leer, dann die echte Kette mit Messung (Dauer der
  ogr2ogr-Schritte, `PLZNACH` mit Größe beider Tabellen). Keine Secrets,
  nichts bleibt. Vor einem Preview-Lauf einmal `wegwerf` laufen lassen.
- **CI-Job `wegwerf-db`** (Deploy, vor `deploy`): Migrationen auf eine leere
  PostGIS, Staging-Fixture `packages/db/fixtures/plz-wegwerf-staging.sql`
  über `sql-datei`, Import ohne Sollwerte (`PLZ_SOLL_PRUEFEN=nein`),
  `plz-check` mit Fixture-Fällen (`PLZ_FIXTURE=ja`). Damit laufen
  DB-Tests der Entwürfe nicht mehr gegen die geteilte Preview. `sql-datei`
  weist Production-Hosts ab.
- **Speicher (Eric 07.10.2026):** Neon Free, harte Grenze laut Preisseite
  1 GB je Projekt. `lese-diagnose` druckt die Production-Größe (GROESSE),
  `import-check` im Deploy die Preview-Größe. Vor der Production-Migration
  von 0048: Wegwerf-Messung (PLZNACH, PLZVERGLEICH) vorlegen, Ziel deutlich
  unter 25 MB für `plz_gebiet` + `plz_ort`.
- **Neuer Stand der Quelle:** SHA-256 im Workflow, `PLZ_STICHTAG` und
  `SOLL_PLZ` in `packages/db/src/plz-import.ts` bewusst anpassen; den auf
  `wegwerf` gemessenen Gemeindewert als exaktes Soll eintragen.

## Adressdienst als Variable (E68 PR 2, 07.10.2026)

- `GEOCODE_URL` in `wrangler.jsonc` (Production und Preview), Standard
  `https://photon.komoot.io`. Nur https, ohne Schrägstrich am Ende; ein
  ungültiger Wert fällt auf Photon zurück. Nutzungsregeln (User-Agent mit
  Kontakt, eine Anfrage je Klick) gelten für jede Instanz.
- Migration 0050 (Enum `standort_genauigkeit`, drei Spalten mit Default)
  läuft über das Label; der Altbestand bleibt „unbekannt".

## Öffentliches Repo während der Bauphase (E73, 08.10.2026)

Das Repo ist bis zum Go-live öffentlich (Entscheidung Eric, GitHub-Billing);
vor dem ersten echten Datensatz in Production wird es wieder privat. Was
daraus folgt:

- **Logs sind öffentlich.** Workflow-Ausgaben enthalten nur Zählungen, IDs,
  Arten und Zustände — nie Namen, E-Mails, Kontaktdaten, Quellenangaben
  oder sonstige Freitexte aus der Datenbank. Jeder Job mit einem DB-Secret
  maskiert Host und Datenbanknutzer der Verbindungs-URL als ersten Schritt
  nach der Installation („DB-Host im Log maskieren (E73)"); Skripte dürfen
  `host=` weiter drucken, die Maskierung ersetzt den Wert.
- **Alte Logs löschen — nur bei echtem Geheimnis (Eric 12.10.2026).** Der
  Datenbank-Host ist seit E73 bewusst öffentlich (er steht im Repo); ein
  unmaskierter Host in einem alten Log ist kein Löschgrund. Gelöscht wird
  ein Workflow-Log künftig nur, wenn es ein Passwort, den Nutzernamen der
  DB-Rolle, ein Token, ein Secret oder Personendaten enthält (`gh api -X
  DELETE repos/<repo>/actions/runs/<id>/logs`, Nachweis: die Log-API
  antwortet mit 404). Alte Logs von lese-diagnose, backup und restore
  werden nicht nachträglich durchsucht. Anlass: am 10.10.2026 wurden 21
  Job-Wache-Logs mit unmaskiertem Host gelöscht — nach einer zu weiten
  Formulierung korrekt, aber nicht nötig.
- **`job_lauf.fehler` trägt eine Fehlerklasse, nie `e.message`** (E73,
  Eric 10.10.2026, #219): `packages/db/src/fehler.ts` `fehlerKlasse()`
  liefert z. B. `db_fehler/PostgresError/23505` — ein Drizzle-Fehler nennt
  sonst Query und Parameter, darunter Adressen. Die Job-Wache druckt im
  öffentlichen Log nur Fehlerklassen, von altem Freitext nur die Länge.
- **Keine Secrets an Fork-PRs.** Alle Workflows laufen auf `push` (main),
  `pull_request` oder `workflow_dispatch`; `pull_request_target` wird nicht
  verwendet. Die Environments `production`, `production-lesend` und
  `neon-restore` sind auf den Branch `main` beschränkt. GitHub-Einstellung
  „Fork pull request workflows" (Eric 08.10.2026): **Require approval for
  all external contributors** — Läufe aus Fork-PRs starten erst nach
  ausdrücklicher Freigabe eines Maintainers.
- **Befehlsketten, die committen oder pushen** (Erics Regel 08.10.2026):
  nur mit `set -euo pipefail` bzw. ausschließlich `&&`; nie eine Pipe
  (`| tail`, `| cut`) vor einem `&&`, das committet; vor jedem Push
  `scripts/konfliktmarker-check.sh` lokal als eigenes `&&`-Glied. Anlass:
  ein kurz gepushter Merge-Zwischenstand mit Konfliktmarkern (#201), weil
  der Pipe-Status den Abbruch des Auflösungs-Schritts verdeckte.

---

## CI-Diät (Betriebs-PR 3, 08.10.2026)

Anlass: Mit dem öffentlichen Repo (E73) zählt jede Actions-Minute, und die
Läufe liefen für jeden Push gleich voll — Entwurf oder bereit, Doku oder
Migration. Entscheidung Eric 08.10.2026: weniger Jobs ohne Schutzverlust.

**Was wann läuft** (alles in `deploy.yml`, gesteuert vom Job `ziel-wache`;
Korrektur Eric 08.10.2026: „bereit" ist immer ein voller Lauf, der Filter
gilt nur für reine Doku-PRs — SQL steckt auch in `apps/web/lib`, ein
Pfadfilter auf `packages/db` würde Schutz verlieren):

| Push | Jobs | Inhalt |
|---|---|---|
| Entwurf-PR | ziel-wache, typen-und-tests | Typen, Unit-Tests, Skript-Wächter, Konfliktmarker. Keine Wegwerf-DB, kein Preview-Deploy, keine DB-Proben. |
| reiner Doku-PR (Entwurf oder bereit) | ziel-wache, typen-und-tests | nur der Konfliktmarker-Check (kein Install, keine Typen, keine Tests, kein Deploy) |
| PR „bereit" (ready_for_review, synchronize, Label) | + wegwerf-db, deploy | voller Lauf: Wegwerf-DB, Preview-Deploy, alle DB-Checks und -Proben |
| main | + schema-gate, lese-diagnose | voller Lauf, unverändert |

„Reine Doku" heißt: jede geänderte Datei passt auf das Muster in
`scripts/nur-doku-muster.txt` (`*.md`, `docs/**`, Screenshots) — eine
Datei, gelesen von `ziel-wache` und von `merge-sicher.sh` jeweils **von der
Basis des PR (main) über die API**, nie vom PR-Head und nie aus dem lokalen
Checkout (Folge-PR, Eric 08.10.2026: sonst könnte ein PR seine eigene
Einstufung ändern bzw. ein veralteter Checkout entscheiden). Ändert ein PR
die Musterdatei selbst, ist er ein Code-PR. `ziel-wache` wertet nur Pull
Requests; main und Dispatch sind nie „nur Doku"; ist Vergleich oder Muster
nicht lesbar, gilt der volle Lauf (fail closed). Der Deploy-Job verlangt die Wegwerf-DB
ausdrücklich „grün oder übersprungen" — übersprungen ist sie nur bei
Entwürfen und Doku-PRs, und beide deployen ohnehin nicht.

**Pflicht-Checks beim Merge** (`merge-sicher.sh`, Eric 08.10.2026): je
Check-Name zählt der jüngste Lauf am Head; ist er `cancelled`, `skipped`
oder fehlt er, ist der Check nicht grün. Pflicht sind `ziel-wache`,
`typen-und-tests`, `wegwerf-db`, `deploy`; bei einem reinen Doku-PR (Muster
von der Basis per API, Dateien aus `pulls/<nr>/files`, Musterdatei selbst
nicht geändert) nur die ersten beiden. Alle übrigen
Checks (auf PRs `schema-gate`, `lese-diagnose` übersprungen) dürfen nur
`success` oder `skipped` sein; `neutral` zählt nicht mehr als grün.

**Journal-Wächter** (`packages/db/src/journal-wache.ts`, Test in
typen-und-tests): `idx` lückenlos ab 0, `tag` beginnt mit der vierstelligen
`idx`, `when` strikt größer als das vorige, zu jedem Eintrag die SQL-Datei
und keine Datei ohne Eintrag. Grund: der Drizzle-Migrator wendet nur
Migrationen an, deren `when` jünger ist als die letzte angewendete — eine
umnummerierte Migration mit altem `when` würde still übersprungen.
Rot-Nachweis im Test mit vertauschten `when`.

**Überholte Läufe:** `cancel-in-progress` gilt für alle PR-Ereignisse
desselben Branches (ein zweiter Push bricht den ersten Lauf ab); main,
migrate-production, Backup, Restore und job-wache werden nie abgebrochen.
`merge-sicher.sh` wertet deshalb je Check-Namen nur den jüngsten Lauf am
Head; ein älterer „cancelled"-Check sperrt den Merge nicht mehr, ein jüngerer
roter weiterhin. `freigabe.sh` startet einen abgebrochenen Lauf am Head nur
neu, wenn kein jüngerer Lauf grün ist.

**Gate und Migration (Nebenwirkung, akzeptiert Eric 08.10.2026):** Das
`schema-gate` wartet nicht mehr — ein Merge mit Migration erzeugt deshalb
einen roten Push-Lauf von main, bis die Migration gelaufen ist; der
Dispatch-Lauf danach trägt das Ergebnis. Liegt Production
hinter dem Journal, endet der Push-Lauf von main sofort rot mit der Meldung,
`migrate-production.yml` zu starten. `migrate-production.yml` (weiterhin
Warteschlange, nie abgebrochen) löst nach erfolgreicher Migration selbst den
Deploy von main aus (`gh workflow run deploy.yml --ref main`, dafür
`actions: write`). Zwei Normalfälle im Migrationsfall (Eric 08.10.2026):
**(1)** die Migration dauert länger als Typen und Tests — das Gate des
Push-Laufs endet rot, der Dispatch-Lauf trägt das Ergebnis; **(2)** die
Migration ist vor dem Gate fertig (erste Freigabe nach der CI-Diät, #207:
Migration 58 s, Gate 2 Minuten später) — Push-Lauf und Dispatch-Lauf sind
beide grün, Production wird zweimal mit demselben Stand deployt. In beiden
Fällen wartet `freigabe.sh` e) bei neuer Migration im PR auf den
Dispatch-Lauf, sonst wie bisher auf den Push-Lauf.

**Netzfehler in freigabe.sh:** Am 08.10.2026 brach Schritt e) zweimal an
„connection reset" bzw. „i/o timeout" ab, nachdem der Merge längst durch war.
Jetzt wiederholt `gh_wiederholt` jede Abfrage bis zu dreimal mit 20 s Pause
(nur bei Netzfehlermustern; ein roter Lauf wird nicht wiederholt).

**Wächter-Tests:** `scripts/tests/freigabe-test.sh` hat zehn neue Fälle
(Netzfehler zweimal wiederholt → FERTIG; Migration im PR → migrate-production
ausgelöst, Push-Lauf rot ist erwartet, Dispatch-Lauf abgewartet, kein
Neustart; ohne Dispatch-Lauf → Abbruch; abgebrochener Lauf am Head mit
jüngerem grünen → kein Neustart, Checks je Name nur der jüngste, Merge;
jüngster Check rot → kein Merge; jüngster `deploy` cancelled → kein Merge;
`wegwerf-db` auf einem Code-PR übersprungen → kein Merge; `deploy` fehlt →
kein Merge; reiner Doku-PR mit übersprungener Wegwerf-DB und Deploy →
Merge; Doku-PR mit einer Code-Datei → kein Merge). Rot-Nachweis
08.10.2026: gegen die Skripte von main vor diesem PR 24 von 85 Prüfungen
rot, genau die neuen Verhalten; gegen die neuen Skripte 85 grün. `packages/db/src/workflow-wachen.test.ts`
prüft die Workflow-Regeln namentlich (gebundene DB-Schritte als feste Liste,
damit ein neuer DB-Schritt ohne Bindung auffällt).

**Leitregel Probelauf (Eric 08.10.2026):** Workflow-Schritte, die nur auf
main oder in geschützten Environments laufen (Maskierung, Secret-Prüfungen,
Gate, Migration), bekommen im PR einen Probelauf mit Platzhalterwerten im
gleichen Format wie die echten Werte — der Schritt selbst, nicht eine Kopie
seiner Logik. Ein Fehler in einem Maskierungs- oder Secret-Schritt darf nie
Eingabewerte ausgeben (Anlass: der URL-Parser im ersten Maskierungsschritt
druckte am 08.10.2026 seine Eingabe in die Fehlermeldung, #205). Umgesetzt für
die Maskierung: `log-maske.ts` läuft in den Unit-Tests mit Platzhalter-URLs
und wirft nie.

**Messung** (Jobs und Minuten je Lauf, Summe der Job-Laufzeiten; vorher aus
den Läufen vom 08.10.2026 vor diesem PR):

| Lauf | vorher | nachher |
|---|---|---|
| Entwurf-Push (#199, 37791507663) | 3 Jobs, 2,7 min (typen 1,8 · wegwerf 0,8 · ziel 0,1) | 2 Jobs, 1,9 min (typen 1,9 · ziel 0,0; 37794498659, Wegwerf-DB übersprungen trotz Workflow-Änderung, weil Entwurf) |
| Bereit-Push ohne DB-Änderung (#195, 37784134162) | 4 Jobs, 8,6 min (deploy 5,7 · typen 1,9 · wegwerf 0,9 · ziel 0,1) | 4 Jobs, 7,4 min (deploy 4,3 · typen 2,2 · wegwerf 0,8 · ziel 0,1; #206 bereit, 37809538530) — unverändert voller Lauf, Unterschied ist Laufzeitrauschen |
| main-Merge ohne Migration (37790412652) | 6 Jobs, 5,3 min | 6 Jobs, 5,8 min (#206 gemergt, 37810547915) — main unverändert voller Lauf |
| main-Merge mit Migration + migrate-production | 6 Jobs ≈ 5,9 min + 2 Jobs 0,9 min; Gate wartete bis zur Migration | nach der nächsten Migrations-Freigabe nachtragen |

---

## Runner-Image: ubuntu-24.04 gepinnt (Notiz, 09.10.2026)

GitHub stellt `ubuntu-latest` zwischen dem 19.10. und 19.11.2026 schrittweise
von Ubuntu 24.04 auf 26.04 um (Ankündigung:
https://creatorstoolbox.com/blog/github-ubuntu-26-generally-available-and-latest-migration,
abgerufen 09.10.2026). Für dieses Repo passiert dabei nichts: alle 15 Jobs
in `.github/workflows/` stehen bereits auf `runs-on: ubuntu-24.04`,
`ubuntu-latest` kommt nicht vor (geprüft 09.10.2026, `grep runs-on`). Das
heute laufende Image laut Lauf-Log: `Image: ubuntu-24.04`, Version
`20261002.596` (Lauf 37840801336). Wäre `ubuntu-latest` in Gebrauch, hätten
ab dem 19.10. einzelne Läufe auf 26.04 gelandet — mit anderen
Paketversionen (Node, pnpm, PostgreSQL-Client) und damit möglichen Rot-Läufen
ohne Codeänderung. Umstieg auf `ubuntu-26.04` als eigener Betriebs-PR, wenn
GitHub 24.04 abkündigt; dann zuerst ein Entwurf mit vollem Lauf.

## use-server-check (Betriebs-PR, 09.10.2026)

Dateien mit der Direktive `"use server"` dürfen ausschließlich
async-Funktionen exportieren — keine Konstanten, keine synchronen Funktionen,
keine Re-Exports von Werten (reine Typ-Exporte sind erlaubt, sie fallen beim
Übersetzen weg). Next.js prüft das erst im Build (Turbopack: „Server Actions
must be async functions"), nicht bei `tsc` und nicht in vitest; zwei Fälle
fielen deshalb erst auf der Preview auf (use-server-Konstante → POST 500;
synchroner Export in `lib/import-actions.ts` → Deploy rot, #214).

`apps/web/scripts/use-server-check.ts` prüft statisch auf dem
TypeScript-Syntaxbaum (Ordner `app`, `lib`, `components`, ohne Tests) und
läuft in `typen-und-tests` bei jedem vollen Lauf (auch für Entwürfe; reine
Doku-PRs sind ausgenommen, sie ändern keine `.ts`-Datei — CI-Diät).
Rot-Nachweis: `apps/web/scripts/use-server-check.test.ts` (Wegwerf-Ordner
mit Testdateien: Konstante, synchrone Funktion, Re-Export, Default ohne
async; der Fall aus #214; Typ-Re-Export erlaubt; der echte Baum ist grün).
Erster Fund beim Einbau: `export { Gesperrt }` in `lib/sperre-actions.ts`
(Wert-Re-Export einer Fehlerklasse, ohne Verbraucher) — entfernt.

## Proben gegen die geteilte Preview: nie vom Preview-Zustand abhängig (Leitregel, 12.10.2026)

Die Preview-Datenbank ist geteilt und verändert sich laufend: Deploys aller
PRs, Klicks für Screenshots, und seit AP2.9 die Cron-Jobs — der
Preview-Worker erbt die Trigger aus `wrangler.jsonc` und schreibt werktags um
07:07 Berlin einen echten Roundup-Lauf (Probemodus) für den Tages-Stichtag.
Die Roundup-Probe nahm den Tages-Stichtag und bekam ab dem ersten Werktag
„übersprungen" (Lauf 38248575725, PR #222 blockiert, ohne dass der PR etwas
damit zu tun hatte).

Leitregel für jede Probe, die im Deploy-Job gegen `DATABASE_URL_PREVIEW`
läuft (`scripts/*-probe.ts`):

- **Eigene Fixture-Daten** in der zurückgerollten Transaktion anlegen
  (Nutzer, Einträge, Objekte) und die Zusicherungen auf diese Daten
  filtern. Echte Preview-Daten werden nie zurückgesetzt oder verändert.
- **Zukunfts-Stichtage**, die kein echter Lauf erreicht (Roundup:
  Montag 2099-01-05, Samstag 2099-01-03 für den Wochenend-Fall), statt
  „heute" oder „nächster Werktag".
- **Zählungen als Zuwachs** gegenüber einer Grundlinie vor dem Probe-Lauf,
  nie als Absolutwert über die ganze Tabelle.

Nachweis des Umbaus der Roundup-Probe: grün auf der Preview NACH dem echten
Lauf desselben Tages und im Wegwerf-Lauf (`wegwerf-db`, leere PostGIS).

### Job-Probe Verifikations-Hinweise: probe-gebunden statt global (21.12.2026)

Die Job-Probe (`scripts/job-probe.ts`) stellt den Preview-Bestand einmal für
`heute` zu (Vorlauf) und prüft danach den Probe-Strom. Fall 2 läuft aber am
Stichtag `heute + 4`, für den es keinen Vorlauf gibt: Bestands-Ströme, deren
Frist dort abläuft oder in den Vorlauf fällt, bekommen eigene Hinweise und
zählen in den Zählern des Laufs mit. Rot 07.10.2026 bei `abgelaufen` (nur
diese Zusicherung gelockert), Rot 21.12.2026 bei `laeuftAb` 16 statt 0
(Lauf 50819009549, PR #243 blockiert).

Regel: Ein Fall an einem anderen Stichtag als ein Vollauf davor prüft die
Inbox-Zeilen des Probe-Stroms, nicht die globalen Zähler
(`scripts/job-probe-faelle.ts`, Test mit Fixture und Gegenprobe in
`job-probe-faelle.test.ts`). Ein fremder Fixture-Strom mit Frist
`heute + Vorlauf + 2` (vor dem Vorlauf angelegt) liefert in Fall 2 jedes Mal
einen fremden Vorab-Hinweis und hält die Regel scharf („2 fremd").

Einordnung je Fall:

- 1a, 1b: global, weil derselbe Stichtag wie der Vorlauf — der Bestand ist
  zugestellt, ein zweiter Lauf erzeugt nichts (Idempotenz); 1a prüft
  zusätzlich die Zeile am Probe-Strom.
- 2: probe-gebunden (neu).
- 2b: global, weil derselbe Stichtag wie Fall 2 (Idempotenz).
- 3: probe-gebunden seit 07.10.2026 (Empfänger am Probe-Strom, Zähler als
  Untergrenze).
- 4a, 4b: probe-gebunden (neu). Bisher global und nur grün, weil Fall 3
  vorher an `heute` lief; mit einem einzigen Prüfer entfällt Fall 3 und 4a
  wäre der erste Lauf an `heute` nach `heute + 4` gewesen.
- 5, 6: global über eigene Fixture-Akteure/-Personen (feste IDs), Zähler =
  Zahl der aktiven Admins; derselbe Stichtag wie die Läufe davor.
- 7a–7e: global, weil derselbe Stichtag wie die Läufe 5–13 davor — fremde
  Hinweise sind an `heute` schon zugestellt bzw. abgeräumt.
- Roundup-Probe: schon probe-gebunden (12.10.2026: Stichtage 2099, eigene
  Probe-Nutzer, Störungs-Vorzustand neutralisiert).

## Preview sendet nie (E74/E76, 12.10.2026)

Weil die Preview die Cron-Trigger erbt, läuft dort täglich das Roundup. Der
Mail-Adapter (`lib/mail/index.ts`, die eine Schreibstelle) sendet nur, wenn
die Umgebung `production` ist. Die Umgebung kommt aus der festen Variable
`ENVIRONMENT` der jeweiligen wrangler-Umgebung (`vars` in `wrangler.jsonc`:
`production` bzw. `preview`), nie aus einer URL. Überall sonst ist
`modus=graph` ein Fehler (`nicht_production`, fail closed), unabhängig von
`MAIL_MODUS`: kein Token, kein Netzaufruf, kein Ereignis; der Roundup zählt
ihn in `job_lauf.schritte` als `ursache_nicht_production`, der Testversand
meldet ihn als Fehler. Der Probemodus (`protokoll`) läuft auf der Preview
weiter trocken. Test: `lib/mail/index.test.ts` („Preview sendet nie").

## Date-Parameter im sql-Template: Wegwerf-Check vor jedem Treiber-Update (PR #224, 12.10.2026)

Die Fehlerklasse „Date-Objekt im sql-Template" ist zentral in
`packages/db/src/client.ts` abgestellt (`createSql` hängt Setter an die
Serializer der Zeittypen, damit ein `Date` auch nach Drizzles
Identitäts-Override als ISO-Text ankommt). Die Absicherung hängt am
Zusammenspiel von postgres-js (Typableitung, Serializer) und drizzle-orm
(`construct()` überschreibt die Serializer in dasselbe Objekt).

**Regel:** Bei jedem Update von `drizzle-orm` oder `postgres` muss der Schritt
„Date-Parameter-Check (Drizzle sql-Template, echter Bind)" im Job `wegwerf-db`
(`packages/db/src/date-parameter-check.ts`) grün sein, bevor gemergt wird —
der Check schickt ein Date ohne Spaltenzuordnung durch den echten Bind,
inklusive des Roundup-Falls `filter (where spalte > ${date})`. Dazu
`packages/db/src/client.test.ts` („Date-Parameter im sql-Template"). Ein
Entwurfs-PR überspringt `wegwerf-db`: das Update deshalb als „bereit" laufen
lassen.

## Freigabe gestapelter PRs: der angeglichene Head gilt mit (Regel Eric, 12.10.2026)

Eine Freigabe für einen gestapelten PR gilt auch für den Head, den
`scripts/freigabe.sh` in Schritt (f) nach dem Merge der Basis erzeugt (Merge
von main, Umhängen der Basis), sofern

1. die Patch-ID nachweislich identisch ist: PR-Diff gegen den **echten
   Basis-Baum** (den Baum des Basis-Branches, auf dem der PR stand) vorher =
   `git diff main...HEAD` nachher, beide mit `git patch-id --stable`, und
2. alle Pflicht-Checks am neuen Head grün sind.

Im Bericht stehen beide Heads und der Patch-ID-Vergleich. Bei jeder
inhaltlichen Abweichung (Patch-ID ungleich, nicht nur mechanisch aufgelöste
Konflikte): nicht mergen, neuen Head melden, Freigabe neu einholen.

Befund 12.10.2026 (#226 auf #225): Schritt (f) rechnet „vorher" gegen den
main-Baum. Liegen auf main bereits weitere Merges (#222, #224), die der
Branch nicht hat, enthält dieses „vorher" deren Rücknahme und die Patch-ID
weicht scheinbar ab — das Skript pusht dann zu Recht nicht, der Nachweis ist
aber von Hand gegen den echten Basis-Baum zu führen (hier gleich:
`5d956d20…` vorher und nachher). Das Skript sollte „vorher" gegen den Baum
des alten Basis-Branches rechnen (Betriebs-PR, vorgemerkt).

## Freigabe-Kennung: zusammenhängende Teilfolge statt Präfix (Regel Eric 12.10.2026)

Erics Kopien schneiden Kennungen an beiden Enden ab. Deshalb gilt für die
Freigabe eines PR: Die genannte Kennung ist eine **zusammenhängende Teilfolge
von mindestens 12 Zeichen**, die im aktuellen Head-SHA des PR vorkommen muss
— an beliebiger Position, nicht nur am Anfang. Vor `scripts/freigabe.sh`
wird das Vorkommen geprüft (`case "$head" in *<Folge>*)`); fehlt die Folge,
Abbruch ohne Merge. Im Bericht steht der volle Head in eigener Zeile. Die
frühere Präfix-Regel (Kopf-Präfix ≥ 12) ist damit ersetzt.

## Freigabe (e): „failed to get jobs: HTTP 404" direkt nach dem Merge (Betriebs-PR, 13.10.2026)

Anlass: Bei der Freigabe von #232 (13.10.2026) fand (e) den Push-Lauf von
main sofort (`run list`), `gh run watch` scheiterte aber mit
„failed to get jobs: HTTP 404: Not Found (…/actions/runs/<id>/jobs)" — die
Jobs-API kannte den frischen Lauf noch nicht. Das Skript meldete „Deploy rot"
und brach nach dem Merge ab; Deploy und Leseweg waren grün und mussten von
Hand abgewartet werden.

**Regel:** Dieser Fehler zählt in (e) wie ein Netzfehler. `gh_wiederholt`
wiederholt `run watch` bis zu dreimal mit Pause (`GH_PAUSE`, Vorgabe 20 s);
erst der dritte Fehlschlag gilt als „Lauf rot". Die Erkennung ist auf den
Wortlaut „failed to get jobs: HTTP 404" begrenzt — ein 404 an anderer Stelle
(falsche Lauf-ID, gelöschter Lauf) wird nicht wiederholt.

**Wächter-Test** (`scripts/tests/freigabe-test.sh`, Szenario `jobs404=N` in
`fake-gh.sh`): zweimal 404 → zwei Wiederholungen gemeldet, kein Neustart,
FERTIG; 404 bei allen drei Versuchen → Abbruch nach dem Merge („Deploy rot"),
kein Neustart, main bleibt auf dem Squash. Rot-Nachweis gegen die Skripte von
main vor diesem PR (`FREIGABE_SKRIPT_DIR`): genau diese Prüfungen rot.

## Formatierer und Codemods nur mit Repo-Konfiguration (Regel Eric, 13.10.2026)

Anlass: In PR #233 wurde `InboxListe.tsx` versehentlich mit `npx prettier`
(Vorgabe 80 Zeichen) formatiert. Das Repo konfiguriert keinen Formatierer;
der Diff wuchs um Hunderte fremder Zeilen und musste aus main wiederhergestellt
werden.

**Regel:** Ein Formatierer (prettier, eslint --fix, biome) oder ein Codemod
läuft nur, wenn das Repo ihn konfiguriert hat (Konfigurationsdatei oder
`package.json`-Eintrag im Repo) — nicht aus einer Werkzeug-Vorgabe oder einer
globalen Installation heraus. Ohne Konfiguration wird gar nicht formatiert:
Neue Zeilen folgen dem Stil der umgebenden Datei, **fremde Zeilen werden nie
umformatiert**. Ein Diff, der nur Einrückung oder Umbrüche bestehender Zeilen
ändert, gehört nicht in einen Fach-PR; wenn er nötig ist, kommt er allein in
einen eigenen PR und sagt das im Titel.

## freigabe.sh läuft aus einer Wegwerf-Kopie (Betriebs-PR, 13.10.2026)

Anlass: Während die Freigabe von #234 lief, wurde im selben Checkout der
Branch gewechselt und `scripts/freigabe.sh` für einen Betriebs-PR umgeschrieben.
bash liest ein laufendes Skript nachträglich von der Platte; der Lauf endete in
(e) mit „line 174: syntax error" — nach dem Merge, vor Jobs und Leseweg.

**Regel:** `freigabe.sh` kopiert sich beim Start samt `merge-sicher.sh` in
ein Wegwerf-Verzeichnis (`mktemp -d …/freigabe-kopie.XXXXXX`) und führt sich
von dort aus (`exec`, Kennzeichen `FREIGABE_KOPIE`); das Verzeichnis wird am
Ende entfernt (`trap … EXIT`). Änderungen im Checkout — Bearbeitung,
Branchwechsel, Merge — erreichen einen laufenden Lauf nicht mehr. Trotzdem
gilt weiter: während einer Freigabe keinen Branchwechsel im selben Checkout,
denn die Wegwerf-Worktrees von (f) und `git fetch` arbeiten im Repo.

**Wächter-Test** (`scripts/tests/freigabe-test.sh`, Szenario
`skript_ueberschreiben=<pfad>` in `fake-gh.sh`): die Skripte werden je Fall in
ein eigenes Verzeichnis kopiert; beim ersten `run list` nach dem Merge
überschreibt die Attrappe diese Datei mit Syntaxmüll. Erwartet: Exit 0, FERTIG,
(f) noch ausgeführt, kein Müll ausgeführt, Wegwerf-Kopie entfernt. Rot-Nachweis
gegen die Skripte von main vor diesem PR: genau diese Prüfungen rot (das alte
Skript liest den Müll und bricht ab).

**Netzfehler-Muster ergänzt:** „failed to get jobs: stream error: stream ID n;
CANCEL; received from peer" (HTTP/2-Abbruch durch GitHub, 13.10.2026 bei #235)
zählt in `gh_wiederholt` wie connection reset / 502.

## Freigabe (e): vorübergehende gh-Fehler einheitlich, Erfolg ist allein FERTIG (Betriebs-PR, 14.10.2026)

Anlass: Nach dem Merge brach Schritt (e) dreimal an Fehlern ab, die kein
Urteil über den Lauf sind — „connection reset"/„i/o timeout" (08.10.2026),
„failed to get jobs: HTTP 404" direkt nach dem Merge (13.10.2026, #232) und
„stream error … CANCEL; received from peer" (13.10.2026, #235). Jedes Muster
bekam bisher eine eigene Nachbesserung bei drei Versuchen mit fester Pause.

**Regel (Schritt (e)):** Alle vorübergehenden gh-Fehler werden gleich
behandelt — HTTP 5xx, „failed to get jobs: HTTP 404" direkt nach dem Merge,
stream error, connection reset, Timeout (i/o timeout, Client.Timeout, context
deadline exceeded). `gh_wiederholt` macht bis zu fünf Versuche mit wachsender
Pause (`GH_PAUSE` × Versuch, Vorgabe 20 s: 20, 40, 60, 80 s, zusammen 200 s)
und meldet jeden Versuch mit der ersten Zeile des gh-Fehlers. Sind die Versuche
verbraucht, endet der Lauf mit **Exit 3** und der Zeile

    ABBRUCH: Merge erfolgt, Deploy/Leseweg bitte von Hand prüfen: <Lauf-Link>

Der Link zeigt den Deploy-Lauf; solange noch kein Lauf bekannt ist (Fehler
schon beim Suchen des Laufs), die Checks des Squash-Commits
(`…/commit/<squash>/checks`), in (d) die Seite des Migrations-Workflows. Ein
roter Lauf bleibt „ABBRUCH: Deploy rot" mit Exit 1 und wird nicht wiederholt;
die Erkennung läuft über den Wortlaut der gh-Fehlermeldung
(`GH_VORUEBERGEHEND` in `freigabe.sh`). Die Wiederholung gilt auch für den
Neustart (`run rerun`) und das Lesen der Jobs.

**Regel (Erfolg eines Freigabe-Laufs):** Erfolg ist **nur die Zeile
`FERTIG: PR #<nr> gemergt (…)`**, nie der Exit-Code allein. Gemessen am
14.10.2026 mit bash 3.2: Ein Skript mit `trap … EXIT` (freigabe.sh seit
13.10.2026) endet bei einem Syntaxfehler mitten im Lauf mit **Exit 0**, weil
der Status des Traps zählt; ohne Trap wäre es Exit 2, ein Syntaxfehler in
einer Befehlsersetzung Exit 1. Ein Bericht nennt deshalb die FERTIG-Zeile (oder
ihr Fehlen) und die ABBRUCH-Zeile, nicht „Exit 0".

**Wächter-Tests** (`scripts/tests/freigabe-test.sh`, Szenario
`netzfehler=N` mit `netzfehler_art=reset|timeout|http5xx|stream` und
`jobs404=N` in `fake-gh.sh`): je Fehlerart vier Fehlschläge → vier
Wiederholungen, FERTIG; `GH_PAUSE=1` → Pausen 1-2-3-4 s in dieser Folge;
stream error bei allen fünf Versuchen vor dem ersten gefundenen Lauf → Exit 3,
Commit-Link, kein „Deploy rot", kein FERTIG, main auf dem Squash; 404 bei allen
fünf Versuchen → Exit 3, Lauf-Link, kein Neustart; roter Lauf → keine
Wiederholung, kein „von Hand prüfen". Rot-Nachweis gegen die Skripte von main
vor diesem PR (`FREIGABE_SKRIPT_DIR`): siehe PR-Beschreibung.

## GitHub: 60 Tage ohne Aktivität (Betrieb, 08.12.2026)

**Regel (GitHub).** In einem öffentlichen Repo schaltet GitHub Workflows mit
Zeitplan (`schedule`) still ab, wenn das Repo 60 Tage lang keine Aktivität
hatte. Es gibt dann keinen Lauf und keine Fehler-Mail, und die Job-Wache fällt
mit aus, weil sie selbst ein geplanter Workflow ist. Das gilt, **solange das
Repo öffentlich ist** (E73, siehe oben), also bis zum Launch 2027.

- **Betroffen sind laut GitHub-Doku** die Workflows mit Zeitplan: `backup.yml`
  (`23 2 * * *`), `job-wache.yml` (vier Zeiten am Tag) und
  `restore-woechentlich.yml` (`41 3 * * 1`).
- **Wo das Banner stand** (Eric, 08.12.2026, 08:42, öffentliche
  Actions-Ansicht): „This workflow will be disabled soon because there's no
  recent activity in the repository." stand bei genau diesen drei Workflows.
  Bei den anderen sechs (deploy, import-plz, import-vg250, lese-diagnose,
  migrate-production, seed-preview) stand es nicht.
- **Warnmail:** GitHub schickt etwa 7 Tage vor der Abschaltung eine Mail an
  den Repo-Inhaber. Sie ist das letzte Netz.
- **Zurücksetzen:** Ein Commit auf main setzt den Zähler zurück.
  Anlass: Der letzte Commit auf main war am 15.10.2026; ohne Eingriff wäre
  die Abschaltung um den 14.12.2026 gefolgt.
- **Wiederaktivieren:** `gh workflow enable <datei>` bzw. Actions → Workflow
  → „Enable workflow". Die API dazu ist
  `PUT repos/<repo>/actions/workflows/<datei>/enable` (Antwort 204).
- **Die API zeigt die bevorstehende Abschaltung nicht an:** Vor der Messung
  standen alle Workflows auf `active`, auch die drei mit Banner. Erst nach
  der Abschaltung steht dort `disabled_inactivity`.
- **Workflow-Liste immer mit `--paginate` lesen.** Die API führt 49 Einträge,
  die erste Seite zeigt nur 30. Unter `.github/workflows/` liegen neun
  Dateien. Die übrigen 40 Einträge gehören zu gelöschten Dateien (ci.yml,
  pr7-gegenrechnung.yml, tmp-*). GitHub führt sie weiter als `active`; sie
  werden nicht aufgeräumt (Eric 08.12.2026).

**Messung: Setzt „Workflow aktivieren" an einem noch aktiven Workflow den
Zähler zurück?** GitHub dokumentiert das nicht. Gemessen am 08.12.2026, vor
jedem Commit auf main, mit `restore-woechentlich.yml` als Probe und `backup.yml`
und `job-wache.yml` als unberührter Kontrolle:

1. 08:42: Eric notiert die Banner (siehe oben): backup ja, job-wache ja,
   restore ja, die übrigen sechs nein.
2. 08:58:49 CET: `PUT …/restore-woechentlich.yml/enable` → `HTTP/2.0 204 No
   Content`. Danach `updated_at` von restore-woechentlich
   `2026-12-08T08:58:50+01:00`; backup (`2026-08-31T16:02:56+02:00`) und
   job-wache (`2026-10-04T19:18:46+02:00`) unverändert. Der Zustand blieb bei
   allen `active`. Das geänderte `updated_at` zeigt nur, dass GitHub den
   Aufruf verbucht hat, nicht, dass der Zähler zurückgesetzt wurde.
3. 09:53: Eric lädt alle neun Seiten neu. restore-woechentlich: kein Banner
   mehr (vorher ja). backup und job-wache: Banner steht weiter (Kontrolle).
   Die übrigen sechs: unverändert ohne Banner.

**Ergebnis: positiv.** `PUT …/enable` an einem aktiven Workflow setzt den
Inaktivitätszähler zurück; die Kontrollen zeigen, dass nicht etwas anderes
(Zeit, ein anderer Aufruf) das Banner entfernt hat.

**Sofortmaßnahme** (Eric 08.12.2026): Danach derselbe PUT für die beiden
Kontrollen, damit die Abschaltung am 14.12. unabhängig vom PR-Zeitpunkt
abgewendet ist: 11:03:20 CET `backup.yml` → 204, 11:03:21 CET `job-wache.yml`
→ 204; `updated_at` danach `2026-12-08T11:03:21+01:00` bzw.
`2026-12-08T11:03:22+01:00`. Ein Abruf der neun öffentlichen Seiten ohne
Login (11:03:40 CET) fand das Banner auf keiner Seite. Das ist kein Beleg:
Es fehlt die Gegenprobe, ob die Seite ohne Login das Banner überhaupt zeigt.
Beweiskräftig ist nur Erics Blick in die Actions-Ansicht.

**Dauerhaft:** Ein Keepalive-Job in `job-wache.yml` aktiviert täglich alle
Workflows, deren Datei auf main liegt (eigener PR, spätestens Ende Januar
2027 auf main). Bis dahin hält der Commit dieses Doku-PRs den Zähler.
