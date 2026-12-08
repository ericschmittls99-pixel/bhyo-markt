#!/usr/bin/env bash
#
# keepalive-test.sh — Waechter und Rot-Nachweis fuer scripts/workflow-keepalive.sh
# (GitHub-60-Tage-Regel, Eric 08.12.2026). gh-Attrappe: GET liefert zwei
# Seiten (paginiert), PUT antwortet je Datei mit dem eingestellten Code und
# wird protokolliert. Faelle: alles gruen; Aktivieren schlaegt fehl (rot);
# eine Datei fehlt in der API-Liste (rot); unbekannter Zustand (rot);
# disabled_manually und Eintraege ohne Datei bleiben unberuehrt.
set -euo pipefail
HIER="$(cd "$(dirname "$0")" && pwd)"
SKRIPT="$HIER/../workflow-keepalive.sh"
FEHLER=0; PRUEFUNGEN=0
erwarte() { local was="$1"; shift; PRUEFUNGEN=$((PRUEFUNGEN + 1)); if "$@"; then echo "    ok    $was"; else echo "    ROT   $was"; FEHLER=$((FEHLER + 1)); fi; }
enthaelt() { printf '%s\n' "$1" | grep -qF -- "$2"; }
fehlt() { ! printf '%s\n' "$1" | grep -qF -- "$2"; }

T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/repo/.github/workflows"
for f in backup.yml job-wache.yml restore-woechentlich.yml stillgelegt.yml; do : > "$T/repo/.github/workflows/$f"; done

