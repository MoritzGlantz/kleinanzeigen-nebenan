# Firefox Add-ons (addons.mozilla.org)

Hochladen: `node build.mjs`, dann `dist/firefox-<version>.zip` im
[Developer Hub](https://addons.mozilla.org/developers/) hochladen (kostenlos).
Vertrieb: „Auf dieser Website“ (öffentlich gelistet).

Vorher lokal testen: Firefox → `about:debugging#/runtime/this-firefox` →
„Temporäres Add-on laden“ → `dist/firefox/manifest.json` wählen (vorher `node build.mjs`).
Das `manifest.json` im Projektordner ist die Chrome-Fassung und läuft in Firefox nicht.

## Technisches
- Add-on-ID: `kleinanzeigen-nebenan@moritzglantz.github.io` (steht in `build.mjs`, nach der ersten Veröffentlichung nicht mehr ändern)
- Mindestversion: Firefox 140 (wegen der Pflichtangabe `data_collection_permissions`)
- Datenerhebung: `none` (im Manifest angegeben)

## Store-Eintrag
- **Name, Zusammenfassung, Beschreibung:** siehe [beschreibung.md](beschreibung.md)
  (Zusammenfassung = Kurzbeschreibung, höchstens 250 Zeichen)
- **Kategorie:** Shopping
- **Schlagwörter:** kleinanzeigen, nebenan, marktplatz, verkaufen, verschenken, nachbarschaft
- **Lizenz:** MIT (siehe `LICENSE`)
- **Homepage:** https://github.com/MoritzGlantz/kleinanzeigen-nebenan
- **Support-Website:** https://github.com/MoritzGlantz/kleinanzeigen-nebenan/issues
- **Support-E-Mail:** leer lassen
- **Datenschutzerklärung:** Text aus [DATENSCHUTZ.md](../DATENSCHUTZ.md) einfügen (ohne die Überschrift)

## Hinweise für die Prüfer (Notes to Reviewer)

> The extension has no build step and no minified or remote code; the uploaded files are the source.
> It copies the user's own classified ads from kleinanzeigen.de into the listing form on nebenan.de.
> All data stays in browser.storage.local; nothing is sent to the developer or any third party.
> The extension never submits the form – the user always clicks "Erstellen" (Create) themselves.
>
> Testing requires a logged-in account on both kleinanzeigen.de (with at least one published ad) and nebenan.de:
> 1. kleinanzeigen.de → "Meine Anzeigen" → click the green button "Anzeigen für nebenan.de auswählen" (bottom right),
>    keep the preselected ads checked and confirm with "… Anzeigen merken".
> 2. nebenan.de → click "Kleinanzeigen: n offen" (bottom right) → "Nächste Anzeige übernehmen".
>    The form opens and gets filled with title, description, price and images.
