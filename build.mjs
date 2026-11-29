// Baut die ZIP-Dateien für den Chrome Web Store und Firefox Add-ons (AMO).
// Aufruf: node build.mjs   →   dist/chrome-<version>.zip und dist/firefox-<version>.zip
//                              (entpackt daneben in dist/chrome/ und dist/firefox/)
//
// manifest.json im Projekt ist die Chrome-Fassung (direkt als entpackte Erweiterung ladbar).
// Für Firefox ergänzt dieses Skript, was nur Firefox kennt – Chrome meldet sonst Fehler.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const FILES = [
  'background.js', 'kleinanzeigen.js', 'nebenan.js', 'popup.html', 'popup.js', 'ui.css',
  'icons/icon-16.png', 'icons/icon-32.png', 'icons/icon-48.png', 'icons/icon-128.png',
];

const FIREFOX = {
  gecko: {
    id: 'kleinanzeigen-nebenan@moritzglantz.github.io', // nach der ersten Veröffentlichung nicht mehr ändern
    strict_min_version: '140.0',
    data_collection_permissions: { required: ['none'] },
  },
  // Firefox für Android kennt data_collection_permissions erst ab Version 142
  gecko_android: { strict_min_version: '142.0' },
};

const base = JSON.parse(readFileSync('manifest.json', 'utf8'));
const variants = {
  chrome: (m) => m,
  firefox: (m) => {
    // Firefox kennt keinen Service Worker für Erweiterungen, sondern Hintergrundskripte
    m.background = { scripts: [m.background.service_worker] };
    // Nach „icons" einsortieren, damit das Manifest übersichtlich bleibt
    const out = {};
    for (const [k, v] of Object.entries(m)) {
      out[k] = v;
      if (k === 'icons') out.browser_specific_settings = FIREFOX;
    }
    return out;
  },
};

rmSync('dist', { recursive: true, force: true });
for (const [name, adapt] of Object.entries(variants)) {
  const dir = join('dist', name);
  mkdirSync(join(dir, 'icons'), { recursive: true });
  for (const f of FILES) cpSync(f, join(dir, f));
  const manifest = adapt(structuredClone(base));
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  const zip = `${name}-${base.version}.zip`;
  execFileSync('zip', ['-q', '-r', '-X', join('..', zip), '.'], { cwd: dir });
  console.log(`dist/${zip}`);
}
