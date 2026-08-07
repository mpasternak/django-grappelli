// tools/theme/check-invariant.mjs
//
// Two families of check, both about the default skin's four-region structure.
//
// 1. THE INVARIANT: no SCSS colour function may be applied to a $grp-*
//    variable outside Region A of _grp-default.scss. From Region C onwards a
//    $grp-* colour holds `var(--grp-*)`, and `lighten(var(--grp-x), 5)` is a
//    hard compile error. Note the wording: "applied to a $grp-* variable".
//    Colour maths on plain literals (grp-gradient-module-h4) is outside this
//    check by design — it cannot error and it cannot be themed either way.
//
// 2. REGION B/C SYNC: the token names are written twice, in the Region B map
//    and in the Region C re-point block, ~150 lines apart. One drift
//    direction fails loudly — a Region C entry with no map entry leaves an
//    unresolvable var() and css-equiv.mjs exits 1. The other is SILENT: a map
//    entry whose variable is never re-pointed keeps its literal value, so
//    downstream emits `#444` instead of `var(--grp-font-color)`, the
//    byte-equivalence gate passes (the baseline says `#444` too), and that
//    colour simply never changes in dark mode. Nothing else in the toolchain
//    notices, so it is asserted here.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const FNS = 'lighten|darken|rgba|mix|transparentize|saturate|desaturate|adjust-color|opacify';
const RE = new RegExp(`\\b(?:${FNS})\\(\\s*\\$grp-`, 'g');

const SKIN = 'grappelli/sass/partials/skins/_grp-default.scss';
const REGION_A_END = '/* === REGION A END === */';
const REGION_B_END = '/* === REGION B END === */';
const REGION_C_END = '/* === REGION C END === */';

let bad = 0;
const fail = (msg) => { console.error(msg); bad++; };

/* ── 1. THE INVARIANT ─────────────────────────────────────────────────── */

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) { if (!/mueller/.test(p)) walk(p, out); }
    else if (p.endsWith('.scss') && !p.endsWith('tinymce.scss')) out.push(p);
  }
  return out;
}

for (const file of walk('grappelli/sass')) {
  const text = readFileSync(file, 'utf8');
  const isSkin = file.endsWith('_grp-default.scss');
  const cut = isSkin ? text.indexOf(REGION_A_END) : -1;
  if (isSkin && cut < 0) { fail(`${file}: missing ${REGION_A_END} marker`); continue; }
  for (const m of text.matchAll(RE)) {
    if (isSkin && m.index < cut) continue;   // Region A is allowed
    const line = text.slice(0, m.index).split('\n').length;
    fail(`${file}:${line}: colour function on a $grp-* variable after Region A`);
  }
}

/* ── 2. REGION B/C SYNC ───────────────────────────────────────────────── */

// A value counts as a colour if it is a hex literal, the result of a colour
// function, or a bare CSS colour keyword. Deliberately generous: a false
// positive costs one explicit decision, a false negative costs a colour that
// silently never themes.
const COLOUR_KEYWORDS = new Set([
  'transparent', 'currentcolor', 'white', 'black', 'red', 'green', 'blue',
  'gray', 'grey', 'silver', 'maroon', 'olive', 'lime', 'aqua', 'teal',
  'navy', 'fuchsia', 'purple', 'orange', 'yellow', 'cyan', 'magenta',
]);
const COLOUR_FN = new RegExp(`\\b(?:${FNS}|rgb|hsl|hsla|color)\\s*\\(`);

