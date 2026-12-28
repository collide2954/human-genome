import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { start } from '../../scripts/serve.mjs';

const SIZES = [{ width: 1280, height: 900 }, { width: 390, height: 844 }];
const OUTSIDE = /^https?:\/\/(?!127\.0\.0\.1)/;

let server;
let browser;
let base;

before(async () => {
  server = await start();
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

const ready = (page) => page.waitForSelector('html[data-drawn]', { state: 'attached' });

const visit = async ({ size = SIZES[0], search = '', scheme = 'light' } = {}) => {
  const context = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await context.newPage();
  await context.route(OUTSIDE, (route) => route.abort());
  await page.goto(`${base}${search}`);
  await ready(page);
  return { page, context };
};

const held = async (size, search = '') => {
  const context = await browser.newContext({ viewport: size });
  const page = await context.newPage();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await context.route(OUTSIDE, (route) => route.abort());
  await context.route('**/snapshot.js', async (route) => {
    await gate;
    await route.continue();
  });
  await page.addInitScript(() => {
    window.shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.shift += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(`${base}${search}`, { waitUntil: 'commit' });
  await page.waitForSelector('#skeleton', { state: 'visible' });
  return { page, context, release };
};

const places = (page) => page.$$eval('.masthead, .wordmark, .dateline, .filter, .jump, .standfirst, .ticker div', (nodes) => nodes.map((n) => {
  const { x, y, width, height } = n.getBoundingClientRect();
  return [n.className, x, y, width, height].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(' ');
}));

test('no row, list item or panel has a border on its left side', async () => {
  const { page, context } = await visit();
  const found = await page.$$eval('main li, main tr, main td, main dl > div, main .panel, main .note, main blockquote', (nodes) => nodes
    .filter((n) => parseFloat(getComputedStyle(n).borderLeftWidth) > 0)
    .map((n) => `${n.tagName} ${n.className}`));
  assert.deepEqual(found, []);
  await context.close();
});

test('the page has no modal windows, badges, uppercase labels or sign-only buttons', async () => {
  const { page, context } = await visit();
  const found = await page.evaluate(() => ({
    modals: document.querySelectorAll('dialog, [aria-modal="true"]').length,
    badges: document.querySelectorAll('.badge, .chip-count, .pill, .status-dot').length,
    uppercase: [...document.querySelectorAll('body *')].filter((n) => getComputedStyle(n).textTransform === 'uppercase').length,
    signs: [...document.querySelectorAll('button')].filter((b) => !/[\p{L}\d]/u.test(b.textContent)).map((b) => b.outerHTML),
  }));
  assert.deepEqual(found, { modals: 0, badges: 0, uppercase: 0, signs: [] });
  await context.close();
});

for (const size of SIZES) {
  test(`nothing moves when the data arrives at ${size.width} px`, async () => {
    const { page, context, release } = await held(size);
    const early = await places(page);
    release();
    await ready(page);
    await page.waitForTimeout(400);
    assert.deepEqual(await places(page), early);
    assert.equal(await page.evaluate(() => window.shift), 0);
    await context.close();
  });
}

test('one skeleton stands in for every view and leaves with the data', async () => {
  const views = [];
  for (const search of ['', '?lens=clinic']) {
    const { page, context, release } = await held(SIZES[0], search);
    assert.equal(await page.locator('.skeleton').count(), 1);
    assert.equal(await page.locator('main > section.story:visible').count(), 0);
    views.push(await page.$$eval('#skeleton i', (bars) => bars.map((b) => Object.values(b.getBoundingClientRect().toJSON()).map(Math.round).join(' '))));
    release();
    await ready(page);
    assert.equal(await page.isVisible('#skeleton'), false);
    await context.close();
  }
  assert.deepEqual(views[0], views[1]);
});

test('a failed load says so and offers a reload', async () => {
  const context = await browser.newContext({ viewport: SIZES[0] });
  const page = await context.newPage();
  await context.route(OUTSIDE, (route) => route.abort());
  await context.route('**/snapshot.js', (route) => route.abort());
  await page.goto(base);
  await page.waitForSelector('.failed button');
  assert.match(await page.locator('.failed:visible').textContent(), /did not load/);
  assert.equal(await page.isVisible('#skeleton'), false);
  await context.close();
});

test('the complete row follows its link', async () => {
  const { page, context } = await visit();
  const misses = await page.evaluate(() => {
    const bad = [];
    for (const link of document.querySelectorAll('main .rowlink')) {
      const row = link.closest('.row');
      if (!row) {
        bad.push(`no row: ${link.textContent}`);
        continue;
      }
      row.scrollIntoView({ block: 'center' });
      const box = row.getBoundingClientRect();
      if (!box.width) continue;
      const frame = row.closest('.scroll')?.getBoundingClientRect() ?? { left: 0, right: innerWidth };
      const right = Math.min(box.right, frame.right);
      const left = Math.max(box.left, frame.left);
      const hits = [left + 2, right - 2].map((x) => document.elementFromPoint(x, box.top + (box.height / 2)));
      if (!hits.every((hit) => hit === link || link.contains(hit) || hit?.closest('.row') === row && hit.closest('a, button'))) bad.push(link.textContent);
    }
    return { bad, rows: document.querySelectorAll('main .rowlink').length };
  });
  assert.ok(misses.rows > 20, `${misses.rows}`);
  assert.deepEqual(misses.bad, []);
  await context.close();
});

const openTables = async (page) => {
  await page.evaluate(() => document.querySelectorAll('details.data').forEach((d) => { d.open = true; }));
  await page.waitForFunction(() => [...document.querySelectorAll('details.data')].every((d) => d.querySelector('table')));
};

test('no cell squeezes its text on a phone, with every table open', async () => {
  const { page, context } = await visit({ size: SIZES[1] });
  await openTables(page);
  const narrow = await page.$$eval('main td, main dd, main li > span', (cells) => cells
    .filter((c) => c.textContent.length > 40 && c.offsetParent && c.getBoundingClientRect().width < 100)
    .map((c) => `${Math.round(c.getBoundingClientRect().width)} px: ${c.textContent.slice(0, 40)}`));
  assert.deepEqual(narrow, []);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(over <= 0, `${over}px`);
  await context.close();
});

test('the filter hides sections without a match and says when nothing matches', async () => {
  const { page, context } = await visit();
  const shown = () => page.$$eval('main > section.story', (list) => list.filter((n) => n.offsetParent).map((n) => n.id));
  const all = await shown();
  await page.fill('#q', 'zzzz');
  await page.waitForSelector('#none', { state: 'visible' });
  assert.deepEqual(await shown(), []);
  await page.fill('#q', 'BRCA1');
  await page.waitForSelector('#none', { state: 'hidden' });
  const some = await shown();
  assert.ok(some.includes('gtr') && some.length < all.length / 2, some.join());
  assert.equal(await page.isVisible('#jump a[data-for="gaps"]'), false);
  const fig = page.locator('#gtr-genes-chart').locator('xpath=ancestor::figure');
  assert.match(await fig.locator('summary').textContent(), /^Table, 1 match$/);
  await fig.locator('summary').click();
  assert.deepEqual(await fig.locator('tbody tr:visible td:first-child').allTextContents(), ['BRCA1']);
  await page.fill('#q', '');
  await page.waitForFunction((n) => [...document.querySelectorAll('main > section.story')].filter((x) => x.offsetParent).length === n, all.length);
  assert.ok(await fig.locator('tbody tr:visible').count() > 1);
  await context.close();
});

test('a link to a section opens at that section', async () => {
  const { page, context } = await visit({ search: '#cpic' });
  const top = await page.$eval('#cpic', (n) => n.getBoundingClientRect().top);
  assert.ok(top >= 0 && top < 120, `${top}`);
  await context.close();
});

test('a redraw closes the open popup', async () => {
  const { page, context } = await visit();
  await page.click('#t2t-chart [data-row="9"]');
  assert.equal(await page.isVisible('#tip'), true);
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.waitForSelector('html:not([data-drawn])', { state: 'attached' });
  await ready(page);
  assert.equal(await page.isVisible('#tip'), false);
  await context.close();
});

test('a table shows a year without a thousands separator', async () => {
  const { page, context } = await visit();
  for (const [id, head] of [['therapy', 'First approval'], ['validity', 'Year'], ['archaic', 'Year']]) {
    await page.$$eval(`#${id} details.data`, (nodes) => nodes.forEach((d) => { d.open = true; }));
    const cells = `#${id} td[data-th="${head}"]`;
    await page.waitForSelector(cells);
    const years = await page.$$eval(cells, (nodes) => nodes.map((n) => n.textContent));
    assert.deepEqual(years.filter((y) => !/^\d{4}$/.test(y)), [], id);
  }
  await context.close();
});
