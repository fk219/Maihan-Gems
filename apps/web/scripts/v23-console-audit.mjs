#!/usr/bin/env node
/**
 * apps/web/scripts/v23-console-audit.mjs
 *
 * The Phase 8 gate for the two vendor settlement screens and the CMS submit
 * fix. Every number comes from the built site (`next start`, `DATABASE_URL`
 * unset).
 *
 * The mounted consoles are session-gated, so the measurable surface is each
 * console's static state sheet: `/console-preview` for the admin and
 * `/console-preview/vendor` for the vendor. The vendor sheet now renders the
 * Orders and Statement sections; the admin sheet renders the Pages section with
 * the submit control that the API fix made reachable.
 *
 * For each state and width (320, 390, 768, 1440) it records:
 *   - horizontal overflow (document and body) and any offending element;
 *   - axe WCAG 2.0/2.1/2.2 A+AA violations;
 *   - the rail labels and the section titles actually rendered;
 *   - the chrome values the phase inherits (must not drift);
 *   - whether the new controls are present.
 *
 * Usage:
 *   next start -p 3231
 *   BASE_URL=http://localhost:3231 node apps/web/scripts/v23-console-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3231';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v23');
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

const STATES = [
  { name: 'admin', path: '/console-preview', shot: 'console-admin' },
  { name: 'vendor', path: '/console-preview/vendor', shot: 'console-vendor' },
];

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

  const controls = [...document.querySelectorAll('.console-sheet__screens .portal-btn')].map((node) =>
    (node.textContent ?? '').trim(),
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
    controls,
    chrome: {
      sidebarRadius: sidebar === null ? null : px(sidebar.borderTopLeftRadius),
      navRowHeight: navItem === null ? null : px(navItem.height),
      headerHeight: top === null ? null : px(top.height),
      tableHeadSize: th === null ? null : px(th.fontSize),
      kpiValueSize: kpiValue === null ? null : px(kpiValue.fontSize),
      fieldHeight: field === null ? null : px(field.height),
    },
    // The EmptyState mapping must resolve to the console plate on both sheets.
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

  for (const gate of [
    { name: 'admin-gated', path: '/admin', expected: '/admin/login' },
    { name: 'vendor-gated', path: '/vendor', expected: '/vendor/login' },
  ]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const response = await page.goto(`${BASE}${gate.path}`, { waitUntil: 'domcontentloaded' });
    report.gated.push({
      name: gate.name,
      requested: gate.path,
      status: response?.status() ?? null,
      finalPath: new URL(page.url()).pathname,
      expected: gate.expected,
    });
    await context.close();
  }

  for (const state of STATES) {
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

      const response = await page.goto(`${BASE}${state.path}`, { waitUntil: 'networkidle' });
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
        await page.screenshot({ path: path.join(OUT_DIR, `${state.shot}-${width}.png`), fullPage: true });
      }

      report.states.push({
        name: state.name,
        path: state.path,
        width,
        status: response?.status() ?? null,
        consoleErrors,
        ...measured,
        axe,
      });

      await context.close();
    }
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
      `${state.name.padEnd(6)} ${String(state.width).padStart(4)}  axe ${violations}  ` +
        `overflow ${state.overflow.document}/${state.overflow.body}  errors ${state.consoleErrors.length}  ` +
        `sections ${state.sectionTitles.join(' | ')}\n`,
    );
  }
  for (const gated of report.gated) {
    process.stdout.write(
      `gated ${gated.name} ${gated.status} -> ${gated.finalPath}` +
        `${gated.finalPath === gated.expected ? '' : ' (UNEXPECTED)'}\n`,
    );
  }
  process.stdout.write(`axe nodes ${axeTotal}; overflow ${overflowTotal}; console errors ${errorTotal}\n`);
  if (axeTotal > 0 || overflowTotal > 0 || errorTotal > 0) process.exitCode = 1;
};

await run();
