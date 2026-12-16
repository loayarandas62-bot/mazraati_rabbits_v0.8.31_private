const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'www');
const files = ['index.html', 'styles.css', 'app.js', 'shared-sync.js', 'floot-migration.js', 'voice-bridge.js', 'sw.js', 'manifest.webmanifest'];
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

// Keep only the reviewed app icons in Android.
for (const file of ['icons/loay-palestine-rabbit.svg', 'icons/mohammed-rabbit.svg']) syncFile(file);

for (const stalePath of ['real-herd-seed.js', 'data', 'test-data', 'data-mode.js']) {
  fs.rmSync(path.join(target, stalePath), { recursive: true, force: true });
}

const html = fs.readFileSync(path.join(target, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(target, 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(target, 'sw.js'), 'utf8');
if (html.includes('data-mode.js') || html.includes('dataModeToggleTop')) {
  throw new Error('Demo data controls must not be packaged in the real-only app.');
}
if (app.includes('DEMO_DATA_KEY') || app.includes('switchFarmDataMode')) {
  throw new Error('Demo dataset logic must not be packaged in the real-only app.');
}
if (sw.includes('test-data/herd-50-demo.json') || sw.includes('data-mode.js') || sw.includes('real-herd-seed.js')) {
  throw new Error('Offline Android cache must not include bundled datasets or demo resources.');
}
for (const stalePath of ['real-herd-seed.js', 'data', 'test-data', 'data-mode.js']) {
  if (fs.existsSync(path.join(target, stalePath))) throw new Error(`Stale bundled dataset remains: ${stalePath}`);
}
console.log(`Verified and synchronized ${files.length} Android web assets without bundled farm datasets.`);
