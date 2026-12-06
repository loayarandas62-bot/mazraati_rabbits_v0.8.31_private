const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'www');
const files = ['index.html', 'styles.css', 'app.js', 'floot-migration.js', 'voice-bridge.js', 'sw.js', 'manifest.webmanifest'];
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
console.log(`Synced ${files.length} web assets, app icon, and the 50-rabbit demo fixture into www/`);
