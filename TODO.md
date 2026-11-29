# TODO

## Funktionen
- [x] **Einlesen abbrechen** (0.7.0)
- [x] **Nur einzelne einlesen:** Auswahlfenster mit Häkchen (0.7.0)

## Vor der ersten Veröffentlichung
- [x] Name: bleibt „Kleinanzeigen → nebenan.de“
- [x] Kontakt in `DATENSCHUTZ.md` (GitHub-Issues)
- [x] Lizenz: MIT
- [x] GitHub-Repository öffentlich (Datenschutz-Link und Fehlerberichte)
- [x] In Firefox getestet
- [x] In Chrome getestet
- [ ] Screenshots machen, 1280 × 800 (siehe `store/beschreibung.md`)

## Erste Veröffentlichung (von Hand, geht nicht per API)
- [ ] **Chrome:** Im Developer Dashboard 2-Schritt-Bestätigung fürs Google-Konto prüfen,
      neues Element anlegen, `dist/chrome-*.zip` hochladen, Texte aus `store/chrome-web-store.md` eintragen, einreichen.
      Die Erweiterungs-ID (Item-ID) und Publisher-ID notieren.
- [ ] **Firefox:** Im Developer Hub `dist/firefox-*.zip` hochladen („Auf dieser Website“),
      Texte aus `store/firefox-addons.md` eintragen, einreichen.
      (Alternativ per `web-ext sign --channel listed --amo-metadata …`, legt den Eintrag ebenfalls an.)

## Updates automatisieren (danach)
- [ ] **Chrome Web Store API v2:** Google-Cloud-Projekt anlegen, „Chrome Web Store API“ aktivieren,
      Dienstkonto (Service Account) erstellen und im Developer Dashboard unter Konto als Nutzer hinzufügen.
      Hochladen: `…/upload/v2/publishers/{publisher}/items/{item}:upload`, veröffentlichen: `…/items/{item}:publish`.
      (Die alte API v1.1 mit Refresh-Token ist seit 15.10.2026 abgeschaltet.)
- [ ] **Firefox AMO API v5:** Im Developer Hub unter „API-Schlüssel verwalten“ JWT-Aussteller und -Geheimnis erzeugen.
      Hochladen mit `web-ext sign --channel listed --api-key … --api-secret … --approval-timeout 0`.
- [ ] Ein Skript `release.mjs` (oder eine GitHub Action beim Taggen einer Version):
      baut mit `build.mjs`, lädt beide ZIPs hoch und reicht sie ein. Zugangsdaten nur als Umgebungsvariablen
      bzw. GitHub-Secrets, nie ins Repository.
