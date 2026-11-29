# Kleinanzeigen → nebenan.de (Chrome-Erweiterung) – Version 0.8.0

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
Firefox braucht eine eigene Fassung des Manifests. Die erzeugt `node build.mjs` im Ordner `dist/firefox/`.
Dann `about:debugging#/runtime/this-firefox` → **Temporäres Add-on laden** → `dist/firefox/manifest.json` wählen.
Nach Änderungen am Code erneut `node build.mjs` ausführen und in `about:debugging` auf **Neu laden** klicken.
(Temporär = bis zum Neustart von Firefox. Dauerhaft geht es über die Version aus dem Add-on-Store.)

### Pakete für die Stores bauen
`node build.mjs` erzeugt `dist/chrome-<version>.zip` und `dist/firefox-<version>.zip`.
Texte und Angaben für die Stores liegen im Ordner `store/`, die Datenschutzerklärung in `DATENSCHUTZ.md`.

## Ablauf
1. **Kleinanzeigen:** „Meine Anzeigen“ öffnen, ganz nach unten scrollen
   → **„Anzeigen für nebenan.de auswählen“**. Es öffnet sich eine Liste aller gefundenen Anzeigen:
   Neue sind vorausgewählt, schon gemerkte nicht (anhaken = aktualisieren).
   Mit „Nur neue“, „Alle“ und „Keine“ wählst du schnell aus. Übersprungen werden reservierte Anzeigen,
   Gesuche, Entwürfe und pausierte oder deaktivierte Anzeigen. Es werden alle Bilder übernommen.
   Während des Einlesens wird der Knopf zu **„Abbrechen“**. Was bis dahin eingelesen ist, bleibt gemerkt.
   Eine einzelne Anzeige kannst du auch auf ihrer eigenen Seite mit **„Für nebenan.de merken“** merken.
2. **nebenan.de:** angemeldet öffnen → unten rechts **„Kleinanzeigen: n offen“**
   (oder das Symbol in der Chrome-Leiste) → **„▶ Nächste Anzeige übernehmen“**.
   Die Erweiterung klickt „Was möchtest du mitteilen?“ → Angebot → Verkaufe (bzw. Verschenke)
   und füllt Titel, Beschreibung, Preis (nur die Zahl) und Bilder aus.
   Der Knopf zum Veröffentlichen wird **gelb umrandet** und im Fenster mit Namen genannt.
3. **Du:** prüfen, Kategorie wählen → **Erstellen**.
   Ist die Anzeige wirklich online, klickst du im Fenster auf **„✓ Als veröffentlicht abhaken“**
   (oder in der Liste bei der Anzeige auf „Abhaken“). Erst dann wird sie abgehakt,
   und die nächste wird übernommen. Das automatische Weitermachen lässt sich oben im Fenster abschalten.
   In der Liste macht „Wieder öffnen“ ein Abhaken rückgängig, „Entfernen“ löscht eine Anzeige aus der Liste,
   „Alle entfernen“ über der Liste leert sie ganz (jeweils mit Rückfrage).

Findet die Erweiterung einen Knopf nicht, wartet sie. Klick den Schritt dann einfach selbst,
sie macht danach weiter. Fehlen nach dem Ausfüllen Zeilenumbrüche in der Beschreibung, liegt der Text
in der Zwischenablage: Beschreibung markieren und einfügen.

## Bedienung mit Tastatur und Screenreader
Alle Knöpfe sind per Tab erreichbar und haben einen sichtbaren Fokusrahmen.
Escape schließt das Fenster auf nebenan.de. Meldungen werden von Screenreadern vorgelesen,
und alle Knöpfe in der Liste nennen für Screenreader den Titel der Anzeige.

## Lizenz
MIT, siehe [LICENSE](LICENSE).

## Den Knopf finden
Die Knöpfe der Erweiterung stehen auf beiden Seiten **unten rechts**. Beim ersten Besuch zeigt eine Sprechblase darauf.
Alternativ geht alles auch über das **Symbol der Erweiterung** in der Browserleiste: Auf „Meine Anzeigen“ öffnet es die Auswahl,
auf einer Anzeigenseite merkt es die Anzeige, auf nebenan.de übernimmt es die nächste Anzeige.

## Wenn etwas nicht erkannt wird
Bricht die Erweiterung ab, erscheint im Fenster **„Fehlerinfo kopieren“**.
Das kopiert nur die Beschriftungen von Knöpfen und Feldern, keine eingegebenen Werte.
Daneben öffnet **„Fehlerbericht schreiben“** die [Fehlerberichte auf GitHub](https://github.com/MoritzGlantz/kleinanzeigen-nebenan/issues).
Dort den kopierten Text mit einer kurzen Beschreibung einfügen, dann wird die Erkennung angepasst.
Selbst anpassen geht oben in `nebenan.js` (`STEPS`, `SELECTORS`).
