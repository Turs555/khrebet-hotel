import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

function parseArgs(argv) {
  const args = {
    appDir: process.cwd(),
    canonical: '',
    expectedImgs: 1,
    requireFetchpriority: false,
    allowInlineCss: false,
    maxRawHtmlKb: 60,
    noIndexRequired: true,
    swName: 'sw.js',
  };

  for (const raw of argv) {
    if (raw.startsWith('--app=')) {
      args.appDir = path.resolve(raw.slice('--app='.length));
    } else if (raw.startsWith('--canonical=')) {
      args.canonical = raw.slice('--canonical='.length).trim();
    } else if (raw.startsWith('--expected-imgs=')) {
      args.expectedImgs = Number.parseInt(raw.slice('--expected-imgs='.length), 10) || 0;
    } else if (raw.startsWith('--require-fetchpriority=')) {
      args.requireFetchpriority = raw.slice('--require-fetchpriority='.length).toLowerCase() === 'true';
    } else if (raw.startsWith('--max-html-kb=')) {
      args.maxRawHtmlKb = Number.parseFloat(raw.slice('--max-html-kb='.length)) || 60;
    } else if (raw === '--skip-noindex') {
      args.noIndexRequired = false;
    } else if (!raw.startsWith('--')) {
      args.appDir = path.resolve(raw);
    }
  }
  return args;
}

function collectFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.toLowerCase().endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function countMatches(text, regex) {
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

function formatKb(bytes) {
  return (bytes / 1024).toFixed(2);
}

function gzipSize(content) {
  return zlib.gzipSync(Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8'), { level: 9 }).length;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const distDir = path.join(opts.appDir, 'dist');
  const distSsrDir = path.join(opts.appDir, 'dist-ssr');
  const indexPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(indexPath)) {
    throw new Error(`Missing built HTML: ${indexPath}`);
  }

  const ssrCandidates = [
    path.join(distSsrDir, 'entry-server.js'),
    path.join(distSsrDir, 'entry-server.mjs'),
    path.join(distSsrDir, 'index.js'),
  ];
  const ssrEntry = ssrCandidates.find((p) => fs.existsSync(p));
  if (!ssrEntry) {
    throw new Error(`Missing SSR entry in ${distSsrDir}. Expected entry-server.js`);
  }

  const ssrMod = await import(pathToFileURL(ssrEntry).href);
  const renderFn = ssrMod.renderApp ?? ssrMod.render ?? ssrMod.default;
  if (typeof renderFn !== 'function') {
    throw new Error(`SSR entry ${ssrEntry} must export renderApp()`);
  }

  const rendered = await renderFn();
  const appHtml = typeof rendered === 'string' ? rendered : rendered?.html ?? '';
  if (!appHtml || !appHtml.trim()) {
    throw new Error('renderApp() returned empty HTML');
  }

  let html = fs.readFileSync(indexPath, 'utf8');
  if (html.includes('<!--app-html-->')) {
    html = html.replace('<!--app-html-->', appHtml);
  } else if (/<div\s+id=["']root["']\s*>\s*<\/div>/i.test(html)) {
    html = html.replace(/<div\s+id=["']root["']\s*>\s*<\/div>/i, `<div id="root">${appHtml}</div>`);
  } else {
    throw new Error('Could not find <!--app-html--> or empty <div id="root"></div> in dist/index.html');
  }

  if (opts.canonical && !/rel=["']canonical["']/i.test(html)) {
    html = html.replace('</head>', `  <link rel="canonical" href="${opts.canonical}" />\n  </head>`);
  }

  fs.writeFileSync(indexPath, html, 'utf8');

  if (fs.existsSync(distSsrDir)) {
    fs.rmSync(distSsrDir, { recursive: true, force: true });
  }

  const assetFiles = collectFiles(distDir, ['.html', '.css', '.js', '.mjs']);
  const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));
  const jsFiles = assetFiles.filter((f) => f.endsWith('.js') || f.endsWith('.mjs')).filter((f) => path.basename(f) !== opts.swName);

  const entryScriptMatch = html.match(/<script[^>]+src=["'](?:\.\/)?assets\/([^"']+\.js)["']/i);
  const entryScriptName = entryScriptMatch ? entryScriptMatch[1] : path.basename(jsFiles[0] ?? 'app');
  const hashMatch = entryScriptName.match(/[-.]([a-zA-Z0-9_-]{6,12})\.js$/);
  const cacheVersion = hashMatch ? hashMatch[1] : Date.now().toString(36);

  const relAssets = ['./', './index.html'];
  for (const f of [...cssFiles, ...jsFiles]) {
    const rel = './' + path.relative(distDir, f).replace(/\\/g, '/');
    relAssets.push(rel);
  }
  const swCode = `const CACHE_NAME = 'khrebet-hotel-${cacheVersion}';
const CORE_ASSETS = ${JSON.stringify(Array.from(new Set(relAssets)), null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k.startsWith('khrebet-hotel-')).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && (url.pathname.includes('/assets/') || url.pathname.includes('/fonts/') || url.pathname.includes('/images/'))) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
`;
  fs.writeFileSync(path.join(distDir, opts.swName), swCode, 'utf8');

  const externalStylesheetMatches = [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi)];
  const cssExternalized = externalStylesheetMatches.some((m) => /^\.?\/?assets\/.+\.css$/i.test(m[1]));

  const inlineStyleMatches = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)];
  const maxInlineStyleBytes = inlineStyleMatches.reduce((max, m) => Math.max(max, Buffer.byteLength(m[1], 'utf8')), 0);

  const missingCssUrls = [];
  for (const cssFile of cssFiles) {
    const cssText = fs.readFileSync(cssFile, 'utf8');
    const urlMatches = [...cssText.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)];
    for (const m of urlMatches) {
      const ref = m[1].trim();
      if (!ref || ref.startsWith('data:') || ref.startsWith('#') || /^https?:\/\//i.test(ref)) continue;
      const cleanRef = ref.split('?')[0].split('#')[0];
      const resolved = path.resolve(path.dirname(cssFile), cleanRef);
      if (!fs.existsSync(resolved)) {
        missingCssUrls.push(`${path.relative(distDir, cssFile)} -> ${ref}`);
      }
    }
  }

  const combinedText = assetFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

  const gfontHits = countMatches(combinedText, /fonts\.googleapis\.com|fonts\.gstatic\.com/gi);
  const externalReqHits = countMatches(
    combinedText,
    /fonts\.googleapis|fonts\.gstatic|telegram\.org\/js|tildacdn|mapbox|googleapis\.com|cdn\.jsdelivr|unpkg\.com/gi
  );
  const introHits = countMatches(combinedText, /StoneApertureIntro|curtain-frame|signature-flourish/g);
  const privateClientLeakHits = countMatches(
    combinedText,
    /bella-tour|белла\s+тур|вовнушк|зара(?![а-яё])|zara_tury|башня\s+согласия|tildacdn|зязиков/gi
  );

  const canonicalMatch =
    html.match(/<link\s+[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i) ??
    html.match(/<link\s+[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i);
  const canonicalHref = canonicalMatch ? canonicalMatch[1] : '';
  const canonicalOk = opts.canonical
    ? canonicalHref === opts.canonical
    : /^https:\/\/turs555\.github\.io\/khrebet-hotel\//i.test(canonicalHref);

  const noindexOk =
    !opts.noIndexRequired ||
    /<meta\s+[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex\s*,\s*nofollow[^"']*["'][^>]*>/i.test(html) ||
    /<meta\s+[^>]*content=["'][^"']*noindex\s*,\s*nofollow[^"']*["'][^>]*name=["']robots["'][^>]*>/i.test(html);

  const ssrImgs = countMatches(appHtml, /<img\b/gi);
  const fetchpriorityOk = !opts.requireFetchpriority || /fetchpriority=["']high["']/i.test(appHtml);

  const htmlBytes = Buffer.byteLength(html, 'utf8');
  const htmlGzBytes = gzipSize(html);
  const cssBytes = cssFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0);
  const cssGzBytes = cssFiles.reduce((sum, f) => sum + gzipSize(fs.readFileSync(f)), 0);
  const jsBytes = jsFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0);
  const jsGzBytes = jsFiles.reduce((sum, f) => sum + gzipSize(fs.readFileSync(f)), 0);
  const rawHtmlKb = htmlBytes / 1024;

  console.log(`\n[prerender] ${path.basename(opts.appDir)}`);
  console.log(`  HTML: ${formatKb(htmlBytes)} KB (${formatKb(htmlGzBytes)} KB gz)`);
  console.log(`  CSS : ${formatKb(cssBytes)} KB (${formatKb(cssGzBytes)} KB gz) across ${cssFiles.length} file(s)`);
  console.log(`  JS  : ${formatKb(jsBytes)} KB (${formatKb(jsGzBytes)} KB gz) across ${jsFiles.length} file(s)`);
  console.log(`  SW  : dist/${opts.swName} (version ${cacheVersion}, ${relAssets.length} core asset(s))`);
  console.log(`  GATES:`);
  console.log(`    GFONT_HITS=${gfontHits}`);
  console.log(`    EXTERNAL_REQ_HITS=${externalReqHits}`);
  console.log(`    INTRO_HITS=${introHits}`);
  console.log(`    PRIVATE_CLIENT_LEAK_HITS=${privateClientLeakHits}`);
  console.log(`    CANONICAL=${canonicalOk} (${canonicalHref || 'MISSING'})`);
  console.log(`    NOINDEX=${noindexOk}`);
  console.log(`    CSS_EXTERNALIZED=${cssExternalized} (maxInlineStyle=${maxInlineStyleBytes} B)`);
  console.log(`    MISSING_CSS_URLS=${missingCssUrls.length}`);
  console.log(`    SSR_IMGS=${ssrImgs} (expected >= ${opts.expectedImgs})`);
  console.log(`    FETCHPRIORITY=${fetchpriorityOk} (required=${opts.requireFetchpriority})`);
  console.log(`    RAW_HTML_KB=${rawHtmlKb.toFixed(2)} (< ${opts.maxRawHtmlKb})`);

  const failures = [];
  if (gfontHits > 0) failures.push(`GFONT_HITS=${gfontHits}`);
  if (externalReqHits > 0) failures.push(`EXTERNAL_REQ_HITS=${externalReqHits}`);
  if (introHits > 0) failures.push(`INTRO_HITS=${introHits}`);
  if (privateClientLeakHits > 0) failures.push(`PRIVATE_CLIENT_LEAK_HITS=${privateClientLeakHits}`);
  if (!canonicalOk) failures.push(`CANONICAL mismatch (${canonicalHref || 'MISSING'})`);
  if (!noindexOk) failures.push('NOINDEX missing');
  if (!cssExternalized) failures.push('CSS_EXTERNALIZED=false (expected <link rel="stylesheet" href="./assets/*.css">)');
  if (maxInlineStyleBytes > 8192) failures.push(`Inline <style> too large (${maxInlineStyleBytes} B > 8192 B)`);
  if (missingCssUrls.length > 0) failures.push(`MISSING_CSS_URLS: ${missingCssUrls.join(', ')}`);
  if (ssrImgs < opts.expectedImgs) failures.push(`SSR_IMGS=${ssrImgs} < ${opts.expectedImgs}`);
  if (!fetchpriorityOk) failures.push('FETCHPRIORITY=high missing on LCP image');
  if (rawHtmlKb >= opts.maxRawHtmlKb) failures.push(`RAW_HTML_KB=${rawHtmlKb.toFixed(2)} >= ${opts.maxRawHtmlKb}`);

  if (failures.length > 0) {
    console.error(`\n[prerender] FAILED (${failures.length}):\n  - ${failures.join('\n  - ')}`);
    process.exit(1);
  }
  console.log(`[prerender] PASS\n`);
}

main().catch((err) => {
  console.error('[prerender] ERROR:', err);
  process.exit(1);
});
