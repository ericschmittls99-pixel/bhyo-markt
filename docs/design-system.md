# Designsystem bhyo 2.0

Verbindliche Referenz für alle UI-Arbeiten. Visuelle Fassung:
`docs/design/bhyogenics-vision-board.pdf`.

## Prinzip

Der Verlauf steht für den Phasenübergang von festem Input zu gasförmigem
Output – „das Dazwischen". Er ist Identitätsträger, kein Schmuck.

## Marken-Token (Quelle: `apps/web/app/globals.css`)

- Navy `#1F2E38` · Waldgrün `#3A5412` (Akzent) · Lime `#8CC63F` · Hellgrau `#EFEFEE`
- Neu und bislang ungenutzt: Petrol `#3AA0A0` · Beige `#D8C6A0` · Braun `#6B4423`
- Radius `14px`, Radius-Pill `999px`, Schatten weich `0 2px 10px rgba(31,46,56,.08)`
- Dark Mode: Grundfläche `#16222A`, Akzent wird Lime. Kein Schwarz.

## Datenfarben

Feedstock-Cluster (Kreis):

| Cluster | Farbe |
| --- | --- |
| `organische_rest_abfallstoffe` | `#5C8615` |
| `lignozellulosische_reststoffe` | `#9C7A4E` |
| `nachwachsende_rohstoffe` | `#A1C65F` |
| `lipide_spezialfeedstocks` | `#B7B7B4` |
| `polymere_synthetische_c_quellen` | `#313F48` |

Output nach Gruppe (Raute):

| Gruppe | Farbe |
| --- | --- |
| `primaerprodukte` | `#DDB03C` |
| `wasserstoff` | `#3AA0A0` |
| `derivate` | `#35529A` |
| `add_ons` | `#8E8880` |

Qualität A–D als Ring und Pille, Graustufen, keine Ampelfarben:
A `#1F2E38` · B `#4A5C66` · C `#97A4AB` · D `#D5D8D6`.

**Kartenmarker-Ringe (E27, 23.09.2026)** laufen dagegen über
**theme-abhängige Tokens** `--ring-a…d`, `--ring-unbelegt`,
`--ring-ausserhalb` (globals.css), nicht über feste Hex-Werte: Light behält
die dunkle Rampe (D angehoben von navy-300 auf navy-400 — als dünner Ring
war es zu schwach), Dark bekommt die helle Grau/Weiß-Rampe, weil die dunkle
Rampe auf Navy-Grund verschwand (A war praktisch unsichtbar). **In beiden
Themes dieselbe Rangfolge A > B > C > D**, dreifach getragen — Helligkeit,
Strichstärke (3 / 2,5 / 2 / 1,5 px) und Strichart (solid, solid, dashed,
dotted) —, damit sie bei Farbsehschwäche und auf unruhigem
Kartenhintergrund lesbar bleibt. Dazu die beiden E24-Zustände:
**„unbelegt"** 1,5 px dashed, zurückgenommen (kein Beleg = keine Aussage);
**„außerhalb"** 4 px **double** in voller Ringfarbe — es fällt bewusst auf,
weil es auf einen falsch gesetzten Pin hindeutet. Auch hier keine
Ampelfarbe: die Unterscheidung trägt Strichart und Breite. **„ohne
Koordinate"** hat keinen Pin und steht nur in der Legende. Die Legendenzeile
bricht um (`flex-wrap`) — mit sechs Zuständen passt sie nicht mehr in eine
Zeile.

**Marker-Hover (F2)**: Statt des nativen Browser-Tooltips erscheint ein
**Glas-Popover** über dem Orb (`.km-pop`): Titel (Akteur) fett, darunter
Materialart/Produkt, Ort und abgeleiteter Status als Captions; es fängt
keine Mausereignisse ab. Aggregat-Marker zeigen „N Ströme ·
hineinzoomen für Einzelheiten"; die kleinen Fächer-Orbs behalten den
nativen Tooltip, weil ein Popover den Fächer verdecken würde.

**Basemap-Anmutung (F2, seit Rückmeldung 1 am 28.09.2026 als Raster-Paint)**:
grau, Kontrast gesenkt, hell aufgehellt, dunkel invertiert — nicht mehr als
CSS-Filter auf dem Canvas (der färbte auch die Regionsumrisse grau), sondern
als `raster-saturation`/`raster-brightness-min/max` der OSM-Ebene
(`rasterPaint()` in `KarteMap.tsx`). Regionsumrisse: grau
(`--text-tertiary`), 3 px, `line-join`/`line-cap` round; der Regionsname
erscheint als Glas-Popover (`.km-pop`) beim Überfahren, Antippen oder
Tastaturfokus statt als Dauer-Label (Rückmeldung 2).

Seit F0b sind auch **Landkreis und Bundesland reine Ableitungen** — aus der
Koordinate per räumlichem Join auf VG250 (Referenz über den ARS, nie über
den Namen). Anzeige im Detail als „Bezeichnung Name · aus Koordinate"
(z. B. „Kreisfreie Stadt Speyer · aus Koordinate"), nicht editierbar; im
Formular gibt es keine Felder mehr dafür. Zwei benannte, getrennte
Sonderfälle mit eigenen Filteroptionen: „außerhalb" (Koordinate in keinem
Gebiet — nie aufs nächstgelegene einrasten) und „ohne Koordinate".
Quellenvermerk „© GeoBasis-DE / BKG (2026), dl-de/by-2-0" in beiden
Karten-Attributionen.

Seit E23/E24 ist die Stufe eine reine Ableitung aus dem Beleg — ein Strom
ohne Beleg hat **keine** Stufe. Anzeige als Pille „unbelegt" (`konf--leer`,
nicht „–": der Zustand ist benannt und als eigener Filterwert wählbar),
Sortierung hinter D, Karten-Ring am dünnsten und fast transparent, in der
auswertung. eine eigene Zeile „ohne Beleg — keine Stufe" unterhalb von D
(Donut und A+B-Quote bleiben auf bewertete Ströme bezogen).

### Verfügbarkeits-Pillen (AP1j)

Der Verfügbarkeitsstatus wird **nie gespeichert, immer abgeleitet** (Hierarchie
in `docs/ap1j-handoff-verfuegbarkeit-vergabe.md`, Code in
`apps/web/lib/verfuegbarkeit.ts`). Die Pille nutzt die bestehenden
`spill`-Töne, keine Ampel:

Die Texte sind je Stromart verschieden (PR 3, Handoff-Tabelle „Label-Sätze
je Stromart"), die Töne je Status identisch:

| Status | Feedstock | Output | Ton |
| --- | --- | --- | --- |
| verfuegbar | verfügbar. | offen. | `active` (Lime) |
| vergeben_bhyo | vergeben (bhyo). | gedeckt (bhyo). | `running` (Waldgrün) |
| vergeben_extern | vergeben (extern). | gedeckt (extern). | `inactive` |
| abgelaufen | abgelaufen. | abgelaufen. | `inactive` |
| reserviert_bhyo | reserviert (bhyo). | reserviert (bhyo). | `quiet` |
| noch_nicht_verfuegbar | noch nicht verfügbar. | noch nicht verfügbar. | `quiet` |

Nebentag: Der kleine **Stempel mit der Bildmarke** (`res-stempel`, 22 px,
quiet-Ton) markiert, dass **bhyo an diesem Strom hängt** — er erscheint bei
einer Reservierung *und* bei einer Vergabe „an bhyo" (Review Eric,
24.09.2026), sobald das nicht schon der Haupttag ist. Bewusst keine zweite
große Pille, damit die Zeile einspurig bleibt.

Hinweis: Die Cluster- und Output-Farben werden mit **AP1f-a** in
`apps/web/lib/farben.ts` wirksam. Bis dahin beschreibt dieser Abschnitt den
Zielzustand, nicht den Code-Stand.

### Avatare und Sperre (E44, AP2.1 PR b)

`components/Avatar.tsx`: Initialen (Vor- und Nachname, sonst E-Mail), Farbe
**deterministisch aus der Nutzer-ID** (FNV-Hash auf acht Tokens `--av-1…8`,
eigene Rampe für Dark), Größen s (24 px) und m (32 px), kein Foto-Upload.
Der **Avatar-Stapel** zeigt den Sperrinhaber zuerst (mit Schloss-Badge),
dann die Zugewiesenen, Tooltip mit Namen und „gesperrt seit". Im Beleg-Kopf
sitzt die Sperre als sunken-Pille (`.ov-sperre`) unter den Status-Pillen;
Nicht-Berechtigte sehen dort „Gesperrt von <Name>" statt der
Bearbeiten-Knöpfe. Liste und Grid tragen ein ausgefülltes Schloss
(`ph-fill ph-lock`) bei gesperrten Belegen. Keine Ampelfarbe: die Sperre ist
Zustand, kein Alarm.

## Verlauf oder Flachfarbe

- Verlauf ab **20 px** Durchmesser, darunter die Flachfarbe des Clusters bzw.
  der Output-Gruppe.
- 20 px möglichst nicht unterschreiten – lieber ein Element weglassen als es zu
  klein zeigen.
- Der Verlauf ist immer Füllung, nie Rahmen.
- Diagramme, Tabellen, Formulare, Navigation, Buttons und der App-Header bleiben
  durchgängig flach.
- Verlauf = Identität (Detailpanel-Kopf, Marker-Panel, Fokusregion-Kachel,
  Cluster-Stack). Flachfarbe = Datenpunkt (Kartenmarker, Tabelle, Diagramm,
  Legende).

## Orb-Assets

- `apps/web/public/orbs/cluster/<feedstock_cluster>.webp`
- `apps/web/public/orbs/output/<output_gruppe>.webp` (`primaerprodukte`,
  `wasserstoff`, `derivate`) sowie `waerme.webp`, `co2.webp`, `asche.webp` für
  die drei Add-On-Produkte.

256×256 px WebP, benannt nach dem Enum-Code – Auflösung per Template-String,
keine Mapping-Tabelle im Code.

## Glas-Flächen (Stand PR 7, E-Log §8)

Zwei Deckkraft-Stufen, beide mit Blur `20px` + `saturate(160%)`:

Im Quell-CSS steht **nur** `backdrop-filter` (unpräfixt). Keine manuelle
`-webkit-backdrop-filter`-Zeile: der Minifier des Builds fasst beide als eine
Eigenschaft zusammen und gab bis 12.10.2026 nur die -webkit-Form aus, die
Chrome nicht anwendet — der Blur fehlte app-weit. Präfixe setzt der Build
nach Zielbrowsern; `apps/web/scripts/css-glas-check.ts` prüft das gebaute CSS
im Deploy-Job.

- `--glass-fill` (Light `rgba(255,255,255,.72)` · Dark `rgba(31,46,56,.62)`):
  Karten und Module, die auf der Seitenfläche liegen.
- `--glass-fill-strong` (Light **`.94`** · Dark **`.95`**): alles, was über
  fremdem Inhalt schwebt — Filter-Popover, Comboboxen, Konto-Menü, Toasts,
  Karten-Overlays (Toolbar, Legende, Zeichnen-Dialog). Erhöht von .86/.84,
  weil durchscheinender Hintergrund die Lesbarkeit störte; der Blur bleibt
  als Identität.

## auswertung.-Module (Bento, Stand PR 7)

