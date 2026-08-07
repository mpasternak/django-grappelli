# Grappelli dark theme, compatible with the Django admin dark mode switch

Design document — 2026-08-07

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
- All 112 sprite icons legible in dark mode, fixed by the build rather than by hand.
- **Zero visible change to the light theme**, proven by pixel comparison.
- Grappelli's documented skin-customization API (`$grp-*` overrides) preserved
  unchanged.

## Non-goals

- Restyling or improving the light theme.
- Touching `grappelli/sass/mueller/` (grid/layout only, carries no colour).
- `grappelli/sass/partials/custom/tinymce.scss` — not imported by `screen.scss`,
  out of scope.
- A redesign. The dark palette targets *parity* with the light theme, not a new
  visual language.
- Any setting to enable/disable the theme. Django's admin ships dark mode
  unconditionally with `auto` as the default; Grappelli matches that. Template
  blocks provide the escape hatch for anyone who needs one.

## Architecture

### 1. Token layer

`_grp-default.scss` is restructured into three sequential passes over the same
variable names. SCSS variables are sequentially scoped at top level, so this
works without renaming anything:

```scss
/* pass 1 — literal defaults, unchanged, still !default */
$grp-font-color: #444 !default;
$grp-messagelist-border-color: darken($grp-messagelist-background-color, 10) !default;

/* pass 2 — emit resolved values as custom properties */
:root {
  --grp-font-color: #{$grp-font-color};
  --grp-messagelist-border-color: #{$grp-messagelist-border-color};
  /* ... */
}

/* pass 3 — re-point the variables at the custom properties */
$grp-font-color: var(--grp-font-color);
$grp-messagelist-border-color: var(--grp-messagelist-border-color);
```

Consequences:

- All 20 consuming partials compile **unchanged**; they still reference
  `$grp-font-color`.
- A user who pre-defines `$grp-link-color: #f00` before the import still wins:
  `!default` keeps their value, and pass 2 emits it as the token value, so it
  flows through the whole system exactly as before.
- `@extend .grp-font-color` placeholders keep working — the emitted class simply
  contains `color: var(--grp-font-color)`.

Measured scope in `_grp-default.scss`:

| | count | treatment |
|---|---|---|
| colour-valued `$grp-*` variables | 53 | become custom properties |
| non-colour `$grp-*` variables | 23 | stay plain SCSS (sizes, widths, line-heights) |
| mixins | 19 | 10 gradient/shadow mixins get tokenized stops |

Gradient mixins tokenize their hardcoded stops:

```scss
@mixin grp-gradient-module-h2 {
  background-image: linear-gradient(var(--grp-module-h2-gradient-from),
                                    var(--grp-module-h2-gradient-to));
}
```

### 2. Colour functions in consuming partials

SCSS colour functions cannot operate on `var()`. There are 48 such calls on
`$grp-*` variables; 30 are inside `_grp-default.scss` itself, where they only
derive one default from another during pass 1 and are therefore harmless.

The 18 that live in consuming partials each need a derived token:

| file | line(s) | call |
|---|---|---|
| `partials/layout/_modules.scss` | 128 | `lighten($grp-module-border-color, 5)` |
| `partials/layout/_modules.scss` | 266, 267, 448, 565, 566, 650, 660 | `lighten`/`darken($grp-predelete-background-color, 3..6)` |
| `partials/typography/_typo.scss` | 10 | `lighten($grp-font-color-quiet, 7)` |
| `partials/layout/_changelist.scss` | 338 | `lighten($grp-font-color-quiet, 20)` |
| `screen.scss` | 128, 270, 372 | `lighten($grp-link-color, 10)` |
| `screen.scss` | 143 | `lighten($grp-form-button-background-color, 10)` |
| `screen.scss` | 176–179 | `lighten`/`darken($grp-font-color-error, 4..5)` |

These collapse to roughly 12 new tokens, **named by role, not by amount** —
`--grp-predelete-border-top`, not `--grp-predelete-lighten-4`. The light value
of each is the resolved output of the original call, so the light theme is
unchanged by construction.

Total token count: ~86 (53 base + ~12 derived + ~20 gradient stops + the
spritesheet URL).

### 3. Dark values

New partial `grappelli/sass/partials/skins/_grp-tokens-dark.scss`. Values only,
no selectors, no rules:

