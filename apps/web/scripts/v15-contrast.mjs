#!/usr/bin/env node
/**
 * apps/web/scripts/v15-contrast.mjs
 *
 * Measures the real background behind the page's text instead of assuming the
 * ground token is what renders.
 *
 * One full-page capture is taken with every target's ink made transparent, the
 * page decoded in the browser, and each target sampled on its own text line
 * boxes (not its padding box, so a button's 1 px highlight is not counted as
 * background for its label). For every pixel the ink is composited over that
 * pixel (so rgba inks are measured as they appear) and the worst ratio over the
 * line is kept. A target passes at 4.5:1, or 3:1 when the computed type is
 * large text.
 *
 * Gradient-filled text cannot be measured this way; the closing line and the
 * "stone" word are checked against their gradient stops in the README.
 *
 * Usage: BASE_URL=http://localhost:3115 node scripts/v15-contrast.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3115';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v15');
const WIDTHS = (process.env['WIDTHS'] ?? '390,1440').split(',').map(Number);

mkdirSync(OUT_DIR, { recursive: true });

const TARGETS = [
  ['hero title', '.mh15-hero__title'],
  ['hero field', '.mh6-search__input'],
  ['hero quiet link', '.mh15-hero__alt a'],
  ['varieties h2', '.mh15-varieties .mh15-h2'],
  ['varieties lede', '.mh15-varieties .mh15-lede'],
  ['variety card name', '.mh15-variety__name'],
  ['variety card fact', '.mh15-variety__fact'],
  ['varieties note', '.mh15-varieties .mh15-note'],
  ['collection h2', '.mh15-collection .mh15-h2'],
  ['collection lede', '.mh15-collection .mh15-lede'],
  ['collection card fact', '.mh15-stone__fact'],
  ['collection note', '.mh15-collection .mh15-note'],
  ['jewellery h2', '.mh15-jewellery .mh15-h2'],
  ['jewellery lede', '.mh15-jewellery .mh15-lede'],
  ['jewellery ledger fact', '.mh15-ledger__fact'],
  ['jewellery mountings', '.mh15-jewellery__mountings'],
  ['about statement', '.mh15-about__statement'],
  ['about body', '.mh15-about .mh15-body'],
  ['about caption', '.mh15-about__caption'],
  ['design h2', '.mh15-dyo .mh15-h2'],
  ['design lede', '.mh15-dyo .mh15-lede'],
  ['design step meta', '.mh15-dyo__step .mh15-meta'],
  ['gemologist question', '.mh15-gemologist__question'],
  ['gemologist line', '.mh15-gemologist__line'],
  ['try-on h2', '.mh15-tryon .mh15-h2'],
  ['try-on lede', '.mh15-tryon .mh15-lede'],
  ['try-on caption', '.mh15-tryon__caption'],
  ['certificate h2', '.mh15-certificate .mh15-h2'],
  ['certificate lede', '.mh15-certificate .mh15-lede'],
  ['dossier term', '.mh15-dossier__term'],
  ['dossier value', '.mh15-dossier__value'],
  ['action pill (paper)', '.mh15-about .mh15-action'],
  ['action pill (dark)', '.mh15-tryon .mh15-action'],
  ['action pill (gold)', '.mh15-collection .mh15-action'],
  ['closing button', '.mh15-closing__button'],
  ['footer note', '.mh15-footer__note'],
  ['footer legal', '.mh15-footer__legal a'],
  ['footer column link', '.mh15-footer__list a'],
];

const PREPARE = (targets) => {
  const round = (value) => Math.round(value * 10) / 10;
  const out = [];
  for (const [label, selector] of targets) {
    const el = document.querySelector(selector);
    if (el === null) {
      out.push({ label, selector, missing: true });
      continue;
    }
    const style = getComputedStyle(el);
    const match = style.color.match(/[\d.]+/g) ?? ['0', '0', '0', '1'];
    const ink = {
      r: Number(match[0]),
      g: Number(match[1]),
      b: Number(match[2]),
      a: match[3] === undefined ? 1 : Number(match[3]),
    };
    const fontSize = parseFloat(style.fontSize);
    const weight = Number(style.fontWeight) || 400;
    const large = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700);

    /* The text's own line boxes: the glyphs never sit in the element's padding,
       so padding is not background for them. */
    let boxes = [];
    if (el instanceof HTMLInputElement) {
      /* The input fills the field's full height, so its box touches the gold
         hairline at the top and bottom edge. The glyphs never do: inset. */
      const rect = el.getBoundingClientRect();
      boxes = [
        {
          left: rect.left + 8,
          top: rect.top + 10,
          right: rect.right - 8,
          bottom: rect.bottom - 10,
        },
      ];
    } else {
      /* A gradient-filled word is a different ink; it is measured against its
         own stops in the README, not against the heading's ink. */
      for (const span of el.querySelectorAll('.mh15-gold-text')) {
        span.style.visibility = 'hidden';
      }
      const range = document.createRange();
      range.selectNodeContents(el);
      boxes = [...range.getClientRects()].map((r) => ({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
      }));
    }
    boxes = boxes.filter((box) => box.right - box.left > 1 && box.bottom - box.top > 1);
    if (boxes.length === 0) {
      out.push({ label, selector, missing: true });
      continue;
    }
    const rects = boxes.map((box) => ({
      x: round(box.left + window.scrollX),
      y: round(box.top + window.scrollY - 1),
      width: round(box.right - box.left),
      height: round(box.bottom - box.top + 2),
    }));

    el.style.setProperty('color', 'transparent', 'important');
    el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
    el.style.setProperty('text-shadow', 'none', 'important');
    out.push({ label, selector, ink, large, fontSize, weight, rects });
  }

  /* The field's placeholder is its own pseudo-element. */
  const style = document.createElement('style');
  style.textContent = 'input::placeholder { color: transparent !important; }';
  document.head.append(style);

  return out;
};

