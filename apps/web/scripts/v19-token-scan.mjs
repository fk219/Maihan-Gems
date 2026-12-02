#!/usr/bin/env node
/**
 * apps/web/scripts/v19-token-scan.mjs
 *
 * The Phase 4 "tokens only" gate. It reads the source this phase touched and
 * fails on any declaration that writes a raw colour, radius, shadow, duration
 * or font size outside a custom-property declaration.
 *
 * Scope is deliberate, not the whole theme:
 *   - app/console-auth.css, in full: every rule in it belongs to the one
 *     AuthShell this phase wrote.
 *   - styles/maihan-pages.css, between the phase4 markers: the account block
 *     and the order-row additions. The rest of that file is the v16 theme and
 *     its :root token table, which this phase does not own.
 *   - the components this phase wrote: any `style={{ … }}` carrying one of the
 *     five categories.
 *
 * A custom-property declaration (`--x: …`) is a token declaration and is
 * allowed to hold the raw value. Everything else must read a token.
 *
 * Usage: node apps/web/scripts/v19-token-scan.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(webRoot, '..', '..');

const CSS_FILES = [
  { file: join(webRoot, 'src/app/console-auth.css'), ranges: null },
  { file: join(webRoot, 'src/styles/maihan-pages.css'), ranges: 'phase4' },
];

const TSX_FILES = [
  'apps/web/src/components/auth/AuthShell.tsx',
  'apps/web/src/components/account/AccountLoginForm.tsx',
  'apps/web/src/components/account/AccountRegisterForm.tsx',
  'apps/web/src/components/account/AccountSignOutButton.tsx',
  'apps/web/src/components/account/AccountVerifyEmailPanel.tsx',
  'apps/web/src/components/admin/AdminLoginForm.tsx',
  'apps/web/src/components/vendor/VendorLoginForm.tsx',
  'apps/web/src/components/mgh/account/CustomerAccountApp.tsx',
  'apps/web/src/components/system/Notice.tsx',
  'apps/web/src/components/commerce/CommerceLine.tsx',
  'apps/web/src/app/admin/login/page.tsx',
  'apps/web/src/app/vendor/login/page.tsx',
  'apps/web/src/app/(storefront)/account/login/page.tsx',
  'apps/web/src/app/(storefront)/account/register/page.tsx',
  'apps/web/src/app/(storefront)/account/[[...accountPath]]/page.tsx',
];

const HITS = [];

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, ' ');

const declarations = (css) => {
  const clean = stripComments(css);
  const found = [];
  const pattern = /([a-z-]+)\s*:\s*([^;{}]+)(?:;|(?=\}))/g;
  let match;
  while ((match = pattern.exec(clean)) !== null) {
    found.push({ property: match[1], value: match[2].replace(/\s+/g, ' ').trim(), index: match.index });
  }
  return { clean, found };
};

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

const isRawLength = (value) => /(?:^|[\s,(])(?:\d+(?:\.\d+)?)(?:px|rem|em)\b/.test(value) && !/var\(/.test(value);

const checkValue = (property, value) => {
  const problems = [];
  /* A mask gradient is an alpha channel, not a visible colour. */
  const isMask = /mask/.test(property);
  if (
    !isMask &&
    (/(^|[\s,(])#[0-9a-fA-F]{3,8}\b/.test(value) || /\brgba?\(/.test(value) || /\bhsla?\(/.test(value))
  ) {
    problems.push('colour');
  }
  if (property === 'border-radius' && /(?:^|[\s(])\d/.test(value) && !/var\(/.test(value)) {
    problems.push('radius');
  }
  if (property === 'box-shadow' && isRawLength(value)) {
    problems.push('shadow');
  }
  if (property === 'font-size' && !/var\(/.test(value) && /(?:^|[\s,(])(?:\d+(?:\.\d+)?)(?:px|rem|em)\b|clamp\(/.test(value)) {
    problems.push('font-size');
  }
  if (/^(transition|animation)/.test(property) && /\b\d+(?:\.\d+)?m?s\b/.test(value)) {
    problems.push('duration');
  }
  return problems;
};

for (const { file, ranges } of CSS_FILES) {
  const raw = readFileSync(file, 'utf8');
  let css = raw;
  let offset = 0;

  if (ranges !== null) {
    const start = raw.indexOf(`/* ${ranges}:`);
    const parts = [];
    for (const marker of ['account', 'line']) {
      const startIndex = raw.indexOf(`/* ${ranges}:${marker}:start */`);
      const endIndex = raw.indexOf(`/* ${ranges}:${marker}:end */`);
      if (startIndex !== -1 && endIndex !== -1) parts.push(raw.slice(startIndex, endIndex));
    }
    if (start === -1 || parts.length === 0) {
      HITS.push({ file: relative(repoRoot, file), line: 1, property: 'markers', problem: 'range markers missing' });
      continue;
    }
    css = parts.join('\n');
  }

  const { clean, found } = declarations(css);
  for (const declaration of found) {
    if (declaration.property.startsWith('--')) continue;
    const problems = checkValue(declaration.property, declaration.value);
    for (const problem of problems) {
      HITS.push({
        file: relative(repoRoot, file),
        line: lineOf(clean, declaration.index + offset),
        property: declaration.property,
        problem,
        value: declaration.value.slice(0, 80),
      });
    }
  }
}

const STYLE_BLOCK = /\bstyle=\{\{([\s\S]*?)\}\}/g;
for (const relativePath of TSX_FILES) {
  const file = join(repoRoot, relativePath);
  const text = readFileSync(file, 'utf8');
  let match;
  while ((match = STYLE_BLOCK.exec(text)) !== null) {
    const block = match[1];
    const properties = block.split(',').map((entry) => entry.trim());
    for (const property of properties) {
      const [name] = property.split(':').map((part) => part.trim());
      if (name === undefined) continue;
      if (/^(color|backgroundColor|borderColor|outlineColor|borderRadius|boxShadow|fontSize|transitionDuration|animationDuration)$/.test(name)) {
        HITS.push({
          file: relativePath,
          line: lineOf(text, match.index),
          property: name,
          problem: 'inline style',
          value: property.slice(0, 80),
        });
      }
    }
  }
}

if (HITS.length > 0) {
  console.error(`token-scan: ${HITS.length} raw value(s) outside a token declaration`);
  for (const hit of HITS.slice(0, 40)) {
    console.error(`  ${hit.file}:${hit.line}  ${hit.property} (${hit.problem})  ${hit.value ?? ''}`);
  }
  process.exit(1);
}

console.log('token-scan: clean');
