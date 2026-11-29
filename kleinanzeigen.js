// Läuft auf kleinanzeigen.de:
//  - auf einer einzelnen Anzeige: Knopf „Für nebenan.de merken"
//  - auf „Meine Anzeigen": Knopf „Anzeigen für nebenan.de auswählen"
// Übersprungen werden: Entwürfe (nicht veröffentlicht), reservierte Anzeigen, Gesuche, pausierte/deaktivierte/gelöschte Anzeigen.
// Beim Einlesen aller Anzeigen wählst du in einem Fenster aus, welche (neue sind vorausgewählt). Abbrechen geht jederzeit.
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

  // Klick im Popup der Erweiterung löst den Knopf auf der Seite aus
  function clickFromPopup(btn) {
    chrome.runtime.onMessage.addListener((msg, _s, send) => {
      if (msg?.type === 'clickPageButton') { btn.focus(); btn.click(); send({ ok: true }); }
    });
  }

  // Beim ersten Mal: Sprechblase am Knopf, damit man ihn unten rechts findet
  async function firstHint(btn, key, text) {
    const { hintsSeen = {} } = await chrome.storage.local.get('hintsSeen');
    if (hintsSeen[key]) return;
    const tip = document.createElement('div');
    tip.className = 'kn-tip';
    tip.id = 'kn-tip-' + key;
    const p = document.createElement('p');
    p.textContent = text;
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = 'Verstanden';
    tip.append(p, ok);
    document.body.appendChild(tip);
    btn.classList.add('kn-attn');
    btn.setAttribute('aria-describedby', tip.id);
    const done = () => {
      tip.remove();
      btn.classList.remove('kn-attn');
      btn.removeAttribute('aria-describedby');
      chrome.storage.local.set({ hintsSeen: { ...hintsSeen, [key]: true } });
    };
    ok.addEventListener('click', () => { done(); btn.focus(); });
    btn.addEventListener('click', done, { once: true });
  }

  // ---------- Einzelne Anzeige ----------
  if (location.pathname.startsWith('/s-anzeige/')) {
    const label = 'Für nebenan.de merken';
    const btn = fab(label);
    clickFromPopup(btn);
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
        ? `${res.updated ? 'Aktualisiert' : 'Gemerkt'}: „${ad.title}" mit ${res.images}/${res.wanted} Bildern (insgesamt ${res.count} gemerkt). Weiter geht es auf nebenan.de.`
        : `Fehler: ${res?.error || 'unbekannt'}`);
    });
    return;
  }

  // ---------- Meine Anzeigen ----------
  // Ablauf: Anzeigen auf der Seite finden → Auswahlfenster → nacheinander einlesen (abbrechbar)

  // Alle Anzeigen auf der Seite mit Titel, Hinweis aus der Liste und „schon gemerkt"
  async function findAds() {
    const adOf = (a) => new URL(a.getAttribute('href'), location.href).href.split('?')[0];
    const otherAd = (el, url) => [...el.querySelectorAll('a[href*="/s-anzeige/"]')].some((o) => adOf(o) !== url);
    const found = new Map();
    document.querySelectorAll('a[href*="/s-anzeige/"]').forEach((a) => {
      const url = adOf(a);
      const linkText = clean(a.textContent);
      if (found.has(url)) {
        // Längster Linktext ist meist der Titel (Bild-Links haben keinen Text)
        if (linkText.length > found.get(url).title.length) found.get(url).title = linkText;
        return;
      }
      // Kasten dieser einen Anzeige: nie einer, der auch andere Anzeigen enthält
      // (sonst würde z. B. „Reserviert" einer Anzeige alle anderen mit überspringen)
      let box = a.closest('li, article');
      if (!box || otherAd(box, url)) {
        box = a;
        for (let k = 0; k < 4 && box.parentElement && !otherAd(box.parentElement, url); k++) box = box.parentElement;
      }
      const boxText = clean(box.textContent).slice(0, 600);
      found.set(url, { url, title: linkText, boxText });
    });
    const { ads: known = [] } = await chrome.storage.local.get('ads');
    const knownUrls = new Set(known.map((a) => a.url));
    return [...found.values()].map((it) => {
      const title = (it.title || it.boxText.slice(0, 80) || decodeURIComponent(it.url.split('/').slice(-2, -1)[0] || it.url))
        .replace(/^(entwurf|reserviert|gelöscht|pausiert|deaktiviert)\s*[•·|-]\s*/i, '');
      const hint = RE_DRAFT.test(it.boxText) ? 'Entwurf'
        : RE_RESERVED.test(it.boxText) ? 'reserviert'
        : RE_INACTIVE.test(it.boxText) ? 'pausiert/deaktiviert'
        : RE_WANTED.test(it.boxText) ? 'Gesuch' : '';
      return { url: it.url, title, hint, known: knownUrls.has(it.url) };
    });
  }

  // Auswahlfenster (eigenes Shadow DOM, damit die Seite es nicht verstellt). Liefert die gewählten URLs oder null.
  function chooseAds(list) {
    const host = document.createElement('div');
    const sh = host.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>
      * { box-sizing: border-box; font-family: system-ui, sans-serif; }
      dialog { width: min(560px, calc(100vw - 24px)); max-height: 86vh; padding: 0; border: 0; border-radius: 12px;
        color: #222; background: #fff; box-shadow: 0 10px 40px rgba(0,0,0,.35); font-size: 15px; line-height: 1.45; }
      dialog::backdrop { background: rgba(0,0,0,.45); }
      form { display: flex; flex-direction: column; max-height: 86vh; }
      header, footer { padding: 16px 18px; }
      header { border-bottom: 1px solid #ddd; }
      h2 { margin: 0 0 4px; font-size: 18px; }
      p { margin: 0 0 10px; color: #444; }
      .tools { display: flex; gap: 6px; flex-wrap: wrap; }
      fieldset { border: 0; margin: 0; padding: 0; overflow: auto; flex: 1; }
      legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
      ul { list-style: none; margin: 0; padding: 4px 18px; }
      li { border-bottom: 1px solid #eee; }
      label { display: flex; gap: 10px; align-items: flex-start; padding: 10px 0; cursor: pointer; }
      input { width: 20px; height: 20px; margin: 1px 0 0; flex: none; accent-color: #1f6f4a; }
      .t { font-weight: 600; }
      .tag { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: 4px; background: #eee; color: #333;
        font-size: 13px; font-weight: 400; }
      .tag.warn { background: #fdf0d0; color: #5a4200; }
      footer { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; border-top: 1px solid #ddd; }
      button { min-height: 36px; padding: 6px 12px; border: 1px solid #888; border-radius: 8px; background: #f7f7f7;
        color: #222; font-size: 14px; cursor: pointer; }
      button.primary { border-color: #1f6f4a; background: #1f6f4a; color: #fff; font-weight: 600; }
      button.primary:disabled { opacity: .5; cursor: not-allowed; }
      button:focus-visible, input:focus-visible { outline: 3px solid #e8a400; outline-offset: 2px; }
    </style>
    <dialog aria-labelledby="h" aria-describedby="d">
      <form method="dialog">
        <header>
          <h2 id="h">Welche Anzeigen merken?</h2>
          <p id="d"></p>
          <div class="tools">
            <button type="button" data-pick="new">Nur neue</button>
            <button type="button" data-pick="all">Alle</button>
            <button type="button" data-pick="none">Keine</button>
          </div>
        </header>
        <fieldset><legend>Gefundene Anzeigen</legend><ul></ul></fieldset>
        <footer>
          <button type="button" class="cancel">Abbrechen</button>
          <button type="submit" class="primary" value="ok"></button>
        </footer>
      </form>
    </dialog>`;
    const $ = (s) => sh.querySelector(s);
    const ul = $('ul');
    // Vorauswahl: neue Anzeigen ohne Hinweis (Entwurf, reserviert …)
    const preselect = (it) => !it.known && !it.hint;
    for (const it of list) {
      const li = document.createElement('li');
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.value = it.url;
      box.checked = preselect(it);
      const text = document.createElement('span');
      const t = document.createElement('span');
      t.className = 't';
      t.textContent = it.title;
      text.append(t);
      const tags = [];
      if (it.known) tags.push(['schon gemerkt', '']);
      if (it.hint) tags.push([it.hint, 'warn']);
      for (const [txt, cls] of tags) {
        const tag = document.createElement('span');
        tag.className = `tag ${cls}`;
        tag.textContent = txt;
        text.append(' ', tag);
      }
      label.append(box, text);
      li.append(label);
      ul.append(li);
    }
    const boxes = [...sh.querySelectorAll('input[type=checkbox]')];
    const update = () => {
      const n = boxes.filter((b) => b.checked).length;
      $('.primary').textContent = n === 1 ? '1 Anzeige merken' : `${n} Anzeigen merken`;
      $('.primary').disabled = n === 0;
    };
    const known = list.filter((it) => it.known).length;
    $('#d').textContent = `${list.length} gefunden` + (known ? `, ${known} schon gemerkt` : '') +
      '. Neue sind vorausgewählt. Wählst du schon gemerkte aus, werden sie aktualisiert. ' +
      'Entwürfe, reservierte und pausierte Anzeigen sowie Gesuche werden übersprungen.';
    sh.querySelectorAll('[data-pick]').forEach((b) => {
      b.onclick = () => {
        boxes.forEach((x, i) => { x.checked = b.dataset.pick === 'all' || (b.dataset.pick === 'new' && preselect(list[i])); });
        update();
      };
    });
    ul.addEventListener('change', update);
    update();

    document.body.appendChild(host);
    const dlg = $('dialog');
    return new Promise((resolve) => {
      $('.cancel').onclick = () => dlg.close('');
      dlg.addEventListener('close', () => {
        const ok = dlg.returnValue === 'ok';
        host.remove();
        resolve(ok ? boxes.filter((b) => b.checked).map((b) => b.value) : null);
      });
      dlg.showModal();
      (boxes.find((b) => b.checked) || $('.primary')).focus();
    });
  }

  const label = 'Anzeigen für nebenan.de auswählen';
  const btn = fab(label);
  clickFromPopup(btn);
  firstHint(btn, 'kleinanzeigen', 'Hier wählst du aus, welche Anzeigen du auf nebenan.de übernehmen willst.');
  let run = null; // { cancelled } während des Einlesens

  btn.addEventListener('click', async () => {
    // Läuft schon: Klick bricht ab (die gerade geladene Anzeige wird noch fertig gespeichert)
    if (run) {
      run.cancelled = true;
      btn.disabled = true;
      setLabel(btn, 'Breche ab …', '■');
      return;
    }
    const list = await findAds();
    if (!list.length) {
      return toast('Keine Anzeigen gefunden. Bitte auf „Meine Anzeigen" ganz nach unten scrollen, damit alle geladen sind, und erneut klicken.');
    }
    const urls = await chooseAds(list);
    btn.focus(); // Fokus nach dem Fenster zurück auf den Knopf
    if (!urls || !urls.length) return;

    run = { cancelled: false };
    const done = [];
    const skipped = [];
    const failed = [];
    let i = 0;
    for (const url of urls) {
      if (run.cancelled) break;
      i++;
      setLabel(btn, `Abbrechen (${i} von ${urls.length})`, '■');
      btn.setAttribute('aria-label', `Einlesen abbrechen. Lese Anzeige ${i} von ${urls.length}.`);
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
      // Kleinanzeigen nicht mit Anfragen überhäufen (Abbrechen wirkt auch während der Pause)
      for (let w = 0; w < 15 && !run.cancelled; w++) await sleep(100);
    }
    const cancelled = run.cancelled;
    run = null;
    btn.disabled = false;
    btn.removeAttribute('aria-label');
    setLabel(btn, label);
    const count = (k) => skipped.filter((s) => s.startsWith(k)).length;
    const skipText = [['Entwurf', 'Entwürfe'], ['reserviert', 'reserviert'], ['Gesuch', 'Gesuche'], ['pausiert', 'pausiert']]
      .map(([k, txt]) => (count(k) ? `${count(k)} ${txt}` : ''))
      .filter(Boolean).join(', ');
    toast(
      (cancelled ? `Abgebrochen nach ${done.length + skipped.length + failed.length} von ${urls.length}. ` : '') +
        `${done.length} gemerkt` +
        (skipText ? ` · übersprungen: ${skipText}` : '') +
        (failed.length ? ` · ${failed.length} Fehler (Details in der Konsole)` : '') +
        (done.length ? '. Weiter geht es auf nebenan.de.' : '.'),
      20000
    );
  });
})();
