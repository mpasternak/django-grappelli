// tools/theme/css-equiv.mjs
// Proves the light theme is unchanged: compile, resolve every var(--grp-*)
// back to its :root-declared value, drop the :root block and any dark-theme
// block, compare to baseline.
//
// NOTE on the sass invocation: `sass <src>:<dest>` writes ONLY to <dest> and
// produces nothing on stdout. To capture compiled CSS in-process we must use
// the bare single-argument form `sass <src>`, which streams the compiled CSS
// to stdout. This was verified empirically against sass 1.67.0 before writing
// this helper (see task-1-report.md).
//
// OUTPUT CONTRACT: per the task interface ("exit 1 plus a unified diff on
// stdout"), the per-sheet OK/FAIL lines and the diff excerpt on failure are
// printed with console.log (stdout). Only genuine setup/tooling errors that
// are NOT a normal light-theme diff — a missing baseline file, or an
// unrecognised html[data-theme...] shape the gate does not know how to
// handle safely (see below) — go to stderr and exit 2, a distinct code from
// the ordinary "regression detected" exit 1. See task-1-report.md (fix
// round 1) for why exit 2 is kept separate from exit 1.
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

// Collect --name:value pairs from every :root block — the LIGHT theme
// values (dark-theme blocks never declare tokens inside :root).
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

// The exact, sanctioned shapes of dark-theme selectors. Dart Sass 1.67
// --style=compressed drops quotes from simple attribute-selector values
// (`html[data-theme="dark"]` compiles to `html[data-theme=dark]`), so the
// unquoted form is what actually appears in practice; the quoted forms are
// matched too, defensively, in case that normalisation ever changes.
const ATTR = (value) => `data-theme=(?:"${value}"|'${value}'|${value})`;

// A top-level rule switched on explicitly by data-theme="dark". Declarations
// only (no nested braces expected — custom-property/colour declarations
// don't contain literal `{`/`}`).
const DARK_RULE_RE = new RegExp(`html\\[${ATTR('dark')}\\]\\{[^{}]*\\}`, 'g');

// The prefers-color-scheme media query, matched ONLY when its entire content
// is exactly one html[data-theme="auto"] rule — i.e. the Task-13-shaped
// `@media (prefers-color-scheme: dark) { html[data-theme="auto"] { ... } }`.
// Dart Sass compressed output always inserts a space after the colon in a
// media feature (`@media(prefers-color-scheme: dark){...}`) regardless of
// source spacing — the regex must tolerate that, and must NOT require the
// inner rule to already be gone (ordering bug from the first version of
// this file: stripping the inner rule before matching the wrapper left an
// empty `@media(prefers-color-scheme: dark){}` shell that a same-pass,
// no-space regex could never match).
const DARK_MEDIA_RE = new RegExp(
  `@media\\(prefers-color-scheme:\\s*dark\\)\\{html\\[${ATTR('auto')}\\]\\{[^{}]*\\}\\}`, 'g');

// Remove exactly the sanctioned dark-theme constructs. Anything else that
// still looks like a data-theme attribute selector afterward — a bare
// presence selector (`html[data-theme] .foo{...}`), an unexpected value
// (`html[data-theme=light]`), a data-theme=auto rule outside the dark media
// query, multiple rules crammed into the media query, etc. — is NOT
// silently deleted and NOT silently left in the comparison (either of which
// would be a false pass or a false diff for the wrong reason). It is a hard,
// loud error: the gate does not know this shape and refuses to guess.
function stripDarkBlocks(css) {
  let out = css.replace(DARK_MEDIA_RE, '').replace(DARK_RULE_RE, '');
  const stray = out.match(/html\[data-theme[^\]]*\]/g);
  if (stray) {
    console.error('css-equiv: unexpected html[data-theme...] selector(s) found in compiled');
    console.error('output that this gate does not know how to handle safely:');
    for (const s of [...new Set(stray)]) console.error(`  ${s}`);
    console.error('Only html[data-theme=dark]{...} (anywhere) and a dark media query whose');
    console.error('entire content is exactly html[data-theme=auto]{...} are recognised.');
    console.error('Update tools/theme/css-equiv.mjs to handle this shape explicitly —');
    console.error('do not loosen the stray-selector check to make this pass silently.');
    process.exit(2);
  }
  return out;
}

// Strip :root and dark-theme blocks, then substitute var() refs.
function resolve(css, tokens) {
  let out = stripDarkBlocks(css.replace(/:root\{[^}]*\}/g, ''));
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
  console.log(`FAIL ${src}: resolved output differs from baseline`);
  // Show the first divergence with context.
  for (let i = 0; i < Math.max(resolved.length, baseline.length); i++) {
    if (resolved[i] !== baseline[i]) {
      const a = Math.max(0, i - 120);
      console.log(`  at offset ${i}`);
      console.log(`  baseline: …${baseline.slice(a, i + 120)}…`);
      console.log(`  built   : …${resolved.slice(a, i + 120)}…`);
      break;
    }
  }
}
process.exit(failed ? 1 : 0);
