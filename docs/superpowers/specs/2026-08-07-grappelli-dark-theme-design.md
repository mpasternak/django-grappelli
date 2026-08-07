# Grappelli dark theme, compatible with the Django admin dark mode switch

Design document — 2026-08-07 (revision 2, after adversarial review)

## Context

Upstream PR [sehmaschine/django-grappelli#1079](https://github.com/sehmaschine/django-grappelli/pull/1079)
by PNoryk adds an optional dark theme. The maintainer (parsch) rejected it twice
on visual grounds, then directed the contributor to rebase onto `stable/5.0.x`
and retarget the PR at the integration branch
`issue/1018-compatibility-with-django-admin-dark-mode-switch`.

His two reviews list seven defects:

1. missing visual separation between the top nav bar and the breadcrumbs bar
2. h2 and h3 module titles don't work well
3. related widget styles broken
4. search field icon styles broken
5. filter styles broken
6. icons nearly invisible in many places
7. "..." — an explicit statement that the list is not exhaustive
   ("I haven't checked all the other pages or components")

This document specifies a replacement implementation.

Revision 2 incorporates an adversarial review that found three blocking errors
in revision 1. Each is recorded in "Corrections from review" at the end, because
two of them are traps that an implementer would otherwise walk straight back
into.

## Why the existing PR cannot be patched into shape

Grappelli's skin layer (`grappelli/sass/partials/skins/_grp-default.scss`) is
built from **compile-time SCSS variables**. A value such as
`$grp-module-background-color: #eee` is baked into `screen.css` and cannot be
re-pointed at runtime.

PR #1079 therefore introduced `_grp-dark-overrides.scss` — 1288 hand-written
lines that re-state light-theme selectors under `body.grp-theme-dark`, compiled
to a second stylesheet `screen-dark.css` loaded after `screen.css`.

Every one of parsch's defects is the same defect: a light-theme rule that nobody
mirrored. The architecture makes the defect class unavoidable and unbounded —
the two sheets drift apart on every future commit to the light theme. Patching
the seven named items leaves item 7 open forever.

PR #1079 is also **not** compatible with the Django admin switch, which is what
the target branch is named after. It defines a parallel mechanism:

| | PR #1079 | Django admin (4.2+) |
|---|---|---|
| storage key | `localStorage["grappelli_theme"]` | `localStorage["theme"]` |
| DOM hook | `html[data-grappelli-theme]` + `body.grp-theme-dark` | `html[data-theme]` |
| script | `grappelli/js/grappelli-theme.js`, `window.grappelliTheme` | `admin/js/theme.js` |
| toggle | `.grp-theme-toggle` | `.theme-toggle` |

## Goals

- A dark theme driven by **Django's own** admin dark mode switch — same storage
  key, same attribute, same script, same toggle markup.
- One stylesheet. No parallel override sheet, nothing to keep in sync.
- Every colour in the compiled sheet reachable from a token. Not merely the
  `$grp-*` ones — see "Scope of the token layer", which is the single most
  important section of this document.
- All 112 sprite icons legible in dark mode, fixed by the build rather than by
  hand, with a measured contrast floor.
- **Zero change to the light theme**, proven by byte-comparison of compiled CSS.
- Grappelli's de-facto `!default` override mechanism preserved.

## Non-goals

- Restyling or improving the light theme.
- `grappelli/sass/mueller/` — grid and layout only, carries no colour that
  reaches a themed surface (18 literals, all in grid demo scaffolding).
- `grappelli/sass/partials/custom/tinymce.scss` — not imported by `screen.scss`
  (37 literals), out of scope.
- A redesign. The dark palette targets *parity* with the light theme.
- Any setting to enable or disable the theme. Django's admin ships dark mode
  unconditionally with `auto` as the default; Grappelli matches. Template blocks
  are the escape hatch.
- Fixing pre-existing light-theme contrast failures. They get recorded, not
  fixed — fixing them would contaminate the light regression gate.

## Scope of the token layer

**This is where revision 1 was wrong, and the error was disqualifying.**

Revision 1 scoped the refactor to the 76 `$grp-*` variables in
`_grp-default.scss` and asserted, approvingly, that "all 20 consuming partials
compile unchanged". Both halves are true. Together they are fatal: *unchanged*
means *light-baked*.

Measured over `grappelli/sass/`, excluding `_grp-default.scss`, the generated
`_spritesheet.scss`, and the out-of-scope `mueller/` and `tinymce.scss`:

```
$ find grappelli/sass -name '*.scss' | grep -vE '_grp-default|_spritesheet|mueller|tinymce' \
    | xargs grep -ohE '#[0-9a-fA-F]{3,8}\b' | wc -l
270
```

| file | literals |
|---|---|
| `partials/custom/_jquery-ui.scss` | 47 |
| `partials/layout/_changelist.scss` | 34 |
| `partials/layout/_modules.scss` | 30 |
| `screen.scss` | 29 |
| `partials/custom/_select2-admin.scss` | 29 |
| `rtl.scss` | 26 |
| `partials/layout/_tables.scss` | 22 |
| `partials/layout/_tools.scss` | 15 |
| `partials/forms/_forms.scss` | 10 |
| `partials/layout/_buttons.scss` | 8 |
| `partials/typography/_base.scss` | 7 |
| `partials/library/_reset.scss` | 5 |
| `partials/layout/_delete-confirmation.scss` | 4 |
| `partials/typography/_typo.scss` | 2 |
| `partials/forms/_autocompletes.scss` | 2 |

Load-bearing examples, not edge cases:

- `screen.scss:57` — `body { background: #fff; }`. The page background itself.
- `_tables.scss` — changelist row striping `#f4f4f4` / `#fff` / `#ffd` and
  header gradients `linear-gradient(#eee, #e0e0e0)`.
- `_tools.scss:33-52`, `rtl.scss:159-176`, `_jquery-ui.scss:200-207` — literal
  colours passed as **mixin arguments**:
  `grp-background-gradient-icon-combo($object-tools-add-link, #666, #444, …)`.
  Tokenizing a mixin body does not touch these; the call sites must change.

Left alone, dark mode gets a white body, light table striping, light datepickers
and light select2 — it re-creates parsch's defect list.

**The mitigating fact:** those 270 occurrences collapse to **47 distinct
colours**, and the most frequent are values that already have `$grp-*` names:

```
40× #ffffff   22× #eeeeee   18× #444444   17× #cccccc   14× #222222
13× #e0e0e0   11× #d4d4d4    9× #dddddd    9× #333333    8× #309bbf
```

`#444` is `$grp-font-color`; `#eee` is `$grp-module-background-color`; `#ccc` is
`$grp-module-border-color`; `#309bbf` is `$grp-link-color`. So the bulk of the
work is **mapping un-variabled uses onto tokens that already exist**, not
inventing 270 new ones. Expect roughly 30–50 genuinely new role-named tokens.

**Work item Z-0, blocking all others:** produce a per-file inventory of all 270
occurrences, each classified as (a) maps to an existing token, (b) needs a new
role token, or (c) is genuinely non-thematic (e.g. a `transparent` sentinel or a
colour inside a data-URI). The inventory is a reviewable artifact and the input
to every subsequent task.

## Architecture

### 1. Region structure of `_grp-default.scss`

Revision 1 proposed three passes. That scheme does not compile. The corrected
structure has **four regions**, and the ordering constraint is load-bearing:

```scss
/* ── Region A: literal defaults + ALL colour maths ───────────────── */
$grp-font-color: #444 !default;
$grp-link-color: #309bbf !default;
/* derived values hoisted OUT of mixin bodies to here: */
$grp-form-button-border-color: darken(#309bbf, 10) !default;

/* ── Region B: emit tokens (guarded — see RTL) ───────────────────── */
@mixin grp-emit-light-tokens {
  --grp-font-color: #{$grp-font-color};
  --grp-link-color: #{$grp-link-color};
  --grp-form-button-border-color: #{$grp-form-button-border-color};
  /* … */
}

/* ── Region C: re-point every colour variable at its token ───────── */
$grp-font-color: var(--grp-font-color);
$grp-link-color: var(--grp-link-color);
$grp-form-button-border-color: var(--grp-form-button-border-color);

/* ── Region D: everything that EMITS CSS or is evaluated later ───── */
.grp-font-color { color: $grp-font-color; }        /* moved from line 22 */
@mixin grp-form-button-style {
  border-color: $grp-form-button-border-color;      /* var(), no darken() */
}
```

**The invariant that makes this work:**

> No SCSS colour function may execute after Region C. All colour maths happens
> in Region A, on real colour literals.

This is mechanically checkable — grep for `lighten(`/`darken(`/`rgba(`/`mix(`
applied to a `$grp-*` variable anywhere outside Region A — and that check
belongs in the build.

Two failure modes this structure exists to prevent, both reproduced against the
repo's own Dart Sass 1.67:

**Mixin bodies evaluate at `@include` time, i.e. after Region C.**
26 of the 30 in-file colour-function calls live in mixin bodies
(`grp-form-button-style` / `-delete-` / `-cancel-` / `-reset-style`, six each at
lines 216–290; `grp-gradient-predelete` / `-reverse` at 333, 337), invoked from
`_buttons.scss:130,138` and `_modules.scss:651,661`. Left in place they are a
hard error:

```
Error: $color: var(--grp-form-button-background-color) is not a color.
```

Only 4 of the 30 are genuine Region-A derivations
(`$grp-messagelist-*-border-color`, lines 63/66/69/72). Revision 1's claim that
all 30 were "harmless" was wrong for 26 of them.

**Rule bodies emit where they appear.** `.grp-font-color { color: $grp-font-color; }`
sits at line 22, inside Region A. Compiled there it yields:

```css
.grp-font-color, body { color: #444; }
:root { --grp-font-color: #444; }
```

`screen.scss` does `body { @extend .grp-font-color; }`, so body text would stay
`#444` on a dark surface — silently, with no error. The four utility classes
(`.grp-font-color`, `.grp-font-color-quiet`, `.grp-font-color-error`,
`.grp-font-family`) must move to Region D.

### 2. Variable census and compound shorthands

The real census of `_grp-default.scss` is **76** top-level `$grp-*` assignments:

| kind | count | treatment |
|---|---|---|
| pure colour | 47 | become tokens |
| compound shorthand embedding a colour | 8 | split — see below |
| no colour (sizes, widths, line-heights) | 21 | stay plain SCSS |

Revision 1's "53 colour / 23 non-colour" split was not reproducible from any
principled classification; it is corrected here.

The 8 compounds are `$grp-group-border`, `$grp-group-border-closed`,
`$grp-module-border`, `$grp-form-field-border`, `$grp-form-field-border-focus`,
`$grp-button-border`, `$grp-button-border-hover`, `$grp-button-border-focus`,
all of the form `2px solid $grp-group-border-color`. **Decision: split the
colour out.** The compound keeps its name and becomes
`2px solid var(--grp-group-border-color)`; the width stays literal. Tokenizing
the compound wholesale would make border *width* theme-switchable, which nothing
needs and which would let a dark-mode edit accidentally change layout metrics.

Note that `$grp-group-border-color` (line 83) and `$grp-module-border-color`
(line 91) lack `!default` today. That is pre-existing; do not add it as a drive-by
(it changes the override surface), but do record it.

### 3. How the dark values are chosen

Not by taste, and not one at a time. Three rules, applied in order:

1. **Neutrals** come from one defined dark ramp, indexed by the *role* the light
   value played. A light surface at ramp position *n* maps to the dark surface at
   position *n*. Note that several light-theme "darker = raised" relationships
   must flip direction, because on dark, raised means lighter.
2. **Semantic and brand hues** (brand teal `#309bbf`, error red, success green,
   warning amber) keep hue and saturation and take a raised lightness. They must
   remain recognisably the same colour as in light mode.
3. **Contrast floor.** Every foreground token reaches at least **4.5:1** against
   the surface token it is normally painted on for text, and **3:1** for borders,
   icons and other non-text. Checked programmatically — see Verification.

**Contrast is measured with the WCAG 2.x relative-luminance formula**: sRGB
channel values normalised to 0–1, linearised via
`c ≤ 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4`, weighted `0.2126 R + 0.7152 G +
0.0722 B`, ratio `(L_lighter + 0.05) / (L_darker + 0.05)`.

This is stated explicitly because revision 1 conflated it with Rec.601 luma
(`0.299 R + 0.587 G + 0.114 B`) and published two wrong ratios as a result. Luma
is fine as a descriptive statistic and is used as such below; it is not a
contrast measure.

### 4. Django custom-property bridge

Django's `autocomplete.css` and its select2 styling read **nine** custom
properties, not the five revision 1 listed:

```
--body-bg  --body-fg  --body-quiet-color  --border-color  --darkened-bg
--error-fg  --primary  --primary-fg  --selected-bg
```

Grappelli does not load Django's `base.css`, so all nine are undefined. Map all
nine to Grappelli tokens in **both** themes. PR #1079 mapped five, dark only,
which leaves select2's selected-item chips, highlighted option and error text
browser-default in light mode too.

### 5. jQuery UI

`base.html:11` loads `grappelli/jquery/ui/jquery-ui.min.css` **before**
`screen.css`. It is third-party, minified, and carries its own light colours
(`#fff`, `#333`, `#c5c5c5`, `#dad55e`, `#fffa90`, …).
`partials/custom/_jquery-ui.scss` overrides much of it — with 47 literals of its
own, counted above — but any un-overridden rule leaks light into dark.

**Decision: extend `_jquery-ui.scss` with token-based overrides for the leaking
selectors, and let the rendered contrast sweep find them empirically** rather
than auditing a minified third-party file by reading it. The datepicker,
autocomplete menu and sortable states are exercised by the demo project, so the
sweep sees them. Do not fork or re-theme the vendored file — that is a
maintenance burden parsch has not asked for.

### 6. Background images

Five non-icon raster assets reach themed surfaces, and the icon pipeline's
`images/icons/*.png` glob does not cover them:

| asset | used at | treatment |
|---|---|---|
| `changelist-results.png` | `_changelist.scss:361`, row striping, `!important` over `$grp-module-background-color` | dark variant via the same recolour transform, behind a token |
| `ui-sortable-placeholder.png` | `_jquery-ui.scss:101` | dark variant, token |
| `nav-grabber.gif` | `_tables.scss:460` | evaluate in the sweep; subtle texture, may be acceptable |
| `loading-small.gif` | `_autocompletes.scss:54`, `rtl.scss:801`, on `#fdfdfd` | tokenize the surrounding background; the spinner itself is neutral |

Animated GIFs are deliberately not run through the recolour step.

### 7. Icons

`Gruntfile.js` generates `spritesheet-<ts>.png` with `grunt-spritesmith` from
`grappelli/static/grappelli/images/icons/*.png`.

Measured over those 112 source PNGs (Rec.601 luma, as a descriptive stat):
65 effectively monochrome, mean luma **89** (min 34, max 255); 47 coloured —
brand teal `#309bbf`, `#bf3030` red for delete/remove hovers, green/red status
icons. This rules out `filter: invert(1)`, which turns teal orange and red cyan.

**Recolour the generated sheet, not the source icons.** Revision 1 proposed a
second `sprite:` target over recoloured sources, which would have required
asserting that both spritesmith runs produced identical geometry. Applying the
per-pixel transform to the *output* sheet makes identical geometry a tautology,
needs no second spritesmith run, and no offset assertion.

The transform is **two steps**:

1. Flip HSL lightness, preserving hue and saturation: `L → 1 − L`.
2. **Raise lightness further until the pixel clears 3:1** against the *lightest*
   dark surface an icon can sit on — module headers, not the body.

Step 2 is not optional. Measured results of step 1 alone (WCAG contrast):

| | source | after flip | luma | vs `#2b2b2b` body | vs `#333` header |
|---|---|---|---|---|---|
| grey | `#4a4a4a` | `#b5b5b5` | 74 → 181 | 6.91:1 | 6.16:1 |
| green | `#4f9e2f` | `#81d061` | 122 → 172 | 7.50:1 | 6.70:1 |
| teal | `#309bbf` | `#40abcf` | 127 → 143 | 5.36:1 | 4.78:1 |
| red | `#bf3030` | `#cf4040` | 91 → 107 | 3.01:1 | **2.68:1 — fails** |

A pure flip barely moves a saturated mid-lightness colour, because flipping
`L = 0.47` gives `L = 0.53`. The red delete/remove icons land on the 3:1 boundary
against the body and **below it on a module header**. Step 2 fixes that class
while leaving the three that already pass effectively untouched.

Alpha is preserved; fully transparent pixels are skipped so antialiased edges do
not acquire a halo.

**Plumbing.** The light sheet's URL is written into `_spritesheet.scss` by
spritesmith's `destCss`, and emitted by two places: `grp-get-sprite`
(`_sprites.scss:26-46`, returns `url(#{$image}) x y` as one value) and the
generated `sprite-image` mixin (`_spritesheet.scss:1288-1290`). Both must emit
`var(--grp-spritesheet)` instead. Region B emits
`--grp-spritesheet: url(#{$spritesheet-image})`; the dark token file
interpolates `$spritesheet-dark-image`, written by the recolour task from the
*same* `unixTimestamp` constant the sprite task uses.

Hand-writing the dark filename into the token file — as revision 1 did — goes
stale on the first sprite regeneration and 404s every icon in dark mode.

For the record: `background: var(--grp-spritesheet) x y no-repeat, linear-gradient(…)`
is valid; the shorthand becomes a pending-substitution value.

### 8. The switch

`grappelli/templates/admin/base.html`:

- load `{% static "admin/js/theme.js" %}` **non-deferred in `<head>`**, as
  Django's `admin/base.html` does at line 9. That is what prevents the
  wrong-theme flash, so PR #1079's bespoke `grappelli_theme_early` inline script
  is dropped.
- copy Django's three `<symbol>` defs (`#icon-auto`, `#icon-moon`, `#icon-sun`)
  into the body. Required because they live inline in Django's `admin/base.html`
  (lines 119–121), which Grappelli replaces wholesale — without them
  `color_theme_toggle.html` renders dangling `<use>` references.
- `{% include "admin/color_theme_toggle.html" %}` inside `#grp-user-tools`.

Grappelli writes **no JavaScript and no toggle markup**. It contributes only CSS:
`_grp-theme-toggle.scss`, styling `.theme-toggle` to Grappelli's header idiom
and supplying the `.theme-icon-when-*` display rules and `.visually-hidden` that
Grappelli lacks because it does not load Django's `base.css`.

Popups need no special handling: `theme.js` sits outside the `{% if not is_popup %}`
guard, so popup windows inherit the theme.

**Login page — decision reversed from revision 1.** Revision 1 added a fixed
top-right toggle on login, justified as parity with Django. That justification
was false: Django's `color_theme_toggle.html` is included inside
`{% if has_permission %}` (`base.html:39-67`), which is false on the login
screen, so vanilla Django shows no toggle there either. Grappelli hiding
`#grp-header` on login (`screen.scss:79-85`) therefore already matches Django.

**Ship no login toggle.** The stored preference and `prefers-color-scheme` both
still apply, so the login page themes correctly; it simply cannot be switched
from. That is Django's behaviour, this branch is about matching Django, and it
removes a template block, a fixed-position CSS rule and an RTL variant. If
parsch wants one, it is a two-line follow-up.

## Verification

`test_project/` contains only `settings.py` and an empty `__init__.py` — no
models, no urls, no runnable admin. That absence is plausibly how a 1288-line
dark theme shipped with seven visible defects.

Build a demo admin **in the scratchpad, deliberately outside the PR diff**, with
the model shapes parsch's screenshots exercise: FK inlines, M2M, related and
autocomplete widgets, list filters, date hierarchy, search.

### Gate 1 — compiled-CSS equivalence (light regression)

**Grappelli's CSS build is byte-reproducible.** A fresh
`sass grappelli/sass/screen.scss --style=compressed --no-source-map` reproduces
the committed `screen.css` exactly — 131,586 bytes, `cmp` clean. Verified before
any edit.

That permits a *textual proof* of light-theme non-regression, which is far
stronger and cheaper than a screenshot diff: compile the refactored sheet,
substitute every `var(--grp-x)` back to its Region-B declared value, drop the
`:root` block, normalise, and compare to the 131,586-byte baseline. Byte-identical
output means light mode cannot have changed.

Runs in about a second, so it gates **every edit**, not just the final state.
This is the gate that carries the argument to parsch.

Caveat to respect: rewriting a `background:` shorthand into longhands changes
reset semantics (the shorthand implicitly resets `background-color`; longhands
do not) and will legitimately fail this gate. That is a signal, not noise — such
rewrites need justifying individually.

### Gate 2 — token contrast floor

Every foreground token checked against the surface token it pairs with: 4.5:1
text, 3:1 non-text, WCAG formula as pinned in §3. Operates on the token files
alone, no browser, so it is cheap enough to run on every edit alongside Gate 1.

### Gate 3 — rendered contrast sweep

In the live page, every sprite-backed and text element measured against its
**computed** background. This catches pairings the token file cannot predict —
an icon that turns out to sit on a module header rather than the body surface,
which is exactly the red-icon case in §7 — and it is how the jQuery UI leakage
in §5 gets found without reading a minified file.

Runs against **both** themes. Pre-existing light-theme failures are recorded and
left alone, so that a dark failure can never be excused by pointing at light.

### Gate 4 — pixel backstop

Screenshot matrix, light and dark:

| screen | closes |
|---|---|
| login | |
| dashboard / index | |
| changelist + filters | defect 5 |
| changelist + search | defect 4 |
| change form + inlines | defect 2 |
| related / autocomplete widget | defect 3 |
| date hierarchy | |
| delete confirmation | |
| nav + breadcrumbs | defect 1 |

Demoted from "the gate" to a backstop, because Gate 1 proves the same thing more
strongly. It still catches what Gate 1 cannot model — a dropped rule, a changed
selector, a layout shift.

**Protocol, or it will flake:** pinned Chromium build, fixed viewport and DPR,
animations disabled (`loading-small.gif` is animated), clock frozen (the
dashboard shows timestamps and the date hierarchy shows today's date), dynamic
regions masked. Then zero tolerance. Any nonzero diff gets human review; the
tolerance does not get loosened to make a run pass.

The dark screenshots are attached to the PR.

## Deliverables in the PR

**SCSS**

- `partials/skins/_grp-default.scss` — four-region restructure, 47 colour vars
  tokenized, 8 compounds split, 6 mixins' derived values hoisted, 4 utility
  classes relocated
- `partials/skins/_grp-tokens-dark.scss` — new
- `partials/skins/_grp-theme-toggle.scss` — new
- `partials/library/_sprites.scss` — `grp-get-sprite` emits `var(--grp-spritesheet)`
- spritesmith `cssTemplate` — `sprite-image` mixin emits the same
- `screen.scss` — imports, plus its own 29 literals and 8 colour-function calls
- **the 14 other partials carrying literals**, per the §"Scope" table
- `rtl.scss` — 26 literals, and guarded so it does not re-emit Region B

**Build**

- `Gruntfile.js` — recolour task over the generated sheet, shared timestamp,
  writes `_spritesheet-dark.scss`
- `package.json` — image-processing devDependency

**Artifacts**

- rebuilt `screen.css`, `rtl.css`; `spritesheet-dark-<ts>.png` (~25 KB — the
  light sheet is 25,228 bytes despite being 24,453px tall, so the padding
  compresses away); dark background-image variants

**Docs**

- `docs/customization.rst`, `docs/javascripts.rst`, `docs/changelog.rst`

**Not needed:** `MANIFEST.in` has `recursive-include grappelli/static *` and
`setup.py` sets `include_package_data=True`, so new images ship with no
packaging change. Verified.

## Branch and PR mechanics

- Worktree `~/Programowanie/django-grappelli-issue-1018-dark-theme`, branch
  `issue/1018-dark-theme`, cut from `upstream/stable/5.0.x`
- PR targets `issue/1018-compatibility-with-django-admin-dark-mode-switch`
- Credit PNoryk with `Co-authored-by:`

Two things to raise in the PR body rather than guess at:

1. The target branch points at `84d070be`, an *ancestor* of `stable/5.0.x`
   (`d45b6bad`) — an empty integration branch. Unless parsch fast-forwards it,
   the diff also carries the intervening `stable/5.0.x` commits.
2. `npm install` fails on any npm ≥ 7 with an `ERESOLVE` conflict:
   `grunt-flake8@0.1.3` declares peer `grunt@~0.4.2` while every other plugin
   needs `grunt@^1.5.3`. `--legacy-peer-deps` works. Pre-existing upstream, not
   introduced here, but nobody can build the assets on a modern npm without
   knowing the flag.

## Corrections from review

Revision 1 was reviewed adversarially against the repo, the Django 5.2 install
and the repo's own Dart Sass. Its *measured* claims held up — the icon census
(112 files, 65/47, mean luma 89), the 18 colour-function file/line positions, the
git ancestry, and the Django `theme.js` contract were all verified exact. Its
*architectural* claims did not.

| # | Revision 1 said | Reality | Where fixed |
|---|---|---|---|
| 1 | Scope is the 76 `$grp-*` vars; partials compile unchanged | 270 literals in 15 partials never touch a `$grp-*` var; unchanged = light-baked | §Scope |
| 2 | The 30 in-file colour-function calls are harmless pass-1 derivations | 26 are in mixin bodies, evaluated after Region C — hard compile error | §1 |
| 3 | `@extend .grp-font-color` keeps working | Utility classes at line 22 bake `#444`; body text stays dark-on-dark, silently | §1 |
| 4 | Dark sheet from a second spritesmith run; filename hand-written into the token | Geometry never asserted equal; hand-written filename 404s on regeneration | §7 |
| 5 | Bridge 5 Django custom properties | `autocomplete.css` consumes 9 | §4 |
| 6 | (silent) | `jquery-ui.min.css` loads before `screen.css` and leaks light | §5 |
| 7 | (silent) | 5 background rasters reach themed surfaces | §6 |
| 8 | Contrast table | Two of four ratios wrong; luma conflated with WCAG relative luminance | §3, §7 |
| 9 | "RTL needs nothing" | `rtl.scss:11` imports `grp-default` and would re-emit `:root` | §Deliverables |
| 10 | Login toggle = parity with Django | Django shows no toggle on login; revision 1 had it backwards | §8 |
| 11 | Pixel diff "identical everywhere" | Needs a freeze protocol or it flakes | §Gate 4 |
| 12 | 53 colour / 23 non-colour | 47 pure / 8 compound / 21 non-colour | §2 |
| 13 | "documented skin-customization API" | `docs/` never documents `$grp-*`; the API is de-facto `!default` only | §Goals |

One consequence worth documenting for downstream users: after the refactor, any
project that calls `darken($grp-link-color, …)` in its own sass *after* importing
Grappelli's will break, because the exported value is now `var()`. This is a real
narrowing of the de-facto API and belongs in `docs/customization.rst`.
