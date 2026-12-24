#!/usr/bin/env node
// Inventory sweep for exhaustive-frontend-qa.
//
// Visits same-origin links starting from a seed URL, screenshots every page,
// and records titles, headings, links, buttons, form fields, console errors,
// page errors, failed requests, and HTTP >= 400 responses.
//
// Inventory only: this script never clicks buttons, never submits forms, and
// never follows logout/sign-out/delete-style links. Interactive exploration
// is done separately by the agent with its own Playwright scripts.
//
// Usage (run from the frontend directory of the app under test, so that
// `playwright` resolves from that directory's package.json):
//   node /path/to/skill/scripts/inventory-sweep.mjs <seed-url> \
//     --out /tmp/frontend-qa-<timestamp>/inventory-mobile \
//     --viewport mobile [--storage-state /tmp/.../state.json] \
//     [--max-pages 150] [--timeout 60000]
//
// A navigation that fails or times out (common on a cold dev server that
// compiles on first request, or a page whose load event drags) is retried
// once after a short pause. A `domcontentloaded` timeout does not stop
// the underlying load in Chromium, so after both attempts the script
// waits for the DOM to settle and snapshots whatever actually rendered;
// the record keeps its attempt count, first error, and final loadError
// (empty when the settled page loaded). The screenshot falls back from
// full-page to viewport; `screenshot` is null (with `screenshotError`)
// when neither succeeded. Fully unreachable pages still record a normal
// load error with an error-page screenshot.
//
// Exits 0 when the sweep ran (even if pages errored — errors are data),
// 2 on usage/setup problems. Stdout prints only counts and the output path.

import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Resolve `playwright` from the caller's project (cwd), not from this
// script's directory, so Playwright stays pinned in the app under test.
let chromium;
try {
  const requireFromCwd = createRequire(path.join(process.cwd(), 'package.json'));
  ({ chromium } = requireFromCwd('playwright'));
} catch {
  console.error(
    'playwright not found from ' + process.cwd() +
    ' — install it in the app under test and run this script from that directory.'
  );
  process.exit(2);
}

const args = process.argv.slice(2);
const seed = args.find((a) => !a.startsWith('--') && /^https?:\/\//.test(a));
function flagValue(name) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : undefined;
}
const outDir = flagValue('--out') || '/tmp/frontend-qa-inventory';
const viewportName = flagValue('--viewport') || 'desktop';
const storageState = flagValue('--storage-state');
const maxPages = Number(flagValue('--max-pages') || 150);
const timeoutArg = Number(flagValue('--timeout') || 60000);
const gotoTimeoutMs = Number.isFinite(timeoutArg) && timeoutArg >= 1000 ? timeoutArg : 60000;

if (!seed) {
  console.error('usage: inventory-sweep.mjs <seed-url> [--out DIR] [--viewport desktop|mobile] [--storage-state FILE] [--max-pages N] [--timeout MS]');
  process.exit(2);
}

const viewports = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
};
const contextOptions = viewports[viewportName] || viewports.desktop;
if (storageState) contextOptions.storageState = storageState;

const shotDir = path.join(outDir, 'screenshots');
await mkdir(shotDir, { recursive: true });

const seedUrl = new URL(seed);
const origin = seedUrl.origin;
// Never auto-follow links that look like sign-out or destruction.
const skipPattern = /(log[-_]?out|sign[-_]?out|delete|destroy|unlink|disconnect)/i;

function normalize(href) {
  try {
    const u = new URL(href, seed);
    if (u.origin !== origin) return null;
    u.hash = '';
    return u.toString();
  } catch {
    return null;
  }
}

function slugFor(u, n) {
  const p = u.pathname.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'root';
  return `${String(n).padStart(3, '0')}-${p}-${viewportName}.png`;
}

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const context = await browser.newContext(contextOptions);
let page = await context.newPage();

let current = { consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [] };
function attachCollectors(p) {
  p.on('console', (msg) => {
    if (msg.type() === 'error') current.consoleErrors.push(msg.text().slice(0, 300));
  });
  p.on('pageerror', (err) => {
    current.pageErrors.push(String(err && err.message ? err.message : err).slice(0, 300));
  });
  p.on('requestfailed', (req) => {
    current.failedRequests.push(`${req.method()} ${req.url().slice(0, 200)}`);
  });
  p.on('response', (res) => {
    if (res.status() >= 400) {
      current.badResponses.push(`${res.status()} ${res.url().slice(0, 200)}`);
    }
  });
}
attachCollectors(page);

