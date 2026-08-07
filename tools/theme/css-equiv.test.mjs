// tools/theme/css-equiv.test.mjs
// Self-test for the equivalence gate. Every case here actually shells out to
// `node tools/theme/css-equiv.mjs`, which actually shells out to the real
// `sass` binary — nothing is stubbed. Run from the repo root:
//
//   node tools/theme/css-equiv.test.mjs
//
// Mutates grappelli/sass files on disk for the duration of a single case,
// always restores them in a finally block, and does a final belt-and-braces
// `git status --porcelain` check at the end (best-effort — only meaningful
// if this is actually run inside the git worktree).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..'); // repo root (tools/theme/..)

const SCREEN = join(ROOT, 'grappelli/sass/screen.scss');
const DEFAULT_SKIN = join(ROOT, 'grappelli/sass/partials/skins/_grp-default.scss');
const GATE = join(ROOT, 'tools/theme/css-equiv.mjs');

let passCount = 0;
let failCount = 0;

function runGate() {
  try {
    const stdout = execFileSync('node', [GATE], { cwd: ROOT, encoding: 'utf8' });
    return { status: 0, stdout, stderr: '' };
  } catch (e) {
    return {
      status: e.status,
      stdout: e.stdout != null ? e.stdout.toString() : '',
      stderr: e.stderr != null ? e.stderr.toString() : '',
    };
  }
}

function withRestoredFile(path, mutate, fn) {
  const original = readFileSync(path, 'utf8');
  try {
    writeFileSync(path, mutate(original));
    return fn();
  } finally {
    writeFileSync(path, original);
  }
}

function check(name, condition, detail) {
  if (condition) {
    console.log(`PASS  ${name}`);
    passCount++;
  } else {
    console.log(`FAIL  ${name}`);
    if (detail) console.log(detail);
    failCount++;
  }
}

// --- Case 1: clean tree -> exit 0 -------------------------------------------------
{
  const r = runGate();
  check('1. clean tree -> exit 0', r.status === 0,
    `  exit=${r.status}\n  stdout=${r.stdout}\n  stderr=${r.stderr}`);
}

// --- Case 2: one-character colour change -> exit 1 (positive control) ------------
{
  const r = withRestoredFile(DEFAULT_SKIN,
    (text) => {
      const before = text;
      const after = text.replace('$grp-font-color: #444', '$grp-font-color: #445');
      if (after === before) throw new Error('fixture did not match $grp-font-color: #444 — test fixture is stale');
      return after;
    },
    runGate);
  check('2. one-character colour change -> exit 1', r.status === 1,
    `  exit=${r.status}\n  stdout=${r.stdout}\n  stderr=${r.stderr}`);
}

// --- Case 3: realistic Task-13-shaped dark block (shared mixin) -> exit 0 --------
// This is the C1 regression test: a top-level html[data-theme="dark"] rule
// PLUS a `@media (prefers-color-scheme: dark) { html[data-theme="auto"] {...} }`
// wrapper, both populated via the same shared mixin, appended to real SCSS
// and compiled through the real sass binary. Dark-only CSS must not affect
// the light-theme comparison.
{
  const darkBlock = `
@mixin grp-dark-tokens {
  --grp-x: #111;
  --grp-y: #222;
}
html[data-theme="dark"] {
  @include grp-dark-tokens;
}
@media (prefers-color-scheme: dark) {
  html[data-theme="auto"] {
    @include grp-dark-tokens;
  }
}
`;
  const r = withRestoredFile(SCREEN, (text) => text + darkBlock, runGate);
  check('3. Task-13-shaped dark block (mixin) -> exit 0 (C1 regression test)', r.status === 0,
    `  exit=${r.status}\n  stdout=${r.stdout}\n  stderr=${r.stderr}`);
}

// --- Case 4: C2 case — bare presence selector must now be an ORDINARY DIFF -------
// html[data-theme] .grp-module{...} applies under EVERY theme (Django always
// stamps data-theme onto <html>); it must never be silently stripped or
// silently compared away. Round 2: it is no longer a hard error either — it
// is light-affecting content, so it must flow into the comparison and show
// up as a normal exit-1 diff that names the offending rule.
{
  const c2Block = `\nhtml[data-theme] .grp-module { background-color: #ff0000; }\n`;
  const r = withRestoredFile(SCREEN, (text) => text + c2Block, runGate);
  check('4. C2 stray presence-selector -> exit 1 (ordinary diff, not a hard error)',
    r.status === 1,
    `  exit=${r.status}\n  stdout=${r.stdout}\n  stderr=${r.stderr}`);
  check('4b. C2 diff output names the offending rule on stdout',
    r.stdout.includes('html[data-theme] .grp-module') && r.stderr === '',
    `  exit=${r.status}\n  stdout=${r.stdout}\n  stderr=${r.stderr}`);
}

// --- Case 5: Task 14 toggle-icon selector group -> exit 1 (legitimate diff) ------
// A single rule whose comma-separated selector list mixes auto/dark/light
// branches. Only the "dark" branch is dark-only; the whole rule must NOT be
// stripped (auto and light are light-affecting), so this must land as an
// ordinary content diff requiring a baseline update — not exit 0 (it would
// be silently discarding real new content) and not exit 2 (there is nothing
// here the gate fails to understand; it's just new light-affecting CSS).
{
  const task14Block = `
html[data-theme="auto"] .theme-toggle svg.theme-icon-when-auto,
html[data-theme="dark"] .theme-toggle svg.theme-icon-when-dark,
html[data-theme="light"] .theme-toggle svg.theme-icon-when-light { display: block; }
`;
  const r = withRestoredFile(SCREEN, (text) => text + task14Block, runGate);
  check('5. Task 14 mixed auto/dark/light selector group -> exit 1 (not 0, not 2)',
    r.status === 1,
    `  exit=${r.status}\n  stdout=${r.stdout}\n  stderr=${r.stderr}`);
  check('5b. diff output shows the new rule (all three branches, incl. the dark one)',
    r.stdout.includes('theme-icon-when-auto') && r.stderr === '',
    `  exit=${r.status}\n  stdout=${r.stdout}\n  stderr=${r.stderr}`);
}

// --- Case 6: compound dark-only rule -> stripped -> exit 0 -----------------------
// html[data-theme="dark"] .foo{...} (a single, entirely dark-scoped
// selector, not a mixed comma list) must be recognised and fully stripped,
// same as the bare html[data-theme="dark"]{...} form.
{
  const compoundDarkBlock = `\nhtml[data-theme="dark"] .foo { color: #111111; }\n`;
  const r = withRestoredFile(SCREEN, (text) => text + compoundDarkBlock, runGate);
  check('6. compound dark-only rule (html[data-theme=dark] .foo) -> exit 0', r.status === 0,
    `  exit=${r.status}\n  stdout=${r.stdout}\n  stderr=${r.stderr}`);
}

// --- Final sanity: files restored, tree clean -------------------------------------
try {
  const gitStatus = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' });
  check('7. git status --porcelain is empty after all cases restored', gitStatus.trim() === '',
    `  git status --porcelain output:\n${gitStatus}`);
} catch (e) {
  console.log('  (skipped git status check: not run inside a git worktree, or git unavailable)');
}

console.log(`\n${passCount} passed, ${failCount} failed`);
process.exit(failCount ? 1 : 0);
