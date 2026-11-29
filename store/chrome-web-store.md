# Chrome Web Store

Hochladen: `node build.mjs`, dann `dist/chrome-<version>.zip` im
[Developer Dashboard](https://chrome.google.com/webstore/devconsole) hochladen (einmalig 5 $ Gebühr).

Item-ID: `djhopihhdmiallohfaenaampcibeglpj`
Store-Seite (nach Freigabe): https://chromewebstore.google.com/detail/djhopihhdmiallohfaenaampcibeglpj

## Store-Eintrag
- **Beschreibung:** siehe [beschreibung.md](beschreibung.md)
- **Kategorie:** Lifestyle › Shopping (alternativ: Produktivität › Tools)
- **Sprache:** Deutsch
- **Symbol:** wird aus dem Paket übernommen (`icons/icon-128.png`)
- **Kleine Werbekachel 440 × 280:** [promo-440x280.png](promo-440x280.png)
- **Screenshots:** siehe [beschreibung.md](beschreibung.md)
- **Website:** https://github.com/MoritzGlantz/kleinanzeigen-nebenan
- **Support-URL:** https://github.com/MoritzGlantz/kleinanzeigen-nebenan/issues
- **Händlerstatus (EU):** „nicht gewerblich“ (kostenloses Privatprojekt)

## Datenschutz-Tab

**Einziger Zweck (Single purpose)**
> Überträgt die eigenen Anzeigen des Nutzers von kleinanzeigen.de in das Angebotsformular von nebenan.de, damit sie nicht doppelt eingegeben werden müssen.

**Begründungen für Berechtigungen**

| Berechtigung | Begründung |
|---|---|
| `storage` | Speichert die gemerkten Anzeigen (Titel, Text, Preis, Bilder) und den Status „veröffentlicht“ lokal im Browser. |
| `unlimitedStorage` | Die Bilder der Anzeigen werden in voller Größe lokal gespeichert. Bei vielen Anzeigen reicht das Standardlimit von 10 MB nicht. |
| `activeTab` | Das Popup prüft, ob der aktuelle Tab nebenan.de ist, und zeigt dann den passenden Knopf an. |
| Host `www.kleinanzeigen.de` | Liest auf Wunsch des Nutzers die eigenen Anzeigen aus („Meine Anzeigen“ und Anzeigenseiten). |
| Host `img.kleinanzeigen.de` | Lädt die Bilder der eigenen Anzeigen herunter, um sie bei nebenan.de hochzuladen. |
| Host `nebenan.de` | Öffnet auf Klick des Nutzers das Angebotsformular und füllt es aus. Abgeschickt wird nur vom Nutzer selbst. |

**Remote-Code:** Nein, es wird kein externer Code geladen oder ausgeführt.

**Datennutzung:** Keine Datentypen ankreuzen. Die Erweiterung erhebt keine Daten:
Alles bleibt in `chrome.storage.local` auf dem Gerät des Nutzers und wird nie an den Entwickler oder Dritte übertragen.
Alle drei Bestätigungen ankreuzen (kein Verkauf, keine zweckfremde Nutzung, keine Kreditwürdigkeitsprüfung).

**Datenschutzerklärung (URL):** https://github.com/MoritzGlantz/kleinanzeigen-nebenan/blob/main/DATENSCHUTZ.md
