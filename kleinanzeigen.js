// Läuft auf kleinanzeigen.de:
//  - auf einer einzelnen Anzeige: Knopf „Für nebenan.de merken"
//  - auf „Meine Anzeigen": Knopf „Alle für nebenan.de merken"
// Übersprungen werden: Entwürfe (nicht veröffentlicht), reservierte Anzeigen, Gesuche, pausierte/deaktivierte/gelöschte Anzeigen.
// Beim Einlesen aller Anzeigen werden bereits gemerkte nicht noch einmal geladen.
(() => {
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const txt = (doc, sel) => clean(doc.querySelector(sel)?.textContent);
  const meta = (doc, p) => (doc.querySelector(`meta[property="${p}"]`)?.content || '').trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Text mit Zeilenumbrüchen (<br>, Absätze) erhalten
  function multiline(el) {
    if (!el) return '';
    const c = el.cloneNode(true);
    // Nutzt die Anzeige <br>-Tags, sind Umbrüche im HTML-Quelltext nur Leerraum → zusammenfassen.
    // Ohne <br> (Text mit echten Zeilenumbrüchen) bleiben die Umbrüche erhalten.
    if (c.querySelector('br, p, li')) {
      const walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) n.nodeValue = n.nodeValue.replace(/\s+/g, ' ');
    }
    c.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
    c.querySelectorAll('p, div, li').forEach((b) => b.append('\n'));
    return c.textContent
      .replace(/\r\n?/g, '\n')
      .split('\n').map((l) => l.trim()).join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function bigImage(url, base) {
    try {
      const u = new URL(url, base);
      if (u.searchParams.has('rule')) u.searchParams.set('rule', '$_59.JPG'); // große Variante
      return u.href;
    } catch {
      return url;
    }
  }

  // ---------- Ausschlussregeln ----------
  const RE_RESERVED = /\breserviert\b/i;
  const RE_INACTIVE = /\b(pausiert|deaktiviert|gelöscht|nicht mehr verfügbar)\b/i;
  const RE_WANTED = /\bgesuch\b/i;
  const RE_DRAFT = /\bentwurf\b/i;

  function skipReason(doc) {
    const titleEl = doc.querySelector('#viewad-title');
    const head = clean(`${titleEl?.textContent || ''} ${titleEl?.parentElement?.textContent || ''}`).slice(0, 400);
    if (RE_DRAFT.test(head)) return 'Entwurf';
    if (RE_RESERVED.test(head) || doc.querySelector('.pvap-reserved-title, #viewad-main [class*="reserved"]')) return 'reserviert';
    if (RE_INACTIVE.test(head) || doc.querySelector('#viewad-main [class*="deactivated"], #viewad-main [class*="paused"]')) return 'pausiert/deaktiviert';
    const scripts = [...doc.querySelectorAll('script:not([src])')].map((s) => s.textContent).join('\n');
    if (/ad_?type["']?\s*[:=]\s*["']?WANTED/i.test(scripts) || RE_WANTED.test(head)) return 'Gesuch';
    const details = txt(doc, '#viewad-details');
    if (/\bArt\b[^a-zäöü]*Gesuch/i.test(details)) return 'Gesuch';
    return null;
  }

  // ---------- Bilder ----------
  // Nur Bilder DIESER Anzeige:
  //  1. Stehen im JSON-LD der Seite mehrere Bilder, gilt nur diese Liste (sie gehört sicher zu dieser Anzeige).
  //  2. Sonst: vom Hauptbild der Anzeige (og:image) aus den umgebenden Galerie-Bereich bestimmen.
  //     Der Bereich wird nur so weit vergrößert, wie er KEINE Links zu anderen Anzeigen enthält.
  //     Bilder, die in einem Link zu einer anderen Anzeige stecken, werden immer ignoriert.
  function collectImages(doc, url) {
    const thisAd = url.split('?')[0];
    const isAdImg = (v) => /img\.kleinanzeigen\.de\/.*\/images\//.test(v || '');
    const keyOf = (v) => {
      try { const u = new URL(v.trim().split(/\s+/)[0], url); return u.origin + u.pathname; } catch { return null; }
    };
    const srcs = (el) => ['data-imgsrc', 'data-src', 'src', 'srcset', 'data-srcset']
      .flatMap((a) => (el.getAttribute(a) || '').split(','))
      .map((v) => v.trim().split(/\s+/)[0])
      .filter(isAdImg);
    const adUrl = (a) => { try { return new URL(a.getAttribute('href'), url).href.split('?')[0]; } catch { return thisAd; } };
    const inOtherAdLink = (el) => { const a = el.closest('a[href*="/s-anzeige/"]'); return !!a && adUrl(a) !== thisAd; };
    const hasOtherAd = (el) => [...el.querySelectorAll('a[href*="/s-anzeige/"]')].some((a) => adUrl(a) !== thisAd);

    const urls = [];
    const seen = new Set();
    const add = (v) => {
      const k = keyOf(v);
      if (!k || seen.has(k)) return;
      seen.add(k);
      urls.push(bigImage(v, url));
    };

    // 1. JSON-LD
    const ld = [];
    doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
      try {
        [].concat(JSON.parse(s.textContent)).forEach((o) =>
          [].concat(o?.image || []).forEach((i) => ld.push(typeof i === 'string' ? i : i?.contentUrl || i?.url)));
      } catch { /* ignorieren */ }
    });
    const ldImgs = ld.filter(isAdImg);
    if (ldImgs.length > 1) { ldImgs.forEach(add); return urls; }

    // 2. Galerie rund ums Hauptbild
    const mainImg = meta(doc, 'og:image');
    const mainKey = isAdImg(mainImg) ? keyOf(mainImg) : null;
    const cands = [...doc.querySelectorAll('img, source, [data-imgsrc], [data-src], [srcset], [data-srcset]')]
      .filter((el) => srcs(el).length && !inOtherAdLink(el));
    let anchor = (mainKey && cands.find((el) => srcs(el).some((v) => keyOf(v) === mainKey)))
      || doc.querySelector('#viewad-image, .galleryimage-element img, .galleryimage--element img');
    if (mainKey) add(mainImg);
    if (anchor) {
      let box = anchor.parentElement || anchor;
      while (box.parentElement && box.parentElement !== doc.body && !hasOtherAd(box.parentElement)) {
        box = box.parentElement;
      }
      cands.filter((el) => box.contains(el)).forEach((el) => srcs(el).forEach(add));
    }
    return urls;
  }

  // Kategoriepfad von Kleinanzeigen, z. B. ["Familie, Kind & Baby", "Kinderwagen & Buggys"]
  function category(doc) {
    // 1. Strukturierte Daten
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const o = [].concat(JSON.parse(s.textContent)).find((x) => x && x['@type'] === 'BreadcrumbList');
        if (o) {
          const names = o.itemListElement.map((i) => clean(i.name || i.item?.name)).filter(Boolean);
          if (names.length) return names.filter((n) => !/^kleinanzeigen/i.test(n));
        }
      } catch { /* ignorieren */ }
    }
    // 2. Brotkrumen-Leiste
    const bc = doc.querySelector('#vap-brdcrmb, .breadcrump, [class*="breadcrumb"], nav[aria-label*="readcrumb"]');
    if (!bc) return [];
    return [...bc.querySelectorAll('a, span')]
      .filter((e) => !e.querySelector('a, span'))
      .map((e) => clean(e.textContent))
      .filter((t) => t && t.length < 60 && !/^kleinanzeigen/i.test(t) && !/^[›>»\/|]$/.test(t))
      .filter((t, i, a) => a.indexOf(t) === i);
  }

  // ---------- Auslesen ----------
  function extract(doc, url) {
    let title = txt(doc, '#viewad-title') || meta(doc, 'og:title');
    title = title.replace(/^(entwurf|reserviert|gelöscht|pausiert|deaktiviert)\s*[•·|-]\s*/gi, '').trim();
    const priceText = txt(doc, '#viewad-price') || txt(doc, '[itemprop="price"]');
    // Nacheinander probieren (nicht kombiniert): der äußere Abschnitt enthält die Überschrift „Beschreibung"
    const descEl = ['#viewad-description-text', 'p[itemprop="description"]', '[itemprop="description"]']
      .map((q) => doc.querySelector(q)).find(Boolean);
    const description = (multiline(descEl) || meta(doc, 'og:description')).replace(/^beschreibung\s*\n+/i, '');

    const urls = collectImages(doc, url);

    const num = priceText.replace(/\./g, '').match(/(\d+(?:,\d+)?)/);
    return {
      url: url.split('?')[0],
      title,
      description,
      priceText,
      price: num ? num[1].replace(',', '.') : '',
      free: /verschenken/i.test(priceText),
      imageUrls: urls,
      category: category(doc),
    };
  }

  // ---------- UI-Helfer ----------
  // Eine feste Meldungsfläche (role="status"), damit Screenreader neue Meldungen vorlesen.
  // Leer ist sie unsichtbar. Klick schließt sie.
  let toastBox;
  function toast(msg, ms = 8000) {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'kn-toast';
      toastBox.setAttribute('role', 'status');
      toastBox.setAttribute('aria-live', 'polite');
      toastBox.title = 'Klicken zum Schließen';
      toastBox.addEventListener('click', () => { toastBox.textContent = ''; });
      document.body.appendChild(toastBox);
    }
    toastBox.textContent = msg;
    clearTimeout(toastBox.timer);
    toastBox.timer = setTimeout(() => { toastBox.textContent = ''; }, ms);
  }
  function fab(label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'kn-fab';
    setLabel(b, label);
    document.body.appendChild(b);
    return b;
  }
  // Symbol vor dem Text wird von Screenreadern nicht vorgelesen
  function setLabel(b, text, icon = '📋') {
    const i = document.createElement('span');
    i.setAttribute('aria-hidden', 'true');
    i.textContent = icon + ' ';
    b.replaceChildren(i, text);
  }
  const save = (ad) => chrome.runtime.sendMessage({ type: 'saveAd', ad });

  // ---------- Einzelne Anzeige ----------
  if (location.pathname.startsWith('/s-anzeige/')) {
    const label = 'Für nebenan.de merken';
    const btn = fab(label);
    btn.addEventListener('click', async () => {
      const reason = skipReason(document);
      if (reason) return toast(`Nicht gemerkt: Anzeige ist ${reason}.`);
      // Aus dem Original-HTML lesen: dort fehlen nachgeladene Empfehlungen fremder Anzeigen
      let ad;
      try {
        const res = await fetch(location.href, { credentials: 'include' });
        ad = extract(new DOMParser().parseFromString(await res.text(), 'text/html'), location.href);
        if (!ad.title) throw new Error();
      } catch {
        ad = extract(document, location.href);
      }
      if (!ad.title) return toast('Konnte die Anzeige nicht auslesen.');
      btn.disabled = true;
      setLabel(btn, `Lade ${ad.imageUrls.length} Bilder …`, '⏳');
      const res = await save(ad);
      btn.disabled = false;
      setLabel(btn, label);
      toast(res?.ok
        ? `${res.updated ? 'Aktualisiert' : 'Gemerkt'}: „${ad.title}" mit ${res.images}/${res.wanted} Bildern (${res.count} gemerkt). Weiter geht es auf nebenan.de.`
        : `Fehler: ${res?.error || 'unbekannt'}`);
    });
    return;
  }

  // ---------- Meine Anzeigen ----------
  const label = 'Alle für nebenan.de merken';
  const btn = fab(label);
  btn.addEventListener('click', async () => {
    // Alle Links zu eigenen Anzeigen auf der Seite einsammeln
    const items = new Map();
    const adOf = (a) => new URL(a.getAttribute('href'), location.href).href.split('?')[0];
    const otherAd = (el, url) => [...el.querySelectorAll('a[href*="/s-anzeige/"]')].some((o) => adOf(o) !== url);
    document.querySelectorAll('a[href*="/s-anzeige/"]').forEach((a) => {
      const url = adOf(a);
      if (items.has(url)) return;
      // Kasten dieser einen Anzeige: nie einer, der auch andere Anzeigen enthält
      // (sonst würde z. B. „Reserviert" einer Anzeige alle anderen mit überspringen)
      let box = a.closest('li, article');
      if (!box || otherAd(box, url)) {
        box = a;
        for (let k = 0; k < 4 && box.parentElement && !otherAd(box.parentElement, url); k++) box = box.parentElement;
      }
      items.set(url, clean(box.textContent).slice(0, 600));
    });
    if (!items.size) {
      return toast('Keine Anzeigen gefunden. Bitte auf „Meine Anzeigen" ganz nach unten scrollen, damit alle geladen sind, und erneut klicken.', 8000);
    }
    // Bereits gemerkte Anzeigen nicht noch einmal einlesen
    // (eine geänderte Anzeige lässt sich auf ihrer eigenen Seite mit „Für nebenan.de merken" aktualisieren)
    const { ads: known = [] } = await chrome.storage.local.get('ads');
    const knownUrls = new Set(known.map((a) => a.url));
    const already = [...items.keys()].filter((u) => knownUrls.has(u)).length;
    already && [...items.keys()].forEach((u) => knownUrls.has(u) && items.delete(u));
    if (!items.size) {
      return toast(`Alle ${already} gefundenen Anzeigen sind schon gemerkt. Nichts Neues einzulesen.`, 8000);
    }
    if (!confirm(`${items.size} neue Anzeigen gefunden` + (already ? ` (${already} schon gemerkt, werden nicht erneut eingelesen)` : '') +
      `. Entwürfe, reservierte, Gesuche und pausierte werden übersprungen. Jetzt einlesen?`)) return;

    btn.disabled = true;
    const done = [];
    const skipped = [];
    const failed = [];
    let i = 0;
    for (const [url, boxText] of items) {
      i++;
      setLabel(btn, `Lese Anzeige ${i} von ${items.size} …`, '⏳');
      // Schon in der Liste erkennbar?
      if (RE_DRAFT.test(boxText)) { skipped.push('Entwurf'); continue; }
      if (RE_RESERVED.test(boxText)) { skipped.push('reserviert'); continue; }
      if (RE_INACTIVE.test(boxText)) { skipped.push('pausiert'); continue; }
      if (RE_WANTED.test(boxText)) { skipped.push('Gesuch'); continue; }
      try {
        const res = await fetch(url, { credentials: 'include' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
        const reason = skipReason(doc);
        if (reason) { skipped.push(reason); continue; }
        const ad = extract(doc, url);
        if (!ad.title) throw new Error('nicht lesbar');
        const r = await save(ad);
        if (!r?.ok) throw new Error(r?.error);
        done.push(ad.title);
      } catch (e) {
        failed.push(url);
        console.warn('Fehler bei', url, e);
      }
      await sleep(1500); // Kleinanzeigen nicht mit Anfragen überhäufen
    }
    btn.disabled = false;
    setLabel(btn, label);
    const count = (k) => skipped.filter((s) => s.startsWith(k)).length;
    toast(
      `${done.length} gemerkt · übersprungen: ${already} schon gemerkt, ${count('Entwurf')} Entwürfe, ${count('reserviert')} reserviert, ${count('Gesuch')} Gesuche, ${count('pausiert')} pausiert` +
        (failed.length ? ` · ${failed.length} Fehler (Details in der Konsole)` : '') +
        (done.length ? '. Weiter geht es auf nebenan.de.' : ''),
      20000
    );
  });
})();