- **KPI-Kacheln**: genau eine große Kennzahl mit Einheit, Label lowercase
  mit Punkt, Caption darunter (E18). Erläuterungen — etwa die
  Rechenbasis („atro-gewichtet", „· ungewichtet") — stehen **in der
  Caption**, nie hinter einem ⓘ-Popover und nie als Stat-Mehrfachwerte in
  einer Kachel. Captions bleiben schlank (Review 22.09.: n-Angaben,
  Vorzeichen-Legende und „Target-Outputs nach Hu" gestrichen).
- **Zeilen-Module filtern per Klick** (Pool-Prinzip): Zeilen und
  Unterzeilen kommen aus dem ungefilterten Pool, Werte aus der Auswahl —
  beim Filtern bleiben Zeilen sichtbar und **dimmen auf `0.45`**, die
  aktive Zeile trägt `--surface-selected`. Klick-Highlights sind rund
  (`12px`) mit Innenabstand, nie randbündige Rechtecke.
- **Zeilen-Layout**: jede Zeile ist zweizeilig — Kopfzeile (Orb, Label,
  Meta-Caption, Wert rechtsbündig) über einem Balken bzw. Spannenband in
  **voller Modulbreite**. Haupt- und Akkordeon-Unterzeilen teilen dieselbe
  Spur: alle Balken starten und enden am selben Punkt, keine Label- oder
  Zahlenspalten neben dem Balken.
- **Kachel-Skalen (E26, 23.09.2026)**: Es gibt **keine gemeinsame Skala
  über Kacheln hinweg** — jede Kachel nennt selbst, was ein voller Balken
  bedeutet. *Zusammensetzungs-Kacheln* (feedstock je cluster., belegtypen.,
  bedarf je gruppe.) zeigen **Anteile an der Kachelsumme**: ein voller
  Balken ist 100 %, jede Zeile steht als „41 % · 48.012", die Bezugsgröße
  als Caption im Kachelkopf („Anteil an 117.300 t atro/a"). Anteile werden
  zentral per `anteileProzent` (Largest Remainder, Summe exakt 100)
  gerechnet; ein Wert 0 bekommt nie einen Rest-Prozentpunkt.
  *Zeitreihen* (verfügbarer feedstock je jahr., bedarfe je jahr.) bleiben
  **absolut**: Achse ab 0, Obergrenze sichtbar im Kopf („0 – 115.839
  t atro/a"); eine Skala je Einheit — wechselt ein Umschalter die Einheit,
  wechseln Skala und Beschriftung mit. **Nie zwei Einheiten auf einer
  Skala.** Jede %-Angabe nennt ihre Basis („von 72 Strömen der Auswahl",
  „von 69 bewerteten").
- **Nullzeilen** (Wert 0 in der Auswahl) bleiben sichtbar und dimmen auf
  `0.45` (`stumm`) — ausgeblendet wird nie.
- **Balken** tragen die Flachfarbe des Clusters bzw. der Output-Gruppe.
  **Spannenbänder** (Min–ø–Max) sind 8-px-Pillen mit Farbfüllung (`0.6`)
  und ø-Punkt in `--status-active`. Die Skala ist **für alle Zeilen des
  Moduls gemeinsam** und läuft exakt vom kleinsten Min bis zum größten Max
  aller Positionen — kein 0-Anker, volle Bandbreite (E18).
- **Zweigeteilte Listen** (energetisch/stofflich, E13) trennen Sektionen
  durch eine Caption-Zeile („energetisch · MWh/a"), nicht durch Rahmen.
- **ø-Preis-Kennzeichnung** (drei Fälle der Rechenbasis, 22.09.2026;
  n-Angabe im Review vom 22.09. wieder gestrichen): Ein gewichteter ø
  steht ohne Zusatz. Ein ungewichteter ø (keine atro-Menge ableitbar)
  trägt sichtbar „· ungewichtet" hinter dem Wert, der Grund steht im
  Popover (`title`). Zeilen **ohne ausweisbaren Wert** (Belege
  vorhanden, aber keine Menge im Bezugsjahr) zeigen keinen Preis und
  keine Spanne: Zeile gedimmt auf `0.45` (Klasse `stumm`, gleiche Optik
  wie das Vergangenheits-Dimming der Jahresachse, getrennt vom
  Filter-Dimming), Hinweis „n Belege, keine Menge im Bezugsjahr" als
  Caption und Popover. In der KPI-Kachel stehen dieselben
  Kennzeichnungen in der Caption; KPI-Captions bleiben ansonsten
  schlank („atro-gewichtet" bzw. „MWh-gewichtet über Target-Outputs").
  Gilt identisch auf der Outputs-Seite (Gewicht = Energiemenge in kWh,
  Kennzeichen „keine Energiemenge ableitbar") — eine gemeinsame
  Rechenbasis-Funktion, keine zweite Implementierung.

## Akkordeon-Muster (Materialarten/Produkte)

- Der Aufklapp-Pfeil ist ein **eigener Knopf** (`aria-expanded`, Phosphor
  `caret-down/up`), absolut oben rechts in der Zeile positioniert —
  Zeilenklick togglet die Facette, Caret klappt auf. Beides nie auf
  demselben Element. Die Kopfzeile reserviert dafür rechts 26 px
  Innenabstand, sodass Werte mit und ohne Caret bündig enden.
- **Raster (F1)**: Die Rasterzeile des Modulgitters ist eine Unter-, keine
  Obergrenze (`grid-auto-rows: minmax(168px, auto)`) — ein aufgeklapptes
  Akkordeon lässt die Zeile wachsen, statt den Inhalt zu beschneiden.
- Unterzeilen: Kopfzeile 24 px eingerückt, Caption-Typo, der Balken läuft
  aber in **voller Modulbreite auf derselben Spur und Skala wie die
  Elternzeilen**; klickbar auf ihre eigene Facette (materialart/produkt),
  ohne Code nicht klickbar. Zustand rein clientseitig, nicht in der URL.

## Belegnummer (E28, 23.09.2026; Kopf-Reihenfolge 24.09.2026)

Das Detail-Panel zeigt die **Belegnummer** `B-000123` statt der UUID; der
Kopier-Knopf kopiert die Nummer. **Reihenfolge im Kopf** (Review Eric,
24.09.): Titel (Akteur) → Nummer ohne Beschriftung → kleiner Abstand →
Zusammenfassung aus Materialart/Produkt und Verfügbarkeit (die Bezeichnung
steht unten unter „quelle." und ist aus dem Kopf raus) → Pillen → Abstand →
„quelle.". Die Nummer steht außerdem als eigene Spalte im **CSV-Export**,
den es jetzt auch in ströme. gibt — dieselbe Route und dieselben geteilten
Filter-Parameter wie in auswertung., nur mit der Art des Tabs als `sicht`.
Er sitzt in der Filterzeile **rechts außen, hinter dem Ansichts-Schalter**,
und trägt nur das Download-Icon (Review Eric, 24.09.): `btn btn--icon` —
die Nur-Icon-Variante ist quadratisch über `aspect-ratio: 1` und behält
damit die Höhe ihrer Größenklasse, statt eine eigene Maßangabe zu bekommen.
Ohne Textlabel braucht sie `aria-label` **und** `title`.
Die Freitextsuche findet die Nummer mit Präfix
(`B-000123`), ohne Präfix (`000123`) und ohne führende Nullen (`123`),
Groß- und Kleinschreibung egal — die **UUID-Suche bleibt zusätzlich**, wer
eine aus einem alten Protokoll hat, findet den Beleg weiterhin. Kein
Eingabefeld, kein Schreibpfad: die Nummer kommt aus der Sequenz
(E29), ist `NOT NULL`, `UNIQUE` und in der Datenbank per Trigger gegen
Änderung gesichert.

## Benutzerverwaltung (F8/E30 PR C, 24.09.2026)

`einstellungen.` trägt die Benutzerliste — **nur für Admins**; wer kein
Verwaltungsrecht hat, sieht den bisherigen Leerzustand mit dem Hinweis, an
wen er sich wendet. Die Seite nutzt die vorhandene Formular- und
Tabellensprache, keine eigene Designsprache für eine Admin-Seite.

- **Gelöscht wird nicht**, nur deaktiviert (wie bei den Referenzdaten). Ein
  deaktivierter Eintrag bleibt gedimmt in der Liste stehen — nicht
  durchgestrichen: Er gilt weiter, er kommt nur nicht herein, und die
  Änderungshistorie soll auf einen Namen zeigen können.
- **Der letzte aktive Admin ist sichtbar gesperrt** (Auswahl und Knopf
  `disabled`, Begründung im `title`), damit niemand erst nach dem Klick
  erfährt, dass es nicht geht. Der tragende Schutz sitzt trotzdem in der
  Server-Action: Wer sie direkt aufruft, sieht diese Seite nie.
- Die eigene Zeile trägt eine kleine Pille „du".

## Gruppierte Filter als Baum (F5 PR B, 25.09.2026)

**Ein Bauteil für alle vier Hierarchien** — Cluster → Materialart, Gruppe →
Produkt, Bundesland → Landkreis → Ort, Sektor → Akteur. Nicht vier ähnliche
Umsetzungen.

### Bedienung

**Aufklappen und Auswählen sind getrennte Ziele**, beide mindestens 32 px
hoch: Der **Pfeil** klappt auf und zu, das **Kästchen** und der **Name**
wählen — auf jeder Ebene gleich. Die häufigere Handlung bekommt die größere
Fläche.

**Tastatur ohne Mausanschluss:** ↑ ↓ bewegen über die *sichtbaren* Zeilen,
→ ← klappen auf und zu, Leertaste wählt.

**Drei Zustände, drei Bilder** — nicht drei Helligkeiten desselben Bildes:
leeres Kästchen (offen), Häkchen (gewählt), waagerechter Strich
(Teilauswahl). So bleibt der Unterschied bei Farbsehschwäche und in beiden
Themes lesbar; dieselbe Haltung wie bei den Kartenringen (E27).

**Implizit Gewähltes ist erkennbar anders** — gestricheltes Kästchen,
zurückgenommener Name — **und trotzdem einzeln abwählbar**.

### Was gespeichert wird

**Die höchste Ebene, die vollständig gewählt ist.** Wer Baden-Württemberg
wählt, bekommt `bundesland=08`, nicht alle Kreisschlüssel — das hält die
Adresszeile kurz und bleibt richtig, wenn später ein Kreis dazukommt.

Wählt jemand darunter einen Kreis ab, ist das Bundesland nicht mehr
vollständig und wird **automatisch in seine übrigen Kinder aufgelöst**
(`landkreis=08111,08115,…`). Die Adresszeile wird in diesem Fall länger; das
Modell bleibt dafür ohne Zustand, der sich nicht schreiben lässt. Werden
später wieder alle Kinder gewählt, fasst die Normalisierung sie erneut zum
Elternteil zusammen.

**Eine aufgelöste Auswahl ist eine Momentaufnahme.** Kommt später ein Kreis
dazu, ist er nicht enthalten — bei einer Ausschluss-Auswahl ist genau das
richtig. Eine zusammengefasste Auswahl (`bundesland=08`) nimmt ihn dagegen
automatisch mit.

Die Ebenen sind **ODER-verknüpft**: Ein Strom ist getroffen, wenn er auf
*einer* der gewählten Ebenen passt. Zurückgesetzt wird **je Hierarchie
einmal**.

### Ortsliste

Bundesland und Landkreis kommen räumlich über den ARS (E25), der Ort aus den
strukturierten Adressfeldern (F0a) — **eingeschränkt auf den Kreis-ARS
desselben Stroms**, damit „Neustadt" in zwei Kreisen zwei Einträge bleibt und
nicht still zu einem Filterwert verschmilzt.

Fürs Gruppieren wird normalisiert: Leerraum am Rand entfernt, mehrfache
Leerzeichen zusammengezogen, Vergleich ohne Rücksicht auf Groß- und
Kleinschreibung. **Angezeigt wird die häufigste Schreibweise; bei Gleichstand
die alphabetisch erste.** Nicht die zuerst gelesene Zeile — sonst hinge die
Anzeige an der Sortierung der Abfrage und dieselbe Datenlage ergäbe
verschiedene Bäume. Kein neuer Schlüssel und keine Ortsdatenbank; die Suche
nach einem Ortsnamen gibt es bereits über den Freitext.

**Leere Äste erscheinen nicht** — ein Bundesland, ein Kreis oder ein Ort ohne
Ströme wäre ein Eintrag, der nichts filtert. Ströme **ohne Koordinate** oder
**außerhalb** behalten ihre benannten Zustände aus E24/F0b und tauchen im
Baum nicht als leere Einträge auf.

### Sektor → Akteur

Der Sektor kommt aus der Referenztabelle (Migration 0020, acht Werte), der
Akteur aus dem Bestand. **Filterwert der Akteur-Ebene ist die ID, nicht der
Name** — zwei Akteure dürfen gleich heißen, und ein Name kann sich ändern.
Angezeigt wird der Name.

**„ohne Sektor" ist ein eigener Ast** (E24, wie „ohne Koordinate" beim
Kreis), zuletzt in der Liste: Akteure ohne Branche — etwa reine Abnehmer nach
der Zuordnung aus 0020 — sind Bestand, kein Fehler, und müssen über den Baum
erreichbar bleiben. Sonst fielen ihre Ströme bei gesetztem Sektor still
heraus. Wie überall gilt: leere Äste erscheinen nicht.

### Zusammengeklappt

Statt einer langen Liste eine Kurzfassung: der erste gewählte Name, dann die
Zahl der weiteren, benannt nach ihrer Ebene — „Baden-Württemberg, +2
Landkreise".

## Filter „Vergeben ab / bis" (F5 PR B, 25.09.2026)

Ein Filter mit **zwei Feldern**. Er beantwortet **„was ist in diesem Zeitraum
vergeben"**, nicht „was ändert sich darin" — gesucht ist die gewöhnliche
**Überschneidung**. Eine Vergabe, die das Fenster vollständig umschließt, ist
damit der wichtigste Treffer, nicht der einzige Nicht-Treffer.

Die Ränder sind **monatsgenau eingeschlossen**: Der erste Tag des Startmonats
und der letzte Tag des Endmonats zählen dazu.

**Offene Enden** werden mit derselben Ersetzung behandelt wie in der
Verfügbarkeits-Ableitung — fehlendes `vergeben_von` durch den
Verfügbarkeitsbeginn, fehlendes `vergeben_bis` durch das Verfügbarkeitsende.
Kein zweites Regelwerk für dieselbe Sache.

**Eine beidseitig offene Vergabe trifft jedes Fenster.** Wir wissen nicht,
wann sie endet, also können wir sie nicht ausschließen; ein geratenes Ende
wäre schlechter als ein weiter Treffer.

**„Nicht vergeben" ist ein wählbarer Zustand**, keine stille Ausnahme (E24):
Bei gesetztem Fenster fallen Ströme ohne jede Vergabe heraus — es sei denn,
der Zustand ist gewählt. Ist nur der Zustand gewählt und kein Fenster, zeigt
der Filter genau die unvergebenen Ströme.

Die Zielmatrix führt den Filter unter **„weitere Filter"** — die erste
Fassung hatte ihn fälschlich als Hauptfilter.

## Bereichsfilter stofflich / energetisch (F5 PR B, 25.09.2026)

**Menge und Preis sind zwei Filterpaare, nicht eins.** Vorher verglich der
eine Mengenfilter die rohen Erfassungswerte über alle Einheiten hinweg —
9 999 MWh/a lag auf derselben Skala wie 100 t/a. Jetzt gilt:

- **Stofflich** heißt: als **Masse messbar**. Feedstock-Rohmenge (t FM/a)
  und Output-Mengen in t/a; Preise in €/t, wobei €/kg umgerechnet wird
  (E20). Maßgeblich ist die **erfasste Einheit des Stroms**, nicht die
  Produktklasse — ein Methanol-Bedarf in t/a hat eine stoffliche Menge.
- **Energetisch** heißt: über den **unteren Heizwert abgeleitet**
  (`lib/energie.ts`), nie gespeichert (E23). Menge in MWh/a, Preis in €/MWh.
  Gilt nur für Outputs.

**Benannte Zustände statt stiller Ausfälle:** Ein Strom, der die gesetzte
Größe **nicht besitzt** — co2/asche „ohne Energieäquivalent", ein
MWh/a-Bedarf „ohne stoffliche Menge", ein €/MWh-Preis „ohne stofflichen
Preis" — wird **nicht mitverglichen und nicht angezeigt**, und die Leiste
sagt das sichtbar: „3 Ströme ohne Energieäquivalent nicht berücksichtigt"
(Entscheidung Eric: weder als 0 zählen noch lautlos verschwinden).

Eine **fehlende Angabe** (kein Wert erfasst) wird ebenfalls genannt, nur
anders formuliert — „5 Ströme ohne erfasste Menge nicht berücksichtigt",
„… ohne erfassten Preis …". Der Unterschied ist für den Nutzer wesentlich:
„ohne Energieäquivalent" ist eine **Eigenschaft der Sache** (Asche hat keinen
Heizwert, daran ändert niemand etwas), „ohne erfasste Menge" ist eine
**Lücke im Bestand**, und die kann er schließen. Verschwände ein Strom stumm,
weil jemand die Menge vergessen hat, erführe er es genau dann nicht, wenn es
ihm nützte (Entscheidung Eric, 25.09.2026). Zwei getrennte Hinweise in der
Leiste, Eigenschaften vor Lücken; gilt für Menge und Preis, stofflich wie
energetisch.

Gezählt werden nur Ströme, die **alle übrigen Filter bestehen** — der
Hinweis beziffert, was genau diese Grenze aus dem Ergebnis nimmt, nicht den
Bestand. Die Hinweis-Zeile teilt sich das Bauteil mit dem
E32-„gilt hier nicht"-Ausweis (`LeistenHinweise`), in allen drei Ansichten.

**Vollständigkeit** ist derselbe Bereichstyp: Erfassungsgrad 0–100 % aus
`lib/vollstaendigkeit.ts`, Min/Max in Prozent, unter „weitere Filter". Eine
Untergrenze allein deckt „mindestens 80 %" ab, ohne Stufen zu erfinden.

**Ansichts-Scope:** `filterStroeme` wendet seit F5 PR B nur an, was das
Modell für die aktuelle Ansicht vorsieht. Vorher entschied allein die
Stromart — ein gesetzter „Verfügbar ab" wirkte auch in auswertung.,
während die Leiste ihn als „gilt hier nicht" auswies.

## Eingabeformate im Formular (F9, 24.09.2026)

**Die Anwendung bestimmt das Eingabeformat, nicht der Browser.** Native
Eingabetypen richten sich nach Engine und Gebietsschema des Browsers — im
Praxistest waren Monatsfelder in einem Browser nackte Textfelder
(`type="month"` kennen Safari und Firefox nicht, `type="date"` schon), und
`type="number"` wies das Komma ab, weil `navigator.language` `en-US` war.
Deshalb gilt:

- **Monate**: `MM/JJJJ` in einem eigenen Textfeld (`MonatFeld`, Platzhalter
  sichtbar). Angenommen werden `01/2027`, `1/2027`, `01.2027`, `01-2027`,
  `012027`; beim Verlassen des Feldes wird auf `01/2027` aufgeräumt — nie
  währenddessen, sonst funkt es beim Tippen dazwischen.
- **Zahlen**: Textfeld mit `inputMode="decimal"`. **Komma** ist das
  Dezimaltrennzeichen; der Punkt wird weiterhin angenommen, damit niemand
  umgewöhnt wird. Werte aus der Datenbank erscheinen mit Komma.
- **Keine Tausenderpunkte** (Entscheidung Eric, 24.09.2026): Sie werden nicht
  getippt und nicht unterstützt. Punkt-Dreiergruppen ohne Komma sind
  mehrdeutig — `10.000` kann zehntausend sein, `33.333` ein TS-Anteil in
  Prozent — und werden als solche gemeldet („bitte Komma … oder die Punkte
  weglassen"), **nicht geraten**: `Number("10.000")` ist 10, drei
  Größenordnungen würden lautlos verschwinden.

Umgerechnet wird an **einer** Stelle (`lib/eingabe-format.ts`, reine
Funktionen), einmal in der Server-Action; danach rechnen und schreiben alle
mit demselben Wert. `type="number"` ist in den Formularen nicht mehr zulässig
und wird von einem Test bewacht.

## Beleg-Feld „Freigabe zur externen Verwendung" (E34, 25.09.2026)

Das Feld `extern_nachvollziehbar` ist seit E34 eine **Freigabe**, keine
Aussage über die Nachweiskraft, und beeinflusst die Qualitätsstufe **nicht**.
Beschriftung „Freigabe zur externen Verwendung"; Hilfetext gesetzt: „ja –
dieser Beleg darf extern verwendet werden (Kommunen-PDF, CSV-Export ab F6).
Auf die Qualitätsstufe hat das keinen Einfluss.", nicht gesetzt: „nein – nur
intern verwenden. Auf die Qualitätsstufe hat das keinen Einfluss." Im Detail
„Freigabe extern: ja, für externe Verwendung freigegeben" / „nein, nur intern".
Bis F6 ist die Freigabe beauftragt, aber ohne Wirkung — der Text sagt das,
statt eine Wirkung zu versprechen (Regel aus dem Praxistest vom 24.09.2026:
Beschriftungen beschreiben die tatsächliche Wirkung).

**Historie:** Vor E34 ging der Haken in die Qualitäts-Ableitung ein
(„vollständig" verlangte ihn), und davor versprach der Hilfetext eine
PDF-Freigabe, die es nicht gab. Beides ist Altbestand.

## Belegtypen und Qualitätsstufen (E34, 25.09.2026)

Sieben Typen, **überall in dieser Reihenfolge** (Chips im Formular,
Filteroptionen, Auswertung, Tabellensortierung): Betriebsdaten · Vertrag ·
Absichtserklärung · Angebot · Gespräch · Dokument · Webrecherche. Die
Reihenfolge ist die Rangfolge der Beweiskraft, sie kommt aus
`lib/qualitaet.ts` (`BELEG_TYPEN`) und wird nirgends zweitgepflegt.

Die Stufe hängt nur an Typ und Nachweis (Datei bzw. Link). Die Qualitäts-Box
sagt deshalb „Aus Belegtyp und Nachweis (Datei bzw. Link) berechnet". **D
heißt nicht „lückenhaft"**: Ein vollständiger Webrecherche-Beleg ist D — D ist
die niedrigste *belegte* Stufe, „unbelegt" bleibt dem Strom ohne Beleg. Bei
Webrecherche zeigt die Box das ausdrücklich („immer Stufe D; der Link ist
Pflicht im Formular, er ändert die Stufe nicht") — Formularpflicht und
Stufenbedingung sind für den Erfasser unterscheidbar.

**Ein Feld `gueltig_bis`, typabhängig beschriftet** (E33): „Daten
repräsentativ bis" (Betriebsdaten), „Vertrag läuft bis", „Absichtserklärung
gültig bis", „Angebot gültig bis" — Pflicht mit Stern, nur bei diesen vier
Typen sichtbar. Gespräch, Dokument und Webrecherche zeigen kein Datumsfeld;
ihre Frist (3 / 6 / 3 Monate ab Erhebungsdatum) erscheint als „Nächste
Verifizierung" in der Qualitäts-Box und im Detail.

## Zugang und Rollen (F8/E30, 24.09.2026)

Die **Rollen-Pille** im Konto-Menü zeigt die Rolle aus der Datenbank
(`betrachter.` / `bearbeiter.` / `admin.`) — zurückgenommen wie die
Qualitäts-Pillen (`konf--rolle`, Sunken-Fläche, Sekundärtext): Sie benennt
einen Zustand, sie wirbt nicht. Keine Ampelfarben, kein Rang durch Farbe.

Die **Zugangsseite** ist kein Randfall, sondern Regelfall: Die Access-Policy
ist eine Domänenregel, jede `@bhyo.de`-Adresse kommt durch Access — wer neu
dazukommt, landet zuerst hier. Sie ersetzt die gesamte Oberfläche
(`shell--gesperrt`, mittig, ohne Navigation daneben) und nutzt den bestehenden
`EmptyState` statt eines eigenen Layouts.

Inhalt in dieser Reihenfolge: Icon-Scheibe → Titel lowercase mit Punkt
(„kein zugang eingerichtet." bzw. „zugang deaktiviert.") → ein erklärender
Satz → Detailblock mit **der angemeldeten Adresse** (damit sichtbar ist,
welches Konto gemeint ist — man ist womöglich mit dem falschen angemeldet)
und der **Kontaktadresse**. Die Kontaktadresse ist die E-Mail des ersten
aktiven Admins, **aus der Datenbank gelesen, nie fest eingetragen**, damit sie
stimmt, wenn sich die Admins ändern; ohne aktiven Admin steht dort ein
neutraler Hinweis statt einer leeren Zeile. Zwei Fälle, zwei Wortlaute — eine
deaktivierte Adresse bekommt nicht denselben Text wie eine unbekannte.

Kein Schreibrecht heißt: Aktionen werden **ausgeblendet** (`canEdit` aus der
Rolle), nicht deaktiviert dargestellt. Die Oberfläche ist dabei nie der
Schutz — die Durchsetzung sitzt serverseitig in `lib/rechte/wache.ts` (Matrix in `lib/rechte/matrix.ts`, E42).

## Formularblock „Ort" (F0a, 23.09.2026; F4-Korrekturen 24.09.2026)

Reihenfolge von oben: Adresssuche (debounced Vorschlagsliste, Auswahl
füllt die Felder und setzt den Pin) → „Adresse von bestehendem Standort
übernehmen" (nur sichtbar, wenn der gewählte Akteur Ströme mit Adresse
hat) → Straße · Hausnummer → PLZ · Ort → Bundesland (schreibgeschützt,
Kennzeichen „vorläufig, aus der Adresssuche") → Kartenausschnitt mit
Pin. Die Suche ist Bequemlichkeit, kein Tor: Fällt der Dienst aus, sagt
die Meldung ausdrücklich, dass Adresse und Pin vollständig von Hand
gesetzt werden können. Klick setzt den Pin, Ziehen verschiebt ihn — dann
ist die Koordinate führend und die Adressfelder werden per
Rückwärtssuche als „aus Pin übernommen" nachgezogen. Der Landkreis
erscheint nicht im Formular (bleibt Attribut in Filter, Tabelle, CSV).
Attribution „Suche: © OpenStreetMap-Mitwirkende" als Caption.


**F4 (24.09.2026):** Der Hinweis „Ohne Pin erscheint der Strom nicht auf der
Karte" hängt am **tatsächlichen Pin-Zustand** und steht im Ort-Block — vorher
stand er statisch im Formular, erschien also auch nach einer Adresssuche und
blieb stehen, wenn man den Pin von Hand setzte. Das Link-Feld des Belegs ist
`type="text"` (nicht `url`): „www.beispiel.de" genügt, das `https://` ergänzt
`normalisiereUrl` beim Speichern. Die Saison-Zahlenfelder nutzen `step="any"`
— mit einem Fünferraster wies der Browser jeden Zwischenwert ab; die
Fünferschritte bleiben auf den Pfeiltasten des Balkens. „Vergeben an" ist
ausgegraut und leer, sobald „an bhyo" gesetzt ist.
## Beleg-Erfassung (F7, 23.09.2026; E33/E34 26.09.2026)

Pflicht am Beleg sind Quellenangabe und Erhebungsdatum, dazu `gueltig_bis`
bei den oberen vier Typen und der Link bei Webrecherche; Datei und Link sind
sonst optional. Die Qualitäts-Box zeigt im Moment der Entscheidung den
Preis: „Ohne Datei oder Link erreicht dieser Beleg nur Stufe X" (nur wenn
eine Datei die Stufe tatsächlich höbe — bei Gespräch und Webrecherche
nicht). Der Erfassungsgrad zählt „Datei oder Link vorhanden" als Prüfpunkt.

## Mini-Switch (Modul-Umschalter)

Pillen-SegmentedControl im Modulkopf (z. B. „energie ↔ CO₂ & Asche"):
sunken Track (`--surface-sunken`, Pill-Radius), aktive Option als Karte
(`--surface-card` + Kartenschatten), Caption-Typo. CO₂ mit tiefgestellter
2. Schaltet nur die Datenreihe des Moduls, nie die URL.

Ausnahme (AP1j PR 4): Die **Zeitbezug-Zeile** der auswertung. nutzt
dieselbe Optik für zwei URL-getriebene Switches — Einzeljahr ↔ Zeitraum
und ø pro Jahr ↔ Summe im Zeitraum (nur im Zeitraum-Modus sichtbar) —
plus Jahr-Pillen (`fchip`) aus der gedeckelten Pool-Achse. Sie ändern die
Datenbasis der ganzen Seite und leben deshalb in der URL
(`zeitmodus`/`jahre`/`agg`).

## Jahresachse (E16/E17)

- Achse **dynamisch aus den Belegzeiträumen**, lückenlos vom frühesten bis
  zum spätesten Jahr; Jahre ohne Belege als **0-Balken**, nie als Lücke.
  Offene Zeiträume beginnen ab dem aktuellen Jahr (E17).
- **E16-Deckel** (AP1j PR 4): Die Achse endet bei min(spätestes
  Zeitraumende, aktuelles Jahr + 10); läuft ein Beleg darüber hinaus,
  trägt die letzte Säule den Überlauf-Marker „+ bis JJJJ"
  (Caption, `--text-tertiary`).
- Säulen füllen die Modulbreite bis ~7 Stück; ab **8 Balken** greift die
  Mindestbreite **52 px** und der Container scrollt horizontal.
- **Vergangenheit**: Balken-Füllung `0.4`, Beschriftung `0.6`, dazu eine
  gestrichelte Hairline vor dem ersten nicht-vergangenen Jahr. Das
  **aktuelle Jahr** füllt in `--status-active`; Zukunft normal.

## Formen und Rahmen

- Ein Radius: **14 px** für alles Rechteckige, ohne Ausnahme.
- Rahmen **1 px** im Ruhezustand, **1,5 px** aktiv; die Auswahl trägt zusätzlich
  Lime. Keine 3-px-Rahmen.
- Kartenmarker bleibt auch aktiv bei 1 px: bei 12–20 px Durchmesser würde ein
  dickerer Ring zu viel Fläche fressen, dort markiert die Farbe.
- `markerGroesse()` = 12–38 px, mengenabhängig, unverändert.

## Typografie

Manrope 700/800 für Überschriften und Kennzahlen, Inter 400/600 für Fließtext
und Tabellen, Ziffern mit `tabular-nums`. Self-hosted über `next/font/google`,
kein Laufzeit-Request.

## Zahlenformate (E20, 22.09.2026)

Keine Nachkommastellen in der Darstellung — passt eine Größe damit nicht,
wechselt die **Einheit**, nicht die Regel: Feedstock-Preise €/t atro
(„78 · −124"), stoffliche Output-Preise €/t (vorher €/kg), energetische
Output-Preise €/MWh (vorher ct/kWh), Mengen ganzzahlig, Quoten und
Anteile ganzzahlig, Saisonanteile per Largest-Remainder mit Summe exakt
100. Formatiert wird ausschließlich über die Funktionen je Größenart in
`lib/format.ts` — kein `toFixed`, keine punktuellen Formatierungen in
Komponenten. Genau zwei Ausnahmen: die Mio.-Darstellung ab 1 Mio €/a
behält **eine** Nachkommastelle, und Faktoren sichtbar dargestellter
Rechenketten (TS-Gehalt, Aschegehalt, Umwegfaktor, km-Satz, Nutzlast)
behalten die erfasste Genauigkeit.

## Haltung (gilt unverändert seit V1)

- Führung über Farbe, Schriftgewicht und Weißraum, nicht über Linien.
- Minimalistisch und elegant – daher auch der 20-px-Boden.
- Noise reduzieren: keine doppelte Kodierung, keine dekorativen Icons, keine
  Ampelfarben.
- Kacheln gruppieren Inhalte; nicht jede Zeile wird eingerahmt.
- Freiflächen zulassen: Text und Diagramme dürfen ohne Kasten stehen.
- Navigation: benannte, selbsterklärende Ziele, kein Icon ohne Label.

## Export-Menü (E36, 26.09.2026)

Ein Export-Knopf (Download-Icon; in auswertung. mit Text „Export", in der
Filterzeile von ströme. nur Icon) öffnet ein Glas-Popover: oben die Wahl
**extern / intern** als zwei Zeilen mit Kurzsatz (voreingestellt extern),
bei „intern" ein sunken Hinweiskasten „Interne Datei: enthält nicht
freigegebene Belegangaben und Abnehmernamen. Nicht weitergeben.", darunter
die Ausgaben als `menu-item` mit dem gewählten Modus als `kurz`-Label. Kein
Rang durch Farbe; der Modus steht in Worten.

## Druck-Abzug (F6 PR B, 26.09.2026)

Eigenes Print-Layout ohne Glaseffekte: Papierbreite 900 px am Bildschirm
als Vorschau, im Druck A4 mit fixierter Fußzeile. Sidebar, Kopfleiste und der
Aktionsknopf sind im Druck ausgeblendet. Kopf: Titel „bhyo · Marktdaten",
darunter der Modus-Satz als Rahmenzeile (intern invertiert, damit er auf
jeder Kopie ins Auge fällt), dann die Metazeilen als zweispaltige
Definitionsliste. Je Strom ein Datenblatt mit Trennlinie, Titel = Akteur,
rechts Art und Materialart/Produkt, darunter die neun Gruppen des
Exportmodells dreispaltig. Benannte Zustände („entfällt", „nicht erfasst",
„nicht zur externen Verwendung freigegeben") stehen kursiv in Sekundärfarbe,
Zahlen tabular mit Einheit am Wert. Keine Karte, keine Farbe als Rang.

## Preiskorridor am Einzelstrom (E38, 28.09.2026)

Im Detail unter „preis.": eine Skala (sunken Track) mit zwei Stufen — das
Band der Vergleichsgruppe in Navy-200 (Dark: Weiß 16 %) mit Strich am
Mittel, darüber der Strom als Navy-900-Balken min–max mit Lime-Punkt am
Mittel (Output: nur der Punkt). Achse mit kleinstem und größtem Wert und der
Einheit; gestrichelte Nulllinie, wenn Annahmeentgelte die Skala unter 0
ziehen. Darunter die Legende (Gruppe mit n Vergleichswerten, dieser Strom)
und die Wertung als fetter Satz aus der Sicht bhyo. Ohne Band steht kursiv
der benannte Zustand („zu wenig Vergleichswerte"). Keine Ampelfarben; die
Richtung steht in Worten.

## inbox. (AP2.2 PR b, 29.09.2026)

Die eigenen Mitteilungen als Liste im Glas-Raster: Kopfzeile nach dem
E39-Muster (`st-toolbar aw-kopfzeile`, Segment „Offen | Erledigt", Zähltext,
rechts „Alle erledigt" als Ghost-Button). Zeilen (`.ib-zeile`) auf
`--surface-card` mit `--border-subtle`, Raster: Ungelesen-Punkt (8 px,
`--text-accent`: Waldgrün, im Dark Mode Lime — keine Ampelfarbe), Avatar
des Auslösers (Größe s, Farbe aus der Nutzer-ID), Text (ungelesen fett,
einzeilig mit Ellipse), Zustands-Pille nur in „Erledigt" (`pill pill--muted`,
verworfen gedimmt), relative Zeit als Caption, Icon-Buttons (Öffnen,
Erledigt, Verwerfen, „⋯" mit Popover „Als ungelesen markieren"). Unter
720 px bricht die Zeile auf zwei Reihen.

Zähler-Badge: Lime-Pille (`.sb-badge`, `.hdr-badge`) mit weißer Ziffer, ab
100 „99+"; eingeklappte Sidebar zeigt einen Punkt am Icon. Leerzustand über
`EmptyState` mit Tray-Icon: „Keine offenen Mitteilungen.".

### Zugriffsanfrage (PR c)

Im Beleg-Kopf neben „Gesperrt von …" ein Ghost-Button „Zugriff anfragen"
(Hand-Icon) mit Popover: Textarea (max. 500 Zeichen, Zähler), Primär-Button
„Anfragen". Läuft eine Anfrage: Caption „Angefragt am TT.MM.JJJJ, HH:MM Uhr".
In der Inbox-Zeile einer Anfrage steht die Notiz als zweite Caption-Zeile in
Anführungszeichen; rechts „Zuweisen" (Primär, klein) und „Ablehnen" (Ghost)
statt der Icon-Aktionen. Freischaltung und Ablehnung sind gewöhnliche
Hinweiszeilen.

## Schalter „Alle | Für mich" (E56, 29.09.2026)

Zweiter Segment-Schalter (`seg`/`seg-opt`, `aria-pressed`) neben
Feedstock/Outputs in ströme. und karte., nur für Nicht-Betrachter. Kein
Chip in der Filterzeile, zählt nicht zur Filter-Pille, wohl aber zu
„Zurücksetzen". Tooltip am Knopf: „Von mir gesperrt, mir zugewiesen oder
mit meiner Beteiligung". Leerzustand in ströme. über `EmptyState` (Icon
user) mit „Alle anzeigen"; auf der Karte als Hinweiszeile.

## einstellungen.: Reiter und Parameter (AP2.3, E59/E60, 30.09.2026)

Reiter als Segment-Schalter (`seg`, Links mit `aria-selected`) über dem
Inhalt: Nutzer · Referenzlisten · Parameter (PR b). Der Reiter
„Parameter" gruppiert nach Präfix des Schlüssels („verifikationsfristen.")
in der bekannten `einst-tabelle`: Bezeichnung mit Schlüssel als
Mono-Caption, aktueller Wert mit Einheit, „gilt seit" („seit Einführung"
oder TT.MM.JJJJ), geplante Änderungen als Zeilen „ab TT.MM.JJJJ: n Monate"
mit Ghost-Button „Zurücknehmen", rechts „Ändern" (Button) und „Verlauf"
(Ghost, klappt eine eingelassene Tabelle auf `--surface-sunken` auf: Wert,
gültig ab, von mit Avatar, am, Begründung; Startwerte zeigen „Migration").
Dialog „Ändern" im `modal`-Muster: Zahl (min/max), Datum (ab heute),
Begründung (Pflicht), Info-Zeile „Gilt für Einträge mit Stichtag ab diesem
Datum. Bestehende Fälligkeiten bleiben unverändert.", Abbrechen/Speichern.

### Referenzlisten: Sektoren (PR b, 30.09.2026)

Gleiches Muster wie die Benutzerverwaltung: Kopf „sektoren." mit einem
erklärenden Satz, Anlege-Zeile (`einst-anlegen`: nur die Bezeichnung, der
Code wird abgeleitet und als Mono-Caption unter dem Namen gezeigt), dann die
`einst-tabelle` mit Sektor · Verwendungen (Zahl der Akteure, „—" bei null)
· Status (zurückgenommene Pille `pill--muted`: „aktiv" / „deaktiviert",
keine Ampelfarbe) · Aktionen („Umbenennen" als Ghost-Button, der die Zeile
in ein Feld mit Speichern/Abbrechen wandelt; „Deaktivieren" bzw.
„Reaktivieren" als Button). Deaktivierte Zeilen werden gedimmt
(`einst-inaktiv`), nicht durchgestrichen — der Eintrag gilt an seinen
Akteuren weiter. Fußzeile: „Gelöscht wird nicht." In Auswahllisten
(Akteur-Combobox) erscheinen nur aktive Sektoren; ein deaktivierter steht
an Akteuren, in Ströme-Ansichten und im Filter als „Name (deaktiviert)".

## Verifikation im Detail-Kopf, Prüfaktionen, Filter (AP2.4 PR a, E62/E64, 30.09.2026)

**Zustands-Pille** neben der Status-Pille (`spill`, Ton je Zustand, keine
Ampel): „gültig bis TT.MM.JJJJ." (running), „in prüfung." (active),
„ungeprüft." (quiet), „abgelaufen seit TT.MM.JJJJ." / „abgelaufen." /
„prüfdatum unbekannt." (inactive). Im Beleg-Block die Zeile „Verifikation"
mit derselben Pille, „geprüft am" und ggf. „als abgelaufen markiert am".

**Status-Menü** an der Status-Pille (wie E8), aber mit den Übergängen als
Handlung beschriftet: „In Prüfung geben" (ab bearbeiter, aus entwurf und
geprüft), „Zurückgeben" (aus in Prüfung), „Reaktivieren" (aus verworfen).
**„Geprüft"** steht nur für Prüfer und Admins im Menü (aus entwurf und in
Prüfung) — serverseitig `strom.pruefen`. Unter dem Beleg-Block für Prüfer der
Ghost-Button **„Als abgelaufen markieren"** bzw. **„Markierung aufheben"**.

**Filter „Verifikation"** ersetzt „Verifizierung": feste Liste ungeprüft ·
in Prüfung · gültig · abgelaufen · als abgelaufen markiert · Prüfdatum
unbekannt (läuft bald ab kommt mit PR b). **Verfügbarkeits-Filter** bekommt
als siebte Option „Reservierung veraltet" (E64); in der Pillenzeile
erscheint dann die zurückgenommene Pille „reservierung veraltet." (inactive)
neben dem bhyo-Stempel — die Reservierung zählt weiter.

**Auswertung:** Modul „nächste verifikation." zeigt die drei nächsten
Abläufe nach `verifiziert bis`, Abgelaufene zuerst mit Wert-Pille
„abgelaufen.". **Inbox:** „… bittet um Prüfung von …" (Prüfauftrag, Aufgabe,
nicht in „Alle erledigt") und „… hat … geprüft" (Rückmeldung, Hinweis).


## Ablauf-Hinweise, erneut verifizieren, neue Zustände (AP2.4 PR b, E63, 01.10.2026)

**Zustands-Pille** bekommt zwei Zustände: „läuft ab am TT.MM.JJJJ." (active,
Lime — der Vorlauf aus `verifikation.vorlauf_tage`) und „ohne beleg."
(inactive — geprüfter Altbestand ohne Beleg; Prüfen ohne Beleg weist der
Server ab). Der **Filter „Verifikation"** nennt jetzt acht Zustände in dieser
Reihenfolge: ungeprüft · in Prüfung · gültig · läuft bald ab · abgelaufen ·
als abgelaufen markiert · Prüfdatum unbekannt · ohne Beleg.

**Beleg-Block:** unter der Zeile „Verifikation" die Aktionszeile
(`ov-verif-aktionen`) mit **„Erneut verifizieren"** (Button mit
`ph-arrows-clockwise`, nur Prüfer, nur an geprüften Strömen, nicht bei
markiertem Beleg) neben dem Ghost-Button „Als abgelaufen markieren" /
„Markierung aufheben". Die D3-Regeln meldet der Server als Toast („Gültig
bis ist erreicht — …", „… erst die Markierung aufheben.").

**Inbox:** Hinweise des täglichen Jobs haben keinen Urheber — statt des
Avatars steht ein Kalender-Zeichen (`ib-system`, `ph-calendar-check`,
Avatar-Größe s, gedämpft). Texte: „Verifikation von B-000012 Papierschlamm
läuft am 08.10.2026 ab", „… ist seit 01.10.2026 abgelaufen", „Prüfdatum von
… unbekannt – bitte verifizieren". Sie sind Aufgaben (nicht in „Alle
erledigt"); offene Zeilen zeigen für Prüfer den Primär-Button **„Erneut
verifizieren"** vor Erledigt/Verwerfen. **Parameter-Seite:** Gruppe
„Verifikation" mit „Vorlauf Ablauf-Hinweis" in Tagen (`7 Tage`).

## Weitergeben und Aufgabe in der Inbox (AP2.4 PR c, E63 D5, 01.10.2026)

**Weitergeben:** Offene Prüfaufträge und Ablauf-Hinweise tragen für Rollen ab
bearbeiter den Ghost-Button **„Weitergeben"** (`ph-arrow-bend-up-right`)
vor den übrigen Aktionen. Er öffnet ein Popover im Aufbau der
Zugriffsanfrage (`pop ov-anfrage ib-weiter`): Auswahl „An" (aktive Nutzer ab
bearbeiter, die eigene Person fehlt), Feld „Aufgabe" vorbefüllt mit „Bitte
aktualisieren", frei änderbar, Zähler `n/500`, „Abbrechen" und Primär-Button
„Weitergeben" (gesperrt bei leerem oder zu langem Text). Der eigene Eintrag
**bleibt offen** (E65, 04.10.2026) und gilt als gelesen; er wird erst mit der
Sache selbst erledigt (geprüft, erneut verifiziert, verworfen).

**Aufgabe (Typ `aufgabe`):** Zeile mit Avatar der weitergebenden Person und
Text „Petra Prüfer bittet dich zu B-000012 Stroh: „Bitte aktualisieren"".
Aufgaben sind Aufgaben (nicht in „Alle erledigt"); Aktionen Öffnen, Erledigt,
Verwerfen, als ungelesen markieren. Sie werden automatisch erledigt, sobald
der Strom geprüft, erneut verifiziert oder verworfen ist.

**Schmale Fenster (< 1000 px):** Die Aktionen der Inbox-Zeile (Öffnen,
Weitergeben, Erneut verifizieren, Erledigen, Verwerfen, Menü) rücken unter
den Textblock (`grid-column: 3 / -1`, umbrechend), damit der Text nie auf
0 px zusammenfällt (Befund 04.10.2026 bei 836 px Viewport).

## Inbox in Kurzform, Gruppen und Pop-up an der Glocke (E77 R5, 13.10.2026)

**Pop-up an der Glocke:** Das Tray-Icon der Kopfzeile (`.hdr-inbox`, mit
Lime-Zähler) ist ein Knopf mit `aria-haspopup="dialog"` und öffnet ein
Glas-Pop-up (`pop ib-pop`, 380 px, schmal `100vw − 32 px`) im Aufbau des
Konto-Menüs: Kopf „inbox." mit Caption „n ungelesen", bis zu fünf Zeilen
(`.ib-pop-zeile`: Ungelesen-Punkt, Kurzform, relative Zeit), Trennlinie,
Primär-Button „Zur Inbox" in voller Breite. Zustände als Caption: „Lädt …",
„Keine offenen Mitteilungen.", Fehlertext als `role="alert"`. Esc und Klick
außerhalb schließen; der Fokus geht beim Öffnen auf die erste Zeile (vorher
auf den Rahmen) und bei Esc zurück auf das Icon; Tab hinaus schließt.

**Kurzform der Zeile** (`InboxKurztext`, in Liste und Pop-up derselbe
Baustein): erste Zeile Kurztitel (`.ib-titel`, 500; ungelesen 600) · Kennung
(`.ib-kennung`, `--text-secondary`), bei Bündeln die Pille `3×`
(`pill--muted ib-anzahl`); zweite Zeile `.ib-neben` als Caption mit dem Akteur,
bei Aufgabe und Zugriffsanfrage dazu das Zitat „…". Kurztitel je Typ stehen
im Inbox-Register (`kurztitel`): Erwähnung, Kommentar, Prüfauftrag, Prüfung
erledigt, Löschprüfung, Akteur verwaist, Aufgabe, Wird frei, Tages-Mail
gestört, Mail-Secret läuft ab, Verifikation läuft ab, Verifikation abgelaufen,
Änderung, Zugriffsanfrage, Zugriff erhalten, Zugriff abgelehnt, Import
abgeschlossen. Der volle Satz bleibt als `title` der Zeile und im Detail.
Die ganze Zeile ist nicht mehr fett — nur der Kurztitel hebt Ungelesenes.

**Gruppen:** Gleiche Typen desselben Tages (Kalendertag Europe/Berlin) werden
ab zwei Einträgen zu einer eingeklappten Gruppe (`li.ib-gruppe`): Kopfzeile im
Zeilenraster mit Caret-Knopf (`.ib-gruppe-toggle`, 24 px rund, `aria-expanded`,
`aria-controls`) an der Stelle des Avatars, Kurztitel mit Zähler-Pille,
Caption „TT.MM.JJJJ · n ungelesen", Zeit des jüngsten Eintrags und rechts die
Gruppenaktionen „Alle erledigt" (`ph-checks`) und „Alle verwerfen" (`ph-x`) —
nur in „Offen" und nie für Zugriffsanfragen. Aufgeklappt (Kopf auf
`--surface-hover`) stehen die Zeilen eingerückt (`.ib-gruppe-liste`, 20 px,
schmal 8 px) mit ihren gewohnten Aktionen darunter.

## Akteur als Sidebar (E77 R6, 13.10.2026)

Der Akteur öffnet nicht mehr als eigene Seite, sondern als **Sidebar** über
akteure. — dieselbe Hülle wie die Strom-Sidebar in stroeme. (`ov ov--panel`,
520 px rechts, Rundung links, `ov-slide`; Esc und das X im Kopf schließen,
beides über den URL-Parameter `detail` wie bei stroeme.; `akteur` ist in
akteure. die Filter-Facette). **Kopf** (`ov-kopf`): rundes
Gebäude-Zeichen (`ak-panel-icon`, `ph-buildings`, 44 px, `--surface-subtle`)
an der Stelle des Orbs, Name als `h2`, darunter Sektor-Pille (`pill--accent`)
und Zustands-Pillen (`pill--muted`), bei verwaist die Caption „seit
TT.MM.JJJJ". **Body** (`ov-body`, `ov-sec` mit Kicker-Titeln) in dieser
Reihenfolge: stammdaten. (kv-Anzeige, „Bearbeiten"/„Löschen (verwaist)" wie
bisher), sitz und standorte. (Karte `ak-karte` 220 px, ruht beim Bearbeiten),
kontaktpersonen. (mit Zähler; Tabelle, Formular und Auskunft wie bisher),
belege und ströme. (mit Zähler; Tabelle scrollt waagerecht in
`ak-panel-tabelle`, Link ins Strom-Detail), kommentare. (eigener Titel des
Bausteins), verlauf. (`historie2`). Öffnen: Name in der Liste (`?detail=<id>`,
Filter bleiben), Links aus Dubletten, Import und Inbox; `/akteure/<id>` leitet
um. Nicht gefunden: dieselbe Hülle mit „Akteur nicht gefunden." und Schließen.
Der frühere Zwei-Spalten-Aufbau (`ak-spalten`) entfällt; `ak-detail-kopf`
bleibt für die Dubletten-Seite.

## akteure. — Liste, Detail, Sitz (AP2.5 PR a1, E66, 01.10.2026)

**Navigation:** Bereich **akteure.** (`ph-buildings`) zwischen planer. und
import.; der Reiter „Kontaktpersonen" steht schon im Segment, ausgegraut bis
PR b. **Liste:** Kopfzeile mit Suche (Name, Ort, PLZ) und Zähltext, darunter
die Facetten-Chips des Filtermodells („Sitz in Region", Sektor / Akteur,
Zustand) in derselben Hülle wie stroeme.; Tabelle `einst-tabelle` mit Akteur, Sektor, Sitz, Kreis,
Ströme („n · m mit Beleg") und den Zustands-Pillen `pill--muted`:
„unvollständig", „ohne Beleg", „verwaist" — oder „vollständig". Keine Ampel.
**Detail:** Titel mit Sektor-Pille (`pill--accent`) und Zustands-Pillen, zwei
Spalten: **stammdaten.** (Anzeige als `kv`, „Bearbeiten" ab bearbeiter →
Formular mit Name, Sektor-Auswahl inkl. „ohne Sektor", AdresseBlock für den
Sitz — dasselbe Bauteil wie beim Strom-Standort: Adresssuche, „Adresse von
bestehendem Standort übernehmen" und Pin per Klick in die Karte, mit eigenem
Hinweis ohne Pin („… Kreis des Sitzes nicht bestimmbar …"); „Löschen (verwaist)" nur für Admins mit Inline-Bestätigung) und **sitz
und standorte.** (Karte `ak-karte`, Sitz-Pin Waldgrün, Strom-Standorte Navy,
Popups mit Bezeichnung; darunter die Tabelle belege und ströme. mit Link ins
Detail). **Beleg-Formular:** Die Inline-Anlage im Akteur-Feld bekommt die
Sitz-Felder Straße · Nr. · PLZ * · Ort * (`akteur-neu-sitz`), vorbefüllt aus
dem Strom-Standort; der Knopf „… neu anlegen" bleibt gesperrt, bis PLZ, Ort
und ein Pin da sind. **einstellungen. → Referenzlisten:** die Systemzeile
„ohne Sektor" trägt die Pille „Systemzeile" statt der Aktionen.

## Kontaktpersonen und Auskunft (AP2.5 PR b, E66/E57, 01.10.2026)

**Reiter „Kontaktpersonen"** im Akteur-Detail (Segment neben „Stammdaten",
mit Anzahl): Hinweiszeile „Jede Kontaktperson gehört zu genau diesem
Akteur …", Tabelle `einst-tabelle` mit Name (Notiz als gedämpfte Zeile),
Funktion, Kontakt (mailto-Link, Telefon), Letzte Aktivität, Aktionen
(„Bearbeiten" ab bearbeiter, „Auskunft" nur Admin — öffnet die Druckansicht
in neuem Tab, „Löschen" Prüfer/Admin mit Inline-Bestätigung „Endgültig
löschen? Backups halten die Daten noch 30 Tage."). Formular `kp-formular`
(Name *, Funktion, E-Mail dienstlich, Telefon, Notiz mit dem Hinweis „Keine
privaten oder sensiblen Angaben."); Anlegen über „Kontaktperson anlegen"
(`ph-user-plus`). Kein Feld zum Umhängen.

**Auskunft (Art. 15):** eigene Seite im Druck-Layout (`druck druck--intern`),
Kopf „bhyo · Auskunft zur Kontaktperson", Tabelle der gespeicherten Angaben,
Tabelle der Protokollereignisse, Fußzeile mit der 30-Tage-Frist der Backups.

**Inbox:** „Löschprüfung: <Name> (<Akteur>) ohne Aktivität seit TT.MM.JJJJ" —
reiner Hinweis, Kalender-Zeichen statt Avatar; Öffnen führt zum Reiter
Kontaktpersonen des Akteurs. **Export:** Spalte „Kontaktpersonen" nur im
internen Modus (extern fehlt sie ganz).

## Dubletten und Zusammenführen (AP2.5 PR c, E66, 01.10.2026)

**Liste `akteure./dubletten`:** Kopf wie das Akteur-Detail (`ak-detail-kopf`:
Rücksprung „akteure.", Titel „mögliche dubletten.", Pillen „n stark" /
„n schwach"), darunter ein `ov-note` mit den Schwellen in Prozent, dem Ortsbezug (PLZ
oder Sitz-Abstand bis 2 km) und der Zusatzregel Wort-Teilmenge. Tabelle
`einst-tabelle ak-tabelle db-tabelle` mit vier Spalten: Akteur A, Akteur B
(Name als Link, Sektor als `param-schluessel`, Sitz · Kreis und Zähler
„n Ströme · m Kontaktpersonen" als `c`), Ähnlichkeit (Grad als Pille —
**stark** `pill--accent`, **schwach** `pill--muted`, keine Ampel — plus
„NN % · gleicher Ort" als `c`; gerundet wird nur hier) und Aktionen („keine
Dublette" `btn--ghost btn--sm` ab bearbeiter, „Zusammenführen" `btn--sm`
mit `ph-arrows-merge` — beide nur Prüfer/Admin). Der Link „mögliche
Dubletten (n)" (`ph-copy`) sitzt in der Kopfzeile von `akteure.`. Unter der
Liste der Abschnitt **„als keine dublette markiert."** (`db-markiert`,
gleiche Tabelle: Akteur A, Akteur B, Markiert am, „Markierung aufheben"
`btn--ghost btn--sm` für Prüfer/Admin).

**Zusammenführen-Panel** öffnet unter der Zeile (`db-panel-zeile` →
`db-panel`: `surface-sunken` mit Haarlinie, **kein Glas** — es schwebt
nicht). Inhalt: Fieldset „Ziel (bleibt bestehen)" mit zwei Radios
(voreingestellt der Akteur mit mehr Strömen), Fieldset „Feldkonflikte —
voreingestellt gewinnt das Ziel" nur für Felder, die sich unterscheiden
(Name, Sektor, Sitz; je Feld Radios mit Wert und „(Ziel)"/„(Quelle)"),
dann der `ov-note` mit den Zahlen („Endgültig, kein Rückgängig: n Ströme/
Belege, m Kontaktpersonen und k Interesse(n) ziehen von „Quelle" nach
„Ziel"; „Quelle" wird gelöscht.") und die zweistufige Bestätigung im
`ak-confirm`-Muster („Zusammenführen …" → „Ja, endgültig zusammenführen" /
„Abbrechen"). Fehlermeldungen (fremde Sperre) als `pf-fehler` über der
Tabelle, Erfolg als `ov-note`-Toast.

**„Meinten Sie …?"** in der Akteur-Combobox des Belegs: eigener Block
`akteur-meinten` im Popover über „… neu anlegen" — Überschrift als
`menu-leer`, je Treffer ein `menu-item` mit Name, PLZ Ort und der
Grad-Pille; Klick wählt den Akteur. Anlegen bleibt darunter möglich.

## import. — Lauf, Zuordnung, Akteure, Adressen, Probelauf (AP2.7 PR b, E67, 06.10.2026)

**Hülle:** import. nutzt die einstellungen.-Hülle (`einst-inhalt`, bis 1080 px):
Kopf mit Titel und Erklärsatz, darunter das Start-Formular (`einst-anlegen`:
Datei, Art des Laufs, Belegtyp, Standard-Sektor) und die Tabelle der Läufe
(`einst-tabelle`) mit Zustands-Pille `pill--status pill--muted`
(„hochgeladen", „zugeordnet", „Akteure aufgelöst", „Probelauf" …). Keine
Ampel. **Lauf-Seite:** Kopfzeile mit Pfad „import. · Lauf", Dateiname als
Titel, Zustands-Pille und Zähltext (Zeilen, Spalten, offen/Fehler,
Personen-Spalten nicht übernommen); Hinweis-Box (`hinweis-box`) bei
gleichem Datei-Hash und wenn der Roh-Upload fehlt. **Zuordnung:** Tabelle
Spalte · Beispielwerte · Zielfeld-Auswahl (Gruppen Akteur / Strom / Beleg,
dazu „Ignorieren" und „Person – wird nicht übernommen"); erkannte
Personen-Spalten zeigen statt Werten die Pille „Person – wird nicht
übernommen" und sind gedämpft (`imp-person`). Pflichtfelder tragen „*",
fehlende stehen als `pf-fehler` unter der Tabelle und sperren die
Schaltfläche „Zuordnung speichern" (Eric 06.10.2026: blockieren, nicht
warnen). Je Code-Zielfeld eine
Werte-Tabelle (Wert · Zeilen · Code). Vorlage anwenden als Auswahl oben,
„Als Vorlage speichern" mit Name und Herkunft unten (`imp-vorlage`).
**Akteure auflösen:** eine Schaltfläche, die stapelweise (200 Akteure je
Request) bis zum Ende läuft, Fortschritt als Caption, „Fortsetzen (n offen)"
nach Abbruch; Gruppen-Tabelle mit Ergebnis-Pille — „identisch" und
„stark" als `pill--accent`, „neuer Akteur" / „offen" als `pill--muted`;
Vorschläge mit „Übernehmen" und „Neu anlegen" (`btn--ghost`), gesammelt
„Alle n Vorschläge übernehmen". **Adressen auflösen:** eine Schaltfläche
mit Zähltext, Fortschritt als Caption während des Stapel-Laufs, Tabelle der
Adressen ohne eindeutigen Treffer mit Befund. **Probelauf:** Belegdaten
(Erhebungsdatum, Gültig-bis) als `einst-anlegen`-Zeile, Start-Schaltfläche
`btn--primary`, Fortschritt als Caption; in der Zeilen-Tabelle Pillen
„vorhanden" / „neu · Pin" / „neu · Sitz offen" und „Probelauf ok", der
Fehlergrund als Caption neben der Zustands-Pille.

## import. — Ausführen, Nacharbeit, Verlauf (AP2.7 PR c, E67, 06.10.2026)

**Ausführen:** eigener Abschnitt unter dem Probelauf, Schaltfläche
`btn--primary` „Import ausführen" (gesperrt ohne offene Zeile oder vor dem
Probelauf), Fortschritt als Caption; die Liste der Läufe zeigt
„importiert · Fehler · übersprungen". **Zeilen:** importierte Zeilen tragen
die Zustands-Pille und den Link „zum Strom" (Karten-Detail), Fehlerzeilen den
Grund als Caption. **Nacharbeit:** Tabelle der Fehlerzeilen (Zeile · Akteur ·
Fehler) mit „Korrigieren" (öffnet die Zielfelder der Art als Inline-Formular
`imp-nacharbeit-form`, Code-Felder als Auswahl, Pflichtfelder mit „*") und
„Überspringen" (`btn--ghost`). **Akteur-Detail:** neuer Abschnitt „verlauf."
unter „belege und ströme." im Stil der Änderungshistorie (`historie2`);
Einträge aus einem Import verlinken den Lauf.

## import. — Zurücknehmen (AP2.7 PR d, E67, 07.10.2026)

**Zurücknehmen:** eigener Abschnitt „zurücknehmen." nur für Admins und nur
bei Status „ausgeführt", unter „ausführen." und über „zeilen.". Schaltfläche
`btn--ghost btn--sm` „Import zurücknehmen …" (Icon
`ph-arrow-counter-clockwise`), Inline-Bestätigung `ak-confirm` wie beim
Zusammenführen („Endgültig zurücknehmen? Kein Rückgängig, Backups halten die
Daten noch 30 Tage." · `btn--primary` „Ja, Import zurücknehmen" ·
`btn--ghost` „Abbrechen"), kein Browser-Dialog. Abweisung des Servers
(bearbeitete Ströme mit Zeilennummern) als `pf-fehler` neben der
Schaltfläche; die Bestätigung klappt dabei zu. Nach Erfolg zeigt die Seite
die Pille „zurückgenommen", die Zeilen ohne Strom-Link, keine Nacharbeit.

## import. — Blatt und Kopfzeile, unbekannte Werte (AP2.7 PR e, 07.10.2026)

**Abschnitt „blatt und kopfzeile."** vor „spalten zuordnen.": Auswahl
„Tabellenblatt" (Name · n Zeile(n) · „keine Tabelle erkannt"), Zahlenfeld
„Kopfzeile ist Zeile" (Enter oder Verlassen des Felds lädt neu), Vorschau als
`imp-vorschau` (Zeilennummer, bis acht Spalten, „… n weitere"), erste Zeile
als Kopf hervorgehoben, Caption „Übersprungen: n über der Kopfzeile · n leer ·
n Summe · n Fußzeile(n)". Ein Parse-Fehler (Blatt ohne Tabelle) steht als
`pf-fehler` unter der Wahl, die Zuordnung erscheint erst nach gültiger Wahl.
**Zuordnung:** Hinweis-Caption „Ohne Spalte für TS-Anteil oder Aschegehalt
bleiben die Werte „unbekannt" … Ohne Spalte oder Wert für den Zeitraum gilt
der Zeitraum des Laufs". **Belegdaten:** zusätzlich „Zeitraum von/bis
(MM/JJJJ, Pflicht)", nur sichtbar, wenn Zeilen ohne eigenen Zeitraum da sind,
mit Caption „n Zeile(n) ohne eigenen Zeitraum …". **Formular Strom:** Labels
„TS-Anteil (leer = unbekannt)", „Aschegehalt (leer = unbekannt)", kein
Pflicht-Stern. **Detail/Register:** Wert „unbekannt", Quelle „nicht erfasst —
kein „geprüft" möglich".

## import. — Korrekturen aus dem Testlauf (AP2.7 PR f, 07.10.2026)

**Zeilen mit Zuordnungsfehler (B3):** ein Fehler an einem Feld (Einheit,
Zahl, Datum, nicht zugeordneter Wert, Kontaktdaten) hält die Zeile im
Zustand „fehler", Probelauf und Ausführen setzen nie „ok". In der Nacharbeit
stehen alle Fehler der Zeile als Zeilen in der Spalte „Fehler", im
Inline-Formular zusätzlich am betroffenen Feld hinter dem Label als
`pf-fehler` („· Einheit „m³/a" ist nicht umrechenbar …"). **Hinweise an der
Zeile** (Rundung E20, Umrechnung der Einheit, Monat als Datum, bewusst
importierte Doppelzeile): Caption `c imp-hinweis` mit `ph-info` neben der
Zustands-Pille in „zeilen." und in der Nacharbeit — keine Ampel, kein
Pflicht-Stern. **Kontaktdaten (B5):** der Wert erscheint nirgends; die
Zeile trägt „Bezeichnung: enthält Kontaktdaten, bitte entfernen".
**Sektor-Konflikt (Weggabelung 6):** in „akteure auflösen." trägt die
Gruppe die Pille `pill--accent` „Sektor-Konflikt" mit den Werten der Datei
als Caption; in der Aktionsspalte eine Auswahl „Sektor wählen …" (nur die
Werte der Datei) und „Übernehmen" (`btn--ghost btn--sm`); über der Tabelle
die Caption „n Akteur(e) mit Sektor-Konflikt — … sonst startet der Probelauf
nicht". **Doppelzeilen (Weggabelung 7):** eigener Abschnitt „doppelzeilen."
zwischen „akteure auflösen." und „adressen auflösen." (nur, solange
unentschiedene da sind): Schaltfläche `btn--primary btn--sm` „Alle n
Doppelzeile(n) überspringen" (Voreinstellung, Icon `ph-skip-forward`),
Tabelle Zeile · Akteur · Inhalt · Gleich wie · je Zeile „Überspringen" und
„Trotzdem importieren" (`btn--ghost btn--sm`); in „zeilen." die Caption
„Doppelzeile von Zeile n". **Zuordnung:** die Einheit bei Bedarfen bekommt
keine Werte-Tabelle mehr (gelesen und umgerechnet); „Nr" am Zeilenanfang
steht auf „Ignorieren".

## Adresse — PLZ aus Pin lokal, Quellenhinweis (E68 PR 1, 07.10.2026)

**Pin:** Kartenklick, Ziehen und „vom Standort übernehmen" setzen nur noch
PLZ und Ort (lokal aus den PLZ-Gebieten); Straße und Hausnummer bleiben
stehen. Hinweise: „PLZ und Ort aus Pin übernommen." · „Am Pin wurde keine
Adresse gefunden — PLZ und Ort bitte von Hand eintragen." · ohne Bestand
unverändert der Servertext „PLZ-Gebiete sind noch nicht importiert — PLZ
und Ort bitte von Hand eintragen." **Prüftexte** (für PR 2/3, aus
`plzPruefungText`): „PLZ 00000 ist unbekannt — bitte prüfen." · „Ort passt
nicht zur PLZ 54636 — meinten Sie A, B, C …?" (höchstens drei Orte).
**Quellenhinweis:** Attribution beider Karten (`KarteMap`, `AkteurKarte`)
ergänzt um „PLZ-Gebiete © OpenStreetMap-Mitwirkende, ODbL".

## Preis-Bezug (E69), Lauf verwerfen (AP2.7 PR g, 07.10.2026)

**Formular Strom, Abschnitt „preis.":** vier Felder in einer Zeile
(`fp-zeile--4`): Min · Mittel · Max · Bezug. Bezug als Auswahl „€/t FM" /
„€/t atro", bei Neuanlage FM vorbelegt; im Altbestand mit Bezug „unbekannt"
steht die Auswahl auf „— (Bezug unbekannt)" und das Speichern verlangt eine
Wahl (`pf-fehler` „Preis-Bezug wählen (€/t FM oder €/t atro)"). **Detail:**
Korridor und „ab/bis" tragen die Einheit mit Bezug („€/t FM", „€/t atro",
„€/t (Bezug unbekannt)"), dazu die Zeile „Bezug". **Auswertung:** KPI
„ø preis." in „€/t atro", Caption nennt „n Belege nicht vergleichbar
(Preis-Bezug FM ohne TS-Anteil oder unbekannt)"; im Preiskorridor und
Potenzial je Cluster steht hinter dem Mittel „· n nicht vergleichbar", ein
Cluster nur mit solchen Preisen ist leer mit Hinweis. Am Einzelstrom (E38)
der benannte Zustand „Preis nicht vergleichbar (…)". Keine Ampel, keine
stille Rechnung mit dem Rohwert. **Import:** Zielfeld „Preis-Bezug (FM /
atro)" mit Werte-Tabelle; in „spalten zuordnen." die Auswahl „Preis-Bezug des
Laufs (E69)" (`imp-vorlage-wahl`), vorbelegt FM, bei „atro"/„TM" in einer
Preis-Kopfzeile atro mit Caption „Aus der Kopfzeile vorgeschlagen — bitte
bestätigen". **Lauf verwerfen:** Abschnitt „verwerfen." für nie ausgeführte
Läufe (vor „zeilen."), `btn--ghost btn--sm` „Lauf verwerfen …" (Icon
`ph-trash-simple`), Inline-Bestätigung `ak-confirm` („Ja, Lauf verwerfen" ·
„Abbrechen"); danach Pille „verworfen", keine Nacharbeit, keine
Doppelzeilen, leere Zeilenliste.

## Adresse — Prüfen-Knopf, Genauigkeit (E68 PR 2, 07.10.2026)

**AdresseBlock:** kein Vorschlag beim Tippen mehr. Reihenfolge: Straße ·
Hausnummer, PLZ · Ort, dann die Zeile `adr-pruefen`: `btn--primary btn--sm`
„Adresse prüfen" (Icon `ph-magnifying-glass`, „Prüft …" solange die Anfrage
läuft), daneben die Genauigkeits-Pille `pill pill--muted` (hausnummer. ·
straße. · plz-gebiet. · manuell. · unbekannt.) und `btn--ghost btn--sm`
„freie Suche" (klappt ein Feld mit „Suchen" auf, Treffer als `adr-popover`).
Kandidaten der Prüfung erscheinen als `adr-popover` unter dem Knopf.
Hinweise (`adr-hinweis`): „Adresse geprüft — Pin an der Hausnummer." ·
„Straße gefunden, die Hausnummer nicht — Pin an der Straße, bitte auf der
Karte feinsetzen." · „Adresse nicht eindeutig gefunden — meinten Sie …?" ·
„Adresse nicht gefunden — ungefährer Standort im PLZ-Gebiet, bitte auf der
Karte verschieben." (+ „Die PLZ liegt über einer Kreisgrenze — der Landkreis
folgt dem Pin.") · „Adressdienst nicht erreichbar — ungefährer Standort …".
Karten-Caption nennt „manuell" für Klick/Ziehen. **Anzeige:** Pille hinter
den Koordinaten im Strom-Detail und hinter dem Sitz in den
Akteur-Stammdaten — abgestuft, keine Ampelfarben.

## import. — Adressen zuordnen, genaue Pins (E68 PR 3, 07.10.2026)

**Abschnitt „adressen zuordnen.":** `btn--primary btn--sm` „n Adresse(n)
zuordnen" (ein Aufruf, lokal), `btn--ghost btn--sm` „Erneut prüfen (n mit
Befund)", `btn--sm` „Genaue Pins ermitteln (n)" (Icon `ph-crosshair`, mit
Fortschritt „x Adresse(n) gesucht, y genauer, z noch offen …"). Caption:
„n neue(r) Akteur(e) · mit Pin · im PLZ-Gebiet · mit Befund". Befund-Tabelle
wie bisher, Befunde als Sätze mit „meinten Sie …?".

## Wird frei (AP2.8, E70, 07.10.2026)

**Pille** `spill` neben der Verfügbarkeits-Pille in Grid, Tabelle und
Strom-Detail, nur Angebote: „frei ab TT.MM.JJJJ." (`spill--quiet`, ab 180
Tagen vor dem Kettenende) und „frei seit TT.MM.JJJJ." (`spill--active`, ab
frei_ab); Datum ist der erste freie Tag (Folgetag des Vergabeendes). Tooltip
nennt den Grund. **Filter:** achter Wert „Wird frei" in der Facette
Verfügbarkeit (nur Feedstock). **Inbox:** reiner Hinweis `biomasse_wird_frei`
mit den Aktionen gelesen/erledigen/verwerfen/alle erledigen; Text je Stufe
(„B-… wird frei ab …", „Unsere Vergabe von B-… endet am …", „B-… ist frei
seit …"). Keine Karte.

## Kommentare (AP2.6 PR b, E71, 08.10.2026)

**Abschnitt „kommentare. (n)"** im Strom-Detail (vor der Änderungshistorie)
und im Akteur-Detail (Spalte „sitz und standorte.", nach dem Verlauf):
chronologisch, neuester unten, Zähler in der Überschrift (`kom-zaehler`,
gedämpft). Ein Eintrag (`kom-eintrag`) ist Avatar (24 px, bestehendes
Bauteil) plus Kopfzeile — Autor fett, Zeitpunkt „TT.MM.JJJJ, HH:MM Uhr",
Pille `pill--muted` „bearbeitet" mit dem Bearbeitungszeitpunkt als Titel —
und Text (`pre-wrap`). Kein Kasten je Kommentar, Führung über Weißraum
(Haltung). Gelöschte Kommentare bleiben als kursive, gedämpfte Zeile
„Kommentar gelöscht" ohne Text und ohne Aktionen; der Autor eines
deaktivierten Kontos heißt „ehemaliger Nutzer". Erwähnungs-Marker werden
als `@Name` (`kom-erwaehnung`, Akzentfarbe, fett) gezeigt, bei
deaktivierten oder unbekannten Nutzern kursiv gedämpft „@ehemaliger
Nutzer" — nie die UUID. **Aktionen** als Ghost-Knöpfe unter dem Text, nur
wo die Matrix sie erlaubt (eigene: Bearbeiten, Löschen; admin: Löschen
fremder); Löschen mit Inline-Bestätigung „Kommentar löschen? Der Eintrag
bleibt als „Kommentar gelöscht" sichtbar." **Eingabe** (`kom-formular`, ab
bearbeiter): Textfeld 3 Zeilen, Platzhalter „Kommentar schreiben …",
darunter der Hinweis „Keine Kontaktdaten Dritter – dafür Kontaktpersonen
nutzen." (Caption), Knopf „Kommentieren" (primär, klein). Schlägt das
Kontaktdaten-Muster des Imports an (E-Mail/Telefon), erscheint statt des
Speicherns eine Warnzeile (`kom-warnung`, versenkte Fläche, Icon
`ph-warning`) mit „Trotzdem speichern" — warnt, blockiert nicht. Keine
Ampelfarben, Light/Dark über die Tokens.

**@-Auswahl (PR c):** „@" im Feld öffnet unter dem Textfeld die Liste der
erwähnbaren Nutzer (`kom-vorschlaege`, starke Glasstufe wie Comboboxen,
Radius 12 px): je Zeile Avatar, Name fett, E-Mail gedämpft; die aktive Zeile
trägt die versenkte Fläche, kein Rahmen. Tippen filtert nach Name oder
E-Mail, Pfeiltasten wechseln, Enter/Tab übernehmen, Escape schließt — die
Liste ist ein `listbox` mit `aria-activedescendant`. Im Feld steht danach
„@Name" (bei gleichem Namen „@Name (E-Mail)"), gespeichert wird der Marker.
Platzhalter: „Kommentar schreiben … (@ erwähnt eine Kollegin oder einen
Kollegen)". **Inbox:** „<Name> hat <Objekt> kommentiert" und „<Name> hat dich
in einem Kommentar zu <Objekt> erwähnt" mit Avatar des Autors, reine
Hinweise; Öffnen springt zum Kommentar im Detail bzw. auf der Akteur-Seite,
der Eintrag wird kurz mit der versenkten Fläche hervorgehoben
(`kom-eintrag--ziel`).

## Profil & Einstellungen (E77 R7, 14.10.2026)

**Konto-Menü:** Der Avatar-Knopf der Kopfzeile zeigt denselben Avatar wie
Listen und Kommentare (`components/Avatar`, Größe m = 32 px; im Menükopf
l = 40 px): Initialen aus dem Namen (sonst E-Mail), Farbe aus der Nutzer-ID,
und — wenn gesetzt — das Profilbild rund über der Farbfläche (`av-bild`,
`object-fit: cover`; die Initialen bleiben darunter stehen, bis das Bild
geladen ist). Der erste Menüpunkt heißt „Profil & Einstellungen"
(`ph-user-gear`) und führt nach `/einstellungen`; Theme-Umschalter und
„Abmelden" (Platzhalter) bleiben.

**einstellungen.:** Reiter als Segment-Schalter wie bisher, jetzt
Profil · Nutzer · Referenzlisten · Parameter — die letzten drei nur für
Admins; wer kein Verwaltungsrecht hat, sieht sein Profil ohne Reiterleiste
(kein Leerzustand mehr). Der Reiter „Profil" (`.profil`, Spalte `einst-inhalt`,
880 px) beginnt mit dem Bildblock auf `--surface-sunken` (Radius 14): Avatar
xl (96 px) links, rechts Ghost-Knöpfe „Bild wählen" bzw. „Bild ersetzen" /
„Bild entfernen" (`ph-image`, `ph-x`), darunter die Caption „JPG, PNG oder
WebP. Wird im Browser quadratisch auf 256 px verkleinert, höchstens 1 MB.
Ohne Bild stehen deine Initialen." — der Datei-Dialog hängt an einem
visuell versteckten `input[type=file]` mit `accept` auf die drei Typen.
Fehler stehen als `pf-fehler` mit `role="alert"` unter den Knöpfen, der
Zwischenstand „Wird gespeichert …" als `role="status"`. Darunter das Formular
(`.profil-form`, zwei Spalten ab 220 px): Anzeigename (`pf`, max. 80), E-Mail
nur lesbar (`readonly`, Sekundärtext — sie ist die Access-Identität), Rolle als
`konf--rolle`-Pille mit der Caption „Die Rolle vergeben Admins.", Fußzeile mit
Primär-Button „Speichern" (erst aktiv, wenn sich der Name geändert hat) und
der Rückmeldung „Gespeichert." als Caption. Darunter unverändert der
Abschnitt „tages-mail." (`#roundup`, Ziel der Mail-Fußzeile). Schmal
(≤ 560 px) stapelt der Bildblock untereinander. Keine Ampelfarben.

**Zuschnitt (Eric 14.10.2026):** Nach der Dateiwahl öffnet sich das Modal
„bildausschnitt wählen." (`.modal.zuschnitt`, 400 px, `role="dialog"`,
Escape = Abbrechen): auf `--surface-sunken` eine quadratische Vorschau von 240 px mit
Kartenradius (`canvas.zuschnitt-vorschau`): der Canvas zeichnet den
Ausschnitt, dunkelt alles außerhalb des eingeschriebenen Kreises mit Navy
55 % ab (so sieht man, was wegfällt) und zieht den 3-px-Ring des Avatars
selbst (Weiß 90 %). Bild per Ziehen (Pointer Events, Maus und Touch, `touch-action:
none`) verschieben; darunter der Zoom als nativer Range 1×–3× in Lime
(`accent-color: --data-lime`) mit Wert rechts (`zuschnitt-zoom-wert`,
Tabellenziffern). Der Canvas ist fokussierbar (`tabindex=0`, Fokusring
`--ring-focus`): Pfeiltasten verschieben um 8 Vorschau-Pixel, + und − zoomen
um 0,1. Fußzeile `modal-aktionen` mit Ghost „Abbrechen" und Primär
„Übernehmen" (gesperrt, bis das Bild dekodiert ist; der Zwischenstand „Bild
wird geladen …" als `role="status"`). Erst nach „Übernehmen" wird der
gewählte Ausschnitt im Browser auf 256 px verkleinert und hochgeladen; die
Geometrie (Kante = kürzere Seite ÷ Zoom, Ausschnitt stets ganz im Bild) liegt
in `lib/profil-bild` und ist getestet. Keine Bibliothek, nur Canvas.

## Projekte archivieren (E78, 21.12.2026)

**planer.:** Über der Tabelle „Fokusregionen" rechts der Schalter
„Archivierte anzeigen" (`bw-schalter`, `role="switch"`, kleiner `toggle`
wie im Konto-Menü; Zustand in der URL `archivierte=1`). Je aktiver Zeile
rechts neben „Projekt starten" ein Zeilenmenü (`icon-btn` mit
`ph-dots-three`, Glas-`pop` mit `pop-item` „Archivieren", Lage über
`usePopoverLage`); nur ab bearbeiter. Archivierte Zeilen werden gedimmt
(`einst-inaktiv`, wie deaktivierte Sektoren — nicht durchgestrichen), tragen
die zurückgenommene Pille „archiviert" (`pill--muted`, keine Ampel) und statt
„Projekt starten" den Button „Wiederherstellen"; die Aktionsspalte bleibt
ungedimmt. Ruft eine alte Adresse `?region=<archiviert>` auf, steht über der
Tabelle eine `hinweis-box` (Icon `ph-archive`): „Projekt „…“ ist archiviert —
es erscheint nicht in Karte, Seitenleiste und Filtern. Ströme, Belege und
Läufe sind erhalten." mit „Wiederherstellen".

**Bestätigung:** `modal`-Muster wie „strom verwerfen.", Titel „projekt
archivieren.", Text „Projekt „{Name}“ archivieren? Es verschwindet aus Karte,
Seitenleiste und Filtern. Ströme, Belege und Läufe bleiben erhalten.
Wiederherstellen unter planer. → Archivierte anzeigen.", Buttons Abbrechen ·
Archivieren (`btn--ink`). Kein Browser-Dialog. Danach Toast (Glas-Pille)
„Projekt archiviert" mit Ghost-Button „Rückgängig" (8 s statt 4 s sichtbar).

**karte.:** Klick auf einen Regionsumriss (oder seinen Tastatur-Anker) zoomt
wie bisher und öffnet `km-region-pop`: kleines Glas-Popover
(`--glass-fill-strong`, Radius der Karten) am Klickpunkt mit Kicker
„projekt.", Name, „Im planer. öffnen" und — ab bearbeiter — Ghost
„Archivieren"; Betrachter sehen nur Name und Link. Es folgt der Kamera und
liegt kollisionsbewusst wie die Vorschau-Box (`popoverLage` aus
`lib/karte-modell.ts`: flip nach unten, shift seitlich, nie hinter der
Toolbar); schließt mit ×, Escape oder Klick daneben.

**Bezüge:** Am Strom (Tabelle, Detail „Regionen", Freitext) steht eine
archivierte Region als „Name (archiviert)" — wie der deaktivierte Sektor.
Eine gemerkte archivierte Region im Filter wirkt nicht; die Leiste sagt
„Region „…“ ist archiviert — Filter nicht angewendet".
