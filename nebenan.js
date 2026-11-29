// Läuft auf nebenan.de.
// „Nächste Anzeige übernehmen" klickt sich selbst bis zum Angebotsformular durch,
// füllt Titel, Beschreibung, Preis und Bilder aus und markiert den Veröffentlichen-Knopf.
// Abschicken tust du selbst. Danach wird automatisch die nächste Anzeige vorbereitet.
(() => {
  if (window.__knLoaded) return;
  window.__knLoaded = true;

  // ---------------------------------------------------------------------------
  // Anpassbar, falls nebenan.de seine Seite ändert
  // ---------------------------------------------------------------------------
  // Feste CSS-Selektoren für Formularfelder (leer = automatisch suchen)
  // Ermittelt aus der Formular-Info vom 28.11.2026
  const SELECTORS = {
    title: 'input#subject',
    description: '[contenteditable="true"][aria-label="Beschreibung"], [data-lexical-editor][role="textbox"]',
    price: 'input#price_in_cents',
    images: '',
    publish: '#submitButton',
  };

  // Klick-Schritte bis zum Formular (Texte der Knöpfe, ohne Groß/Klein)
  const STEPS = [
    { name: 'Beitrag starten', match: /was möchtest du (mitteilen|teilen)|beitrag (erstellen|verfassen|schreiben)|neuer beitrag/i },
    { name: 'Kategorie', match: /^(marktplatz|teilen\s*(&|und)\s*helfen)$/i, optional: true },
    { name: 'Angebot', match: /^angebot$/i },
    { name: 'Verkaufe / Verschenke', match: (ad) => (ad.free ? /^verschenke/i : /^verkaufe/i) },
  ];
  const PUBLISH = /^(jetzt |beitrag |angebot )?(erstellen|veröffentlichen|absenden|posten|teilen)$/i;

  const KEYWORDS = {
    title: ['titel', 'title', 'überschrift', 'was verkaufst', 'was verschenkst', 'was bietest'],
    description: ['beschreib', 'description', 'details', 'text', 'nachricht'],
    price: ['preis', 'price', 'euro', '€'],
  };
  // ---------------------------------------------------------------------------

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

  // Geöffnetes Dialogfenster bevorzugen, sonst ganze Seite
  function scope() {
    const ds = [...document.querySelectorAll('[role="dialog"], [aria-modal="true"], dialog[open], [class*="modal"], [class*="Modal"]')].filter(visible);
    return ds.length ? ds[ds.length - 1] : document;
  }

  const CLICKABLE = 'button, a, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="radio"], label, [tabindex]';

  function findClickable(re, root = document) {
    let best = null;
    for (const el of root.querySelectorAll(CLICKABLE)) {
      if (!visible(el)) continue;
      const t = norm(el.innerText || el.getAttribute('aria-label') || el.value);
      if (t && t.length <= 60 && re.test(t) && (!best || t.length < norm(best.innerText).length)) best = el;
    }
    if (best) return best;
    // Eingabefeld mit passendem Platzhalter (z. B. „Was möchtest du mitteilen?")
    best = [...root.querySelectorAll('input, textarea, [contenteditable="true"], [placeholder], [data-placeholder]')]
      .filter(visible)
      .find((el) => re.test(norm(el.getAttribute('placeholder') || el.getAttribute('data-placeholder') || el.getAttribute('aria-label'))));
    if (best) return best;
    // Letzter Versuch: Text-Element ohne Kinder (klickbare <div>s)
    return [...root.querySelectorAll('div, span, p, li')].find((el) => el.children.length === 0 && visible(el) && re.test(norm(el.textContent)));
  }

  function clickEl(el) {
    el.scrollIntoView({ block: 'center' });
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
    }
    if (el.matches('input, textarea, [contenteditable="true"]')) el.focus();
    el.click();
  }

  // ---------- Formularfelder ----------
  function ownText(el) {
    const parts = [el.name, el.id, el.placeholder, el.getAttribute('aria-label'), el.getAttribute('data-placeholder')];
    if (el.id) {
      const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l) parts.push(l.innerText);
    }
    const wrap = el.closest('label');
    if (wrap) parts.push(wrap.innerText);
    (el.getAttribute('aria-labelledby') || '').split(/\s+/).forEach((id) => {
      const n = id && document.getElementById(id);
      if (n) parts.push(n.innerText);
    });
    return parts.filter(Boolean).join(' ').toLowerCase();
  }
  const nearText = (el) => `${el.parentElement?.innerText || ''} ${el.parentElement?.parentElement?.innerText || ''}`.slice(0, 120).toLowerCase();

  function findField(kind, root = document, exclude = []) {
    if (SELECTORS[kind]) {
      const fixed = [...document.querySelectorAll(SELECTORS[kind])].find(visible);
      if (fixed) return fixed;
    }
    const sel = kind === 'description'
      ? 'textarea, [contenteditable="true"]'
      : 'input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=search]):not([type=submit])';
    const cands = [...root.querySelectorAll(sel)].filter((el) => visible(el) && !exclude.includes(el));
    const hit = (fn) => cands.find((el) => KEYWORDS[kind].some((k) => fn(el).includes(k)));
    return hit(ownText) || hit(nearText) || (kind === 'description' && cands.length === 1 ? cands[0] : null);
  }

  const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Rich-Text-Editoren (contenteditable) schlucken Zeilenumbrüche bei insertText.
  // Darum: als „Einfügen aus der Zwischenablage" simulieren (wie Strg+V),
  // und falls der Editor das ignoriert, Zeile für Zeile mit echten Absätzen.
  // nebenan.de nutzt den Editor „Lexical". Der übernimmt eingefügten Text (wie Strg+V) mit
  // Zeilenumbrüchen, aber zeitversetzt. Darum: Inhalt markieren → Einfügen simulieren → warten.
  // Die Markierung sorgt dafür, dass vorhandener Text ersetzt und nicht verdoppelt wird.
  async function setRichText(el, value) {
    const selectAll = () => {
      el.focus();
      const sel = getSelection();
      const r = document.createRange();
      r.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(r);
    };
    const arrived = () => norm(el.innerText).includes(norm(value).slice(0, 40));
    selectAll();
    await sleep(80); // Editor bekommt die Markierung mit
    const lines = value.split('\n');
    const dt = new DataTransfer();
    dt.setData('text/plain', value);
    dt.setData('text/html', lines.map((l) => `<p>${l ? escapeHtml(l) : '<br>'}</p>`).join(''));
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    for (let i = 0; i < 20 && !arrived(); i++) await sleep(100); // bis zu 2 s warten
    if (arrived()) return;
    // Nur wenn gar nichts angekommen ist: einfache Variante (ohne Umbrüche)
    selectAll();
    document.execCommand('insertText', false, value);
  }

  async function setValue(el, value) {
    el.focus();
    if (el.isContentEditable) {
      await setRichText(el, value);
    } else {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value); // klappt auch bei React
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    el.blur();
  }

  function toFile(img) {
    const bin = atob(img.data);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new File([arr], img.name, { type: img.type });
  }

  const findFileInput = (root) =>
    (SELECTORS.images && document.querySelector(SELECTORS.images)) ||
    root.querySelector('input[type=file][accept*="image"]') || root.querySelector('input[type=file]') ||
    document.querySelector('input[type=file][accept*="image"]') || document.querySelector('input[type=file]');

  // Vorschaubilder im Formular zählen (hochgeladene Bilder erscheinen meist als blob:/data:-Bilder
  // oder als Hintergrundbild), um zu prüfen, ob ein Upload angekommen ist
  function countPreviews(root) {
    let n = 0;
    root.querySelectorAll('img, [style*="background-image"]').forEach((el) => {
      const src = el.tagName === 'IMG' ? el.currentSrc || el.src : el.style.backgroundImage;
      if (/blob:|data:image|uploads?|cloudinary|amazonaws|nebenan/i.test(src || '') && visible(el)) n++;
    });
    return n;
  }

  async function waitForPreviews(root, target, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (countPreviews(scope()) >= target) return true;
      await sleep(300);
    }
    return false;
  }

  function makeDT(list) {
    const dt = new DataTransfer();
    list.forEach((f) => dt.items.add(f));
    return dt;
  }

  function sendToInput(inp, list) {
    inp.files = makeDT(list).files;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function dropOn(target, list) {
    const dt = makeDT(list);
    for (const type of ['dragenter', 'dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    }
  }

  // Lädt alle Bilder hoch. Probiert nacheinander: alle auf einmal → per Drag & Drop → einzeln.
  async function putImages(files, root) {
    if (!files.length) return '0/0';
    const input = findFileInput(root);
    if (!input) return `0/${files.length} (kein Bild-Upload gefunden)`;
    const base = countPreviews(scope());
    const want = base + files.length;
    const done = () => countPreviews(scope()) - base;

    // 1. Alle auf einmal ins Datei-Feld
    sendToInput(input, files);
    if (await waitForPreviews(root, want, 6000)) return `${files.length}/${files.length}`;

    // 2. Per Drag & Drop auf das Upload-Feld (nur die noch fehlenden)
    let got = done();
    if (got > 0 && got < files.length) {
      const zone = input.closest('label, [class*="drop"], [class*="Drop"], [class*="upload"], [class*="Upload"]') || input.parentElement;
      dropOn(zone, files.slice(got));
      if (await waitForPreviews(root, want, 6000)) return `${files.length}/${files.length}`;
    }

    // 3. Einzeln, jeweils warten bis das Vorschaubild erscheint (Feld wird oft neu erzeugt)
    got = done();
    if (got <= 0) {
      // Vorschaubilder nicht zählbar: bei Mehrfach-Feld annehmen, dass es geklappt hat (keine Duplikate riskieren)
      if (input.multiple) return `${files.length}/${files.length} (bitte prüfen)`;
      got = 1; // Einzel-Feld hat sicher das erste Bild genommen
    }
    for (let i = got; i < files.length; i++) {
      const inp = findFileInput(scope());
      if (!inp) break;
      sendToInput(inp, [files[i]]);
      await waitForPreviews(root, base + i + 1, 5000);
    }
    got = done();
    if (got >= files.length) return `${files.length}/${files.length}`;
    if (got <= 0) return `?/${files.length} (bitte prüfen)`; // Vorschau nicht zählbar
    return `${got}/${files.length}`;
  }

  // Zeilenumbrüche im Feld zählen (Textfeld: \n, Rich-Text-Editor: Absätze/<br>)
  function breaksIn(el) {
    if (!el.isContentEditable) return ((el.value || '').match(/\n/g) || []).length;
    const blocks = el.querySelectorAll('p, li').length;
    if (blocks > 1) return blocks - 1;
    return el.querySelectorAll('br').length || ((el.innerText || '').trim().match(/\n/g) || []).length;
  }
  let lastDesc = null;
  // Ergebnis: was eingetragen wurde (ok) und was nicht geklappt hat (bad) – für eine kurze Meldung
  async function fill(ad, root) {
    const ok = [];
    const bad = [];
    const title = findField('title', root);
    if (title) { await setValue(title, ad.title); ok.push('Titel'); } else bad.push('Titelfeld nicht gefunden – bitte selbst eintragen.');
    const desc = findField('description', root, [title].filter(Boolean));
    lastDesc = desc;
    if (desc) {
      await setValue(desc, ad.description);
      ok.push('Beschreibung');
      const want = (ad.description.match(/\n/g) || []).length;
      if (want && !breaksIn(desc)) {
        let copied = false;
        try { await navigator.clipboard.writeText(ad.description); copied = true; } catch { /* ohne Fokus nicht erlaubt */ }
        bad.push('In der Beschreibung fehlen die Zeilenumbrüche.' + (copied
          ? ' Der Text mit Umbrüchen liegt in der Zwischenablage: Beschreibung markieren und einfügen.'
          : ''));
      }
    } else bad.push('Beschreibungsfeld nicht gefunden – bitte selbst eintragen.');
    // Verkaufen / Verschenken im Formular wählen
    const mode = findClickable(ad.free ? /^verschenken$/i : /^verkaufen$/i, root);
    if (mode) { clickEl(mode); await sleep(300); }
    if (ad.free && !mode) bad.push('„Verschenken“ nicht gefunden – bitte selbst wählen.');
    if (ad.price && !ad.free) {
      const price = findField('price', root, [title, desc].filter(Boolean));
      if (price) { await setValue(price, ad.price); ok.push('Preis'); } else bad.push(`Preisfeld nicht gefunden – bitte ${ad.price} € selbst eintragen.`);
    }
    if (ad.images.length) {
      const res = await putImages(ad.images.map(toFile), root);
      const n = ad.images.length;
      if (res === `${n}/${n}`) ok.push(n === 1 ? '1 Bild' : `${n} Bilder`);
      else bad.push(`Bilder: ${res}.`);
    }
    return { ok, bad };
  }

  // ---------- Speicher ----------
  const getAds = async () => (await chrome.storage.local.get('ads')).ads || [];
  async function patchAd(url, patch) {
    const ads = await getAds();
    const a = ads.find((x) => x.url === url);
    if (a) { Object.assign(a, patch); await chrome.storage.local.set({ ads }); }
  }
  const MSG_ALL_DONE = 'Alle gemerkten Anzeigen sind veröffentlicht. 🎉 Neue wählst du auf kleinanzeigen.de unter „Meine Anzeigen“ aus.';
  const MSG_NONE = 'Noch keine Anzeigen gemerkt. Wähle sie auf kleinanzeigen.de unter „Meine Anzeigen“ aus (Knopf unten rechts).';
  const getAuto = async () => (await chrome.storage.local.get('autoNext')).autoNext !== false;

  // ---------- Ablauf ----------
  let runId = 0; // jeder neue Klick auf „Übernehmen" bricht einen laufenden Vorgang ab
  let pending = null; // Anzeige, die gerade im Formular steht

  // Titelfeld: zuerst im offenen Dialog, sonst auf der ganzen Seite suchen (wie in Version 0.1)
  const titleField = () => findField('title', scope()) || findField('title', document);
  const formRoot = (t) => t.closest('form, [role="dialog"], [aria-modal="true"], dialog') || document;

  function cancel(msg = 'Abgebrochen.') {
    runId++;
    pending = null;
    showDone(null);
    setRunning(false);
    setStatus(msg);
  }

  async function prepare(ad) {
    if (!ad) {
      setStatus((await getAds()).length ? MSG_ALL_DONE : MSG_NONE);
      return;
    }
    const myRun = ++runId;
    const alive = () => myRun === runId;
    pending = null;
    showDone(null);
    $('.report').hidden = true;
    setRunning(true);
    try {
      const steps = STEPS.map((s) => ({ ...s, re: typeof s.match === 'function' ? s.match(ad) : s.match }));
      const clicked = new Set();
      const deadline = Date.now() + 120000;
      // Ist das Formular schon offen, wird direkt ausgefüllt – sonst klickt sich die Erweiterung hin
      while (!titleField()) {
        if (!alive()) return;
        if (Date.now() > deadline) throw new Error('Formular nicht gefunden (Zeitüberschreitung).');
        const root = scope();
        let acted = false;
        for (let i = steps.length - 1; i >= 0; i--) {
          if (clicked.has(i)) continue;
          const el = findClickable(steps[i].re, i === 0 ? document : root);
          if (el) {
            setStatus(`Klicke „${steps[i].name}" …`);
            clickEl(el);
            clicked.add(i);
            acted = true;
            await sleep(900);
            break;
          }
        }
        if (!acted) {
          const next = steps.find((s, i) => !clicked.has(i) && !s.optional);
          setStatus(`Warte auf „${next ? next.name : 'Formular'}" – du kannst den Schritt auch selbst klicken, ich mache dann weiter.`);
          await sleep(500);
        }
      }
      await sleep(600);
      if (!alive()) return;
      const t = titleField();
      if (!t) throw new Error('Titelfeld verschwunden.');
      const root = formRoot(t);
      setStatus(`Übernehme „${ad.title}" …`);
      const { ok, bad } = await fill(ad, root);
      if (!alive()) return;
      const pub = [...document.querySelectorAll(SELECTORS.publish || '#none')].find(visible)
        || (root === document ? null : findClickable(PUBLISH, root));
      if (pub) {
        pub.scrollIntoView({ block: 'center' });
        pub.style.outline = '4px solid #e8a400';
        pub.style.outlineOffset = '3px';
      }
      pending = ad;
      showDone(ad);
      await patchAd(ad.url, { lastReport: { ok, bad } });
      const pubName = pub ? norm(pub.innerText || pub.value || pub.getAttribute('aria-label')) || 'Erstellen' : 'Erstellen';
      const cat = ad.category?.length ? ` (bei Kleinanzeigen: ${ad.category.join(' › ')})` : '';
      setStatus([
        ok.length ? `„${ad.title}“ eingetragen: ${ok.join(', ')}.` : `„${ad.title}“: nichts eingetragen.`,
        ...bad.map((b) => `⚠ ${b}`),
        `Jetzt Kategorie wählen${cat} und auf „${pubName}“ klicken${pub ? ' (gelb umrandet)' : ''}.`,
      ].join('\n'));
    } catch (e) {
      if (alive()) {
        setStatus(`Abgebrochen: ${e.message}\nDu kannst das Formular selbst öffnen, dann mache ich weiter. Klappt es nicht, hilft ein Fehlerbericht.`);
        $('.report').hidden = false;
      }
    } finally {
      if (alive()) setRunning(false);
    }
  }

  async function prepareNext() {
    const ads = await getAds();
    await prepare(ads.find((a) => !a.postedAt));
  }

  // „Veröffentlicht" setzt nur der Nutzer per Klick (keine automatische Erkennung,
  // weil z. B. Fehlermeldungen im Formular ein Abschicken verhindern können)
  async function markPosted(ad) {
    if (pending && pending.url === ad.url) pending = null;
    showDone(null);
    await patchAd(ad.url, { postedAt: Date.now() });
    if (await getAuto()) {
      setStatus(`„${ad.title}“ abgehakt. Übernehme die nächste …`);
      await sleep(1500);
      prepareNext();
    } else {
      setStatus(`„${ad.title}“ abgehakt.`);
    }
  }

  // Formular-Info für die Fehlersuche (nur Beschriftungen, keine eingegebenen Werte)
  async function diagnose() {
    const root = scope();
    const items = [...root.querySelectorAll('button, a, [role], input, textarea, select, label, [contenteditable="true"]')]
      .filter(visible).slice(0, 300)
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role') || undefined,
        type: el.getAttribute('type') || undefined,
        name: el.getAttribute('name') || undefined,
        id: el.id || undefined,
        placeholder: el.getAttribute('placeholder') || el.getAttribute('data-placeholder') || undefined,
        aria: el.getAttribute('aria-label') || undefined,
        text: el.matches('input, textarea, [contenteditable="true"]') ? undefined : norm(el.innerText).slice(0, 60) || undefined,
        cls: typeof el.className === 'string' ? el.className.slice(0, 80) || undefined : undefined,
      }));
    // Details zum Beschreibungsfeld (nur Aufbau, kein Text)
    const d = lastDesc && lastDesc.isConnected ? lastDesc : findField('description', root) || findField('description', document);
    const chain = [];
    for (let n = d; n && chain.length < 4; n = n.parentElement) chain.push(`${n.tagName.toLowerCase()}.${typeof n.className === 'string' ? n.className.slice(0, 60) : ''}`);
    const descField = d && {
      tag: d.tagName.toLowerCase(),
      type: d.getAttribute('type') || undefined,
      contentEditable: d.isContentEditable,
      editor: ['public-DraftEditor-content', 'ProseMirror', 'ql-editor'].find((c) => d.closest('.' + c))
        || (d.closest('[data-slate-editor]') && 'Slate') || (d.closest('[data-lexical-editor]') && 'Lexical') || undefined,
      chain,
      breaksNow: breaksIn(d),
      innerTags: d.isContentEditable ? [...new Set([...d.querySelectorAll('*')].map((x) => x.tagName.toLowerCase()))] : undefined,
    };
    const saved = (await getAds()).slice(0, 5).map((a) => ({ newlinesInSavedText: (a.description.match(/\n/g) || []).length }));
    // Geöffnete Auswahllisten (z. B. Kategorie), auch wenn sie außerhalb des Dialogs liegen
    const menus = [...document.querySelectorAll('[role="listbox"], [role="menu"], [role="dialog"] ul, [class*="dropdown"], [class*="Dropdown"], [class*="popover"], [class*="Popover"]')]
      .filter(visible)
      .map((m) => ({
        cls: typeof m.className === 'string' ? m.className.slice(0, 60) : undefined,
        options: [...m.querySelectorAll('[role="option"], [role="menuitem"], li, button, label')]
          .filter(visible).map((o) => norm(o.innerText)).filter((t) => t && t.length < 60).slice(0, 80),
      }))
      .filter((m) => m.options.length > 1);
    await navigator.clipboard.writeText(JSON.stringify({ path: location.pathname, dialog: root !== document, descField, saved, menus, items }, null, 1));
    setStatus('Fehlerinfo in die Zwischenablage kopiert (nur Beschriftungen, keine eingegebenen Texte). Über „Fehlerbericht schreiben“ einfügen und kurz beschreiben, was passiert ist.');
  }

  // ---------- Oberfläche (Shadow DOM, damit die Seite sie nicht verdeckt oder entfernt) ----------
  const UI_STYLE = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, sans-serif; }
    .fab { position: fixed; right: 20px; bottom: 20px; z-index: 2147483646; padding: 12px 18px; border: 0;
      border-radius: 999px; background: #1f6f4a; color: #fff; font-size: 15px; font-weight: 600;
      box-shadow: 0 4px 14px rgba(0,0,0,.25); cursor: pointer; }
    .fab:hover, .main:hover { background: #17573a; }
    .panel { position: fixed; right: 20px; bottom: 76px; z-index: 2147483647; width: min(420px, calc(100vw - 24px));
      max-height: 72vh; overflow: auto; padding: 14px; background: #fff; color: #222; border-radius: 10px;
      font-size: 14px; line-height: 1.45; box-shadow: 0 8px 30px rgba(0,0,0,.3); }
    .panel[hidden] { display: none; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
    h2 { font-size: 15px; margin: 0; }
    .close { border: 0; background: none; font-size: 20px; line-height: 1; padding: 4px 8px; cursor: pointer; color: #444; border-radius: 6px; }
    .main { width: 100%; padding: 11px; border: 0; border-radius: 8px; background: #1f6f4a; color: #fff;
      font-size: 15px; font-weight: 600; cursor: pointer; }
    .status { white-space: pre-line; margin: 10px 0; padding: 10px; border-radius: 6px; background: #f2f7f4; min-height: 1em; }
    h3 { font-size: 14px; margin: 14px 0 2px; color: #444; }
    .opt { display: flex; gap: 8px; align-items: flex-start; margin-top: 8px; color: #444; font-size: 13px; cursor: pointer; }
    .lhead { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-top: 14px; }
    .lhead h3 { margin: 0 0 2px; }
    .lhead[hidden] { display: none; }
    .lhead .link { color: #555; }
    .opt[hidden] { display: none; }
    .opt input { width: 18px; height: 18px; margin: 0; flex: none; accent-color: #1f6f4a; }
    .report { display: flex; gap: 14px; flex-wrap: wrap; margin: -2px 0 8px; }
    .report[hidden] { display: none; }
    a.link { font-size: 13px; }
    a:focus-visible { outline: 3px solid #e8a400; outline-offset: 2px; }
    ul { list-style: none; margin: 0; padding: 0; }
    .row { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; padding: 8px 0; border-top: 1px solid #ddd; }
    .row.done .t { text-decoration: line-through; color: #555; }
    img { width: 44px; height: 44px; object-fit: cover; border-radius: 6px; flex: none; }
    .info { flex: 1; min-width: 0; }
    .t { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .m { color: #555; font-size: 13px; }
    .btns { flex: 1 0 100%; display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .btns .link { color: #555; }
    .btns .link:last-child { margin-left: auto; }
    button.s { min-width: 32px; min-height: 32px; padding: 4px 8px; border: 1px solid #888; border-radius: 6px;
      background: #f7f7f7; font-size: 13px; cursor: pointer; color: #222; }
    button.s.go { background: #1f6f4a; border-color: #1f6f4a; color: #fff; font-weight: 600; }
    .donebtn { width: 100%; margin-bottom: 10px; padding: 10px; border: 2px solid #1f6f4a; border-radius: 8px;
      background: #fff; color: #1f6f4a; font-size: 14px; font-weight: 600; cursor: pointer;
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .donebtn[hidden] { display: none; }
    .link { background: none; border: 0; color: #1f6f4a; text-decoration: underline; cursor: pointer; font-size: 13px; padding: 2px; }
    button:focus-visible, input:focus-visible { outline: 3px solid #e8a400; outline-offset: 2px; }
    .tip { position: fixed; right: 20px; bottom: 84px; z-index: 2147483647; width: 280px; padding: 14px 16px;
      border-radius: 10px; background: #1d2b24; color: #fff; font-size: 15px; line-height: 1.45;
      box-shadow: 0 6px 24px rgba(0,0,0,.3); }
    .tip[hidden] { display: none; }
    .tip::after { content: ""; position: absolute; right: 40px; bottom: -8px; border: 8px solid transparent;
      border-bottom: 0; border-top-color: #1d2b24; }
    .tip p { margin: 0 0 10px; }
    .tip button { padding: 6px 12px; border: 0; border-radius: 6px; background: #fff; color: #1d2b24;
      font-size: 14px; font-weight: 600; cursor: pointer; }
    @media (prefers-reduced-motion: no-preference) {
      .fab.attn { animation: pulse 1s ease-out 3; }
      @keyframes pulse {
        0% { transform: scale(1); box-shadow: 0 4px 14px rgba(0,0,0,.25), 0 0 0 0 rgba(232,164,0,1); }
        30% { transform: scale(1.08); }
        100% { transform: scale(1); box-shadow: 0 4px 14px rgba(0,0,0,.25), 0 0 0 18px rgba(232,164,0,0); }
      }
    }
  `;
  const host = document.createElement('div');
  const sh = host.attachShadow({ mode: 'open' });
  // Styles per textContent, das HTML ist rein statisch (kein innerHTML mit eingesetzten Werten)
  const uiStyle = document.createElement('style');
  uiStyle.textContent = UI_STYLE;
  sh.innerHTML = `
    <div class="tip" id="kn-tip" hidden><p>Hier übernimmst du deine gemerkten Kleinanzeigen auf nebenan.de.</p><button type="button">Verstanden</button></div>
    <button type="button" class="fab" aria-expanded="false" aria-controls="kn-panel"></button>
    <section class="panel" id="kn-panel" aria-labelledby="kn-h" hidden>
      <div class="head">
        <h2 id="kn-h">Kleinanzeigen → nebenan.de</h2>
        <button type="button" class="close" aria-label="Fenster schließen">×</button>
      </div>
      <button type="button" class="main"></button>
      <label class="opt"><input type="checkbox" class="auto"> Nach dem Abhaken automatisch die nächste übernehmen</label>
      <div class="status" role="status" aria-live="polite"></div>
      <button type="button" class="donebtn" hidden></button>
      <div class="report" hidden>
        <button type="button" class="link diag">Fehlerinfo kopieren</button>
        <a class="link" href="https://github.com/MoritzGlantz/kleinanzeigen-nebenan/issues" target="_blank" rel="noopener">Fehlerbericht schreiben (öffnet neuen Tab)</a>
      </div>
      <div class="lhead">
        <h3 id="kn-lh">Deine Anzeigen</h3>
        <button type="button" class="link clear">Alle entfernen</button>
      </div>
      <ul class="list" aria-labelledby="kn-lh"></ul>
    </section>`;
  sh.prepend(uiStyle);
  const $ = (s) => sh.querySelector(s);
  const mount = () => { if (!host.isConnected) document.documentElement.appendChild(host); };
  mount();
  new MutationObserver(mount).observe(document.documentElement, { childList: true });

  function showDone(ad) {
    const b = $('.donebtn');
    b.hidden = !ad;
    if (ad) {
      setLabel(b, 'Als veröffentlicht abhaken', '✓');
      b.setAttribute('aria-label', `„${ad.title}“ als veröffentlicht abhaken`);
      b.title = `Klicken, sobald „${ad.title}“ auf nebenan.de online ist`;
      b.onclick = () => markPosted(ad);
    }
  }
  // Symbol vor dem Text wird von Screenreadern nicht vorgelesen
  function setLabel(b, text, icon) {
    const i = document.createElement('span');
    i.setAttribute('aria-hidden', 'true');
    i.textContent = icon + ' ';
    b.replaceChildren(i, text);
  }
  function showPanel(show) {
    $('.panel').hidden = !show;
    $('.fab').setAttribute('aria-expanded', String(show));
  }
  const setStatus = (msg) => { $('.status').textContent = msg; hideTip(); showPanel(true); };
  $('.fab').onclick = () => { hideTip(); showPanel($('.panel').hidden); };
  // Beim ersten Mal (sobald es offene Anzeigen gibt): Sprechblase am Knopf
  let tipShown = false;
  async function maybeTip(open) {
    if (tipShown || !open || !$('.panel').hidden) return;
    const { hintsSeen = {} } = await chrome.storage.local.get('hintsSeen');
    if (hintsSeen.nebenan) return;
    tipShown = true;
    $('.tip').hidden = false;
    $('.fab').classList.add('attn');
    $('.fab').setAttribute('aria-describedby', 'kn-tip');
  }
  async function hideTip() {
    if ($('.tip').hidden) return;
    $('.tip').hidden = true;
    $('.fab').classList.remove('attn');
    $('.fab').removeAttribute('aria-describedby');
    const { hintsSeen = {} } = await chrome.storage.local.get('hintsSeen');
    chrome.storage.local.set({ hintsSeen: { ...hintsSeen, nebenan: true } });
  }
  $('.tip button').onclick = () => { hideTip(); $('.fab').focus(); };
  $('.close').onclick = () => { showPanel(false); $('.fab').focus(); };
  sh.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('.panel').hidden) { showPanel(false); $('.fab').focus(); }
  });
  let running = false;
  let openCount = 0;
  function setRunning(on) {
    running = on;
    setLabel($('.main'), on ? 'Abbrechen' : 'Nächste Anzeige übernehmen', on ? '■' : '▶');
    syncMain();
  }
  // Ohne offene Anzeigen gibt es nichts zu übernehmen: Hauptknopf und Option ausblenden.
  // Die Statusbox erklärt dann, warum – außer sie zeigt gerade eine Meldung zu einer Aktion.
  const INTRO = 'Ich fülle das Formular aus. Du prüfst, klickst auf „Erstellen“ und hakst die Anzeige danach hier ab.';
  let emptyMsg = '';
  function syncMain(total) {
    const nothing = !openCount && !running;
    if (nothing && document.activeElement === host && sh.activeElement === $('.main')) $('.fab').focus();
    $('.main').hidden = nothing;
    $('.opt').hidden = !openCount;
    if (total === undefined) return;
    const st = $('.status');
    const shown = st.textContent;
    const next = !nothing ? INTRO
      : total ? MSG_ALL_DONE : MSG_NONE;
    // Nur die eigenen Standardtexte ersetzen, keine Meldungen wie „2 Anzeigen entfernt.“
    if (!shown || shown === INTRO || shown === emptyMsg) st.textContent = next;
    emptyMsg = nothing ? next : '';
  }
  setRunning(false);
  $('.main').onclick = () => (running ? cancel() : prepareNext());
  $('.diag').onclick = () => diagnose();
  $('.auto').onchange = (e) => chrome.storage.local.set({ autoNext: e.target.checked });
  $('.clear').onclick = async () => {
    const n = (await getAds()).length;
    if (!n || !confirm(`Alle ${n} gemerkten Anzeigen aus der Liste entfernen?\nAuf kleinanzeigen.de und nebenan.de bleibt alles, wie es ist. Zum erneuten Übernehmen müsstest du sie auf kleinanzeigen.de wieder auswählen.`)) return;
    cancel(`${n === 1 ? '1 Anzeige' : `${n} Anzeigen`} entfernt.`);
    await chrome.storage.local.set({ ads: [] });
    $('.fab').focus();
  };
  getAuto().then((v) => { $('.auto').checked = v; });

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  async function render() {
    const ads = await getAds();
    const open = ads.filter((a) => !a.postedAt).length;
    openCount = open;
    syncMain(ads.length);
    setLabel($('.fab'), `Kleinanzeigen: ${open} offen`, '📋');
    maybeTip(open);
    const list = $('.list');
    list.replaceChildren();
    $('.lhead').hidden = !ads.length; // leere Liste: die Statusbox erklärt schon alles
    const btn = (text, label, onclick, cls = 's') => {
      const b = el('button', cls, text);
      b.type = 'button';
      b.title = label;
      if (label !== text) b.setAttribute('aria-label', label);
      b.onclick = onclick;
      return b;
    };
    for (const ad of ads) {
      const row = el('li', ad.postedAt ? 'row done' : 'row');
      if (ad.images[0]) {
        const img = el('img');
        img.alt = '';
        img.src = `data:${ad.images[0].type};base64,${ad.images[0].data}`;
        row.append(img);
      }
      const info = el('div', 'info');
      const state = ad.postedAt
        ? `✓ veröffentlicht ${new Date(ad.postedAt).toLocaleDateString('de-DE')}`
        : [ad.price ? `${ad.price} €` : ad.free ? 'zu verschenken' : '', ad.images.length === 1 ? '1 Bild' : `${ad.images.length} Bilder`].filter(Boolean).join(' · ');
      const t = el('div', 't', ad.title);
      t.title = ad.title;
      info.append(t, el('div', 'm', state));
      row.append(info);
      const btns = el('div', 'btns');
      if (!ad.postedAt) {
        btns.append(
          btn('Übernehmen', `„${ad.title}“ übernehmen`, () => prepare(ad), 's go'),
          btn('Abhaken', `„${ad.title}“ als veröffentlicht abhaken`, () => markPosted(ad)),
        );
      } else {
        btns.append(btn('Wieder öffnen', `„${ad.title}“ wieder öffnen`, () => patchAd(ad.url, { postedAt: undefined }), 'link'));
      }
      btns.append(btn('Entfernen', `„${ad.title}“ entfernen`, async () => {
        if (!confirm(`„${ad.title}" aus der Liste entfernen?\nZum erneuten Übernehmen müsstest du sie auf kleinanzeigen.de wieder merken.`)) return;
        await chrome.storage.local.set({ ads: (await getAds()).filter((a) => a.url !== ad.url) });
      }, 'link'));
      row.append(btns);
      list.append(row);
    }
  }
  chrome.storage.onChanged.addListener((c) => { if (c.ads) render(); });
  render();

  // Start auch über das Symbol in der Chrome-Leiste
  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg?.type === 'prepareNext') { prepareNext(); send({ ok: true }); }
  });
})();
