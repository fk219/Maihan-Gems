import { chromium } from 'playwright';

const BASE = 'http://localhost:3240';
const browser = await chromium.launch({ channel: 'chrome', headless: true });

for (const path of ['/', '/gemstones', '/jewellery', '/settings', '/search?q=tanzanite']) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  const motion = await page.evaluate(() => {
    const el = document.querySelector('.ed-action') ?? document.querySelector('.mp-action');
    const card = document.querySelector('.mp-card__media img');
    const cs = el ? getComputedStyle(el) : null;
    const cc = card ? getComputedStyle(card) : null;
    return {
      actionTransition: cs ? cs.transitionDuration : null,
      cardTransition: cc ? cc.transitionDuration : null,
      visibleText: document.body.innerText.trim().length,
      hiddenReveal: Array.from(document.querySelectorAll('[data-reveal], .reveal')).length,
    };
  });

  // tab through the first 14 stops and record whether a ring is painted
  const stops = [];
  for (let i = 0; i < 14; i += 1) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName,
        name: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
        outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor,
        boxShadow: cs.boxShadow.slice(0, 40),
        visible: r.width > 0 && r.height > 0,
      };
    });
    stops.push(info);
  }
  const noRing = stops.filter((s) => s && s.outline.startsWith('none') && (s.boxShadow === 'none' || s.boxShadow === ''));
  console.log(path, JSON.stringify(motion), 'stops', stops.length, 'noRing', noRing.length, JSON.stringify(noRing.slice(0, 2)));
  await ctx.close();
}
await browser.close();