```scss
@mixin grp-dark-tokens {
  --grp-font-color: #e8e6e3;
  --grp-module-background-color: #2b2b2b;
  --grp-spritesheet: url("../images/spritesheet-dark-<ts>.png");
  /* ~86 declarations */
}

html[data-theme="dark"] { @include grp-dark-tokens; }
@media (prefers-color-scheme: dark) {
  html[data-theme="auto"] { @include grp-dark-tokens; }
}
```

The mixin exists so the `dark` and `auto` cases cannot drift.

`screen.scss` imports the partial once, after `partials/skins/grp-default`.

**How the ~86 dark values are chosen.** Not by taste, and not one at a time.
Three rules, applied in order, so the result is reproducible and reviewable:

1. **Neutrals** come from a single defined dark ramp, indexed by the *role* the
   light value played. A light surface at ramp position *n* maps to the dark
   surface at position *n*; a light border one step darker than its surface maps
   to a dark border one step lighter than its surface. Elevation inverts —
   on light, raised means lighter; on dark, raised means lighter too, which
   means several light-theme "darker = raised" relationships flip direction.
2. **Semantic and brand hues** (brand teal `#309bbf`, error red, success green,
   warning amber) keep their hue and saturation and take a raised lightness.
   They must remain recognisably the same colour as in light mode.
3. **Contrast floor.** Every foreground token must reach at least 4.5:1 against
   the surface token it is normally painted on for text, 3:1 for borders,
   icons and other non-text. Any value failing the floor is lightened until it
   passes. This is checked programmatically, not by eye — see Verification.

RTL needs nothing: `rtl.css` is a separate compile, but the tokens are declared
on `:root` in `screen.css` and inherit.

### 4. Django custom-property bridge

Django's `autocomplete.css` and its select2 styling read `--body-bg`,
`--body-fg`, `--body-quiet-color`, `--border-color`, `--darkened-bg`. Grappelli
does not load Django's `base.css`, so those are undefined and any Django-shipped
widget CSS that reaches the page renders with browser defaults.

Map them to Grappelli tokens in **both** themes (PR #1079 did this for dark
only, which leaves the light case still broken).

### 5. Icons

`Gruntfile.js` already generates `spritesheet-<ts>.png` with `grunt-spritesmith`
from `grappelli/static/grappelli/images/icons/*.png`.

Measured over those 112 source PNGs:

- 65 are effectively monochrome, mean luminance **89** (min 34, max 255)
- 47 are coloured — brand teal `#309bbf` (luminance ~128) for links and
  handlers, `#bf3030` red for delete/remove hovers, plus green/red status icons

This rules out `filter: invert(1)`, which turns teal orange and red cyan. It
also shows the teal icons are already acceptable on dark (~4.4:1); the problem
is the 65 grey ones.

Add a Grunt task that recolours each source PNG, writing to a temp directory,
then a second `sprite:` target producing `spritesheet-dark-<ts>.png`.
`--grp-spritesheet` points at it under dark.

The per-pixel transform is **two steps**, not one:

1. Flip HSL lightness, preserving hue and saturation: `L → 1 − L`.
2. **Raise lightness further until the pixel clears 3:1** against the darkest
   surface the icon can sit on.

Step 2 is not optional. Measured results of step 1 alone:

| | source | after flip | luminance | contrast on `#2b2b2b` |
|---|---|---|---|---|
| grey | `#4a4a4a` | `#b5b5b5` | 74 → 181 | 6.9:1 — fine |
| green | `#4f9e2f` | `#81d061` | 122 → 172 | 6.2:1 — fine |
| teal | `#309bbf` | `#40abcf` | 127 → 143 | 4.7:1 — fine |
| red | `#bf3030` | `#cf4040` | 91 → 107 | **3.01:1 — marginal** |

A pure flip barely moves a saturated mid-lightness colour, because flipping
`L = 0.47` gives `L = 0.53`. The red delete/remove icons therefore land exactly
on the 3:1 boundary against the body surface and fall *below* it on any lighter
dark surface, such as a module header. Step 2 fixes that class of icon while
leaving the three that already pass untouched.

Alpha is preserved throughout; fully transparent pixels are skipped so
antialiased edges do not acquire a halo.

All 112 fixed by the build; none by hand. Per-icon overrides remain possible if
a specific icon needs it.

Image processing via `sharp` as a devDependency. Fallback if a new dependency is
unwelcome: `pngjs` is already present transitively via
`grunt-spritesmith`/`pixelsmith`, and a hand-rolled HSL flip is ~40 lines.

### 6. The switch

