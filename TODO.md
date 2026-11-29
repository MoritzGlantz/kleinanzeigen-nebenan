# TODO

## Funktionen
- [ ] **Einlesen abbrechen:** Während „Alle für nebenan.de merken“ läuft, wird der Knopf zu „Abbrechen“.
      Schon eingelesene Anzeigen bleiben gemerkt, die Meldung am Ende zeigt den Zwischenstand.
- [ ] **Nur einzelne einlesen:** Vor dem Einlesen eine Auswahl der gefundenen Anzeigen zeigen
      (Häkchen pro Anzeige, „alle“/„keine“), statt nur „Jetzt einlesen?“ zu fragen.

## Vor der ersten Veröffentlichung
- [ ] Name festlegen (Vorschlag: „Anzeigen-Umzug für nebenan.de“) und in `manifest.json` eintragen
- [ ] Kontakt in `DATENSCHUTZ.md` eintragen
- [ ] Lizenz festlegen und als `LICENSE` ablegen
- [ ] GitHub-Repository öffentlich machen (für Datenschutz-Link und Fehlerberichte)
- [ ] In Firefox testen (`about:debugging` → Temporäres Add-on laden)
- [ ] In Chrome mit der neuen Version 0.6.0 einmal komplett durchtesten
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