function looksLikeColour(value) {
  const v = value.replace(/!default\s*$/, '').trim();
  if (/#[0-9a-fA-F]{3,8}\b/.test(v)) return true;
  if (COLOUR_FN.test(v)) return true;
  return COLOUR_KEYWORDS.has(v.toLowerCase());
}

const skin = readFileSync(SKIN, 'utf8');
const iA = skin.indexOf(REGION_A_END);
const iB = skin.indexOf(REGION_B_END);
const iC = skin.indexOf(REGION_C_END);

if (iA < 0 || iB < 0 || iC < 0) {
  for (const [name, i] of [['A', iA], ['B', iB], ['C', iC]]) {
    if (i < 0) fail(`${SKIN}: missing /* === REGION ${name} END === */ marker`);
  }
} else if (!(iA < iB && iB < iC)) {
  fail(`${SKIN}: region end markers are out of order (A@${iA} B@${iB} C@${iC})`);
} else {
  const lineOf = (offset) => skin.slice(0, offset).split('\n').length;
  // Blank out comment bodies so prose is never parsed as code, keeping every
  // byte (and therefore every line number and offset) in place.
  const blankComments = (s) => s
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length));
  const regionA = blankComments(skin.slice(0, iA));
  const regionB = blankComments(skin.slice(iA + REGION_A_END.length, iB));
  const regionC = blankComments(skin.slice(iB + REGION_B_END.length, iC));
  const offsetB = iA + REGION_A_END.length;
  const offsetC = iB + REGION_B_END.length;

  // Region B: the token map. Each entry must be "--grp-X": $grp-X.
  const mapTokens = new Set();
  const MAP_ENTRY = /^\s*"(--grp-[a-z0-9-]+)"\s*:\s*\$(grp-[a-z0-9-]+)\s*,?\s*$/gm;
  for (const m of regionB.matchAll(MAP_ENTRY)) {
    const [, token, variable] = m;
    if (token !== `--${variable}`) {
      fail(`${SKIN}:${lineOf(offsetB + m.index)}: map entry "${token}" is filled from $${variable}`);
    }
    if (mapTokens.has(token)) {
      fail(`${SKIN}:${lineOf(offsetB + m.index)}: duplicate map entry "${token}"`);
    }
    mapTokens.add(token);
  }
  if (mapTokens.size === 0) fail(`${SKIN}: Region B declares no tokens — is the map still there?`);

  // Region C: nothing but `$grp-X: var(--grp-X);`, and the names must agree.
  const regionCTokens = new Set();
  const REPOINT = /^\$(grp-[a-z0-9-]+)\s*:\s*var\(\s*(--grp-[a-z0-9-]+)\s*\)\s*;\s*$/;
  regionC.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('/*') || line.startsWith('*') || line.startsWith('//')) return;
    const lineNo = lineOf(offsetC) + i;
    const m = REPOINT.exec(line);
    if (!m) {
      fail(`${SKIN}:${lineNo}: Region C may only contain \`$grp-x: var(--grp-x);\` — found: ${line}`);
      return;
    }
    const [, variable, token] = m;
    if (token !== `--${variable}`) {
      fail(`${SKIN}:${lineNo}: $${variable} is re-pointed at ${token}`);
    }
    if (regionCTokens.has(token)) fail(`${SKIN}:${lineNo}: ${token} is re-pointed twice`);
    regionCTokens.add(token);
  });

  // (a) The two sets must be equal.
  for (const token of mapTokens) {
    if (!regionCTokens.has(token)) {
      fail(`${SKIN}: ${token} is emitted in Region B but never re-pointed in Region C — ` +
           `$${token.slice(2)} keeps its literal and will never change theme (silent; css-equiv cannot see this)`);
    }
  }
  for (const token of regionCTokens) {
    if (!mapTokens.has(token)) {
      fail(`${SKIN}: $${token.slice(2)} is re-pointed at ${token} in Region C, but Region B never emits that token`);
    }
  }

  // (c) Every colour-valued $grp-* declared in Region A must be a token.
  const A_ASSIGN = /^\$(grp-[a-z0-9-]+)\s*:\s*([^;]+);/gm;
  for (const m of regionA.matchAll(A_ASSIGN)) {
    const [, variable, value] = m;
    if (!looksLikeColour(value)) continue;
    if (!mapTokens.has(`--${variable}`)) {
      fail(`${SKIN}:${lineOf(m.index)}: $${variable} is a colour but has no --${variable} entry in the Region B map`);
    }
  }

  if (!bad) {
    console.log(`OK  Region B/C in sync (${mapTokens.size} tokens)`);
  }
}

if (bad) { console.error(`\n${bad} invariant violation(s)`); process.exit(1); }
console.log('OK  invariant holds');
