# Store-Texte (für Chrome und Firefox gleich)

Zum Kopieren in die Formulare der Stores. Plattformspezifisches steht in
[chrome-web-store.md](chrome-web-store.md) und [firefox-addons.md](firefox-addons.md).

## Name
Steht im Manifest (`name`) und wird von beiden Stores daraus übernommen:

> Kleinanzeigen → nebenan.de

Vorschlag für weniger Ärger bei der Prüfung (fremde Marke nicht am Anfang):

> Anzeigen-Umzug für nebenan.de

## Kurzbeschreibung
Chrome: höchstens 132 Zeichen (kommt aus `description` im Manifest). Firefox: höchstens 250 Zeichen.

> Übernimmt deine Anzeigen von kleinanzeigen.de in den nebenan.de-Marktplatz: Titel, Text, Preis und alle Bilder. Lokal, ohne Konto.

## Ausführliche Beschreibung

Du verkaufst oder verschenkst Sachen auf kleinanzeigen.de und willst sie auch deinen Nachbarn auf nebenan.de anbieten? Diese Erweiterung spart dir das doppelte Abtippen.

So funktioniert's
1. Auf kleinanzeigen.de „Meine Anzeigen“ öffnen, unten rechts auf „Anzeigen für nebenan.de auswählen“ klicken und die gewünschten Anzeigen anhaken. Titel, Beschreibung, Preis und alle Bilder werden in deinem Browser gespeichert.
2. Auf nebenan.de auf „Nächste Anzeige übernehmen“ klicken. Die Erweiterung öffnet das Angebotsformular und füllt es aus.
3. Du prüfst alles, wählst die Kategorie und klickst selbst auf „Erstellen“. Danach abhaken, und weiter geht's mit der nächsten Anzeige.

Was die Erweiterung kann
• Alle oder nur ausgewählte Anzeigen merken. Neue sind vorausgewählt, schon gemerkte lassen sich aktualisieren.
• Das Einlesen lässt sich jederzeit abbrechen.
• Reservierte Anzeigen, Gesuche, Entwürfe und pausierte Anzeigen werden übersprungen.
• Alle Bilder werden in voller Größe übernommen.
• „Zu verschenken“ wird erkannt und bei nebenan.de als Verschenken eingetragen.
• Eine Liste zeigt, welche Anzeigen schon auf nebenan.de online sind.
• Alles geht auch über das Symbol in der Browserleiste.
• Bedienbar mit Tastatur und Screenreader.

Deine Daten
Alles bleibt in deinem Browser. Es gibt keinen Server, kein Konto, keine Statistik und keine Weitergabe an Dritte. Die Erweiterung veröffentlicht nie selbst etwas – das letzte Wort hast immer du.

Hinweis: Dies ist kein offizielles Angebot von Kleinanzeigen oder nebenan.de und steht in keiner Verbindung zu diesen Unternehmen.

## Screenshots
In `store/screenshots/`, je 1280 × 800 Pixel, in dieser Reihenfolge hochladen:
1. `1-auswahl.png` – Anzeigen auswählen (Auswahlfenster)
2. `2-ausfuellen.png` – Formular wird ausgefüllt (Fenster auf nebenan.de mit Statusmeldung)
3. `3-liste.png` – Alles im Blick (Liste mit abgehakten Anzeigen)
4. `4-popup.png` – Kurzanleitung im Popup

Sie zeigen die echte Oberfläche der Erweiterung mit erfundenen Beispielanzeigen auf neutralem Hintergrund,
nicht die Websites von Kleinanzeigen oder nebenan.de.