const queue = [normalize(seed)];
const seen = new Set(queue.filter(Boolean));
const pages = [];
let counter = 0;

async function snapshot() {
  return page.evaluate(() => {
    const text = (el, max = 120) =>
      (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max);
    const links = [...document.querySelectorAll('a[href]')].map((a) => ({
      text: text(a),
      href: a.href,
    }));
    const buttons = [...document.querySelectorAll('button, [role="button"]')].map((b) => ({
      text: text(b),
      type: b.getAttribute('type') || '',
      disabled: !!b.disabled,
    }));
    const fields = [...document.querySelectorAll('input, select, textarea')].map((f) => ({
      tag: f.tagName.toLowerCase(),
      type: f.getAttribute('type') || '',
      name: f.getAttribute('name') || '',
      placeholder: f.getAttribute('placeholder') || '',
      ariaLabel: f.getAttribute('aria-label') || '',
      disabled: !!f.disabled,
    }));
    const headings = [...document.querySelectorAll('h1, h2, h3')].map((h) => text(h, 160));
    const dialogs = document.querySelectorAll('[role="dialog"], dialog[open]').length;
    return { links, buttons, fields, headings, dialogs, title: document.title };
  });
}

async function attemptLoad(target) {
  await page.goto(target, { waitUntil: 'domcontentloaded', timeout: gotoTimeoutMs });
  await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
}

while (queue.length && pages.length < maxPages) {
  const url = queue.shift();
  if (!url) continue;
  counter += 1;
  current = { consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [] };

  if (page.isClosed()) {
    // A crashed page must not kill the rest of the sweep.
    page = await context.newPage();
    attachCollectors(page);
  }

  let loadError = '';
  let firstLoadError = '';
  let loadAttempts = 0;

  async function tryLoad() {
    loadAttempts += 1;
    try {
      await attemptLoad(url);
      loadError = '';
      return true;
    } catch (err) {
      const msg = String(err && err.message ? err.message : err).slice(0, 300);
      if (!firstLoadError) firstLoadError = msg;
      loadError = msg;
      return false;
    }
  }

  let loaded = await tryLoad();
  if (!loaded) {
    // Cold dev servers often time out on the first compile. Retry once
    // after a short pause; the record keeps both attempts' outcome.
    current = { consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [] };
    await page.waitForTimeout(2000).catch(() => {});
    loaded = await tryLoad();
  }
  if (!loaded) {
    // A domcontentloaded timeout usually means Chromium is still loading
    // (slow first compile, long-polling, held response): the navigation
    // stays committed to the real URL and finishes in the background.
    // Poll the DOM until it renders something, capped at the navigation
    // timeout (minimum 10s). A chrome-error page (connection refused,
    // DNS failure) or about:blank will never render, so skip the wait
    // and keep the load error.
    let currentUrl = '';
    try { currentUrl = page.url(); } catch { currentUrl = ''; }
    const hopeless = currentUrl.startsWith('chrome-error:') || currentUrl.startsWith('about:');
    if (!hopeless) {
      const deadline = Date.now() + Math.max(gotoTimeoutMs, 10000);
      while (Date.now() < deadline) {
        await page.waitForTimeout(500).catch(() => {});
        try {
          const u = page.url();
          if (u.startsWith('chrome-error:')) break;
          const probe = await snapshot();
          if (probe.title || probe.links.length || probe.buttons.length || probe.fields.length) {
            loaded = true;
            loadError = '';
            break;
          }
        } catch { break; }
      }
    }
  }

  const finalUrl = (() => { try { return page.url(); } catch { return url; } })();
  let data = { links: [], buttons: [], fields: [], headings: [], dialogs: 0, title: '' };
  try {
    data = await snapshot();
  } catch {
    loadError = loadError || 'snapshot failed (page may have navigated during capture)';
  }
  if (loaded && data.links.length === 0 && data.buttons.length === 0 && data.fields.length === 0) {
    // Slow hydration can leave a just-loaded SPA shell empty. Give it a
    // brief second chance before recording an empty page.
    await page.waitForTimeout(1500).catch(() => {});
    try {
      const again = await snapshot();
      if (again.links.length || again.buttons.length || again.fields.length) data = again;
    } catch { /* keep the first snapshot */ }
  }

  const slugSource = finalUrl.startsWith('about:') ? url : finalUrl;
  let slugUrl;
  try { slugUrl = new URL(slugSource); } catch { slugUrl = new URL(url); }
  const shotName = slugFor(slugUrl, counter);
  const shotPath = path.join(shotDir, shotName);
  let screenshotFile = null;
  let screenshotError = '';
  try {
    await page.screenshot({ path: shotPath, fullPage: true, timeout: 15000 });
    screenshotFile = shotName;
  } catch (fullPageErr) {
    try {
      await page.screenshot({ path: shotPath, timeout: 15000 });
      screenshotFile = shotName;
    } catch {
      screenshotError = String(fullPageErr && fullPageErr.message ? fullPageErr.message : fullPageErr).slice(0, 300);
    }
  }

  const record = {
    url,
    finalUrl,
    title: data.title,
    headings: data.headings,
    dialogsVisibleAtLoad: data.dialogs,
    links: data.links,
    buttons: data.buttons,
    fields: data.fields,
    consoleErrors: [...new Set(current.consoleErrors)],
    pageErrors: [...new Set(current.pageErrors)],
    failedRequests: [...new Set(current.failedRequests)],
    badResponses: [...new Set(current.badResponses)],
    loadError,
    loadAttempts,
    retried: loadAttempts > 1,
    ...(loadAttempts > 1 ? { firstLoadError } : {}),
    screenshot: screenshotFile,
    ...(screenshotFile ? {} : { screenshotError }),
  };
  pages.push(record);

  // Checkpoint after every page so an interrupted run keeps its data.
  await writeFile(path.join(outDir, 'inventory.json'), JSON.stringify(
    { seed, viewport: viewportName, generatedAt: new Date().toISOString(), pages }, null, 2
  ));

  for (const link of data.links) {
    if (skipPattern.test(link.href) || skipPattern.test(link.text)) continue;
    const next = normalize(link.href);
    if (next && !seen.has(next)) {
      seen.add(next);
      queue.push(next);
    }
  }
}

