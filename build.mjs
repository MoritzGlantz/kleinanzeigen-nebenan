// Baut die ZIP-Dateien für den Chrome Web Store und Firefox Add-ons (AMO).
// Aufruf: node build.mjs   →   dist/chrome-<version>.zip und dist/firefox-<version>.zip
//
// Das manifest.json im Projekt funktioniert in beiden Browsern (zum Testen als entpackte Erweiterung).
// Für die Stores wird jeweils entfernt, was der andere Browser braucht, damit es keine Warnungen gibt.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const FILES = [
  'background.js', 'kleinanzeigen.js', 'nebenan.js', 'popup.html', 'popup.js', 'ui.css',
  'icons/icon-16.png', 'icons/icon-32.png', 'icons/icon-48.png', 'icons/icon-128.png',
];

const base = JSON.parse(readFileSync('manifest.json', 'utf8'));
const variants = {
  chrome: (m) => {
    delete m.browser_specific_settings;
    m.background = { service_worker: m.background.service_worker };
    return m;
  },
  firefox: (m) => {
    m.background = { scripts: m.background.scripts };
    return m;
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
