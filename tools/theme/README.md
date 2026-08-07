# Dark theme refactor tooling

This directory holds the verification gate that every other task in the
dark-theme plan (issue 1018) must pass before its work is considered safe.
It is **not** shipped to users and must never appear in the diff of the
`issue/1018-dark-theme` work branch — see "Where this lives" below.

## What each script proves

### `css-equiv.mjs` — the light-theme equivalence gate

Proves that the *light* theme's rendered CSS is byte-for-byte unchanged by
whatever refactor is in flight, even though the SCSS source has moved from
hard-coded colours to CSS custom properties (`--grp-*`) so a dark variant can
be layered on top.

It does this by:

1. Compiling `grappelli/sass/screen.scss` and `grappelli/sass/rtl.scss` with
   `sass --style=compressed --no-source-map` (the same flags used to produce
   the shipped, committed CSS).
2. Collecting every `--grp-*` custom property declared in `:root { … }` —
   these are, by construction, the light-theme values.
3. Deleting the `:root` block, then deleting exactly two sanctioned
   dark-theme shapes from the compiled CSS:
   - a top-level `html[data-theme="dark"]{...}` rule (Dart Sass compressed
     output normalises this to `html[data-theme=dark]{...}`, unquoted — both
     forms are matched), anywhere in the sheet;
   - a `@media (prefers-color-scheme: dark) { ... }` wrapper, but **only**
     when its entire content is exactly one
     `html[data-theme="auto"]{...}` rule — nothing more, nothing less.

   At Task 1 time neither shape exists yet, so this stripping is a no-op;
   later tasks (starting around Task 13) introduce both. **Anything else
   that still looks like an `html[data-theme...]` selector after this
   stripping is a hard error** (see "Fail loud on unrecognised
   `html[data-theme...]` shapes" below) — it is never silently deleted and
   never silently left in the comparison.
4. Substituting every remaining `var(--grp-*)` reference with the light value
   collected in step 2, repeating to a fixpoint (a token's value may itself
   reference another token).
5. Comparing the result, byte-for-byte, against the checked-in baseline in
   `tools/theme/baseline/`.

**Output contract.** Per the task interface ("exit 1 plus a unified diff on
stdout"): the per-sheet `OK`/`FAIL` lines and, on failure, the diff-style
excerpt around the first differing byte offset, are all printed to
**stdout**, and the process exits 1. This is the *only* documented contract
for "the light theme changed" — code and docs are kept in agreement here
deliberately, after an earlier version of this file sent that output to
stderr while the interface said stdout (fix round 1, see `task-1-report.md`).
Setup/tooling problems that are a different kind of failure altogether — a
missing baseline file, or an `html[data-theme...]` shape the gate does not
recognise (see below) — go to **stderr** and exit **2**, a distinct code
from the normal "regression detected" exit 1, precisely so a caller (or a
human) can tell "the light theme actually changed" apart from "the gate
itself needs updating before it can tell you anything trustworthy."

**Fail loud on unrecognised `html[data-theme...]` shapes.** The dark-block
stripping in step 3 is deliberately narrow: it recognises exactly the two
shapes above and nothing else. If the compiled CSS contains any other
`html[data-theme...]` construct — a bare presence selector
(`html[data-theme] .foo{...}`, which Django's theme switch means matches
*every* theme including light, since it always stamps `data-theme` onto
`<html>`), an unexpected value (`html[data-theme=light]`), an `auto` rule
outside the dark media query, extra rules crammed into the media query,
etc. — `css-equiv.mjs` refuses to guess. It prints every offending selector
to stderr and exits 2. This is intentional: a looser regex here previously
matched (and silently deleted) `html[data-theme] .grp-module{...}` just
because it *started with* `html[data-theme`, which let a rule that applies
under every theme slip past the gate as an undetected `OK`. Do not widen the
matching regexes to make an unrecognised shape disappear quietly — extend
`stripDarkBlocks()` in `css-equiv.mjs` to explicitly understand the new
shape instead, once it's clear what shape a later task actually needs.

**Why the baseline is trustworthy.** The baseline files
(`tools/theme/baseline/screen.css`, `tools/theme/baseline/rtl.css`) are exact
copies of the CSS shipped in
`grappelli/static/grappelli/stylesheets/{screen,rtl}.css` *before* any
dark-theme work began. Before relying on them we verified the build is
byte-reproducible: compiling `grappelli/sass/screen.scss` and
`grappelli/sass/rtl.scss` from a clean tree with
`sass --style=compressed --no-source-map` reproduces the committed CSS
exactly — `cmp` reports no difference, and `screen.css` is exactly 131586
bytes (rtl.css is 30984 bytes) both before and after compiling. This was
checked twice: once by hand before this task started, and again as part of
this task (see `task-1-report.md` for the transcript). Without
byte-reproducibility the entire gate design collapses, because "resolved
output equals baseline" would only ever be a coincidence.

We deliberately proved the gate can fail, too (see Step 5 in the task):
changing `$grp-font-color: #444` to `#445` in
`grappelli/sass/partials/skins/_grp-default.scss` makes `css-equiv.mjs` exit
1 on both stylesheets, with a diff pinpointing the changed byte. A gate that
cannot fail is worthless; this one has been proven to fail exactly when it
should, and to pass again once the regression is reverted.

**The one legitimate reason the gate can fail during honest, correct work:**
rewriting a `background:` shorthand declaration into its longhand
equivalents (e.g. `background-color`, `background-image`, `background-position`,
`background-repeat`, ...) changes reset semantics even when the *visible*
colour is unchanged. The `background` shorthand implicitly resets every
sub-property it does not mention back to its initial value; the longhand
forms do not reset anything you don't explicitly write. If a refactor step
needs to split `background` into longhands (for instance, to vary only
`background-color` between light and dark while keeping the other
sub-properties fixed), the *textual* CSS output can differ from the baseline
even though nothing visible changes for the light theme. This is the only
sanctioned reason to touch the baseline files, and it must be done
consciously: re-derive the baseline from the new, deliberately-equivalent
source, confirm by hand (e.g. in a browser or a computed-style diff) that
the rendered result is unchanged, then commit the updated baseline together
with the SCSS change and an explanation in the commit message.

**The gate is never loosened to make a run pass.** Do not relax the regexes
in `resolve()`, do not add exceptions, do not compare a "normalized" or
"sorted" version of the CSS, and do not delete/skip a stylesheet from
`SHEETS`. If the gate fails and the failure is not the sanctioned
shorthand-to-longhand case above, the SCSS change is wrong and must be
fixed, not the gate.

### `check-invariant.mjs` — the colour-function invariant checker

Proves that no SCSS colour function (`lighten`, `darken`, `rgba`, `mix`,
`transparentize`, `saturate`, `desaturate`, `adjust-color`, `opacify`) is
ever applied to a `$grp-*` Sass variable outside "Region A" of
`grappelli/sass/partials/skins/_grp-default.scss` (the region ending at the
`/* === REGION A END === */` marker comment).

The reason this matters: Sass colour functions run once, at compile time,
against whatever value the variable holds. If a colour function is scattered
throughout the codebase, it is baked into the compiled CSS as a fixed value
and cannot be re-derived per-theme at runtime. Consolidating every such call
into Region A of the default skin file means all colour arithmetic happens
in one place, at the point where `$grp-*` variables are defined — which
later tasks turn into CSS custom properties that a `[data-theme="dark"]`
selector or `prefers-color-scheme: dark` media query can override, with the
computed shades following without re-invoking Sass.

**Current status (Task 1 baseline):** at this point in the refactor,
`_grp-default.scss` does not yet contain the `REGION A END` marker, and
colour functions on `$grp-*` variables are still scattered across
`screen.scss`, `_changelist.scss`, `_modules.scss`, `_typo.scss`, and
`_grp-default.scss` itself. Running `check-invariant.mjs` today correctly
reports the missing-marker error plus the pre-existing violations (19 at the
time this tooling was built) and exits 1. That is expected: consolidating
those calls into Region A is the job of the tasks that follow this one, and
`check-invariant.mjs` is the tool they use to know when they've succeeded.
It is not required to pass until the refactor that adds the marker and
moves the calls has happened.

### Self-test: `css-equiv.test.mjs`

`css-equiv.mjs` is itself gate-critical tooling, so it has its own
regression test, `tools/theme/css-equiv.test.mjs`. It shells out to the real
`node tools/theme/css-equiv.mjs`, which shells out to the real `sass`
binary — nothing about sass or the gate is stubbed. It covers:

1. Clean tree → exit 0.
2. A one-character colour change (`$grp-font-color: #444` → `#445`) → exit 1
   (positive control — proves the gate can fail at all).
3. A realistic Task-13-shaped dark block — a top-level
   `html[data-theme="dark"]{...}` rule plus a
   `@media (prefers-color-scheme: dark) { html[data-theme="auto"] {...} }`
   wrapper, both populated from one shared mixin, appended to real SCSS and
   compiled for real → exit 0 (dark-only CSS must not affect the light
   comparison; this is the regression test for the "empty media-query shell"
   bug fixed in round 1).
4. The exact stray-selector case that previously slipped through silently —
   `html[data-theme] .grp-module{background-color:#ff0000}` appended to
   `screen.scss` → exit non-zero (specifically exit 2, a loud hard error,
   not a silent `OK`).
5. A different unrecognised `html[data-theme=...]` value
   (`html[data-theme="light"]`) → also a loud hard error with a clear
   message, proving the check generalises beyond the one case that was
   demonstrated.

Every case mutates a real file on disk for the duration of one gate run and
restores it in a `finally` block; the script's last check re-runs
`git status --porcelain` and fails loudly if anything was left dirty. Run it
whenever `css-equiv.mjs` itself changes:

```bash
node tools/theme/css-equiv.test.mjs
```

## Where this lives

`tools/theme/` is deliberately excluded from the `issue/1018-dark-theme`
work branch (via `.git/info/exclude`) so it never appears in the diff that
becomes the upstream pull request — it is internal verification scaffolding,
not a deliverable for django-grappelli's users. It is committed instead on
the separate `spec/issue-1018-dark-theme` branch, from a **second,
dedicated worktree** for that branch (see the plan doc, "forbid branch
switching in the work worktree"). **Never `git switch`/`git checkout` the
spec branch from inside the `issue/1018-dark-theme` work worktree**: once
`tools/theme` is committed on the spec branch, switching that same worktree
back to `issue/1018-dark-theme` deletes `tools/theme` from disk again (git
removes files that are tracked on the branch you're leaving but absent from
the branch you're entering) — which is exactly how the gate went missing
after it was first built. Use the second worktree for every commit that
touches `tools/theme`; copy files across with `cp -R`, never with a branch
switch, in the worktree where you're actually running the gate.

## Usage

```bash
# From the repo root, on the issue/1018-dark-theme branch, with tools/theme
# present (e.g. copied over from the spec/issue-1018-dark-theme worktree):
node tools/theme/css-equiv.mjs        # exit 0 = light theme unchanged
node tools/theme/check-invariant.mjs  # exit 0 = colour-function invariant holds
```

Run both after every SCSS change in this refactor, before committing.
