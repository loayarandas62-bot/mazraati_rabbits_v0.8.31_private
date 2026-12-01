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
const demoSource = path.join(root, 'test-data', 'herd-50-demo.json');
const demoTarget = path.join(target, 'test-data');
fs.mkdirSync(demoTarget, { recursive: true });
fs.copyFileSync(demoSource, path.join(demoTarget, 'herd-50-demo.json'));
console.log(`Synced ${files.length} web assets and the 50-rabbit demo fixture into www/`);
