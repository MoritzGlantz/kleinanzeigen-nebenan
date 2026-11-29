// Ein Knopf, der je nach Lage das Richtige tut:
//  - auf kleinanzeigen.de    → „Meine Anzeigen": Auswahl öffnen · Anzeigenseite: merken · sonst: „Meine Anzeigen" öffnen
//  - nichts mehr offen       → „Meine Anzeigen" auf kleinanzeigen.de öffnen
//  - nicht auf nebenan.de    → nebenan.de in neuem Tab öffnen
//  - auf nebenan.de          → nächste Anzeige ins Formular übernehmen
(async () => {
  const $ = (id) => document.getElementById(id);
  const { ads = [] } = await chrome.storage.local.get('ads');
  const open = ads.filter((a) => !a.postedAt).length;
  $('count').textContent = ads.length
    ? `${open} von ${ads.length} gemerkten Anzeigen noch nicht auf nebenan.de.`
    : 'Noch keine Anzeigen gemerkt.';

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let host = '';
  try { host = new URL(tab?.url || '').hostname; } catch { /* unbekannt */ }
  const onNebenan = /(^|\.)nebenan\.de$/.test(host);
  const onKleinanzeigen = host === 'www.kleinanzeigen.de';
  let path = '';
  try { path = new URL(tab.url).pathname; } catch { /* unbekannt */ }

  const go = $('go');
  const openTab = (url) => { chrome.tabs.create({ url }); window.close(); };

  // Firefox: Zugriff auf die Seiten kann man der Erweiterung entziehen – dann erst wieder erlauben lassen
  const origins = chrome.runtime.getManifest().host_permissions;
  if (!(await chrome.permissions.contains({ origins }))) {
    go.textContent = 'Zugriff auf kleinanzeigen.de und nebenan.de erlauben';
    $('msg').textContent = 'Ohne diesen Zugriff kann die Erweiterung keine Anzeigen lesen oder Formulare ausfüllen.';
    go.onclick = async () => {
      if (await chrome.permissions.request({ origins })) {
        $('msg').textContent = 'Danke! Bitte offene Tabs von kleinanzeigen.de und nebenan.de einmal neu laden (F5).';
        go.hidden = true;
      }
    };
    return;
  }

  const reloadHint = 'Die Erweiterung läuft in diesem Tab noch nicht. Bitte die Seite einmal neu laden (F5) und es erneut versuchen.';
  // Den Knopf unten rechts auf der Seite auslösen
  const clickPage = async () => {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'clickPageButton' });
      window.close();
    } catch {
      $('msg').textContent = reloadHint;
    }
  };
  if (onKleinanzeigen) {
    if (path.startsWith('/m-meine-anzeigen')) {
      go.textContent = 'Anzeigen für nebenan.de auswählen';
      go.onclick = clickPage;
    } else if (path.startsWith('/s-anzeige/')) {
      go.textContent = 'Diese Anzeige für nebenan.de merken';
      go.onclick = clickPage;
    } else {
      go.textContent = 'Meine Anzeigen öffnen';
      go.onclick = () => { chrome.tabs.update(tab.id, { url: 'https://www.kleinanzeigen.de/m-meine-anzeigen.html' }); window.close(); };
    }
    $('msg').textContent = 'Den Knopf dafür findest du auch unten rechts auf der Seite.';
    return;
  }
  if (!open) {
    go.textContent = 'Kleinanzeigen: Meine Anzeigen öffnen';
    go.onclick = () => openTab('https://www.kleinanzeigen.de/m-meine-anzeigen.html');
    return;
  }
  if (host && !onNebenan) {
    go.textContent = 'nebenan.de öffnen';
    go.onclick = () => openTab('https://nebenan.de/');
    $('msg').textContent = 'Danach dort unten rechts auf „Kleinanzeigen: … offen“ klicken – oder wieder hier auf das Symbol.';
    return;
  }
  go.onclick = async () => {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'prepareNext' });
      window.close();
    } catch {
      $('msg').textContent = reloadHint + '\nDas ist nach dem Installieren oder Aktualisieren der Erweiterung nötig.';
    }
  };
})();
