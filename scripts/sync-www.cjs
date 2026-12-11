const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'www');
const files = ['index.html', 'styles.css', 'app.js', 'shared-sync.js', 'data-mode.js', 'floot-migration.js', 'voice-bridge.js', 'sw.js', 'manifest.webmanifest'];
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

// Keep the exact reviewed Loay icon and both independent data fixtures in Android.
for (const file of [
  'icons/loay-palestine-rabbit.svg',
  'test-data/herd-50-demo.json',
  'data/loay-real-herd-2026.json'
]) syncFile(file);

const html = fs.readFileSync(path.join(target, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(target, 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(target, 'sw.js'), 'utf8');
if (!html.includes('data-mode.js') || !html.includes('id="demoHerdBtn"')) {
  throw new Error('Android HTML is missing the separate demo-data controls.');
}
if (!app.includes('DATA_MODE.setMode') || !app.includes('DEMO_DATA_KEY')) {
  throw new Error('Android app bundle is missing the isolated real/demo data-mode logic.');
}
if (!sw.includes('test-data/herd-50-demo.json') || !sw.includes('data/loay-real-herd-2026.json')) {
  throw new Error('Offline Android cache is missing one of the separate data fixtures.');
}
const demo = JSON.parse(fs.readFileSync(path.join(target, 'test-data/herd-50-demo.json'), 'utf8'));
const real = JSON.parse(fs.readFileSync(path.join(target, 'data/loay-real-herd-2026.json'), 'utf8'));
if (demo.rabbits?.length !== 50 || demo.matings?.length !== 11 || demo.litters?.length !== 6) {
  throw new Error('The demo fixture does not match the approved 50-rabbit test dataset.');
}
if (real.rabbits?.length !== 28 || real.matings?.length !== 9 || real.litters?.length !== 7) {
  throw new Error('The real-herd fixture does not match the approved reference dataset.');
}
console.log(`Verified and synchronized ${files.length} web assets, the Loay icon, and isolated demo/real-herd fixtures into www/.`);
