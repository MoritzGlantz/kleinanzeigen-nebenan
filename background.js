// Lädt die Bilder einer Anzeige herunter und speichert die Anzeige lokal im Browser.
// Nichts verlässt deinen Rechner – gespeichert wird nur in chrome.storage.local.

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'saveAd') {
    saveAd(msg.ad)
      .then((r) => sendResponse({ ok: true, ...r }))
      .catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true; // asynchrone Antwort
  }
});

function extFor(type) {
  if (type.includes('png')) return 'png';
  if (type.includes('webp')) return 'webp';
  return 'jpg';
}

async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} für ${url}`);
  const type = (res.headers.get('content-type') || 'image/jpeg').split(';')[0];
  const bytes = new Uint8Array(await res.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return { type, data: btoa(bin) };
}

async function saveAd(ad) {
  const images = [];
  for (const [i, url] of (ad.imageUrls || []).entries()) {
    try {
      const img = await download(url);
      images.push({ ...img, name: `bild-${i + 1}.${extFor(img.type)}` });
    } catch (e) {
      console.warn('Bild übersprungen:', e);
    }
  }
  const { ads = [] } = await chrome.storage.local.get('ads');
  const prev = ads.find((a) => a.url === ad.url);
  const others = ads.filter((a) => a.url !== ad.url);
  // Status „veröffentlicht" bleibt beim erneuten Merken erhalten
  others.unshift({ ...ad, images, savedAt: Date.now(), postedAt: prev?.postedAt, filledAt: prev?.filledAt });
  await chrome.storage.local.set({ ads: others });
  return { count: others.length, images: images.length, wanted: (ad.imageUrls || []).length, updated: !!prev };
}
