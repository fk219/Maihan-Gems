import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = 'C:/Users/HP/AppData/Local/Temp/opencode/tiffany';
fs.mkdirSync(OUT, { recursive: true });

const urls = {
  home: 'https://www.tiffany.ae/',
  collection: process.env.COLLECTION_URL || '',
  product: process.env.PRODUCT_URL || '',
};

const widths = [1440, 1024, 768, 390];

const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function probe(url, label, width, fullShot) {
  const ctx = await browser.newContext({
    viewport: { width, height: width >= 1024 ? 900 : width >= 768 ? 1024 : 844 },
    deviceScaleFactor: 1,
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    locale: 'en-US',
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  let status = null;
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    status = res ? res.status() : null;
    await page.waitForTimeout(4500);
    // scroll the page to trigger lazy media, then back
    await page.evaluate(async () => {
      const h = document.body.scrollHeight;
      for (let y = 0; y < Math.min(h, 6000); y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1500);
  } catch (e) {
    errors.push('NAV: ' + e.message.slice(0, 200));
  }

  const data = await page.evaluate((vw) => {
    const out = {};
    const px = (v) => Math.round(parseFloat(v) * 100) / 100;
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const styleOf = (el) => {
      const cs = getComputedStyle(el);
      return {
        fontFamily: cs.fontFamily.split(',')[0].replace(/["']/g, ''),
        fontSize: px(cs.fontSize),
        fontWeight: cs.fontWeight,
        lineHeight: cs.lineHeight === 'normal' ? 'normal' : px(cs.lineHeight),
        letterSpacing: cs.letterSpacing === 'normal' ? 'normal' : px(cs.letterSpacing),
        textTransform: cs.textTransform,
        color: cs.color,
        background: cs.backgroundColor,
        radius: cs.borderRadius,
        padding: `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`,
        display: cs.display,
        position: cs.position,
        gap: cs.gap,
        gridTemplateColumns: cs.gridTemplateColumns,
        maxWidth: cs.maxWidth,
      };
    };

    out.doc = {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollHeight: document.documentElement.scrollHeight,
      bodyScrollWidth: document.body.scrollWidth,
    };
    out.fonts = [];
    const seenFonts = new Set();
    document.querySelectorAll('body *').forEach((el) => {
      if (!el.textContent || el.children.length > 0) return;
      const cs = getComputedStyle(el);
      const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '');
      if (!seenFonts.has(fam)) {
        seenFonts.add(fam);
        out.fonts.push({ family: fam, source: cs.fontSize + ' ' + cs.fontWeight });
      }
    });

    // headings and text roles
    out.type = {};
    const roles = {
      h1: 'h1', h2: 'h2', h3: 'h3', h4: 'h4',
      body: 'main p, p',
      nav: 'header nav a, header a',
      button: 'button, a[class*="button" i], a[class*="btn" i]',
      label: 'label, [class*="eyebrow" i], [class*="caption" i], [class*="eyebrow" i] span',
    };
    for (const [k, sel] of Object.entries(roles)) {
      const el = document.querySelector(sel);
      if (el) out.type[k] = { ...styleOf(el), text: (el.textContent || '').trim().slice(0, 60), box: box(el) };
    }
    // every distinct heading size
    out.headings = [];
    document.querySelectorAll('h1,h2,h3,h4,h5').forEach((el) => {
      const s = styleOf(el);
      out.headings.push({ tag: el.tagName, text: (el.textContent || '').trim().slice(0, 50), ...s, box: box(el) });
    });

    // candidate content containers by width
    const widths = {};
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 300 || r.height < 40) return;
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed') return;
      const key = Math.round(r.width);
      widths[key] = (widths[key] || 0) + 1;
    });
    out.commonWidths = Object.entries(widths)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14)
      .map(([w, n]) => ({ width: Number(w), count: n }));

    // top-level sections
    out.sections = [];
    const container =
      document.querySelector('main') ||
      document.querySelector('[role="main"]') ||
      document.body;
    const kids = Array.from(container.children);
    const walk = (el, depth) => {
      for (const c of Array.from(el.children)) {
        const b = box(c);
        if (b.h < 180) continue;
        const cs = getComputedStyle(c);
        if (cs.display === 'none') continue;
        const bg = cs.backgroundColor;
        out.sections.push({
          depth,
          tag: c.tagName.toLowerCase(),
          cls: (c.className || '').toString().slice(0, 80),
          ...b,
          bg,
          imgs: c.querySelectorAll('img').length,
        });
        if (out.sections.length > 40) return;
        if (depth < 2 && b.h > 400) walk(c, depth + 1);
      }
    };
    walk(container, 0);

    // images: ratios and rendered sizes
    out.images = [];
    document.querySelectorAll('img').forEach((img) => {
      const r = img.getBoundingClientRect();
      if (r.width < 120 || r.height < 80) return;
      const ratio = r.height / r.width;
      out.images.push({
        src: (img.currentSrc || img.src || '').split('?')[0].slice(-70),
        alt: (img.alt || '').slice(0, 60),
        w: Math.round(r.width),
        h: Math.round(r.height),
        ratio: Math.round(ratio * 1000) / 1000,
        top: Math.round(r.top + window.scrollY),
        loading: img.loading,
      });
    });
    out.imageCount = out.images.length;

    // nav structure
    const header = document.querySelector('header') || document.querySelector('nav');
    out.nav = header
      ? {
          box: box(header),
          links: Array.from(header.querySelectorAll('a')).slice(0, 24).map((a) => (a.textContent || '').trim().slice(0, 30)).filter(Boolean),
          style: styleOf(header),
        }
      : null;

    // grid columns on product-like lists
    out.grids = [];
    document.querySelectorAll('ul, div[class*="grid" i], section[class*="grid" i]').forEach((el) => {
      const cs = getComputedStyle(el);
      const n = cs.gridTemplateColumns.split(' ').filter(Boolean).length;
      if (n >= 2 && el.getBoundingClientRect().width > 400) {
        out.grids.push({ cls: (el.className || '').toString().slice(0, 60), cols: n, gap: cs.gap, ...box(el) });
      }
    });

    out.vw = vw;
    out.theme = {
      bodyBg: getComputedStyle(document.body).backgroundColor,
      bodyColor: getComputedStyle(document.body).color,
    };
    return out;
  }, width).catch((e) => ({ error: String(e) }));

  if (fullShot) {
    await page.screenshot({ path: `${OUT}/${label}-${width}-full.png`, fullPage: width === 1440 });
    await page.screenshot({ path: `${OUT}/${label}-${width}-fold.png` });
  }

  await ctx.close();
  return { url, label, width, status, errors: errors.slice(0, 6), data };
}

const results = [];
for (const [label, url] of Object.entries(urls)) {
  if (!url) continue;
  for (const w of widths) {
    console.log(`probe ${label} ${w} ...`);
    results.push(await probe(url, label, w, w === 1440 || w === 390));
  }
}

fs.writeFileSync(`${OUT}/measurements.json`, JSON.stringify(results, null, 2));
await browser.close();
console.log('written', `${OUT}/measurements.json`);
