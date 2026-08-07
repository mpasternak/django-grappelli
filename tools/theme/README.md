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
3. Deleting the `:root` block, then deleting DARK-ONLY content — content that
   can never affect what a light-theme user sees — from the compiled CSS:
   - the entire `@media (prefers-color-scheme: dark) { ... }` wrapper,
     whatever it contains (anything inside is dark-only by construction,
     since the whole point of that media query is "only when the OS prefers
     dark"); and
   - any top-level rule whose selector list is **entirely** scoped by
     `[data-theme="dark"]` (Dart Sass compressed output normalises this to
     `[data-theme=dark]`, unquoted — both forms are matched) — bare
     (`html[data-theme=dark]{...}`) or compound
     (`html[data-theme=dark] .foo{...}`). "Entirely" matters: if a rule's
     selector is a comma-separated list and only *some* of its branches are
     dark-scoped, the whole rule is left alone (see the worked example
     below).

   Everything else is deliberately left untouched and flows straight into
   the byte comparison in step 5 — including `[data-theme="light"]` and
   `[data-theme="auto"]` selectors (both are light-affecting: `auto`
   resolves to light absent a dark OS preference), a bare `[data-theme]`
   presence selector (matches every theme, Django always stamps it onto
   `<html>`), and any comma-separated selector list that mixes a dark branch
   with non-dark branches. At Task 1 time none of this exists yet, so
   stripping is a no-op; later tasks (starting around Task 13) introduce it.
4. Substituting every remaining `var(--grp-*)` reference with the light value
   collected in step 2, repeating to a fixpoint (a token's value may itself
   reference another token).

   Tokens are pooled across **both** sheets, merged in `SHEETS` order, rather
   than resolved per sheet. That order is the browser's:
   `grappelli/templates/admin/base.html` loads `screen.css` unconditionally
   and `rtl.css` only afterwards, for bidi languages. `rtl.scss` imports the
   same skin partial but deliberately does **not** emit a `:root` token block
   of its own (Task 2 puts emission behind `@mixin grp-emit-light-tokens`, and
   only `screen.scss` includes it — see Task 3), so every `var(--grp-*)` in
   `rtl.css` resolves against `screen.css`'s `:root` at runtime. Resolving
   `rtl.css` in isolation would leave those references unsubstituted and fail
   correct CSS. This costs no detection power: token values still come from
   compiled output, so a changed colour still changes the substituted bytes in
   every sheet that references it, and a `var()` with no declaration in *any*
   sheet is still left unresolved and still fails the byte comparison.

   Pooling makes one new failure mode possible, so the gate checks for it
   explicitly: **only the first sheet in `SHEETS` may declare `--grp-*`
   tokens**. Without that check, re-adding `@include grp-emit-light-tokens`
   to `rtl.scss` would resolve perfectly well and pass silently, while
   re-declaring every light value in the sheet the browser loads *last* —
   which is precisely what Task 3 exists to prevent. Task 3's `grep` is a
   one-off; this is the standing check, and it was verified to fail (`FAIL …
   declares 91 --grp-* token(s) in :root`) with that include restored.
5. Comparing the result, byte-for-byte, against the checked-in baseline in
   `tools/theme/baseline/`.

**Worked example — why a mixed selector list is never partially stripped.**
Task 14 emits a rule shaped like this (compiled, one line):

```css
html[data-theme=auto] .theme-toggle svg.theme-icon-when-auto,
html[data-theme=dark] .theme-toggle svg.theme-icon-when-dark,
html[data-theme=light] .theme-toggle svg.theme-icon-when-light{display:block}
```

Only the middle branch is dark-scoped; the other two are light-affecting
(the `auto` branch shows in light mode whenever the OS isn't in dark mode;
the `light` branch always shows in light mode). The gate leaves the entire
rule untouched — including the `dark` branch's text, which is harmless
boilerplate here — because splitting a comma-separated selector list is not
something this gate attempts. The rule is new content, so it lands in the
comparison as an ordinary exit-1 diff, and the fix is the normal one: the
baseline gets regenerated to include this rule (see "the gate is never
loosened" below — the fix is always updating the *baseline*, if the change
is a legitimate one, never *the gate's matching rules*).

**Output contract.** Per the task interface ("exit 1 plus a unified diff on
stdout"): the per-sheet `OK`/`FAIL` lines and, on failure, the diff-style
excerpt around the first differing byte offset, are all printed to
**stdout**, and the process exits 1. This is the *only* documented contract,
and it covers every kind of light-theme content change — including a rule
this gate doesn't have a special case for (see the worked example above).
**Exit 2 is reserved for genuine structural impossibilities that mean the
gate cannot run at all** — currently, only a missing baseline file — printed
to stderr. It is **not** used for any particular selector shape. An earlier
version of this gate (fix round 1) hard-errored with exit 2 whenever it saw
an `html[data-theme...]` selector it didn't specifically recognise; that
over-triggered on legitimate new content (Task 14's selector group above)
and was removed in fix round 2 (see `task-1-report.md`) in favour of simply
letting unrecognised-but-real content flow into the ordinary comparison.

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

Note the exact wording: **applied to a `$grp-*` variable**. Colour maths on
plain literals — `grp-gradient-module-h4`'s `lighten(#e5e5e5, 2)` — is
outside this check by design. It cannot error (a literal is a real colour at
any point in the file) and it is not themable either way, so it belongs to
whichever task tokenises that gradient family, not to this gate.

**Current status:** clean. Task 2 added the marker and moved every offending
call into Region A; the checker exits 0. The 19 violations it reported at
Task 1 time (18 real ones plus the missing-marker error) are gone.

#### Region B/C sync checks

`check-invariant.mjs` also asserts that the skin's token vocabulary is
declared consistently. The names are written twice — once in the Region B
map, once in the Region C re-point block, well over a hundred lines apart —
and only one drift direction is self-announcing:

- A Region C entry with **no map entry** leaves an unresolvable `var()`, so
  `css-equiv.mjs` already exits 1 on it.
- A map entry whose variable is **never re-pointed** in Region C is
  **silent**. The variable keeps its literal, downstream emits `#444` instead
  of `var(--grp-font-color)`, the byte comparison passes because the baseline
  says `#444` too — and that colour simply never changes in dark mode.
  Nothing else in the toolchain notices.

So the checker verifies, using the `/* === REGION A|B|C END === */` markers to
delimit the regions:

1. the Region B map keys and the Region C re-pointed tokens are the same set;
2. every Region C line is exactly `$grp-x: var(--grp-x);`, with the variable
   name matching the token name (and likewise for `"--grp-x": $grp-x` in the
   map), with no duplicates;
3. every `$grp-*` declared in Region A whose value looks like a colour — a
   hex literal, a colour-function call, or a bare CSS colour keyword — has a
   matching entry in the map.

Check 3 is deliberately generous about what "looks like a colour" means: a
false positive costs one explicit decision, a false negative costs a colour
that silently never themes. All four drift shapes were verified to fail (a
deleted Region C line, a deleted map entry, a Region C line pointed at the
wrong token, and a new Region A colour with no token) before this was relied
on.

Tasks 5–13 all add tokens to this file, so run the checker after every such
change, not only at the end.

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
4. The C2 case — `html[data-theme] .grp-module{background-color:#ff0000}`
   appended to `screen.scss` → exit **1**, an ordinary diff that names the
   offending rule on stdout. (Round 1 made this a hard exit-2 error; round 2
   corrected that — see "Output contract" above.)
5. The real Task 14 selector group (`auto`/`dark`/`light` branches in one
   comma list) → exit 1, a legitimate content diff, **not** exit 0 (would
   silently discard the new rule) and **not** exit 2 (there's nothing here
   the gate fails to understand — this is round 1's over-triggering bug,
   caught as a regression test).
6. A compound dark-only rule, `html[data-theme="dark"] .foo{color:#111}`
   (single selector, not a mixed list) → exit 0, proving dark-only stripping
   still works for compound selectors, not just the bare form.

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

## Gate 3 and Gate 4 - the rendered gates (Task 15)

Everything above verifies the *stylesheet*. `sweep.mjs` and `shoot.mjs` are the
first tools that verify the *rendering*, against a real Django admin.

    scenarios.mjs   one entry per rendered state, shared by both scripts
    sweep.mjs       Gate 3 - measures contrast in the live page, both themes
    shoot.mjs       Gate 4 - the screenshot matrix, both themes
    sweep-results.md   generated by sweep.mjs; the artifact Task 16 works from
    screenshots/       generated by shoot.mjs, plus manifest.json

### They need a running demo, and it must serve freshly compiled CSS

`grappelli/static/grappelli/stylesheets/screen.css` and `rtl.css` have not been
rebuilt since Task 2. They contain none of the token work and none of the dark
theme; screenshotting them shows the pre-refactor light theme and everything
looks fine. Task 17 owns rebuilding them.

`demo/` (excluded from both branches, see `.git/info/exclude`) exists for this.
`demo/run.sh` recompiles both sheets into `demo/static/`, which
`STATICFILES_DIRS` puts ahead of the app directories so the stale committed
files are shadowed, asserts that the compiled `screen.css` really does contain
`html[data-theme=dark]`, and then serves on `:8018`.

    demo/run.sh                          # terminal 1
    node tools/theme/sweep.mjs           # terminal 2 - writes sweep-results.md
    node tools/theme/shoot.mjs           #            - writes screenshots/

Flags: `--base URL` (default `http://127.0.0.1:8018`), `--out PATH`,
and for sweep.mjs `--only SCENARIO` plus `SWEEP_DUMP=file.json` for raw records.

### What Gate 3 measures

WCAG 2.x relative luminance, computed foreground against **computed** backdrop.
The backdrop is resolved by walking to the first ancestor that paints something
opaque, compositing every translucent layer on the way, and treating an
element's own gradient as the backdrop for its own sprite - which is how an
icon on a module header gets measured against the header rather than against
`body`. Sprite icons are measured from the actual PNG pixels, cut at the
element's `background-position` and alpha-composited over that backdrop.

It also reports, empirically, which declarations the vendored
`jquery-ui.min.css` still wins - the leak list Task 16 consumes - and a set of
structural checks for defects that have no contrast to measure at all.

### Gate 4's freeze protocol

Pinned playwright and Chromium (recorded in `screenshots/manifest.json`), fixed
1440x900 viewport at DPR 1, `reducedMotion: reduce` plus a stylesheet that
zeroes every animation and transition, the clock frozen, the timezone and
locale pinned, and the CSRF field masked. Then zero tolerance: any nonzero diff
gets human review, and the tolerance does not get loosened to make a run pass.

### Baseline refresh 3

`#grp-user-tools .theme-toggle` gained flex centring, so the three icon glyphs
sit centred in the button - they were 5.5px high and 4.8px left of centre.
The rule also drops `vertical-align: middle`, which flex centring supersedes.

The toggle rule is new in this branch and light-affecting by construction, so
the byte comparison legitimately moves with it. Verified before refreshing:
resolved output and baseline both contain 1094 rules, exactly one differs, and
it is this rule. `rtl.css` unchanged.
