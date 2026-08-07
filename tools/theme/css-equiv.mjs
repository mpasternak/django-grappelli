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
// printed with console.log (stdout), exit 1. Exit 2 is reserved for genuine
// structural impossibilities that mean the gate cannot run at all — right
// now, only a missing baseline file. It is NOT used for any particular
// selector shape (see fix round 2, task-1-report.md): a rule this gate
// doesn't specifically recognise is never a reason to refuse to compare —
// it is simply left in the text and, if it changes anything, shows up as an
// ordinary exit-1 diff like any other content change.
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

// Matches the `[data-theme=dark]` attribute selector fragment anywhere
// within a selector component. Dart Sass 1.67 --style=compressed drops
// quotes from simple attribute-selector values (`html[data-theme="dark"]`
// compiles to `html[data-theme=dark]`), so the unquoted form is what
// actually appears in practice; the quoted forms are matched too,
// defensively, in case that normalisation ever changes.
const ATTR_DARK_RE = /\[data-theme=(?:"dark"|'dark'|dark)\]/;

// The prefers-color-scheme:dark media query is removed IN FULL, whatever it
// wraps — anything inside it is dark-only by construction, even a rule
// scoped to data-theme="auto" (that value only ever matches when the OS is
// in dark mode in the first place, so content inside this media query can
// never affect what a light-theme user sees). Tolerates one level of brace
// nesting inside (a handful of flat rules). Dart Sass compressed output
// always inserts a space after the colon in the media feature
// (`@media(prefers-color-scheme: dark){...}`) regardless of source spacing.
const DARK_MEDIA_RE = /@media\(prefers-color-scheme:\s*dark\)\{(?:[^{}]|\{[^{}]*\})*\}/g;

// A single, non-nested rule: `<selector-list>{<declarations>}`. Declarations
// are assumed flat (no literal braces), consistent with the rest of this
// gate's compressed-CSS assumptions. Matched globally, this also finds
// rules nested one level inside an unrelated (non-dark) @media block —
// harmless, since a non-dark-only selector is simply returned unchanged,
// leaving the surrounding wrapper text untouched.
const RULE_RE = /([^{}]+)\{([^{}]*)\}/g;

// A rule is dark-only when EVERY comma-separated selector in its selector
// list is scoped by [data-theme=dark] somewhere — bare (`html[data-theme=
// dark]{...}`) or compound (`html[data-theme=dark] .foo{...}`). Attribute
// selectors here never contain a literal comma, so a naive split is safe.
function isDarkOnlySelector(selectorList) {
  return selectorList.split(',').every((part) => ATTR_DARK_RE.test(part));
}

// Strip DARK-ONLY content: constructs that can never affect what a
// light-theme (or auto-resolved-to-light, or no-theme-attribute) user sees.
// Deliberately narrow, and deliberately NOT a hard-error gate for anything
// else: a rule that mixes a dark-scoped selector with non-dark selectors in
// one comma list (e.g. the Task 14 toggle-icon rule, which lists auto/dark/
// light branches together) is left completely untouched, and so is a bare
// presence selector (`html[data-theme] .foo{...}`, which matches every
// theme) or any other data-theme value (`light`, an unexpected future
// value, …). All of that is light-affecting content, so it flows straight
// into the ordinary byte comparison below — if it's new, it shows up as an
// ordinary exit-1 diff pinpointing exactly what changed, which is the
// correct outcome for genuinely new light-affecting CSS. Silently
// discarding such a rule (the original bug) was the actual danger; refusing
// to run at all over its mere presence (the round-1 overcorrection) is not
// needed to fix that danger, and got in the way of legitimate work.
function stripDarkBlocks(css) {
  const noMedia = css.replace(DARK_MEDIA_RE, '');
  return noMedia.replace(RULE_RE, (whole, selector) =>
    isDarkOnlySelector(selector) ? '' : whole);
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

// Compile every sheet first, then resolve against the UNION of the tokens
// declared by all of them, merged in SHEETS order. That order is the browser's
// order: grappelli/templates/admin/base.html loads screen.css unconditionally
// and rtl.css only after it, for bidi languages. rtl.css therefore declares no
// :root token block of its own — deliberately, so it cannot re-declare every
// light token (Task 3) — and its var(--grp-*) references resolve against
// screen.css's :root at runtime. Resolving each sheet in isolation would leave
// those references unsubstituted and report a failure for CSS that is correct.
//
// This costs the gate no detection power: the token VALUES still come from
// compiled output, so a changed colour still changes the substituted bytes in
// every sheet that references it, and a var() with no declaration anywhere is
// still left unresolved and still fails the byte comparison.
const compiled = SHEETS.map(([src, baselinePath]) => {
  if (!existsSync(baselinePath)) { console.error(`missing baseline ${baselinePath}`); process.exit(2); }
  return { src, baselinePath, built: compile(src) };
});
const tokens = new Map();
for (const { built } of compiled) {
  for (const [name, value] of lightTokens(built)) tokens.set(name, value);
}

let failed = false;

// Only the FIRST sheet may emit the token block. Pooling tokens across sheets
// is what lets rtl.css reference them, but it also means a stray
// `@include grp-emit-light-tokens` in rtl.scss would resolve fine and pass
// silently — re-declaring every light token in the sheet the browser loads
// LAST, which is exactly what Task 3 exists to prevent. Task 3's grep is a
// one-off; this is the standing check.
compiled.slice(1).forEach(({ src, built }) => {
  const own = lightTokens(built);
  if (own.size === 0) return;
  failed = true;
  console.log(`FAIL ${src}: declares ${own.size} --grp-* token(s) in :root; ` +
    `only ${SHEETS[0][0]} may emit the token block (this sheet loads after it ` +
    `and would re-declare every light value, defeating the dark theme)`);
  console.log(`  first: ${[...own.keys()].slice(0, 3).join(', ')}`);
});
for (const { src, baselinePath, built } of compiled) {
  const resolved = resolve(built, tokens).trim();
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