# gh-Attrappe. GET: Inhalt von $FAKE_SEITEN (mehrere JSON-Objekte = Seiten).
# PUT: Code aus $FAKE_PUT_CODES ("datei=code …", Standard 204), Aufruf in $FAKE_PUT_LOG.
cat > "$T/bin/gh" <<'ATTRAPPE'
#!/usr/bin/env bash
set -euo pipefail
case " $* " in
  *" -X PUT "*)
    for a in "$@"; do case "$a" in repos/*/enable) URL="$a";; esac; done
    DATEI="$(basename "$(dirname "$URL")")"
    echo "$DATEI" >> "$FAKE_PUT_LOG"
    CODE=204
    for paar in ${FAKE_PUT_CODES:-}; do [ "${paar%%=*}" = "$DATEI" ] && CODE="${paar#*=}"; done
    echo "HTTP/2.0 $CODE Fake"
    [ "$CODE" = 204 ] || { echo "gh: Fehler (HTTP $CODE)" >&2; exit 1; }
    ;;
  *" --paginate "*) cat "$FAKE_SEITEN" ;;
  *) echo "unerwarteter gh-Aufruf: $*" >&2; exit 2 ;;
esac
ATTRAPPE
chmod +x "$T/bin/gh"

seiten() { # $1: zweite Seite (JSON-Array-Inhalt)
  printf '%s\n' '{"total_count":5,"workflows":[{"path":".github/workflows/backup.yml","state":"active"},{"path":".github/workflows/geloescht.yml","state":"active"}]}' \
    "{\"total_count\":5,\"workflows\":[$1]}" > "$T/seiten.json"
}
lauf() { # setzt AUS und RC
  : > "$T/put.log"
  set +e
  AUS="$(PATH="$T/bin:$PATH" GITHUB_REPOSITORY=o/r KEEPALIVE_WURZEL="$T/repo" \
    FAKE_SEITEN="$T/seiten.json" FAKE_PUT_LOG="$T/put.log" FAKE_PUT_CODES="${CODES:-}" "$SKRIPT" 2>&1)"
  RC=$?
  set -e
  PUTS="$(cat "$T/put.log")"
}
NORMAL='{"path":".github/workflows/job-wache.yml","state":"disabled_inactivity"},{"path":".github/workflows/restore-woechentlich.yml","state":"active"},{"path":".github/workflows/stillgelegt.yml","state":"disabled_manually"}'

echo "Fall 1: alles gruen (zwei Seiten, disabled_manually, Eintrag ohne Datei)"
seiten "$NORMAL"; CODES=""; lauf
erwarte "Exit 0" test "$RC" -eq 0
erwarte "meldet OK" enthaelt "$AUS" "workflow-keepalive OK"
erwarte "Seite 2 gelesen (restore aktiviert)" enthaelt "$AUS" "ok   .github/workflows/restore-woechentlich.yml  active  204"
erwarte "disabled_inactivity wird aktiviert" enthaelt "$AUS" "ok   .github/workflows/job-wache.yml  disabled_inactivity  204"
erwarte "disabled_manually ausgegeben" enthaelt "$AUS" "---  .github/workflows/stillgelegt.yml  disabled_manually"
erwarte "Summen" enthaelt "$AUS" "Summen: aktiviert 3 / uebersprungen 1 / Dateien 4 / rot 0 / API-Eintraege ohne Datei 1"
erwarte "ohne Datei genannt" enthaelt "$AUS" ".github/workflows/geloescht.yml"
erwarte "genau drei PUTs" test "$(printf '%s\n' "$PUTS" | grep -c .)" -eq 3
erwarte "stillgelegt nicht angefasst" fehlt "$PUTS" "stillgelegt.yml"
erwarte "geloescht nicht angefasst" fehlt "$PUTS" "geloescht.yml"

echo "Fall 2 (Rot-Nachweis): Aktivieren schlaegt fehl"
seiten "$NORMAL"; CODES="restore-woechentlich.yml=403"; lauf
erwarte "Exit 1" test "$RC" -eq 1
erwarte "nennt Datei und Code" enthaelt "$AUS" "ROT  .github/workflows/restore-woechentlich.yml  active  403 (erwartet 204)"
erwarte "die anderen laufen weiter" enthaelt "$AUS" "ok   .github/workflows/job-wache.yml  disabled_inactivity  204"
erwarte "meldet ROT" enthaelt "$AUS" "workflow-keepalive ROT"

echo "Fall 3 (Rot-Nachweis): eine Datei fehlt in der API-Liste"
seiten '{"path":".github/workflows/job-wache.yml","state":"active"},{"path":".github/workflows/stillgelegt.yml","state":"disabled_manually"}'
CODES=""; lauf
erwarte "Exit 1" test "$RC" -eq 1
erwarte "nennt die fehlende Datei" enthaelt "$AUS" "ROT  .github/workflows/restore-woechentlich.yml  0 Eintraege in der API-Liste"
erwarte "Summen zaehlen sie als rot" enthaelt "$AUS" "Dateien 4 / rot 1"

echo "Fall 4: unbekannter Zustand"
seiten '{"path":".github/workflows/job-wache.yml","state":"disabled_fork"},{"path":".github/workflows/restore-woechentlich.yml","state":"active"},{"path":".github/workflows/stillgelegt.yml","state":"disabled_manually"}'
CODES=""; lauf
erwarte "Exit 1" test "$RC" -eq 1
erwarte "nennt den Zustand" enthaelt "$AUS" "ROT  .github/workflows/job-wache.yml  disabled_fork  unbekannter Zustand"
erwarte "kein PUT bei unbekanntem Zustand" fehlt "$PUTS" "job-wache.yml"

echo "Fall 5: GET scheitert"
seiten "$NORMAL"; CODES=""
set +e; AUS="$(PATH="$T/bin:$PATH" GITHUB_REPOSITORY=o/r KEEPALIVE_WURZEL="$T/repo" FAKE_SEITEN="$T/fehlt.json" FAKE_PUT_LOG="$T/put.log" "$SKRIPT" 2>&1)"; RC=$?; set -e
erwarte "Exit ungleich 0" test "$RC" -ne 0
erwarte "kein OK" fehlt "$AUS" "workflow-keepalive OK"

echo "Fall 6: keine Workflow-Datei"
rm "$T/repo/.github/workflows/"*.yml
seiten "$NORMAL"; CODES=""; lauf
erwarte "Exit 1" test "$RC" -eq 1
erwarte "kein Ergebnis ist kein Ergebnis" enthaelt "$AUS" "keine Workflow-Datei gefunden"

echo "keepalive-test: $PRUEFUNGEN Pruefungen, $FEHLER rot"
[ "$FEHLER" -eq 0 ]
