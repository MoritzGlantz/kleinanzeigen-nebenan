# Kleinanzeigen → nebenan.de (Chrome-Erweiterung) – Version 0.6.0

Überträgt deine Anzeigen von kleinanzeigen.de in den nebenan.de-Marktplatz.
Du prüfst am Ende nur noch das ausgefüllte Formular und klickst auf „Erstellen“.
Eine Kurzanleitung steht auch im Fenster, das sich über das Symbol der Erweiterung in der Chrome-Leiste öffnet.
Alles bleibt lokal in deinem Browser. Es gibt keinen Server und keine Logins in der Erweiterung.

## Installieren / Aktualisieren
1. ZIP entpacken (bei einem Update: über den alten Ordner).
2. `chrome://extensions` öffnen → **Entwicklermodus** einschalten.
3. Neu: **Entpackte Erweiterung laden** → Ordner `kleinanzeigen-zu-nebenan` wählen.
   Update: bei der Erweiterung auf **↻** klicken.
4. **Wichtig:** Offene Tabs von kleinanzeigen.de und nebenan.de danach **neu laden (F5)**.
   Sonst ist die Erweiterung dort nicht aktiv.
5. Tipp: Über das Puzzle-Symbol in der Chrome-Leiste die Erweiterung **anheften**.

### Firefox
`about:debugging#/runtime/this-firefox` → **Temporäres Add-on laden** → `manifest.json` im Ordner wählen.
(Temporär = bis zum Neustart von Firefox. Dauerhaft geht es über die Version aus dem Add-on-Store.)

### Pakete für die Stores bauen
`node build.mjs` erzeugt `dist/chrome-<version>.zip` und `dist/firefox-<version>.zip`.
Texte und Angaben für die Stores liegen im Ordner `store/`, die Datenschutzerklärung in `DATENSCHUTZ.md`.

## Ablauf
1. **Kleinanzeigen:** „Meine Anzeigen“ öffnen, ganz nach unten scrollen
   → **„Alle für nebenan.de merken“**. Automatisch übersprungen werden reservierte Anzeigen,
   Gesuche, Entwürfe und pausierte oder deaktivierte Anzeigen. Es werden alle Bilder übernommen.
   Schon gemerkte Anzeigen werden nicht noch einmal eingelesen, du kannst also jederzeit
   erneut klicken, um nur neue Anzeigen hinzuzufügen. Hast du eine Anzeige geändert, öffne sie
   und klick dort auf **„Für nebenan.de merken“**, dann wird sie aktualisiert.
2. **nebenan.de:** angemeldet die Startseite öffnen → unten rechts **„Kleinanzeigen: n offen“**
   (oder das Symbol in der Chrome-Leiste) → **„▶ Nächste Anzeige übernehmen“**.
   Die Erweiterung klickt „Was möchtest du mitteilen?“ → Angebot → Verkaufe (bzw. Verschenke)
   und füllt Titel, Beschreibung, Preis (nur die Zahl) und Bilder aus.
   Der Knopf zum Veröffentlichen wird **gelb umrandet** und im Fenster mit Namen genannt.
3. **Du:** prüfen, bei Bedarf Kategorie wählen → **Erstellen**.
   Ist die Anzeige wirklich online, klickst du im Fenster auf **„✓ Ist veröffentlicht“**
   (oder in der Liste auf ✓). Erst dann wird sie abgehakt, und die nächste wird übernommen.
   Das automatische Weitermachen lässt sich im Fenster abschalten. Mit ↺ machst du ein Abhaken rückgängig.
   ✕ entfernt eine Anzeige aus der Liste (mit Rückfrage).

Findet die Erweiterung einen Knopf nicht, wartet sie. Klick den Schritt dann einfach selbst,
sie macht danach weiter.

## Bedienung mit Tastatur und Screenreader
Alle Knöpfe sind per Tab erreichbar und haben einen sichtbaren Fokusrahmen.
Escape schließt das Fenster auf nebenan.de. Meldungen werden von Screenreadern vorgelesen,
und die Symbol-Knöpfe (✓, ↺, ✕) haben eine Beschriftung mit dem Titel der Anzeige.

## Wenn etwas nicht erkannt wird
Im Fenster auf **„Formular-Info kopieren“** klicken, am besten mit geöffnetem Formular.
Das kopiert nur die Beschriftungen von Knöpfen und Feldern, keine eingegebenen Werte.
Den Text an Claude schicken, dann wird die Erkennung angepasst.
Selbst anpassen geht oben in `nebenan.js` (`STEPS`, `SELECTORS`).