`grappelli/templates/admin/base.html`:

- load `{% static "admin/js/theme.js" %}` **non-deferred in `<head>`**, exactly
  as Django's `admin/base.html` does at line 9. This is what prevents the
  wrong-theme flash, so PR #1079's bespoke `grappelli_theme_early` inline script
  is not needed and is dropped.
- copy Django's three `<symbol>` definitions (`#icon-auto`, `#icon-moon`,
  `#icon-sun`) into the body. Necessary because they live inline in Django's
  `admin/base.html`, which Grappelli replaces wholesale — without them
  `color_theme_toggle.html` renders dangling `<use>` references.
- `{% include "admin/color_theme_toggle.html" %}` inside `#grp-user-tools`.

Grappelli writes **no JavaScript and no toggle markup**. It contributes only
CSS: a new `_grp-theme-toggle.scss` styling `.theme-toggle` to Grappelli's
header idiom, plus the `.theme-icon-when-*` display rules and `.visually-hidden`
that Grappelli otherwise lacks because it does not load Django's `base.css`.

**Login page.** Grappelli hides `#grp-header` on login, so the toggle would
disappear there, where Django shows it. Add a small fixed top-right toggle using
the same include.

All of it inside overridable template blocks, following PR #1079's approach,
which was sound on this point.

## Verification

`test_project/` contains only a `settings.py` — no models, no urls, no runnable
admin. That absence is plausibly how a 1288-line dark theme shipped with seven
visible defects.

Build a demo admin **in the scratchpad, deliberately outside the PR diff**, with
the model shapes parsch's screenshots exercise: FK inlines, M2M, related and
autocomplete widgets, list filters, date hierarchy, search. Drive it with
Playwright.

Screen matrix, each captured in light and dark:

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

Two gates:

1. **Light regression gate.** Capture the matrix on `stable/5.0.x`, then on the
   branch. Pixel-diff. Must be identical everywhere. This is what protects the
   token refactor, and it is the gate parsch would care about most.
2. **Dark gate.** Each named defect visually closed, plus two programmatic
   sweeps so defect 6 is answered with a measurement rather than an opinion:
   - **Token floor.** Every foreground token checked against the surface token
     it pairs with — 4.5:1 for text, 3:1 for borders and icons. Runs on the
     token file alone, no browser needed, so it can gate every edit cheaply.
   - **Rendered sweep.** In the live page, every sprite-backed element measured
     against its *computed* background, which catches pairings the token file
     does not predict — an icon that turns out to sit on a module header rather
     than the body surface, for instance. This is the check that would have
     caught the red-icon case in section 5.

   Both sweeps also run against the **light** theme. If the light theme has
   pre-existing contrast failures they are recorded and left alone — fixing
   them is out of scope and would contaminate the light regression gate — but
   they must be known, so that a dark-mode failure is never excused by
   pointing at light mode.

The screenshot matrix is attached to the PR.

## Deliverables in the PR

- `grappelli/sass/partials/skins/_grp-default.scss` — token layer
- `grappelli/sass/partials/skins/_grp-tokens-dark.scss` — new
- `grappelli/sass/partials/skins/_grp-theme-toggle.scss` — new
- `grappelli/sass/screen.scss` — imports the two new partials, plus derived
  tokens replacing its own eight colour-function calls
- touched consuming partials (`_modules.scss`, `_typo.scss`, `_changelist.scss`)
  — derived tokens replacing their ten colour-function calls
- `grappelli/templates/admin/base.html`, `admin/login.html`
- `Gruntfile.js`, `package.json` — dark spritesheet task
- rebuilt `screen.css`, `rtl.css`, `spritesheet-dark-<ts>.png`
- `docs/customization.rst` — dark theme, and what the token layer means for
  custom skins
- `docs/javascripts.rst`, `docs/changelog.rst`

## Branch and PR mechanics

- Worktree: `~/Programowanie/django-grappelli-issue-1018-dark-theme`
- Branch `issue/1018-dark-theme`, cut from `upstream/stable/5.0.x`
- PR targets `issue/1018-compatibility-with-django-admin-dark-mode-switch`
- Credit PNoryk with `Co-authored-by:` — this builds on their work

One thing to raise in the PR body rather than guess at: the target branch
currently points at commit `84d070be`, which is an *ancestor* of
`stable/5.0.x` — an empty integration branch. Unless parsch fast-forwards it,
the PR diff will also carry the intervening `stable/5.0.x` commits.