const browser = await chromium.launch();
const report = [];

for (const width of WIDTHS) {
  const context = await browser.newContext({
    viewport: { width, height: width >= 1024 ? 900 : 844 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 90_000 });
  await page.evaluate(() => {
    for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = 'eager';
    document.querySelectorAll('.mh15-varieties__track').forEach((el) => {
      el.style.animation = 'none';
    });
    document.querySelectorAll('details').forEach((el) => {
      el.open = true;
    });
  });
  await page.waitForTimeout(1200);

  const targets = await page.evaluate(PREPARE, TARGETS);
  await page.waitForTimeout(150);
  const shot = (await page.screenshot({ fullPage: true })).toString('base64');

  const results = await page.evaluate(
    async ({ base64, targets: prepared }) => {
      const lin = (c) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const img = new Image();
      img.src = `data:image/png;base64,${base64}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const out = [];
      for (const target of prepared) {
        if (target.missing === true) {
          out.push({ label: target.label, missing: true });
          continue;
        }
        let worst = Infinity;
        let worstPixel = [0, 0, 0];
        for (const rect of target.rects) {
          const x = Math.max(0, Math.round(rect.x));
          const y = Math.max(0, Math.round(rect.y));
          const w = Math.min(canvas.width - x, Math.round(rect.width));
          const h = Math.min(canvas.height - y, Math.round(rect.height));
          if (w <= 0 || h <= 0) continue;
          const data = ctx.getImageData(x, y, w, h).data;
          for (let i = 0; i < data.length; i += 4) {
            const bg = [data[i], data[i + 1], data[i + 2]];
            const fg = [
              target.ink.a * target.ink.r + (1 - target.ink.a) * bg[0],
              target.ink.a * target.ink.g + (1 - target.ink.a) * bg[1],
              target.ink.a * target.ink.b + (1 - target.ink.a) * bg[2],
            ];
            const lbg = lum(bg[0], bg[1], bg[2]);
            const lfg = lum(fg[0], fg[1], fg[2]);
            const ratio = (Math.max(lbg, lfg) + 0.05) / (Math.min(lbg, lfg) + 0.05);
            if (ratio < worst) {
              worst = ratio;
              worstPixel = bg;
            }
          }
        }
        const threshold = target.large ? 3 : 4.5;
        out.push({
          label: target.label,
          ratio: Number((Number.isFinite(worst) ? worst : 0).toFixed(2)),
          large: target.large,
          fontSize: target.fontSize,
          pixel: worstPixel,
          passes: worst >= threshold,
        });
      }
      return out;
    },
    { base64: shot, targets },
  );

  console.log(`\ncontrast @${width}`);
  for (const item of results) {
    if (item.missing === true) {
      console.log(`  ${'--'.padStart(6)}  ${item.label} (not rendered at this width)`);
      continue;
    }
    console.log(
      `  ${(item.passes ? 'PASS' : 'FAIL')} ${String(item.ratio).padStart(6)}:1  ${item.label}` +
        `${item.large ? ' (large)' : ''}  worst-bg=rgb(${item.pixel.join(',')})`,
    );
  }
  report.push({ width, results });
  await context.close();
}

await browser.close();

const all = report.flatMap((entry) => entry.results).filter((item) => item.missing !== true);
const failures = all.filter((item) => item.passes === false);
const minimum = all.reduce(
  (low, item) => (low === null || item.ratio < low.ratio ? { label: item.label, ratio: item.ratio } : low),
  null,
);

writeFileSync(
  path.join(OUT_DIR, 'contrast.json'),
  JSON.stringify(
    {
      base: BASE,
      generatedAt: new Date().toISOString(),
      widths: WIDTHS,
      minimum,
      failures: failures.length,
      measured: all.length,
      results: report,
    },
    null,
    2,
  ),
);

console.log(
  `\nmeasured ${all.length} text/ground pairs, ${failures.length} fail, worst ${minimum?.ratio}:1 (${minimum?.label})`,
);
console.log('summary: docs/design-shots/v15/contrast.json');
process.exit(failures.length === 0 ? 0 : 1);
