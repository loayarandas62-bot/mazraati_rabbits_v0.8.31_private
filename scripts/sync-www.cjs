const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'www');
const files = ['index.html', 'styles.css', 'app.js', 'shared-sync.js', 'sync-ui-guard.js', 'data-mode.js', 'real-herd-seed.js', 'floot-migration.js', 'voice-bridge.js', 'sw.js', 'manifest.webmanifest'];
fs.mkdirSync(target, { recursive: true });
function syncFile(relativePath) {
  const source = path.join(root, relativePath);
  const destination = path.join(target, relativePath);
  if (!fs.existsSync(source)) throw new Error(`Required web asset is missing: ${relativePath}`);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
  if (!fs.readFileSync(source).equals(fs.readFileSync(destination))) {
    throw new Error(`Android web asset differs after sync: ${relativePath}`);
  }
}
for (const file of files) syncFile(file);

// Keep only the reviewed Loay icon; no sample herd is packaged in the app.
syncFile('icons/loay-palestine-rabbit.svg');

const staleRealData = path.join(target, 'data', 'loay-real-herd-2026.json');
if (fs.existsSync(staleRealData)) {
  throw new Error('Stale real farm data must never be included in Android web assets.');
}

const html = fs.readFileSync(path.join(target, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(target, 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(target, 'sw.js'), 'utf8');
if (!html.includes('sync-ui-guard.js') || !html.includes('data-mode.js') || html.includes('dataModeToggleTop') || html.includes('demoHerdBtn') || html.includes('seedDemoBtn')) {
  throw new Error('Android HTML must load the data safety helper without exposing demo controls.');
}
if (!app.includes('const KEY=REAL_DATA_KEY;') || !app.includes('const IS_DEMO_MODE=false;') || app.includes('switchFarmDataMode') || app.includes('switchFarmDataMode') || app.includes('dataModeToggleTop')) {
  throw new Error('Android app must be pinned to the real registry with no demo switching code.');
}
if (!sw.includes('real-herd-seed.js')) {
  throw new Error('Offline Android cache must contain the real registry initializer.');
}
console.log(`Verified and synchronized ${files.length} web assets, the Loay icon, and guarded real-herd seed.`);
