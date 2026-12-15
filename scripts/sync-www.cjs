const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'www');
const files = ['index.html', 'styles.css', 'app.js', 'shared-sync.js', 'data-mode.js', 'real-herd-seed.js', 'floot-migration.js', 'voice-bridge.js', 'sw.js', 'manifest.webmanifest'];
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

// Keep the reviewed Loay icon and the isolated demo fixture in Android.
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
if (!html.includes('data-mode.js') || html.includes('dataModeToggleTop')) {
  throw new Error('Android HTML must retain read-only contamination checks without exposing a demo switch.');
}
if (!app.includes("const KEY=REAL_DATA_KEY") || app.includes('switchFarmDataMode') || app.includes('DEMO_DATA_KEY')) {
  throw new Error('Android app must use only the real farm registry and expose no demo switch.');
}
if (!sw.includes('test-data/herd-50-demo.json') || !sw.includes('real-herd-seed.js')) {
  throw new Error('Offline Android cache must retain read-only demo-contamination detection and the protected real-herd seed.');
}
const demo = JSON.parse(fs.readFileSync(path.join(target, 'test-data/herd-50-demo.json'), 'utf8'));
if (demo.rabbits?.length !== 50 || demo.matings?.length !== 11 || demo.litters?.length !== 6) {
  throw new Error('The read-only contamination comparison fixture is incomplete.');
}
console.log(`Verified and synchronized ${files.length} web assets, Mohammad icon, read-only contamination checks, and protected real-herd seed.`);
