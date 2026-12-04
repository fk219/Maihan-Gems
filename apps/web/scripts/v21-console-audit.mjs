#!/usr/bin/env node
/**
 * apps/web/scripts/v21-console-audit.mjs
 *
 * The Phase 6 gate for the console surfaces. Every number comes from the built
 * site (`next start`, `DATABASE_URL` unset); nothing is inferred from source.
 *
 * Four states render without a session and are measured at 320, 390, 768 and
 * 1440:
 *
 *   admin login door        /admin/login
 *   vendor login door       /vendor/login
 *   admin console sheet     /console-preview
 *   vendor console sheet    /console-preview/vendor
 *
 * The last two are the noindex state sheet: the shared chrome, KPI row, ledger
 * table and form recipe at the same class names the mounted consoles use. The
 * mounted screens themselves cannot render without a session and a live
 * database; this script records that redirect instead of inventing a state.
 *
 * For each state/width it records axe WCAG A/AA violations, horizontal
 * overflow, and the computed chrome values the phase claims (sidebar radius,
 * row height, header height, table type, KPI type, field height).
 *
 * Usage:
 *   next start -p 3230
 *   BASE_URL=http://localhost:3230 node apps/web/scripts/v21-console-audit.mjs
 *   ONLY=console-admin WIDTHS=390 SHOTS=0 node apps/web/scripts/v21-console-audit.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const BASE = process.env['BASE_URL'] ?? 'http://localhost:3230';
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(here, '../../../docs/design-shots/v21');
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
const ONLY = (process.env['ONLY'] ?? '')
  .split(',')
  .map((value) => value.trim())
  .filter((value) => value.length > 0);

const STATES = [
  { name: 'admin-login', path: '/admin/login', kind: 'door' },
  { name: 'vendor-login', path: '/vendor/login', kind: 'door' },
  { name: 'console-admin', path: '/console-preview', kind: 'sheet' },
  { name: 'console-vendor', path: '/console-preview/vendor', kind: 'sheet' },
  { name: 'admin-gated', path: '/admin', kind: 'gated' },
  { name: 'vendor-gated', path: '/vendor', kind: 'gated' },
].filter((state) => ONLY.length === 0 || ONLY.includes(state.name));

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

  const sidebar = style('.portal-sidebar');
  const navItem = rect('.portal-nav__item');
  const top = rect('.portal-top');
  const th = style('.portal-table thead th');
  const td = style('.portal-table tbody td');
  const kpiLabel = style('.mi-kpi__label, .portal-stat__label');
  const kpiValue = style('.mi-kpi__value, .portal-stat__value');
  const field = rect('.mi-field, .portal-input');
  const skip = one('.portal-skip');

  return {
    overflow,
    offenders,
    skipLink: skip === null ? null : { text: (skip.textContent ?? '').trim(), href: skip.getAttribute('href') },
    chrome: {
      sidebarRadius: sidebar === null ? null : px(sidebar.borderTopLeftRadius),
      navRowHeight: navItem === null ? null : px(navItem.height),
      headerHeight: top === null ? null : px(top.height),
      headerPosition: style('.portal-top')?.position ?? null,
      tableHeadSize: th === null ? null : px(th.fontSize),
      tableHeadRule: th === null ? null : th.borderBottomColor,
      tableCellSize: td === null ? null : px(td.fontSize),
      kpiLabelSize: kpiLabel === null ? null : px(kpiLabel.fontSize),
      kpiValueFont: kpiValue === null ? null : kpiValue.fontFamily,
      kpiValueSize: kpiValue === null ? null : px(kpiValue.fontSize),
      fieldHeight: field === null ? null : px(field.height),
    },
    touch: [...document.querySelectorAll('a[href], button, input, select, textarea, summary')]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        const computed = getComputedStyle(element);
        if (box.width === 0 || box.height === 0) return false;
        if (computed.visibility === 'hidden' || computed.display === 'none') return false;
        return box.width < 24 || box.height < 24;
      })
      .slice(0, 8)
      .map((element) => ({
        tag: element.tagName.toLowerCase(),
        label: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40),
        width: Math.round(element.getBoundingClientRect().width),
        height: Math.round(element.getBoundingClientRect().height),
      })),
  };
};

const run = async () => {
  const browser = await chromium.launch(
    process.env['BROWSER_CHANNEL'] === undefined ? {} : { channel: process.env['BROWSER_CHANNEL'] },
  );
  const report = { base: BASE, generatedAt: new Date().toISOString(), states: [], gated: [] };

  for (const state of STATES) {
    if (state.kind === 'gated') {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      const response = await page.goto(`${BASE}${state.path}`, { waitUntil: 'domcontentloaded' });
      report.gated.push({
        name: state.name,
        requested: state.path,
        status: response?.status() ?? null,
        finalPath: new URL(page.url()).pathname,
      });
      await context.close();
      continue;
    }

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

      if (SHOTS && SHOT_WIDTHS.includes(width) && (state.kind === 'sheet' || state.kind === 'door')) {
        await page.screenshot({ path: path.join(OUT_DIR, `${state.name}-${width}.png`), fullPage: true });
      }

      let interactions = null;
      if (state.kind === 'sheet') {
        await page.hover('.portal-table tbody tr');
        const hover = await page.evaluate(() => {
          const row = document.querySelector('.portal-table tbody tr');
          const cell = row?.querySelector('td');
          return {
            rowBackground: row === null ? null : getComputedStyle(row).backgroundColor,
            firstCellInset: cell === null ? null : getComputedStyle(cell).boxShadow,
          };
        });
        const sticky = await page.evaluate(() => {
          const wrap = document.querySelector('.portal-table-wrap');
          const cell = document.querySelector('.portal-table tbody td[data-sticky]');
          if (wrap === null || cell === null) return null;
          wrap.scrollLeft = 120;
          const wrapBox = wrap.getBoundingClientRect();
          const cellBox = cell.getBoundingClientRect();
          const result = {
            scrollLeft: wrap.scrollLeft,
            wrapLeft: Math.round(wrapBox.left),
            cellLeft: Math.round(cellBox.left),
          };
          wrap.scrollLeft = 0;
          return result;
        });
        interactions = {
          ...hover,
          headerBackdrop: await page.evaluate(() => getComputedStyle(document.querySelector('.portal-top')).backdropFilter),
          sticky,
        };

        if (SHOTS && width === 1440) {
          await page.screenshot({ path: path.join(OUT_DIR, `${state.name}-${width}-hover.png`), fullPage: true });
        }

        // The drawer is a mobile state the static sheet does not open on its
        // own. Force the same state the mounted console sets, after every
        // measurement, and capture it separately.
        if (SHOTS && width === 390) {
          await page.addStyleTag({
            content:
              '.console-sheet .portal-sidebar { transform: translateX(0) !important; }' +
              '.console-sheet .console-sheet__scrim { display: block; position: fixed; inset: 0; z-index: 45; ' +
              'background: color-mix(in srgb, #08121e 42%, transparent); backdrop-filter: blur(2px); }',
          });
          await page.waitForTimeout(250);
          await page.screenshot({ path: path.join(OUT_DIR, `${state.name}-${width}-drawer.png`), fullPage: true });
        }
      }

      report.states.push({
        name: state.name,
        path: state.path,
        kind: state.kind,
        width,
        status: response?.status() ?? null,
        finalPath: new URL(page.url()).pathname,
        consoleErrors,
        ...measured,
        interactions,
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
      `${state.name.padEnd(16)} ${String(state.width).padStart(4)}  axe ${violations}  ` +
        `overflow ${state.overflow.document}/${state.overflow.body}  errors ${state.consoleErrors.length}\n`,
    );
  }
  for (const gated of report.gated) {
    process.stdout.write(`gated ${gated.name.padEnd(12)} ${gated.status} -> ${gated.finalPath}\n`);
  }

  process.stdout.write(`axe nodes ${axeTotal}; overflow ${overflowTotal}; console errors ${errorTotal}\n`);
  if (axeTotal > 0 || overflowTotal > 0 || errorTotal > 0) process.exitCode = 1;
};

await run();
