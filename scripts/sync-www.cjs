const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'www');
const files = ['index.html', 'styles.css', 'app.js', 'shared-sync.js', 'data-mode.js', 'floot-migration.js', 'voice-bridge.js', 'sw.js', 'manifest.webmanifest'];
fs.mkdirSync(target, { recursive: true });
for (const file of files) {
  const source = path.join(root, file);
  if (!fs.existsSync(source)) throw new Error(`Required web asset is missing: ${file}`);
  fs.copyFileSync(source, path.join(target, file));
}
const iconSource = path.join(root, 'icons', 'loay-palestine-rabbit.svg');
const iconTarget = path.join(target, 'icons');
fs.mkdirSync(iconTarget, { recursive: true });
if (!fs.existsSync(iconSource)) throw new Error('Required app icon is missing: icons/loay-palestine-rabbit.svg');
fs.copyFileSync(iconSource, path.join(iconTarget, 'loay-palestine-rabbit.svg'));

const demoSource = path.join(root, 'test-data', 'herd-50-demo.json');
const demoTarget = path.join(target, 'test-data');
fs.mkdirSync(demoTarget, { recursive: true });
fs.copyFileSync(demoSource, path.join(demoTarget, 'herd-50-demo.json'));

// Keep the user's reviewed real-herd import available in the Android web bundle.
const herdSource = path.join(root, 'data', 'loay-real-herd-2026.json');
const herdTarget = path.join(target, 'data');
fs.mkdirSync(herdTarget, { recursive: true });
if (!fs.existsSync(herdSource)) throw new Error('Required real-herd data is missing: data/loay-real-herd-2026.json');
fs.copyFileSync(herdSource, path.join(herdTarget, 'loay-real-herd-2026.json'));
console.log(`Synced ${files.length} web assets, app icon, and both demo and real-herd fixtures into www/`);
