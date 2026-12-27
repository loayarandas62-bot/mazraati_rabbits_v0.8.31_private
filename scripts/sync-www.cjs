const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'www');
// Remove stale fixtures and retired sync runtime files left by older builds from the packaged web directory.
fs.rmSync(path.join(target, 'test-data'), { recursive: true, force: true });
for (const retired of ['shared-sync.js', 'sync-ui-guard.js']) {
  fs.rmSync(path.join(target, retired), { force: true });
}
const files = ['index.html', 'styles.css', 'app.js', 'data-mode.js', 'real-herd-seed.js', 'floot-migration.js', 'voice-bridge.js', 'sw.js', 'manifest.webmanifest'];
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

// Keep only the Loay app icon; no demo fixtures are packaged.
for (const file of [
  'icons/loay-palestine-rabbit.svg',
]) syncFile(file);

const staleRealData = path.join(target, 'data', 'loay-real-herd-2026.json');
if (fs.existsSync(staleRealData)) {
  throw new Error('Stale real farm data must never be included in Android web assets.');
}

const html = fs.readFileSync(path.join(target, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(target, 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(target, 'sw.js'), 'utf8');
if (!html.includes('data-mode.js') || html.includes('shared-sync.js') || html.includes('sync-ui-guard.js') || html.includes('sharedSyncConnectBtn') || html.includes('dataModeToggleTop') || html.includes('demoHerdBtn') || html.includes('seedDemoBtn')) {
  throw new Error('Preview HTML must not expose sync or demo controls.');
}
if (!app.includes('const KEY=REAL_DATA_KEY;') || !app.includes('const IS_DEMO_MODE=false;') || app.includes('MazraatiSharedSync') || app.includes('switchFarmDataMode') || app.includes('dataModeToggleTop')) {
  throw new Error('Preview app must use its isolated registry and must not load cloud sync.');
}
if (fs.existsSync(path.join(target, 'shared-sync.js')) || fs.existsSync(path.join(target, 'sync-ui-guard.js'))) {
  throw new Error('Retired cloud-sync runtime files must not be packaged in the preview APK.');
}
if (sw.includes('herd-50-demo') || sw.includes('shared-sync.js') || !sw.includes('real-herd-seed.js')) {
  throw new Error('Preview cache must exclude demo data and cloud sync.');
}
console.log(`Verified and synchronized ${files.length} web assets, the Loay icon, isolated real-herd seed.`);
