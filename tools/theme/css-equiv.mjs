// tools/theme/css-equiv.mjs
// Proves the light theme is unchanged: compile, resolve every var(--grp-*)
// back to its :root-declared value, drop the :root block, compare to baseline.
//
// NOTE on the sass invocation: `sass <src>:<dest>` writes ONLY to <dest> and
// produces nothing on stdout. To capture compiled CSS in-process we must use
// the bare single-argument form `sass <src>`, which streams the compiled CSS
// to stdout. This was verified empirically against sass 1.67.0 before writing
// this helper (see task-1-report.md).
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const SHEETS = [
  ['grappelli/sass/screen.scss', 'tools/theme/baseline/screen.css'],
  ['grappelli/sass/rtl.scss',    'tools/theme/baseline/rtl.css'],
];

function compile(src) {
  return execFileSync('./node_modules/.bin/sass',
    [src, '--style=compressed', '--no-source-map'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// Collect --name:value pairs from every :root / html[data-theme] block that
// represents the LIGHT theme (":root" only — dark blocks are ignored).
function lightTokens(css) {
  const map = new Map();
  for (const m of css.matchAll(/:root\{([^}]*)\}/g)) {
    for (const decl of m[1].split(';')) {
      const i = decl.indexOf(':');
      if (i > 0 && decl.startsWith('--')) {
        map.set(decl.slice(0, i).trim(), decl.slice(i + 1).trim());
      }
    }
  }
  return map;
}

// Strip :root blocks and any dark-theme block, then substitute var() refs.
function resolve(css, tokens) {
  let out = css
    .replace(/:root\{[^}]*\}/g, '')
    .replace(/html\[data-theme[^{]*\{[^}]*\}/g, '')
    .replace(/@media\(prefers-color-scheme:dark\)\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
  // Repeat until fixpoint: a token value may itself contain var().
  for (let pass = 0; pass < 8; pass++) {
    const before = out;
    out = out.replace(/var\((--[a-z0-9-]+)\)/g, (whole, name) =>
      tokens.has(name) ? tokens.get(name) : whole);
    if (out === before) break;
  }
  return out;
}

let failed = false;
for (const [src, baselinePath] of SHEETS) {
  if (!existsSync(baselinePath)) { console.error(`missing baseline ${baselinePath}`); process.exit(2); }
  const built = compile(src);
  const resolved = resolve(built, lightTokens(built)).trim();
  const baseline = readFileSync(baselinePath, 'utf8').trim();
  if (resolved === baseline) { console.log(`OK  ${src}`); continue; }
  failed = true;
  console.error(`FAIL ${src}: resolved output differs from baseline`);
  // Show the first divergence with context.
  for (let i = 0; i < Math.max(resolved.length, baseline.length); i++) {
    if (resolved[i] !== baseline[i]) {
      const a = Math.max(0, i - 120);
      console.error(`  at offset ${i}`);
      console.error(`  baseline: …${baseline.slice(a, i + 120)}…`);
      console.error(`  built   : …${resolved.slice(a, i + 120)}…`);
      break;
    }
  }
}
process.exit(failed ? 1 : 0);
