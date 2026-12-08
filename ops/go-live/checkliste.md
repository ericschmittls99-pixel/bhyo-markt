# Go-live — offene Punkte

Punkte, die beim Go-live erledigt werden müssen. Abhaken mit Datum und Commit.

- [ ] **Repo privat (E73) → Keepalive prüfen und entfernen.** Der Job
  `keepalive` in `.github/workflows/job-wache.yml` (mit
  `scripts/workflow-keepalive.sh`, `scripts/tests/keepalive-test.sh` und dem
  Schritt `keepalive-test` in `deploy.yml`) existiert nur wegen der
  GitHub-60-Tage-Regel für öffentliche Repos (`docs/betrieb.md`, „GitHub: 60
  Tage ohne Aktivität"). Ist das Repo privat, hat er keine Wirkung mehr —
  ohne Wirkung wird entfernt.