await browser.close();

const totals = {
  pages: pages.length,
  queuedNotVisited: queue.length,
  pagesWithLoadError: pages.filter((p) => p.loadError).length,
  pagesWithConsoleErrors: pages.filter((p) => p.consoleErrors.length).length,
  pagesWithBadResponses: pages.filter((p) => p.badResponses.length).length,
  buttons: pages.reduce((n, p) => n + p.buttons.length, 0),
  fields: pages.reduce((n, p) => n + p.fields.length, 0),
  retriedPages: pages.filter((p) => p.retried).length,
  screenshotsTaken: pages.filter((p) => p.screenshot).length,
  screenshotsMissing: pages.filter((p) => !p.screenshot).length,
};

const lines = [
  `# Inventory sweep (${viewportName})`,
  ``,
  `- Seed: ${seed}`,
  `- Pages visited: ${totals.pages} (queued but not visited: ${totals.queuedNotVisited})`,
  `- Pages with load errors: ${totals.pagesWithLoadError}`,
  `- Pages retried after a failed first load: ${totals.retriedPages}`,
  `- Screenshots taken: ${totals.screenshotsTaken} (missing: ${totals.screenshotsMissing})`,
  `- Pages with console errors: ${totals.pagesWithConsoleErrors}`,
  `- Pages with HTTP >= 400 responses: ${totals.pagesWithBadResponses}`,
  `- Buttons / fields recorded: ${totals.buttons} / ${totals.fields}`,
  ``,
  `| # | URL | Title | Buttons | Fields | Load error |`,
  `|---|---|---|---|---|---|`,
  ...pages.map((p, i) =>
    `| ${i + 1} | ${p.finalUrl} | ${(p.title || '').replace(/\|/g, '/')} | ${p.buttons.length} | ${p.fields.length} | ${p.loadError ? 'yes' : p.retried ? 'retried' : ''} |`
  ),
  ``,
  `Full control-level detail is in inventory.json (same directory).`,
];
await writeFile(path.join(outDir, 'summary.md'), lines.join('\n') + '\n');

console.log(JSON.stringify({ outDir, viewport: viewportName, ...totals }));
