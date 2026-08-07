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
3. Deleting the `:root` block, any `html[data-theme="dark"]` block, and any
   `@media (prefers-color-scheme: dark)` block from the compiled CSS (these
   only exist once later tasks introduce a dark variant; at this point in the
   refactor they match nothing, which is fine — the stripping is a no-op
   until then).
4. Substituting every remaining `var(--grp-*)` reference with the light value
   collected in step 2, repeating to a fixpoint (a token's value may itself
   reference another token).
5. Comparing the result, byte-for-byte, against the checked-in baseline in
   `tools/theme/baseline/`.

If the two differ, it prints a unified-diff-style excerpt around the first
byte offset that differs and exits 1. If both sheets match, it exits 0.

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

## Where this lives

`tools/theme/` is deliberately excluded from the `issue/1018-dark-theme`
work branch (via `.git/info/exclude`) so it never appears in the diff that
becomes the upstream pull request — it is internal verification scaffolding,
not a deliverable for django-grappelli's users. It is committed instead on
the separate `spec/issue-1018-dark-theme` branch. Anyone continuing this
work should check out that branch (or use `git show
spec/issue-1018-dark-theme:tools/theme/...`) to get the gate, run it from a
worktree of the work branch, and never merge `tools/theme` itself into
`issue/1018-dark-theme`.

## Usage

```bash
# From the repo root, on the issue/1018-dark-theme branch, with tools/theme
# present (e.g. copied over from spec/issue-1018-dark-theme, or working in a
# tree that has both checked out):
node tools/theme/css-equiv.mjs        # exit 0 = light theme unchanged
node tools/theme/check-invariant.mjs  # exit 0 = colour-function invariant holds
```

Run both after every SCSS change in this refactor, before committing.
