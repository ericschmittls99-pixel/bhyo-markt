#!/usr/bin/env bash
#
# workflow-keepalive.sh — GitHub-60-Tage-Regel (Betrieb, Eric 08.12.2026).
# Solange das Repo oeffentlich ist (E73), schaltet GitHub Workflows mit
# Zeitplan nach 60 Tagen ohne Aktivitaet still ab — auch die Job-Wache selbst.
# Gemessen am 08.12.2026 (docs/betrieb.md): PUT …/enable an einem AKTIVEN
# Workflow setzt den Inaktivitaetszaehler zurueck. Dieses Skript tut das
# taeglich fuer jeden Workflow, dessen Datei unter .github/workflows/ liegt.
#
#   GH_TOKEN=… GITHUB_REPOSITORY=<owner>/<repo> scripts/workflow-keepalive.sh
#
# Regeln (Eric 08.12.2026, Option 1):
#   - Keine feste Liste: alle Workflows per GET …/actions/workflows (paginiert).
#   - Nur Workflows mit Datei werden behandelt; API-Eintraege ohne Datei
#     (geloeschte Workflows) werden nicht angefasst, nur gezaehlt und genannt.
#   - active / disabled_inactivity → PUT …/enable, Antwort muss 204 sein.
#   - disabled_manually → nicht anfassen, nur ausgeben (bewusst abgeschaltet).
#   - jeder andere Zustand → rot (ein unbekannter Zustand ist kein gruener).
#   - Zaehlbeweis: jede Datei steht genau einmal in der API-Liste und wurde
#     behandelt; fehlt eine (oder steht sie doppelt) → rot. Keine Datei → rot.
# Ausgabe je Workflow nur Pfad, Zustand vorher und Statuscode — das Log ist
# oeffentlich (E73).
#
# KEEPALIVE_WURZEL: Verzeichnis mit .github/workflows (Test; Standard: Repo).
set -euo pipefail

: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY fehlt}"
WURZEL="${KEEPALIVE_WURZEL:-$(cd "$(dirname "$0")/.." && pwd)}"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT

# --paginate: die erste Seite hat nur 30 Eintraege (am 08.12.2026: 49).
gh api --paginate "repos/$GITHUB_REPOSITORY/actions/workflows" > "$T/seiten.json"
jq -r '.workflows[] | [.path, .state] | @tsv' "$T/seiten.json" > "$T/liste.tsv"

(cd "$WURZEL" && find .github/workflows -maxdepth 1 -type f \( -name '*.yml' -o -name '*.yaml' \) | LC_ALL=C sort) > "$T/dateien.txt"

DATEIEN=0; AKTIVIERT=0; UEBERSPRUNGEN=0; ROT=0
while IFS= read -r PFAD; do
  DATEIEN=$((DATEIEN + 1))
  TREFFER="$(awk -F '\t' -v p="$PFAD" '$1 == p' "$T/liste.tsv")"
  ANZAHL="$(printf '%s' "$TREFFER" | grep -c . || true)"
  if [ "$ANZAHL" -ne 1 ]; then
    echo "ROT  $PFAD  $ANZAHL Eintraege in der API-Liste (erwartet genau 1)"
    ROT=$((ROT + 1)); continue
  fi
  ZUSTAND="$(printf '%s' "$TREFFER" | cut -f2)"
  case "$ZUSTAND" in
    active|disabled_inactivity)
      # -i: Statuszeile auch bei Fehlern; gh endet dann nicht-null, das
      # Urteil faellt allein am Statuscode.
      ANTWORT="$(gh api -X PUT -i "repos/$GITHUB_REPOSITORY/actions/workflows/$(basename "$PFAD")/enable" 2>&1 || true)"
      CODE="$(printf '%s\n' "$ANTWORT" | sed -n '1s#^HTTP/[0-9.]* \([0-9][0-9][0-9]\).*#\1#p')"
      CODE="${CODE:-keiner}"
      if [ "$CODE" = "204" ]; then
        echo "ok   $PFAD  $ZUSTAND  $CODE"
        AKTIVIERT=$((AKTIVIERT + 1))
      else
        echo "ROT  $PFAD  $ZUSTAND  $CODE (erwartet 204)"
        ROT=$((ROT + 1))
      fi
      ;;
    disabled_manually)
      echo "---  $PFAD  $ZUSTAND  nicht angefasst (bewusst abgeschaltet)"
      UEBERSPRUNGEN=$((UEBERSPRUNGEN + 1))
      ;;
    *)
      echo "ROT  $PFAD  $ZUSTAND  unbekannter Zustand"
      ROT=$((ROT + 1))
      ;;
  esac
done < "$T/dateien.txt"

cut -f1 "$T/liste.tsv" | LC_ALL=C sort -u | LC_ALL=C comm -23 - "$T/dateien.txt" > "$T/ohne-datei.txt"
OHNE_DATEI="$(grep -c . "$T/ohne-datei.txt" || true)"
echo "ohne Datei (nicht angefasst): $OHNE_DATEI"
sed 's/^/     /' "$T/ohne-datei.txt"

if [ "$DATEIEN" -eq 0 ]; then
  echo "ROT  keine Workflow-Datei gefunden — kein Ergebnis ist kein Ergebnis"
  ROT=$((ROT + 1))
fi
# Zaehlbeweis: jede Datei ist genau einmal ok, uebersprungen oder rot.
if [ $((AKTIVIERT + UEBERSPRUNGEN + ROT)) -lt "$DATEIEN" ]; then
  echo "ROT  Zaehlbeweis: $DATEIEN Dateien, aber nur $((AKTIVIERT + UEBERSPRUNGEN + ROT)) behandelt"
  ROT=$((ROT + 1))
fi
echo "Summen: aktiviert $AKTIVIERT / uebersprungen $UEBERSPRUNGEN / Dateien $DATEIEN / rot $ROT / API-Eintraege ohne Datei $OHNE_DATEI"
if [ "$ROT" -gt 0 ]; then
  echo "workflow-keepalive ROT"
  exit 1
fi
echo "workflow-keepalive OK"
