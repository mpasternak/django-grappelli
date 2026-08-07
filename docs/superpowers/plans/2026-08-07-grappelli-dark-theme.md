# Grappelli Dark Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Grappelli a dark theme driven by Django's own admin dark-mode switch, with one stylesheet and no parallel override sheet.

**Architecture:** Convert Grappelli's compile-time SCSS colour variables into CSS custom properties emitted on `:root`, so `html[data-theme="dark"]` can re-point every colour at runtime. All colour in the compiled sheet — the 47 pure-colour `$grp-*` variables *and* the 270 hardcoded literals scattered across 15 partials — must reach a token, or dark mode inherits light values. Icons are handled by recolouring the generated spritesheet at build time. The theme switch is Django's `admin/js/theme.js`, unmodified.

**Tech Stack:** Dart Sass 1.67 (pinned by `package-lock.json`), Grunt 1.5.3, grunt-spritesmith 6.10.0, Node 26, Django 5.2/6.0, Playwright for the rendered gates.

**Spec:** `docs/superpowers/specs/2026-08-07-grappelli-dark-theme-design.md` — read §Scope and §Architecture before Task 2.

## Global Constraints

- **Target upstream.** Branch `issue/1018-dark-theme` off `upstream/stable/5.0.x`; PR targets `issue/1018-compatibility-with-django-admin-dark-mode-switch`. Match Grappelli's existing code style; do not reformat untouched lines.
- **`npm install` requires `--legacy-peer-deps`** on npm ≥7 (pre-existing upstream `grunt-flake8` peer conflict). Never commit the resulting `package-lock.json` churn — `git checkout -- package-lock.json` before committing.
- **Never commit these paths** (already in `.git/info/exclude`): `/docs/superpowers/`, `/tools/theme/`, `/.superpowers/`, `/demo/`. They must not appear in the PR diff. Verify with `git status --porcelain` before every commit.
- **THE INVARIANT:** No SCSS colour function (`lighten`, `darken`, `rgba`, `mix`, `transparentize`, `saturate`, `desaturate`, `adjust-color`, `opacify`) **applied to a `$grp-* variable`** may execute after Region C of `_grp-default.scss`. All colour maths happens in Region A on real colour literals. Mixin bodies evaluate at `@include` time, which is after Region C — so a colour function inside a mixin body is a hard compile error.
- **THE GATE:** After every task from Task 2 onward, `node tools/theme/css-equiv.mjs` must exit 0. It proves the light theme is byte-identical to the pre-refactor baseline after resolving `var()` back to declared values. A task is not done until the gate passes.
- **Contrast is WCAG 2.x relative luminance**, never Rec.601 luma. Linearise each sRGB channel with `c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4`, weight `0.2126 R + 0.7152 G + 0.0722 B`, ratio `(Ll + 0.05) / (Ld + 0.05)`. Floors: 4.5:1 text, 3:1 non-text.
- **Token naming:** `--grp-<role>`, matching the existing `$grp-<role>` variable name where one exists. Name by role, never by derivation amount — `--grp-predelete-border-top`, never `--grp-predelete-lighten-4`.
- **Never switch branches in the work worktree.** `tools/theme/`, `demo/`, `docs/superpowers/` are tracked on `spec/issue-1018-dark-theme` but must stay present on disk while you work on `issue/1018-dark-theme`. Switching branches deletes them, taking the gate with them. A second worktree at `~/Programowanie/django-grappelli-issue-1018-spec` has `spec/issue-1018-dark-theme` checked out — commit tooling THERE by copying files across, never by switching branches here.
- **ASCII only in source files.** Upstream Grappelli uses plain ASCII everywhere in `grappelli/sass/` (its sole exception is one stray `´` in a prose comment). Section headers use the existing `/*  TITLE` + a line of `-` dashes style. Do not introduce box-drawing characters, em dashes, ellipses or smart quotes into `.scss`, `.js` or templates — a diff that looks foreign is a diff the maintainer distrusts. Markdown under `tools/theme/` and `docs/superpowers/` is exempt (never shipped).
- **Commit style:** short imperative subject referencing the area, e.g. `tokens: split compound border shorthands`. No Claude attribution trailers on the work branch — this becomes an upstream PR.

## Findings from Task 4 that change Tasks 5-9

**1. Eleven more colour-function calls, on raw literals.** Task 2 hoisted the 18 calls that operated on
`$grp-*` variables. These 11 operate on literals, so they compiled fine and were missed - and
`check-invariant.mjs` cannot see them, because it only matches `<fn>(\s*$grp-`. Each hard-errors the
moment its literal becomes a token. Hoist to Region A as part of the task that owns the file:

| task | sites |
|---|---|
| 5 | `screen.scss:145,146` (`darken(#309bbf,4)`), `301,307,308,347,351,352` (`lighten`/`darken(#222,...)`) |
| 7 | `_modules.scss:187` (`lighten(#cee9f2,5)`) |
| 8 | `_select2-admin.scss:399` (`darken(#333,10)`), `438` (`darken(#309bbf,10)`) |

`tools/theme/literal-inventory.md` gives the Region A expression for each of the 7 resulting tokens.

**2. Task 9 now depends on Task 5.** `rtl.scss:41,42,54,61` hardcode `#343434` and `#090909`, which are
the computed values of `lighten(#222,7)` and `darken(#222,10)` at `screen.scss:351,352`. Verified with
sass. Task 5 must create those tokens first; Task 9 then maps the RTL literals onto them, preserving the
"RTL introduces no new tokens" rule.

**3. `#222` is a foreground colour in exactly two places** - `_jquery-ui.scss:31` and `:42` are
`color: #222222`. Every other `#222` is a surface. They must diverge in dark mode. Task 8 owns this.

**4. `check-invariant.mjs` must be extended** (whichever of Tasks 5/7/8 gets there first) to also match
colour functions applied to raw literals outside Region A, or finding 1 recurs silently.

**5. Region D of `_grp-default.scss` still holds literals duplicating roles Task 4 named** -
`grp-gradient-dark` is `linear-gradient(#333,#222)`, `grp-form-field-box-shadow-focus` is `0 0 6px #ccc`.
Whoever tokenises Region D must reuse the inventory's names, not mint parallel ones.

