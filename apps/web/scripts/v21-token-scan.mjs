#!/usr/bin/env node
/**
 * apps/web/scripts/v21-token-scan.mjs
 *
 * The Phase 6 "tokens only" gate. It reads the console layer this phase wrote
 * and fails on a declaration that writes a raw colour, radius, shadow, duration
 * or font size outside a custom-property declaration.
 *
 * Scope:
 *   - styles/console-v21.css, the whole file (it is the phase's file).
 *   - styles/maihan-system.css, only the density variants this phase added
 *     (between the phase6:primitives markers).
 *   - every `style={{ … }}` block in the two mounted consoles and the loading
 *     shell. The mounted consoles were written before the token system and
 *     this phase owns their presentation, so the whole file is scanned.
 *
 * A custom-property declaration (`--x: …`) is a token declaration and may hold
 * the raw value. Everything else must read a token.
 *
 * Usage: node apps/web/scripts/v21-token-scan.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(webRoot, '..', '..');

const CSS_FILES = [
  { path: join(webRoot, 'src/styles/console-v21.css'), range: null },
  { path: join(webRoot, 'src/styles/console-v22.css'), range: null },
  { path: join(webRoot, 'src/styles/editorial-v24.css'), range: null },
  {
    path: join(webRoot, 'src/styles/maihan-system.css'),
    range: ['/* phase6:primitives:start */', '/* phase6:primitives:end */'],
  },
];

const TSX_FILES = [
  'apps/web/src/components/mgh/operator/AdminConsoleApp.tsx',
  'apps/web/src/components/mgh/operator/VendorPortalApp.tsx',
  'apps/web/src/components/mgh/operator/ConsoleSkeleton.tsx',
  'apps/web/src/components/mgh/operator/ConsoleStateSheet.tsx',
  'apps/web/src/components/mgh/operator/console-parts.tsx',
  'apps/web/src/components/mgh/operator/screens/GovernanceScreen.tsx',
  'apps/web/src/components/mgh/operator/screens/MigrationScreen.tsx',
  'apps/web/src/components/mgh/operator/screens/CmsScreen.tsx',
  'apps/web/src/components/mgh/operator/screens/CertificateReviewScreen.tsx',
  'apps/web/src/components/mgh/operator/screens/VendorOrdersScreen.tsx',
  'apps/web/src/components/mgh/operator/screens/VendorStatementScreen.tsx',
  'apps/web/src/components/mgh/operator/vendor-nav.ts',
  'apps/web/src/components/mgh/operator/vendor-format.ts',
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

/* The reduced-motion stop (`0.01ms`) is the system contract, not a designed
   duration: the rule exists to remove motion, so it is not a raw token. */
const isReducedMotionStop = (value) => /^\s*0\.01ms\s*(!important)?\s*$/.test(value);

const checkValue = (property, value) => {
  const problems = [];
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
  if (/^(transition|animation)/.test(property) && /\b\d+(?:\.\d+)?m?s\b/.test(value) && !isReducedMotionStop(value)) {
    problems.push('duration');
  }
  return problems;
};

for (const { path: cssFile, range } of CSS_FILES) {
  const raw = readFileSync(cssFile, 'utf8');
  let start = 0;
  let end = raw.length;
  if (range !== null) {
    start = raw.indexOf(range[0]);
    end = raw.indexOf(range[1]);
    if (start === -1 || end === -1 || end <= start) {
      HITS.push({ file: relative(repoRoot, cssFile), line: 1, property: 'markers', problem: 'phase6 range markers missing' });
      continue;
    }
  }
  const css = raw.slice(start, end);
  const lineOffset = raw.slice(0, start).split('\n').length - 1;
  const { clean, found } = declarations(css);
  for (const declaration of found) {
    if (declaration.property.startsWith('--')) continue;
    const problems = checkValue(declaration.property, declaration.value);
    for (const problem of problems) {
      HITS.push({
        file: relative(repoRoot, cssFile),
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
      // A value that reads a custom property is token-derived, even inline.
      if (/\bvar\(/.test(property)) continue;
      // A zero length is absence, not a designed value.
      if (/:\s*0\s*$/.test(property)) continue;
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
  for (const hit of HITS.slice(0, 60)) {
    console.error(`  ${hit.file}:${hit.line}  ${hit.property} (${hit.problem})  ${hit.value ?? ''}`);
  }
  process.exit(1);
}

console.log('token-scan: clean');
