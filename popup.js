// Ein Knopf, der je nach Lage das Richtige tut:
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

  if (!open) {
    go.textContent = 'Kleinanzeigen: Meine Anzeigen öffnen';
    go.onclick = () => openTab('https://www.kleinanzeigen.de/m-meine-anzeigen.html');
    return;
  }
  if (host && !onNebenan) {
    go.textContent = 'nebenan.de öffnen';
    go.onclick = () => openTab('https://nebenan.de/');
    $('msg').textContent = 'Danach auf nebenan.de unten rechts auf „Kleinanzeigen: … offen“ klicken.';
    return;
  }
  go.onclick = async () => {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'prepareNext' });
      window.close();
    } catch {
      $('msg').textContent =
        'Die Erweiterung läuft in diesem Tab noch nicht. Bitte die Seite einmal neu laden (F5) und es erneut versuchen.\n' +
        'Das ist nach dem Installieren oder Aktualisieren der Erweiterung nötig.';
    }
  };
})();