**6. `rgba(51,51,51,.3)` at `_select2-admin.scss:284,291`** is decimal, so the hex scanner never saw it.
The inventory names it `--grp-overlay-shadow-color`. Task 8 owns it.

## Conversion Procedure (used by Tasks 5–9)

Every literal-to-token conversion task follows this exact procedure. It is written once here; each task names its files and its expected literal count.

1. Read the task's rows in `tools/theme/literal-inventory.md` (produced by Task 4). Each row is `file:line | literal | classification | token`.
2. For each row classified **map-existing**, replace the literal with the existing `$grp-*` variable. Do not introduce a new token.
3. For each row classified **new-token**: add the literal default to Region A of `_grp-default.scss`, add its `:root` line to Region B, add its Region C reassignment, then use the variable at the call site.
4. For each row classified **non-thematic**, leave it alone and record why in the inventory.
5. Literal colours passed as **mixin arguments** (`grp-background-gradient-icon-combo($sprite, #666, #444, …)`) are call-site literals — the argument must become the variable, not the mixin body.
6. Run `node tools/theme/css-equiv.mjs`. It must exit 0. A non-empty diff means a substitution changed a value; fix it before proceeding.
7. Run `node tools/theme/check-invariant.mjs`. It must exit 0.
8. Commit with `git add <the scss files>` — never `git add -A`.

---

### Task 1: Baseline and the equivalence gate

Nothing else can start safely until this exists. It is the only thing standing between a 16-file refactor and a silent light-theme regression.

**Files:**
- Create: `tools/theme/css-equiv.mjs`
- Create: `tools/theme/check-invariant.mjs`
- Create: `tools/theme/baseline/screen.css`, `tools/theme/baseline/rtl.css`
- Create: `tools/theme/README.md`

**Interfaces:**
- Consumes: nothing.
- Produces: `node tools/theme/css-equiv.mjs` → exit 0 if light CSS is unchanged, exit 1 plus a unified diff on stdout otherwise. `node tools/theme/check-invariant.mjs` → exit 0 if no colour function is reachable after Region C.

- [ ] **Step 1: Install dependencies and capture the baseline**

```bash
cd /Users/mpasternak/Programowanie/django-grappelli-issue-1018-dark-theme
npm install --legacy-peer-deps --no-audit --no-fund
git checkout -- package-lock.json
mkdir -p tools/theme/baseline
cp grappelli/static/grappelli/stylesheets/screen.css tools/theme/baseline/screen.css
cp grappelli/static/grappelli/stylesheets/rtl.css    tools/theme/baseline/rtl.css
```

- [ ] **Step 2: Verify the build is byte-reproducible before trusting the gate**

```bash
./node_modules/.bin/sass grappelli/sass/screen.scss:/tmp/s.css --style=compressed --no-source-map
cmp /tmp/s.css tools/theme/baseline/screen.css && echo REPRODUCIBLE
./node_modules/.bin/sass grappelli/sass/rtl.scss:/tmp/r.css --style=compressed --no-source-map
cmp /tmp/r.css tools/theme/baseline/rtl.css && echo REPRODUCIBLE
```

Expected: `REPRODUCIBLE` twice. `screen.css` is 131586 bytes. If either `cmp` fails, STOP and report — the whole gate design rests on this.

- [ ] **Step 3: Write the equivalence gate**

```js
// tools/theme/css-equiv.mjs
// Proves the light theme is unchanged: compile, resolve every var(--grp-*)
// back to its :root-declared value, drop the :root block, compare to baseline.
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const SHEETS = [
  ['grappelli/sass/screen.scss', 'tools/theme/baseline/screen.css'],
  ['grappelli/sass/rtl.scss',    'tools/theme/baseline/rtl.css'],
];

function compile(src) {
  return execFileSync('./node_modules/.bin/sass',
    [src, '--style=compressed', '--no-source-map', '--stdin-name=x'],
    { encoding: 'utf8', input: '' , stdio: ['ignore','pipe','pipe'] });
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
```

- [ ] **Step 4: Write the invariant checker**

