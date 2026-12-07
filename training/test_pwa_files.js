/* Checks, without a browser, that the installable-app files are consistent: every file the service worker promises to save exists,
   the manifest has what Chrome needs to offer installation, and every icon it names is there.   Run:  node training/test_pwa_files.js */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'); let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); };
const g = {}; require('vm').runInNewContext(fs.readFileSync(path.join(root, 'js/precache.js'), 'utf8'), { self: g });
const missing = g.NS_PRECACHE.filter(f => f !== './' && !fs.existsSync(path.join(root, f)));
ok('every file in the offline list exists (one missing file would stop the whole app from being saved)', missing.length === 0, missing);
ok('the offline list holds the page, the styles, the model, the engine, the worker, the samples and the icons', ['index.html', 'css/styles.css', 'model/model.bin', 'model/model.json', 'js/engine.js', 'js/worker.js', 'js/scanguard.js', 'js/trust.js', 'samples/sample-glioma.jpg', 'icons/icon-512.png', 'manifest.json'].every(f => g.NS_PRECACHE.includes(f)));
ok('nothing under api/ and no training or documentation file is in the offline list', !g.NS_PRECACHE.some(f => /^(api|training|docs)\//.test(f)));
ok('the cache name carries the app version', g.NS_CACHE_VERSION === 'neuroscan-v' + /appVersion: '([\d.]+)'/.exec(fs.readFileSync(path.join(root, 'js/config.js'), 'utf8'))[1], g.NS_CACHE_VERSION);
const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
ok('manifest: name, short name and description', m.name === 'NeuroScan AI' && m.short_name === 'NeuroScan' && m.description === 'Privacy-first, explainable brain MRI analysis powered by AI.');
ok('manifest: standalone, start at /, scope /, any orientation, ivory colours', m.display === 'standalone' && m.start_url === '/' && m.scope === '/' && m.orientation === 'any' && m.background_color === '#F6F5F0' && m.theme_color === '#F6F5F0');
const size = f => { const b = fs.readFileSync(path.join(root, f)); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };
const png = m.icons.filter(i => i.type === 'image/png'), bad = png.filter(i => !fs.existsSync(path.join(root, i.src)) || size(i.src) !== i.sizes);
ok('manifest: every PNG icon exists and has the size it declares', bad.length === 0 && png.length === 4, bad);
ok('manifest: 192 and 512 px icons for "any" and for "maskable"', ['any', 'maskable'].every(p => ['192x192', '512x512'].every(s => png.some(i => i.purpose === p && i.sizes === s))));
ok('apple touch icon is 180 x 180 and the favicon exists', size('icons/apple-touch-icon.png') === '180x180' && fs.statSync(path.join(root, 'favicon.ico')).size > 500 && fs.existsSync(path.join(root, 'icons/icon.svg')));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
ok('the page links the manifest, the favicon and the apple touch icon', /<link rel="manifest" href="\/manifest\.json">/.test(html) && /rel="icon" href="icons\/icon\.svg"/.test(html) && /rel="apple-touch-icon" href="icons\/apple-touch-icon\.png"/.test(html));
const v = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')), hdr = s => (v.headers.find(h => h.source === s) || { headers: [] }).headers.reduce((o, h) => (o[h.key] = h.value, o), {});
ok('vercel.json: the service worker, the offline list and the manifest are never served stale', hdr('/sw.js')['Cache-Control'] === 'no-cache' && hdr('/js/precache.js')['Cache-Control'] === 'no-cache' && hdr('/manifest.json')['Cache-Control'] === 'no-cache' && /manifest\+json/.test(hdr('/manifest.json')['Content-Type']));
ok('vercel.json: page addresses still rewrite to index.html and the api folder is untouched', /team/.test(v.rewrites[0].source) && !JSON.stringify(v.rewrites).includes('api'));
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
ok('service worker: never answers or saves /api/ requests or anything that is not a GET', /pathname\.includes\('\/api\/'\)\) return;/.test(sw) && /req\.method !== 'GET'\) return;/.test(sw));
console.log(`\npwa files: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
