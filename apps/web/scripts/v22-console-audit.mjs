#!/usr/bin/env node
/**
 * apps/web/scripts/v22-console-audit.mjs
 *
 * The Phase 7 gate for the four screens added to the admin console. Every
 * number comes from the built site (`next start`, `DATABASE_URL` unset).
 *
 * The mounted screens are session-gated, so the measurable surface is the
 * static console state sheet at `/console-preview`, which now renders the four
 * new sections with the same classes, tables, chips, forms and EmptyState the
 * mounted screens use. The script also records `/admin` -> `/admin/login`.
 *
 * For each width (320, 390, 768, 1440) it records:
 *   - horizontal overflow (document and body) and any offending element;
 *   - axe WCAG 2.0/2.1/2.2 A+AA violations;
 *   - the presence of the new rail destinations and the four new section cards;
 *   - the chrome values the phase inherits (must not drift).
 *
 * Usage:
 *   next start -p 3231
 *   BASE_URL=http://localhost:3231 node apps/web/scripts/v22-console-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3231';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v22');
const axePath = path.resolve(here, '../node_modules/axe-core/axe.min.js');
const AXE = readFileSync(axePath, 'utf8');
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const WIDTHS = (process.env['WIDTHS'] ?? '320,390,768,1440')
  .split(',')
  .map((value) => Number(value.trim()))
  .filter((value) => Number.isFinite(value) && value > 0);
const SHOT_WIDTHS = (process.env['SHOT_WIDTHS'] ?? '390,1440')
  .split(',')
  .map((value) => Number(value.trim()));
const SHOTS = process.env['SHOTS'] !== '0';

mkdirSync(OUT_DIR, { recursive: true });

const MEASURE = () => {
  const px = (value) => Math.round(Number.parseFloat(value) * 10) / 10;
  const one = (selector) => document.querySelector(selector);
  const style = (selector) => {
    const element = one(selector);
    return element === null ? null : getComputedStyle(element);
  };
  const rect = (selector) => {
    const element = one(selector);
    return element === null ? null : element.getBoundingClientRect();
  };

  const doc = document.documentElement;
  const body = document.body;
  const overflow = {
    document: doc.scrollWidth - doc.clientWidth,
    body: body.scrollWidth - body.clientWidth,
  };

  const scrollable = (element) => {
    const computed = getComputedStyle(element);
    return /auto|scroll/.test(`${computed.overflowX} ${computed.overflowY}`);
  };

  const offenders = [...document.querySelectorAll('body *')]
    .filter((element) => {
      if (scrollable(element)) return false;
      if (element.closest('[aria-hidden="true"]') !== null) return false;
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return false;
      return box.right > doc.clientWidth + 2 || box.left < -2;
    })
    .slice(0, 10)
    .map((element) => ({
      tag: element.tagName.toLowerCase(),
      className: String(element.className).slice(0, 80),
      left: Math.round(element.getBoundingClientRect().left),
      right: Math.round(element.getBoundingClientRect().right),
    }));

  const navLabels = [...document.querySelectorAll('.portal-nav__label')].map((node) =>
    (node.textContent ?? '').trim(),
  );

  const sectionTitles = [...document.querySelectorAll('.console-sheet__screens .portal-card__title')].map(
    (node) => (node.textContent ?? '').trim(),
  );

  const sidebar = style('.portal-sidebar');
  const navItem = rect('.portal-nav__item');
  const top = rect('.portal-top');
  const th = style('.portal-table thead th');
  const kpiValue = style('.mi-kpi__value, .portal-stat__value');
  const field = rect('.mi-field, .portal-input');

  return {
    overflow,
    offenders,
    navLabels,
    sectionTitles,
    chrome: {
      sidebarRadius: sidebar === null ? null : px(sidebar.borderTopLeftRadius),
      navRowHeight: navItem === null ? null : px(navItem.height),
      headerHeight: top === null ? null : px(top.height),
      tableHeadSize: th === null ? null : px(th.fontSize),
      kpiValueSize: kpiValue === null ? null : px(kpiValue.fontSize),
      fieldHeight: field === null ? null : px(field.height),
    },
    // The EmptyState mapping added in v22 must resolve to the console plate.
    emptyState: (() => {
      const state = one('.console-sheet .mp-state');
      if (state === null) return null;
      const computed = getComputedStyle(state);
      return {
        radius: px(computed.borderTopLeftRadius),
        border: computed.borderTopWidth,
        display: computed.display,
      };
    })(),
  };
};

const run = async () => {
  const browser = await chromium.launch(
    process.env['BROWSER_CHANNEL'] === undefined ? {} : { channel: process.env['BROWSER_CHANNEL'] },
  );
  const report = { base: BASE, generatedAt: new Date().toISOString(), states: [], gated: [] };

  const gate = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const gatePage = await gate.newPage();
  const gateResponse = await gatePage.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
  report.gated.push({
    name: 'admin-gated',
    requested: '/admin',
    status: gateResponse?.status() ?? null,
    finalPath: new URL(gatePage.url()).pathname,
  });
  await gate.close();

  for (const width of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: width < 500 ? 844 : 900 },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 200));
    });
    page.on('pageerror', (error) => consoleErrors.push(String(error).slice(0, 200)));

    const response = await page.goto(`${BASE}/console-preview`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);

    const measured = await page.evaluate(MEASURE);
    await page.addScriptTag({ content: AXE });
    const axe = await page.evaluate(async (tags) => {
      const result = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } });
      return result.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact ?? 'unknown',
        help: violation.help,
        nodes: violation.nodes.slice(0, 6).map((node) => ({
          target: node.target,
          failureSummary: (node.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 280),
        })),
        count: violation.nodes.length,
      }));
    }, WCAG_TAGS);

    if (SHOTS && SHOT_WIDTHS.includes(width)) {
      await page.screenshot({ path: path.join(OUT_DIR, `console-v22-${width}.png`), fullPage: true });
    }

    report.states.push({
      name: 'console-v22',
      path: '/console-preview',
      width,
      status: response?.status() ?? null,
      consoleErrors,
      ...measured,
      axe,
    });

    await context.close();
  }

  await browser.close();
  writeFileSync(path.join(OUT_DIR, 'audit.json'), `${JSON.stringify(report, null, 2)}\n`);

  const axeTotal = report.states.reduce(
    (sum, state) => sum + state.axe.reduce((inner, violation) => inner + violation.count, 0),
    0,
  );
  const overflowTotal = report.states.reduce(
    (sum, state) => sum + Math.max(0, state.overflow.document) + Math.max(0, state.overflow.body),
    0,
  );
  const errorTotal = report.states.reduce((sum, state) => sum + state.consoleErrors.length, 0);

  for (const state of report.states) {
    const violations = state.axe.map((violation) => `${violation.id}(${violation.count})`).join(', ') || '0';
    process.stdout.write(
      `${state.name} ${String(state.width).padStart(4)}  axe ${violations}  ` +
        `overflow ${state.overflow.document}/${state.overflow.body}  errors ${state.consoleErrors.length}  ` +
        `sections ${state.sectionTitles.length}\n`,
    );
  }
  for (const gated of report.gated) {
    process.stdout.write(`gated ${gated.name} ${gated.status} -> ${gated.finalPath}\n`);
  }
  process.stdout.write(`axe nodes ${axeTotal}; overflow ${overflowTotal}; console errors ${errorTotal}\n`);
  if (axeTotal > 0 || overflowTotal > 0 || errorTotal > 0) process.exitCode = 1;
};

await run();
