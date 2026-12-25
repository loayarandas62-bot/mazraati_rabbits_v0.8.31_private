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

// Keep both separately branded rabbit icons and the read-only demo comparison fixture.
for (const file of [
  'icons/loay-palestine-rabbit.svg',
  'icons/mohammed-rabbit.svg',
  'test-data/herd-50-demo.json',
]) syncFile(file);

const staleRealData = path.join(target, 'data', 'loay-real-herd-2026.json');
if (fs.existsSync(staleRealData)) {
  throw new Error('Stale real farm data must never be included in Android web assets.');
}

const html = fs.readFileSync(path.join(target, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(target, 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(target, 'sw.js'), 'utf8');
if (!html.includes('sync-ui-guard.js') || !sw.includes('sync-ui-guard.js') || !html.includes('data-mode.js') || html.includes('dataModeToggleTop') || html.includes('demoHerdBtn') || html.includes('seedDemoBtn')) {
  throw new Error('Android HTML and offline cache must load the sync and data safety helpers without exposing demo controls.');
}
if (!html.includes('icons/mohammed-rabbit.svg') || !sw.includes('icons/mohammed-rabbit.svg')) {
  throw new Error('Mohammad app icon must be referenced by HTML and the offline cache.');
}
if (!app.includes('const KEY=REAL_DATA_KEY;') || !app.includes('const IS_DEMO_MODE=false;') || app.includes('switchFarmDataMode') || app.includes('dataModeToggleTop')) {
  throw new Error('Android app must be pinned to the real registry with no demo switching code.');
}
if (!sw.includes('test-data/herd-50-demo.json') || !sw.includes('real-herd-seed.js')) {
  throw new Error('Offline Android cache must contain the empty real registry initializer and isolated demo data.');
}
const demo = JSON.parse(fs.readFileSync(path.join(target, 'test-data/herd-50-demo.json'), 'utf8'));
if (demo.rabbits?.length !== 50 || demo.matings?.length !== 11 || demo.litters?.length !== 6) {
  throw new Error('The demo fixture does not match the approved 50-rabbit test dataset.');
}
console.log(`Verified and synchronized ${files.length} web assets, both branded rabbit icons, read-only comparison fixture, and guarded real-herd seed.`);
