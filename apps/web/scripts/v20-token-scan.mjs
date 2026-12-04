#!/usr/bin/env node
/**
 * apps/web/scripts/v20-token-scan.mjs
 *
 * The Phase 5 "tokens only" gate. It reads the source this phase wrote and
 * fails on any declaration that writes a raw colour, radius, shadow, duration
 * or font size outside a custom-property declaration.
 *
 * Scope is deliberate, not the whole theme:
 *   - styles/maihan-pages.css, between the phase5 markers: every rule this
 *     phase added. The rest of that file is the v16-v19 theme and its :root
 *     token table, which this phase does not own.
 *   - the components and routes this phase wrote: any `style={{ … }}` carrying
 *     one of the five categories.
 *
 * A custom-property declaration (`--x: …`) is a token declaration and is
 * allowed to hold the raw value. Everything else must read a token.
 *
 * Usage: node apps/web/scripts/v20-token-scan.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(webRoot, '..', '..');

const CSS_FILE = join(webRoot, 'src/styles/maihan-pages.css');
const START = '/* phase5:editorial:start */';
const END = '/* phase5:editorial:end */';

const TSX_FILES = [
  'apps/web/src/components/system/EditorialShell.tsx',
  'apps/web/src/components/system/Prose.tsx',
  'apps/web/src/components/system/EditorialCard.tsx',
  'apps/web/src/components/editorial/ArticleSections.tsx',
  'apps/web/src/components/editorial/NextReading.tsx',
  'apps/web/src/components/editorial/NotPublished.tsx',
  'apps/web/src/components/editorial/ContactForm.tsx',
  'apps/web/src/components/editorial/UnsubscribePanel.tsx',
  'apps/web/src/app/(storefront)/about/page.tsx',
  'apps/web/src/app/(storefront)/about/[aboutSlug]/page.tsx',
  'apps/web/src/app/(storefront)/blog/page.tsx',
  'apps/web/src/app/(storefront)/blog/[postSlug]/page.tsx',
  'apps/web/src/app/(storefront)/education/[[...educationPath]]/page.tsx',
  'apps/web/src/app/(storefront)/policy/page.tsx',
  'apps/web/src/app/(storefront)/policy/[policySlug]/page.tsx',
  'apps/web/src/app/(storefront)/showrooms/page.tsx',
  'apps/web/src/app/(storefront)/showrooms/[showroomSlug]/page.tsx',
  'apps/web/src/app/(storefront)/contact/page.tsx',
  'apps/web/src/app/(storefront)/financing/page.tsx',
  'apps/web/src/app/(storefront)/protection-plan/page.tsx',
  'apps/web/src/app/(storefront)/unsubscribe/page.tsx',
];

const HITS = [];

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));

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

const raw = readFileSync(CSS_FILE, 'utf8');
const start = raw.indexOf(START);
const end = raw.indexOf(END);

if (start === -1 || end === -1 || end <= start) {
  HITS.push({ file: relative(repoRoot, CSS_FILE), line: 1, property: 'markers', problem: 'phase5 range markers missing' });
} else {
  const css = raw.slice(start, end);
  const lineOffset = raw.slice(0, start).split('\n').length - 1;
  const { clean, found } = declarations(css);
  for (const declaration of found) {
    if (declaration.property.startsWith('--')) continue;
    const problems = checkValue(declaration.property, declaration.value);
    for (const problem of problems) {
      HITS.push({
        file: relative(repoRoot, CSS_FILE),
        line: lineOffset + lineOf(clean, declaration.index),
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