```js
// tools/theme/check-invariant.mjs
// THE INVARIANT: no SCSS colour function may be applied to a $grp-* variable
// outside Region A of _grp-default.scss. Region A ends at the marker line.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const FNS = 'lighten|darken|rgba|mix|transparentize|saturate|desaturate|adjust-color|opacify';
const RE = new RegExp(`\\b(?:${FNS})\\(\\s*\\$grp-`, 'g');
const REGION_A_END = '/* === REGION A END === */';

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) { if (!/mueller/.test(p)) walk(p, out); }
    else if (p.endsWith('.scss') && !p.endsWith('tinymce.scss')) out.push(p);
  }
  return out;
}

let bad = 0;
for (const file of walk('grappelli/sass')) {
  const text = readFileSync(file, 'utf8');
  const isSkin = file.endsWith('_grp-default.scss');
  const cut = isSkin ? text.indexOf(REGION_A_END) : -1;
  if (isSkin && cut < 0) { console.error(`${file}: missing ${REGION_A_END} marker`); bad++; continue; }
  for (const m of text.matchAll(RE)) {
    if (isSkin && m.index < cut) continue;   // Region A is allowed
    const line = text.slice(0, m.index).split('\n').length;
    console.error(`${file}:${line}: colour function on a $grp-* variable after Region A`);
    bad++;
  }
}
if (bad) { console.error(`\n${bad} invariant violation(s)`); process.exit(1); }
console.log('OK  invariant holds');
```

- [ ] **Step 5: Prove the gate actually fails when it should**

```bash
node tools/theme/css-equiv.mjs && echo "PASS on clean tree (expected)"
# Deliberately break one colour, confirm the gate catches it:
sed -i.bak 's/^\$grp-font-color: #444/$grp-font-color: #445/' grappelli/sass/partials/skins/_grp-default.scss
node tools/theme/css-equiv.mjs; test $? -eq 1 && echo "GATE CATCHES REGRESSION (expected)"
mv grappelli/sass/partials/skins/_grp-default.scss.bak grappelli/sass/partials/skins/_grp-default.scss
node tools/theme/css-equiv.mjs && echo "PASS after restore (expected)"
```

Expected: all three echo lines print. A gate that never fails is not a gate.

- [ ] **Step 6: Write `tools/theme/README.md`**

Document: what each script proves, why the baseline is trustworthy (byte-reproducible build, verified in Step 2), the one legitimate reason the gate can fail during honest work (rewriting a `background:` shorthand into longhands changes reset semantics — the shorthand implicitly resets `background-color`, longhands do not), and the rule that the gate is never loosened to make a run pass.

- [ ] **Step 7: Commit to the spec branch, not the work branch**

```bash
# Commit tooling from the SPEC WORKTREE — never switch branches here.
SPEC=~/Programowanie/django-grappelli-issue-1018-spec
mkdir -p $SPEC/tools/theme && cp -R tools/theme/. $SPEC/tools/theme/
git -C $SPEC add -f tools/theme && git -C $SPEC commit -m "tools: <what changed>"
git status --porcelain   # must be empty on the work branch
```

---

### Task 2: Region restructure of `_grp-default.scss`

The heart of the refactor. Touches one file; the gate proves it changed nothing.

**Files:**
- Modify: `grappelli/sass/partials/skins/_grp-default.scss` (357 lines, full restructure)

**Interfaces:**
- Consumes: Task 1's gate.
- Produces: `@mixin grp-emit-light-tokens` (Region B, included only by `screen.scss`); `$grp-*` colour variables whose value is `var(--grp-*)`; the `/* === REGION A END === */` marker the invariant checker requires.

- [ ] **Step 1: Add the four region markers and the Region A end marker**

Restructure the file into:

```scss
/* ── REGION A: literal defaults and ALL colour maths ─────────────── */
...
/* === REGION A END === */

/* ── REGION B: token emission (included only by screen.scss) ─────── */
@mixin grp-emit-light-tokens { ... }

/* ── REGION C: re-point every colour variable at its token ───────── */
...

/* ── REGION D: rule emission and mixins ──────────────────────────── */
```

- [ ] **Step 2: Hoist the 26 colour-function calls out of mixin bodies into Region A**

These six mixins each compute derived colours in their bodies and will hard-error once Region C runs: `grp-form-button-style` (216), `grp-form-button-delete-style` (235), `grp-form-button-cancel-style` (254), `grp-form-button-reset-style` (273), `grp-gradient-predelete` (332), `grp-gradient-predelete-reverse` (336).

For each, move every `lighten(...)`/`darken(...)` into a Region A variable named by role, and have the mixin body reference the variable. Example shape:

```scss
/* Region A */
$grp-form-button-border-color: darken(#309bbf, 10) !default;
$grp-form-button-gradient-from: lighten(#309bbf, 10) !default;

/* Region D */
@mixin grp-form-button-style {
  border-color: $grp-form-button-border-color;
  background-image: linear-gradient($grp-form-button-gradient-from, $grp-form-button-background-color);
}
```

Note several of these collapse: all `*-hover` derived values are `#444`, and all footer-hover values are `#eee`. Do not create four identical tokens where one role token serves.

- [ ] **Step 3: Split the 8 compound border shorthands**

`$grp-group-border`, `$grp-group-border-closed`, `$grp-module-border`, `$grp-form-field-border`, `$grp-form-field-border-focus`, `$grp-button-border`, `$grp-button-border-hover`, `$grp-button-border-focus`.

Keep the compound's name and width literal; only the colour becomes a token:

```scss
/* Region A */  $grp-group-border-color: #ccc;
/* Region D */  $grp-group-border: 2px solid $grp-group-border-color;
```

Do **not** add `!default` to `$grp-group-border-color` (line 83) or `$grp-module-border-color` (line 91) — they lack it today, and adding it changes the override surface. Record this in the commit message.

- [ ] **Step 4: Convert the four utility classes to explicit `var()`**

`.grp-font-family` (~line 12), `.grp-font-color` (22), `.grp-font-color-quiet` (~28), `.grp-font-color-error` (~34) emit CSS where they sit, in Region A, so they would bake literals. **Leave them in place** and write the custom property directly:

```scss
.grp-font-color { color: var(--grp-font-color); }
```

This is deliberate and is why the spec's "relocate to Region D" was not followed: relocating moves rules in the compiled output and breaks the byte-equivalence gate, whereas custom-property resolution is not source-order dependent, so an in-place `var()` reference is both correct and output-stable. Add a one-line comment saying so, or the next reader will "fix" it.

- [ ] **Step 5: Write Region B and Region C for all 47 pure-colour variables**

Region B is a mixin, not a bare `:root` block, so `rtl.scss` cannot duplicate it (Task 3):

```scss
@mixin grp-emit-light-tokens {
  --grp-font-color: #{$grp-font-color};
  /* … 47 base + derived tokens … */
}
```

Region C reassigns each one: `$grp-font-color: var(--grp-font-color);`

- [ ] **Step 6: Add the Region B call site in `screen.scss` only**

```scss
:root { @include grp-emit-light-tokens; }
```

Place it immediately after the `@import "partials/skins/grp-default";` line.

- [ ] **Step 7: Run both gates**

```bash
node tools/theme/check-invariant.mjs   # expect: OK  invariant holds
node tools/theme/css-equiv.mjs         # expect: OK  ×2, exit 0
```

If `css-equiv` fails, the diff points at the exact offset. The overwhelmingly likely cause is a derived value hoisted with the wrong amount.

- [ ] **Step 8: Commit**

```bash
git add grappelli/sass/partials/skins/_grp-default.scss grappelli/sass/screen.scss
git commit -m "tokens: emit skin colours as CSS custom properties

Four-region structure. Colour maths stays in Region A on literals;
Region C re-points \$grp-* at var(). Mixin bodies evaluate at @include
time, i.e. after Region C, so their derived colours are hoisted to
Region A. Utility classes reference var() in place rather than moving,
to keep compiled output byte-stable.

Compiled light CSS is unchanged: verified by resolving var() back to
declared values and byte-comparing against the pre-refactor baseline."
```

---

### Task 3: Guard `rtl.scss` against duplicate token emission

**Files:**
- Modify: `grappelli/sass/rtl.scss:11`

**Interfaces:**
- Consumes: `@mixin grp-emit-light-tokens` from Task 2.
- Produces: nothing new.

- [ ] **Step 1: Confirm the duplication would occur**

```bash
grep -n 'grp-default' grappelli/sass/rtl.scss
./node_modules/.bin/sass grappelli/sass/rtl.scss:/tmp/rtl.css --style=compressed --no-source-map
grep -c ':root' /tmp/rtl.css
```

Expected: `rtl.scss:11` imports `grp-default`; `:root` count is 0 because Task 2 put the emission behind a mixin. If the count is not 0, the mixin is being included somewhere it should not be.

- [ ] **Step 2: Add a comment at `rtl.scss:11` recording the constraint**

```scss
/* grp-default is imported for its variables only — the token :root block is
   emitted by screen.scss via grp-emit-light-tokens, never here. rtl.css loads
   after screen.css and would otherwise re-declare every light token. */
@import "partials/skins/grp-default";
```

- [ ] **Step 3: Gate and commit**

```bash
node tools/theme/css-equiv.mjs
git add grappelli/sass/rtl.scss
git commit -m "rtl: document that token emission belongs to screen.scss only"
```

---

### Task 4: Literal inventory (blocks Tasks 5–9)

**Files:**
- Create: `tools/theme/literal-inventory.md`
- Create: `tools/theme/scan-literals.mjs`

**Interfaces:**
- Consumes: the token vocabulary established by Task 2.
- Produces: `tools/theme/literal-inventory.md`, one row per occurrence: `file:line | literal | map-existing <var> | new-token <name> | non-thematic <reason>`.

- [ ] **Step 1: Write the scanner**

```js
// tools/theme/scan-literals.mjs — emits a TSV of every colour literal in scope.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const SKIP = /_grp-default|_spritesheet|mueller|tinymce/;
function walk(d, o = []) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    statSync(p).isDirectory() ? walk(p, o) : (p.endsWith('.scss') && !SKIP.test(p) && o.push(p));
  }
  return o;
}
for (const f of walk('grappelli/sass')) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      console.log([`${f}:${i + 1}`, m[0].toLowerCase(), line.trim()].join('\t'));
    }
  });
}
```

- [ ] **Step 2: Verify the scanner finds exactly 270**

```bash
node tools/theme/scan-literals.mjs | wc -l    # expect 270
node tools/theme/scan-literals.mjs | cut -f2 | sort -u | wc -l   # expect 47 distinct
```

If either number differs, the scanner disagrees with the spec's measurement — investigate before classifying anything.

- [ ] **Step 3: Classify every row**

Write `tools/theme/literal-inventory.md` with one section per file, in the order Tasks 5–9 consume them. The four highest-frequency literals map to existing tokens and should account for roughly a third of all rows:

| literal | count | existing token |
|---|---|---|
| `#ffffff` | 40 | *(new — `--grp-body-background`, `--grp-group-background-color` already exists for some uses; classify per call site)* |
| `#eeeeee` | 22 | `$grp-module-background-color` |
| `#444444` | 18 | `$grp-font-color` |
| `#cccccc` | 17 | `$grp-module-border-color` |
| `#309bbf` | 8 | `$grp-link-color` |

`#ffffff` needs per-call-site judgement — it is variously the page background, a group background, a border highlight, and text on a dark chip. Do not map all 40 to one token.

- [ ] **Step 4: Commit the inventory to the spec branch**

```bash
# Commit tooling from the SPEC WORKTREE — never switch branches here.
SPEC=~/Programowanie/django-grappelli-issue-1018-spec
mkdir -p $SPEC/tools/theme && cp -R tools/theme/. $SPEC/tools/theme/
git -C $SPEC add -f tools/theme && git -C $SPEC commit -m "tools: <what changed>"
git status --porcelain   # must be empty on the work branch
```

---

### Task 5: Convert literals — core sheet and typography

**Files:**
- Modify: `grappelli/sass/screen.scss` (29 literals + 8 colour-function calls at lines 128, 143, 176–179, 270, 372)
- Modify: `grappelli/sass/partials/typography/_typo.scss` (2 literals + `lighten($grp-font-color-quiet, 7)` at line 10)
- Modify: `grappelli/sass/partials/typography/_base.scss` (7)
- Modify: `grappelli/sass/partials/library/_reset.scss` (5)

**Interfaces:**
- Consumes: Task 2's tokens, Task 4's inventory.
- Produces: `--grp-body-background` and whatever new role tokens the inventory assigns.

- [ ] **Step 1** Follow the Conversion Procedure above for these four files.
- [ ] **Step 2** `screen.scss:57` — `body { background: #fff; }` is the page background. It gets its own token `--grp-body-background`; do not fold it into `$grp-group-background-color`.
- [x] **Step 3 — ALREADY DONE in Task 2** (same reason as Task 7 step 2). `--grp-link-color-bright` exists and is used at `screen.scss:132, 274, 376`. Do not recreate it.
- [ ] **Step 4** `_reset.scss:` `mark { background-color: #ff9 }` — classify honestly; it is a browser-default reset, likely **new-token** since it is unreadable on dark.
- [ ] **Step 5** Run `node tools/theme/css-equiv.mjs` and `node tools/theme/check-invariant.mjs`; both exit 0.
- [ ] **Step 6** Commit: `git add grappelli/sass/screen.scss grappelli/sass/partials/typography grappelli/sass/partials/library/_reset.scss && git commit -m "tokens: convert literals in core sheet, typography and reset"`

---

### Task 6: Convert literals — tables and changelist

**Files:**
- Modify: `grappelli/sass/partials/layout/_tables.scss` (22)
- Modify: `grappelli/sass/partials/layout/_changelist.scss` (34 + `lighten($grp-font-color-quiet, 20)` at line 338)

**Interfaces:**
- Consumes: Task 2's tokens, Task 4's inventory.
- Produces: row-striping tokens consumed by nothing else.

- [ ] **Step 1** Follow the Conversion Procedure for both files.
- [ ] **Step 2** Row striping (`#f4f4f4`, `#fff`, `#ffd`) and the header gradient `linear-gradient(#eee, #e0e0e0)` are the changelist's core surface — these are the single most visible dark-mode surface, so name them precisely: `--grp-table-row-odd`, `--grp-table-row-even`, `--grp-table-row-highlight`, `--grp-table-header-gradient-from`, `--grp-table-header-gradient-to`.
- [ ] **Step 3** `_changelist.scss:361` composites `changelist-results.png` over `$grp-module-background-color` with `!important`. Leave the image reference alone — Task 12 owns it — but tokenize the colour underneath.
- [ ] **Step 4** Both gates exit 0.
- [ ] **Step 5** Commit: `git add grappelli/sass/partials/layout/_tables.scss grappelli/sass/partials/layout/_changelist.scss && git commit -m "tokens: convert literals in tables and changelist"`

---

### Task 7: Convert literals — modules, tools, buttons, forms

**Files:**
- Modify: `grappelli/sass/partials/layout/_modules.scss` (30 + 8 colour-function calls at 128, 266, 267, 448, 565, 566, 650, 660)
- Modify: `grappelli/sass/partials/layout/_tools.scss` (15)
- Modify: `grappelli/sass/partials/layout/_buttons.scss` (8)
- Modify: `grappelli/sass/partials/layout/_delete-confirmation.scss` (4)
- Modify: `grappelli/sass/partials/forms/_forms.scss` (10)
- Modify: `grappelli/sass/partials/forms/_autocompletes.scss` (2)

**Interfaces:**
- Consumes: Task 2's tokens, Task 4's inventory.
- Produces: the pre-delete border token family.

- [ ] **Step 1** Follow the Conversion Procedure for all six files.
- [x] **Step 2 — ALREADY DONE in Task 2.** These calls could not be deferred: they operate on variables Region C re-points, so the build hard-errors without them. Task 2 hoisted all of them. Do not redo, and do not create new tokens for them — that would duplicate.

  Corrections to what this step originally said, for the record: it is 7 predelete calls plus one that is not predelete at all (`_modules.scss:128` is `lighten($grp-module-border-color, 5)` → `--grp-module-border-top-color`); there are 6 predelete roles, not 5 (the sixth is `--grp-predelete-module-border-top-color`, `lighten …, 5` at `_modules.scss:448`); and every name carries a `-color` suffix — `--grp-predelete-border-top-color` and siblings — matching the `$grp-module-border-color` convention already in the file. A bare `--grp-predelete-border-top` would read like a compound shorthand.
- [ ] **Step 3** `_tools.scss:33-52` passes literals as mixin arguments to `grp-background-gradient-icon-combo($object-tools-add-link, #666, #444, …)`. Per Procedure step 5, the **argument** becomes the variable. The mixin body is not touched.
- [ ] **Step 4** Both gates exit 0.
- [ ] **Step 5** Commit: `git add grappelli/sass/partials/layout grappelli/sass/partials/forms && git commit -m "tokens: convert literals in modules, tools, buttons and forms"`

---

### Task 8: Convert literals — jQuery UI and select2 overrides

**Files:**
- Modify: `grappelli/sass/partials/custom/_jquery-ui.scss` (47)
- Modify: `grappelli/sass/partials/custom/_select2-admin.scss` (29)

**Interfaces:**
- Consumes: Task 2's tokens, Task 4's inventory.
- Produces: widget-surface tokens that Task 16 extends.

- [ ] **Step 1** Follow the Conversion Procedure for both files.
- [ ] **Step 2** `_jquery-ui.scss:200-207` passes literals as mixin arguments — same treatment as Task 7 step 3.
- [ ] **Step 3** `_jquery-ui.scss:101` references `ui-sortable-placeholder.png`. Leave the image alone; Task 12 owns it.
- [ ] **Step 4** These two files only *override* the vendored `jquery-ui.min.css`. Converting them does not fix what they never overrode — that gap is Task 16, driven by measurement rather than by reading a minified file. Do not attempt it here.
- [ ] **Step 5** Both gates exit 0.
- [ ] **Step 6** Commit: `git add grappelli/sass/partials/custom && git commit -m "tokens: convert literals in jquery-ui and select2 overrides"`

---

### Task 9: Convert literals — RTL

**Files:**
- Modify: `grappelli/sass/rtl.scss` (26 literals; already consumes `$grp-table-border-color` at 537 and `$grp-font-color` at 708)

**Interfaces:**
- Consumes: Task 2's tokens, Task 3's guard, Task 4's inventory.
- Produces: nothing new — RTL should reuse LTR tokens throughout.

- [ ] **Step 1** Follow the Conversion Procedure.
- [ ] **Step 2** `rtl.scss:159-176` passes literals as mixin arguments — same treatment as Task 7 step 3.
- [ ] **Step 3** RTL must introduce **no new tokens**. Every literal here has an LTR counterpart; if one appears not to, that is a finding worth reporting, not a reason to invent a token.
- [ ] **Step 4** Both gates exit 0 — this is the run that proves `rtl.css` is also byte-stable.
- [ ] **Step 5** Commit: `git add grappelli/sass/rtl.scss && git commit -m "tokens: convert literals in rtl sheet"`

---

### Task 9b: Tokenise the Region D mixin literals

Discovered after Task 9. The spec (SS1) required the gradient/shadow mixins to take tokenised stops, but
no task rozpisal it: Task 2 covered variables, compounds and colour-function hoists, and Task 4's scanner
deliberately skipped `_grp-default.scss` entirely. The gate cannot see this - the mixins compile correctly,
just permanently light.

**Impact if skipped:** module h2/h3 headers, collapse handlers and button gradients stay light grey in dark
mode. That is parsch's review complaint #2 verbatim.

**Files:** `grappelli/sass/partials/skins/_grp-default.scss` (Region D only)

**Scope:** 31 literals across 14 mixins -
`grp-gradient-module-h2`, `-h3`, `-h4`, `grp-gradient-module-h2-collapse-handler` and `-hover`,
`grp-gradient-module-h3-collapse-handler` and `-hover`, `grp-form-field-box-shadow`, `-focus`,
`grp-form-button-style`, `-delete-style`, `-cancel-style`, `-reset-style`, `grp-gradient-dark`.

- [ ] **Step 1** For each literal, reuse an existing token where the role matches - grep the 182 token
  names first. `#fff`, `#444`, `#eee`, `#ccc`, `#333`, `#222` almost certainly already have tokens.
- [ ] **Step 2** The gradient-stop pairs (`#e5e5e5`/`#dbdbdb`, `#bcdfeb`/`#a1d4e5`, `#cee9f2`/`#e1f0f5`)
  need new role-named stop tokens: `--grp-module-h2-gradient-from` / `-to` and siblings, per spec SS1.
- [ ] **Step 3** Region D runs after Region C, so THE INVARIANT still binds: no colour function on a
  `$grp-*` variable. `grp-gradient-module-h4` currently calls `lighten()` on literals - either hoist its
  two values into Region A or leave it and keep the documented exemption. Decide and record which.
- [ ] **Step 4** Gate must stay exit 0 and the token count must rise by exactly the number of genuinely
  new stop tokens.
- [ ] **Step 5** Commit: `tokens: tokenise the gradient and shadow mixin stops`

### Task 10: Route the spritesheet URL through a token

**Files:**
- Modify: `grappelli/sass/partials/library/_sprites.scss:26-46` (`grp-get-sprite`)
- Create: `tools/theme/spritesmith-template.handlebars` (custom `cssTemplate`)
- Modify: `Gruntfile.js` (point `sprite.all` at the template)
- Modify: `grappelli/sass/partials/skins/_grp-default.scss` (Region B gains `--grp-spritesheet`)

**Interfaces:**
- Consumes: Task 2's Region B.
- Produces: `--grp-spritesheet`, consumed by Task 11's dark token file.

- [ ] **Step 1: Find both places the sheet URL is emitted**

```bash
grep -n 'url(' grappelli/sass/partials/library/_sprites.scss
grep -n 'background-image' grappelli/sass/partials/library/_spritesheet.scss | tail -5
```

`grp-get-sprite` returns `url(#{$sprite-image}) x y` as one value; the generated `sprite-image` mixin emits `background-image: url(...)`. **Both** must emit `var(--grp-spritesheet)` or half the icons will not switch.

- [ ] **Step 2: Change `grp-get-sprite` to emit the token**

```scss
@return var(--grp-spritesheet) $sprite-offset-x $sprite-offset-y;
```

- [ ] **Step 3: Add a custom spritesmith template so regeneration does not revert Step 2**

`_spritesheet.scss` is generated. Copy the default template, change the `sprite-image` mixin to emit `background-image: var(--grp-spritesheet);`, keep `$spritesheet-image` as the raw path so Region B can interpolate it, and wire `cssTemplate` in `Gruntfile.js`. Without this, the next `grunt sprite` silently undoes the work.

- [ ] **Step 4: Emit the token in Region B**

```scss
--grp-spritesheet: url(#{$spritesheet-image});
```

- [ ] **Step 5: Confirm shorthand composition still works**

`background: var(--grp-spritesheet) 0 -16813px no-repeat` becomes a pending-substitution value, which is valid CSS. Verify one such rule survives compilation and appears in the output.

- [ ] **Step 6: Gate**

`css-equiv.mjs` resolves `--grp-spritesheet` back to the literal `url(...)`, so it must still exit 0.

- [ ] **Step 7: Commit**

```bash
git add grappelli/sass/partials/library/_sprites.scss grappelli/sass/partials/skins/_grp-default.scss Gruntfile.js
git commit -m "sprites: route the spritesheet URL through --grp-spritesheet"
```

---

### Task 11: Generate the dark spritesheet

**Files:**
- Create: `tools/theme/recolour-sheet.mjs` (the transform, unit-testable)
- Modify: `Gruntfile.js` (a task that runs it after `sprite:all`)
- Modify: `package.json` (image-processing devDependency)
- Create: `grappelli/sass/partials/library/_spritesheet-dark.scss` (generated: one variable)

**Interfaces:**
- Consumes: `--grp-spritesheet` from Task 10.
- Produces: `$spritesheet-dark-image`, consumed by Task 13's dark token file.

- [ ] **Step 1: Recolour the *generated sheet*, not the source icons**

This is a deliberate departure from a second `sprite:` target: transforming the output makes geometry equality a tautology, so no offset assertion is needed and spritesmith runs once.

- [ ] **Step 2: Implement the two-step transform**

```js
// step 1: flip HSL lightness, preserving hue and saturation
// step 2: raise lightness until the pixel clears 3:1 against the LIGHTEST
//         dark surface an icon can sit on (module header, #333) — a pure flip
//         leaves #bf3030 at 2.68:1 there, which fails.
// Alpha is preserved; fully transparent pixels are skipped so antialiased
// edges do not acquire a halo.
```

Use the WCAG formula from Global Constraints for the floor check.

- [ ] **Step 3: Unit-test the transform against the known values**

```js
// tools/theme/recolour-sheet.test.mjs
// After step 1 only (documented expectations from the spec):
//   #4a4a4a -> #b5b5b5   (6.91:1 on #2b2b2b)
//   #4f9e2f -> #81d061   (7.50:1)
//   #309bbf -> #40abcf   (5.36:1)
//   #bf3030 -> #cf4040   (3.01:1 on #2b2b2b, 2.68:1 on #333 — FAILS)
// After step 2: every non-transparent pixel clears 3:1 on #333.
```

Run it. The red case failing after step 1 and passing after step 2 is the whole point of the test — if it passes after step 1, step 2 is not running.

- [ ] **Step 4: Wire into Grunt, sharing the timestamp**

The Gruntfile already computes `unixTimestamp` once at module load. Use the **same** constant for `spritesheet-dark-${unixTimestamp}.png` and write `_spritesheet-dark.scss` containing only:

```scss
$spritesheet-dark-image: '../images/spritesheet-dark-<ts>.png';
```

Hand-writing this filename anywhere is forbidden — it goes stale on the first regeneration and 404s every icon in dark mode.

- [ ] **Step 5: Generate and eyeball**

```bash
./node_modules/.bin/grunt sprite
ls -la grappelli/static/grappelli/images/spritesheet-dark-*.png
```

Open the PNG. Icons should be light-on-transparent, teal still teal, red still red.

- [ ] **Step 6: Gate and commit**

`css-equiv.mjs` must still exit 0 — the dark sheet is not referenced by the light theme yet.

```bash
git checkout -- package-lock.json
git add Gruntfile.js package.json grappelli/sass/partials/library/_spritesheet-dark.scss grappelli/static/grappelli/images/spritesheet-dark-*.png
git commit -m "sprites: generate a contrast-corrected dark spritesheet at build time"
```

---

### Task 12: Dark variants for background rasters

**Files:**
- Modify: `Gruntfile.js` (extend the recolour task)
- Modify: `grappelli/sass/partials/layout/_changelist.scss:361`, `partials/custom/_jquery-ui.scss:101`, `partials/layout/_tables.scss:460`, `partials/forms/_autocompletes.scss:54`, `grappelli/sass/rtl.scss:801`
- Modify: `grappelli/sass/partials/skins/_grp-default.scss` (Region B gains one token per asset)

**Interfaces:**
- Consumes: Task 11's transform.
- Produces: `--grp-bg-changelist-results`, `--grp-bg-sortable-placeholder`.

- [ ] **Step 1** Run `changelist-results.png` and `ui-sortable-placeholder.png` through the Task 11 transform; emit each behind a token.
- [ ] **Step 2** `nav-grabber.gif` (`_tables.scss:460`) — animated GIFs are not recoloured. Leave it and let Task 15's sweep judge whether the texture is acceptable on dark.
- [ ] **Step 3** `loading-small.gif` (`_autocompletes.scss:54`, `rtl.scss:801`) sits on `#fdfdfd`. Tokenize the **surrounding background**; the spinner itself is neutral and needs no variant.
- [ ] **Step 4** Both gates exit 0.
- [ ] **Step 5** Commit: `git add ... && git commit -m "images: dark variants for changelist and sortable backgrounds"`

---

### Task 13: Dark token values, the Django bridge, and the contrast gate

**Files:**
- Create: `grappelli/sass/partials/skins/_grp-tokens-dark.scss`
- Create: `tools/theme/check-contrast.mjs` (Gate 2)
- Modify: `grappelli/sass/screen.scss` (import the dark partial)
- Modify: `grappelli/sass/partials/skins/_grp-default.scss` (Region B gains the 9 Django properties)

**Interfaces:**
- Consumes: every token from Tasks 2, 5–12.
- Produces: `@mixin grp-dark-tokens`; `html[data-theme="dark"]` and the `auto` media query.

- [ ] **Step 1: Write the dark values using the three rules**

Neutrals from one dark ramp indexed by the light value's *role*, remembering that several light-theme "darker = raised" relationships flip direction. Semantic and brand hues keep hue and saturation at raised lightness. Then the contrast floor.

- [ ] **Step 2: Emit through a shared mixin so `dark` and `auto` cannot drift**

```scss
@mixin grp-dark-tokens { /* every token */ }
html[data-theme="dark"] { @include grp-dark-tokens; }
@media (prefers-color-scheme: dark) {
  html[data-theme="auto"] { @include grp-dark-tokens; }
}
```

- [ ] **Step 3: Bridge all nine Django custom properties, in BOTH themes**

`--body-bg`, `--body-fg`, `--body-quiet-color`, `--border-color`, `--darkened-bg`, `--error-fg`, `--primary`, `--primary-fg`, `--selected-bg`. Django's `autocomplete.css` consumes all nine; PR #1079 mapped five, dark only, which leaves select2 chips, the highlighted option and error text browser-default in light mode too.

- [ ] **Step 4: Write Gate 2**

`tools/theme/check-contrast.mjs` parses both token files, pairs each foreground token with the surface token it is painted on (the pairing table lives in the script and is itself reviewable), and asserts 4.5:1 text / 3:1 non-text using the WCAG formula from Global Constraints. Run against **both** themes; record pre-existing light failures without fixing them.

- [ ] **Step 5: Run all three gates**

```bash
node tools/theme/check-invariant.mjs
node tools/theme/css-equiv.mjs     # light must STILL be byte-identical
node tools/theme/check-contrast.mjs
```

- [ ] **Step 6: Commit**

```bash
git add grappelli/sass/partials/skins/_grp-tokens-dark.scss grappelli/sass/partials/skins/_grp-default.scss grappelli/sass/screen.scss
git commit -m "dark: token values, Django custom-property bridge, contrast floor"
```

---

### Task 14: Wire Django's theme switch

**Files:**
- Modify: `grappelli/templates/admin/base.html`
- Create: `grappelli/sass/partials/skins/_grp-theme-toggle.scss`
- Modify: `grappelli/sass/screen.scss` (import it)

**Interfaces:**
- Consumes: Task 13's `html[data-theme]` selectors.
- Produces: the rendered toggle that Task 15 screenshots.

- [ ] **Step 1** Load `<script src="{% static "admin/js/theme.js" %}"></script>` **non-deferred in `<head>`**, mirroring Django's `admin/base.html:9`. This is what prevents the wrong-theme flash; do not add a bespoke early inline script.
- [ ] **Step 2** Copy Django's three `<symbol>` defs (`#icon-auto`, `#icon-moon`, `#icon-sun`, Django `admin/base.html:119-121`) into the body inside `<svg class="base-svgs">`. Without them `color_theme_toggle.html` renders dangling `<use>` refs.
- [ ] **Step 3** `{% include "admin/color_theme_toggle.html" %}` inside `#grp-user-tools`, wrapped in an overridable `{% block %}`.
- [ ] **Step 4** Write `_grp-theme-toggle.scss`: style `.theme-toggle` to Grappelli's header idiom, and supply the `.theme-icon-when-*` display rules plus `.visually-hidden`, which Grappelli lacks because it does not load Django's `base.css`.
- [ ] **Step 5** **Ship no login-page toggle.** Django gates `color_theme_toggle.html` behind `{% if has_permission %}` (`base.html:39-67`), which is false on login, so vanilla Django shows none either. Grappelli hiding `#grp-header` on login already matches. Popups need nothing: `theme.js` sits outside the `{% if not is_popup %}` guard.
- [ ] **Step 6** Gates: `css-equiv.mjs` will now legitimately fail, because `_grp-theme-toggle.scss` adds new light-theme rules. **This is the one sanctioned baseline update in the plan.** Regenerate the baseline, record the exact added rules in `tools/theme/README.md`, and confirm the diff contains *only* toggle rules.
- [ ] **Step 7** Commit: `git add grappelli/templates/admin/base.html grappelli/sass/partials/skins/_grp-theme-toggle.scss grappelli/sass/screen.scss && git commit -m "theme: wire Django's admin dark mode switch"`

---

### Task 15: Demo project and the rendered gates

**Files:**
- Create: `demo/` (excluded from the PR)
- Create: `tools/theme/sweep.mjs` (Gate 3), `tools/theme/shoot.mjs` (Gate 4)

**Interfaces:**
- Consumes: Tasks 13 and 14.
- Produces: the screenshot matrix attached to the PR; the jQuery UI leak list Task 16 consumes.

- [ ] **Step 1** Build a Django project in `demo/` exercising: FK inlines, M2M, related and autocomplete widgets, list filters, date hierarchy, search, delete confirmation. `test_project/` has only a `settings.py`, so there is nothing to reuse.
- [ ] **Step 2** Gate 3 — for every element, measure computed foreground against computed background with the WCAG formula; report failures per theme. Run against light too; record pre-existing light failures without fixing them.
- [ ] **Step 3** Gate 4 protocol, or it flakes: pinned Chromium, fixed viewport and DPR, animations disabled (`loading-small.gif` animates), clock frozen (the dashboard shows timestamps, the date hierarchy shows today), dynamic regions masked. Then zero tolerance.
- [ ] **Step 4** Capture the matrix in both themes: login, dashboard, changelist+filters, changelist+search, change form+inlines, related/autocomplete, date hierarchy, delete confirmation, nav+breadcrumbs.
- [ ] **Step 5** Verify each of parsch's seven defects is visibly closed, one screenshot each.
- [ ] **Step 6** Commit tooling to the spec branch (`demo/` and `tools/theme/` are both excluded from the PR).

---

### Task 16: Close the jQuery UI leaks that Gate 3 found

**Files:**
- Modify: `grappelli/sass/partials/custom/_jquery-ui.scss`

**Interfaces:**
- Consumes: Task 15's Gate 3 failure list.
- Produces: nothing new.

- [ ] **Step 1** `base.html:11` loads the vendored `jquery-ui.min.css` **before** `screen.css`, carrying `#fff`, `#333`, `#c5c5c5`, `#dad55e`, `#fffa90`. Any rule `_jquery-ui.scss` never overrode leaks light into dark.
- [ ] **Step 2** Add token-based overrides for exactly the selectors Gate 3 flagged. Do not audit the minified file by reading it, and do not fork or re-theme it — that is a maintenance burden parsch has not asked for.
- [ ] **Step 3** Re-run Gate 3; the flagged selectors must clear. Re-run `css-equiv.mjs` against the Task 14 baseline.
- [ ] **Step 4** Commit: `git add grappelli/sass/partials/custom/_jquery-ui.scss && git commit -m "dark: override jquery-ui rules that leak light values"`

---

### Task 17: Rebuild artifacts and write the docs

**Files:**
- Modify: `grappelli/static/grappelli/stylesheets/screen.css`, `rtl.css`
- Modify: `docs/customization.rst`, `docs/javascripts.rst`, `docs/changelog.rst`

**Interfaces:**
- Consumes: everything.
- Produces: the PR-ready tree.

- [ ] **Step 1** `npm run sass`, then confirm the committed CSS matches a fresh compile byte-for-byte (the property Task 1 Step 2 established).
- [ ] **Step 2** `docs/customization.rst` — the dark theme, the token layer, and **the one real API narrowing**: a downstream project calling `darken($grp-link-color, …)` in its own sass after importing Grappelli's will now break, because the exported value is `var()`. This must be documented; it is the only user-visible regression in the change.
- [ ] **Step 3** `docs/javascripts.rst` — Grappelli now loads Django's `admin/js/theme.js`; Grappelli ships no theme JavaScript of its own.
- [ ] **Step 4** `docs/changelog.rst` — one entry.
- [ ] **Step 5** Final check that the PR diff is clean:

```bash
git status --porcelain              # empty
git diff --stat upstream/stable/5.0.x...HEAD | tail -1
git diff --name-only upstream/stable/5.0.x...HEAD | grep -E 'superpowers|tools/theme|demo/' && echo "LEAK — excluded path in diff" || echo "clean"
```

- [ ] **Step 6** Commit: `git add grappelli/static docs && git commit -m "docs: dark theme, and rebuild stylesheets"`

---

## Self-Review

**Spec coverage.** §Scope → Tasks 4–9. §Architecture 1 (regions) → Task 2. §2 (census, compounds) → Task 2 steps 3. §3 (dark value rules, WCAG) → Task 13, Global Constraints. §4 (Django bridge, 9 properties) → Task 13 step 3. §5 (jQuery UI) → Tasks 8 and 16. §6 (background rasters) → Task 12. §7 (icons, two-step transform, plumbing) → Tasks 10–11. §8 (switch, no login toggle) → Task 14. Gate 1 → Task 1. Gate 2 → Task 13 step 4. Gates 3–4 → Task 15. Deliverables → Task 17. Branch mechanics → Global Constraints and Task 17 step 5.

**Known deviation from the spec, deliberate:** the spec's §1 says relocate the four utility classes to Region D. Task 2 Step 4 keeps them in place with explicit `var()` instead, because relocation reorders compiled output and would defeat Gate 1, while custom-property resolution is not source-order dependent. Same correctness, strictly better verifiability. Recorded here so a reviewer does not read it as a miss.

**One sanctioned baseline update:** Task 14 Step 6, when the toggle stylesheet legitimately adds light-theme rules. Every other task must leave the baseline untouched.

**Ordering risk:** Task 4's inventory depends on Task 2's token vocabulary, so it cannot move earlier. Tasks 5–9 are independent of each other but all touch Region A of `_grp-default.scss` when they add new tokens, so they must run serially — which is what subagent-driven-development enforces anyway.
