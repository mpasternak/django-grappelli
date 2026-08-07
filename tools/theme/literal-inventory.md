# Literal colour inventory (Tasks 5-9)

Generated from `tools/theme/scan-literals.mjs`, classified by hand, one row per
occurrence. **Classify per call site, not per literal value** - `#ffffff` alone
resolves to nine different tokens plus one dead declaration.

```
node tools/theme/scan-literals.mjs | wc -l                      # 270 occurrences
node tools/theme/scan-literals.mjs | cut -f3 | sort -u | wc -l  # 47 distinct colours
```

The scanner reports **50 distinct spellings**; three colours are written both ways
in the source (`#ccc`/`#cccccc`, `#222`/`#222222`, `#555`/`#555555`), which is why
the distinct-colour count uses the normalised column. Spelling is not a hazard for
the byte-equivalence gate: `sass --style=compressed` canonicalises hex to its
shortest form in ordinary declarations and in `:root` custom properties alike
(verified against `tools/theme/baseline/screen.css`, where `hr` compiles to
`border-top:1px solid #ccc` from a `#cccccc` source).

## Reading a row

| column | meaning |
|---|---|
| `map-existing` | use the named `$grp-*` variable that already exists in `_grp-default.scss`. |
| `new-token` | Task 2 has no token for this role. The named `--grp-*` token must be added to Region A + Region B + Region C. |
| `non-thematic` | leave the literal alone. |

Rows marked **DERIVED** in the note sit inside a `lighten()`/`darken()` call. Task 2
hoisted the 18 colour functions that operated on `$grp-*` variables; these 11 operate
on raw literals and therefore still compile today. They will NOT survive substitution -
`darken(var(--grp-x), 10)` is a hard Sass error - so each needs its token declared in
Region A holding the *computed* value. See "Derived tokens" below.

## Task 5

### `grappelli/sass/screen.scss` (29)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| screen.scss:64 | `#fff` | new-token | `--grp-body-background-color` | `body { background: #fff }`. The page canvas. Diverges hard from every other #fff: near-black in dark mode. |
| screen.scss:101 | `#222` | new-token | `--grp-dark-background-color` | `.grp-module-login { background: #222 !important }`. The login panel is dark chrome even in the light theme. |
| screen.scss:105 | `#333` | new-token | `--grp-dark-row-border-top-color` | `.grp-module-login > .grp-row { border-top: 1px solid #333 }`. Raised edge of a row on dark chrome. |
| screen.scss:106 | `#000` | new-token | `--grp-dark-row-border-bottom-color` | `.grp-module-login > .grp-row { border-bottom: 1px solid #000 }`. Recessed edge, pairs with the line above. |
| screen.scss:109 | `#fff` | new-token | `--grp-font-color-inverted` | `.grp-module-login > .grp-row label { color: #fff }`. Text on dark chrome; must stay near-white in dark mode. |
| screen.scss:116 | `#111` | new-token | `--grp-dark-chip-border-color` | `.grp-module-login h1 { border: 1px solid #111 }`. Hairline around a dark chrome chip. |
| screen.scss:120 | `#333` | new-token | `--grp-dark-gradient-from` | `background-image: linear-gradient(#333, #222)`, login h1. Top stop. |
| screen.scss:120 | `#222` | new-token | `--grp-dark-background-color` | Bottom stop of the same gradient; same surface as :101. |
| screen.scss:125 | `#eee` | new-token | `--grp-dark-font-color-quiet` | `.grp-module-login h1 span { color: #eee }`. Subdued text on dark chrome - NOT a surface, despite the value matching $grp-module-background-color. |
| screen.scss:132 | `#eee` | new-token | `--grp-dark-font-color-quiet` | `.grp-admin-title a { color: #eee }`. Same role as :125. |
| screen.scss:145 | `#309bbf` | new-token | `--grp-login-current-page-border-color` | `border-left: 1px solid darken(#309bbf, 4)` == #2c8eaf. DERIVED: hoist to Region A as `darken($grp-form-button-background-color, 4)`. Cannot stay inline - darken(var(...)) is a hard error. |
| screen.scss:146 | `#309bbf` | new-token | `--grp-login-current-page-border-color` | Mirror of :145 on the right edge. |
| screen.scss:147 | `#fff` | new-token | `--grp-font-color-inverted` | `.grp-current-page { color: #fff }` over the blue button gradient. |
| screen.scss:156 | `#333` | new-token | `--grp-dark-row-border-top-color` | `h1 + .grp-row { border-top: 1px solid #333 }`. Same role as :105. |
| screen.scss:162 | `#f6f6f6` | new-token | `--grp-login-module-border-top-color` | `.grp-module-login .grp-module { border-top: 1px solid #f6f6f6 }`. The light module nested in the dark login panel. |
| screen.scss:176 | `#eee` | map-existing | `$grp-module-background-color` | `.grp-connected { border-top: 1px solid #eee }` - border painted in the surface colour to hide the seam. Same idiom as _modules.scss:291, which already uses this variable. |
| screen.scss:177 | `#eee` | map-existing | `$grp-module-background-color` | `.grp-connected { background: #eee }`. |
| screen.scss:280 | `#fff` | new-token | `--grp-font-color-inverted` | `#grp-navigation a:hover { color: #fff }` on the dark header band. |
| screen.scss:301 | `#222` | new-token | `--grp-dark-border-shade-color` | `border-top: 1px solid darken(#222, 10)` == #090909. DERIVED: hoist as `darken($grp-dark-background-color-literal, 10)` in Region A. |
| screen.scss:304 | `#222` | new-token | `--grp-dark-background-color` | `#grp-navigation ul li.grp-collapse.grp-open > ul { background: #222 }`. The nav dropdown panel. |
| screen.scss:307 | `#222` | new-token | `--grp-nav-dropdown-item-border-top-color` | `li { border-top: 1px solid lighten(#222, 10) }` == #3c3c3c. DERIVED. Distinct from the #343434 highlight at :351 - the original design uses two different lifts. |
| screen.scss:308 | `#222` | new-token | `--grp-dark-border-shade-color` | `li { border-bottom: 1px solid darken(#222, 10) }` == #090909. |
| screen.scss:347 | `#222` | new-token | `--grp-dark-border-shade-color` | `#grp-user-tools { border-left: 1px solid darken(#222, 10) }` == #090909. |
| screen.scss:351 | `#222` | new-token | `--grp-dark-border-highlight-color` | `> li { border-left: 1px solid lighten(#222, 7) }` == #343434. DERIVED. rtl.scss:41 and :54 spell this value out as a literal. |
| screen.scss:352 | `#222` | new-token | `--grp-dark-border-shade-color` | `> li { border-right: 1px solid darken(#222, 10) }` == #090909. rtl.scss:42 and :61 spell this out. |
| screen.scss:387 | `#fff` | new-token | `--grp-font-color-inverted` | `#grp-user-tools form button:hover { color: #fff }`. |
| screen.scss:446 | `#f5f5f5` | new-token | `--grp-text-shadow-color` | `#grp-breadcrumbs > ul { text-shadow: 0 1px 0 #f5f5f5 }`. Letterpress highlight on light chrome; in dark mode a near-white shadow becomes a glow, so this must be themeable. |
| screen.scss:614 | `#bbb` | new-token | `--grp-submit-row-shadow-color` | `.grp-submit-row .grp-button { box-shadow: 0 0 10px #bbb }`. |
| screen.scss:632 | `#444` | new-token | `--grp-fixed-footer-item-background-color` | `.grp-submit-row.grp-fixed-footer > ul > li { background: #444 }`. A dark band, not the $grp-font-color that shares its value. |

### `grappelli/sass/partials/typography/_typo.scss` (2)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _typo.scss:74 | `#666` | non-thematic | _inside a `//` comment_ | `//     color: #666;` - a commented-out declaration inside a commented-out `p.grp-readonly` block. Emits no CSS at all. |
| _typo.scss:235 | `#fff` | map-existing | `$grp-group-background-color` | `.grp-docutils pre.literal-block { background: #fff }`. A light panel raised off the module surface - the same role the group background already names. |

### `grappelli/sass/partials/typography/_base.scss` (7)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _base.scss:190 | `#d94800` | new-token | `--grp-doc-color` | `$grp-doc-color: #d94800;` - a local SCSS variable declaration, used at :196. Task 5 rewrites the right-hand side to `var(--grp-doc-color)`. |
| _base.scss:211 | `#c30` | new-token | `--grp-doc-rule-color` | `.grp-doc-code-source { border-top: 1px dashed #c30 }`. A DIFFERENT orange from $grp-doc-color (#cc3300 vs #d94800), so it cannot share that token. |
| _base.scss:220 | `#c30` | new-token | `--grp-doc-rule-color` | `.grp-doc-description h1 { border-top: 3px solid #c30 }`. Same role as :211. |
| _base.scss:267 | `#d9d9c3` | new-token | `--grp-doc-code-border-color` | `.grp-doc-class, ... { border: 1px solid #d9d9c3 }`. The cream code-chip outline. |
| _base.scss:269 | `#f2f2e6` | new-token | `--grp-doc-code-background-color` | `.grp-doc-class, ... { background: #f2f2e6 }`. |
| _base.scss:291 | `#d9d9c3` | new-token | `--grp-doc-code-border-color` | `body.grp-doc code { border: 1px solid #d9d9c3 }`. Same role as :267. |
| _base.scss:292 | `#f2f2e6` | new-token | `--grp-doc-code-background-color` | `body.grp-doc code { background: #f2f2e6 }`. Same role as :269. |

### `grappelli/sass/partials/library/_reset.scss` (5)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _reset.scss:139 | `#ff9` | new-token | `--grp-mark-background-color` | `ins { background-color: #ff9 }`. Vendored reset, but it ships a bright yellow block; on a near-black page that needs to soften. The source comment literally says "change colours to suit your needs". |
| _reset.scss:140 | `#000` | new-token | `--grp-mark-font-color` | `ins { color: #000 }`. The contrast partner of :139; the two must always move together. |
| _reset.scss:146 | `#ff9` | new-token | `--grp-mark-background-color` | `mark { background-color: #ff9 }`. Same role as :139. |
| _reset.scss:147 | `#000` | new-token | `--grp-mark-font-color` | `mark { color: #000 }`. Same role as :140. |
| _reset.scss:180 | `#cccccc` | map-existing | `$grp-module-border-color` | `hr { border-top: 1px solid #cccccc }`. The project's generic 1px separator grey. Note the long-form spelling: harmless, compressed output canonicalises #cccccc to #ccc. |

## Task 6

### `grappelli/sass/partials/layout/_tables.scss` (22)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _tables.scss:34 | `#eee` | map-existing | `$grp-table-background-color` | `thead th { background-image: linear-gradient(#eee, #e0e0e0) }`. Puts the currently-unused $grp-table-background-color (#eee) to work in exactly its named role. |
| _tables.scss:34 | `#e0e0e0` | new-token | `--grp-table-background-color-shade` | Second stop of the same gradient. Follows the Task 2 `$grp-predelete-background-color-shade` precedent: base + shade, direction-neutral, because the gradient is reversed at :391/:396/:407. |
| _tables.scss:53 | `#59afcc` | new-token | `--grp-link-color-subtle` | `thead th a { color: #59afcc }`. Distinct value from both $grp-link-color-quiet (#62bbd9) and $grp-link-color-bright (#4fb2d3), so neither can be reused. |
| _tables.scss:56 | `#444` | map-existing | `$grp-font-color` | `thead th a:hover { color: #444 }`. |
| _tables.scss:78 | `#e0e0e0` | new-token | `--grp-table-cell-border-color` | `tbody tr td, th { border-bottom: 1px solid #e0e0e0 }`. A cell divider, NOT the gradient stop that shares its value. |
| _tables.scss:79 | `#e4e4e4` | new-token | `--grp-table-cell-border-inline-start-color` | `tbody tr td, th { border-left: 1px solid #e4e4e4 }`. Lighter than the horizontal divider; mirrored at rtl.scss:564. |
| _tables.scss:96 | `#e0e0e0` | new-token | `--grp-table-cell-border-color` | `tr.grp-row-even td { border-left: 1px solid #e0e0e0 }`. Same divider role as :78. |
| _tables.scss:97 | `#f4f4f4` | new-token | `--grp-table-row-background-color-alt` | `tr.grp-row-even, tr.grp-alt { background: #f4f4f4 }`. The zebra stripe. |
| _tables.scss:102 | `#fff` | new-token | `--grp-table-row-background-color` | `tr.grp-row-odd td, th { background: #fff }`. The unstriped data row - a surface, distinct from the page canvas and from text-on-dark. |
| _tables.scss:106 | `#ffd` | new-token | `--grp-table-row-selected-background-color` | `tr.grp-selected { background: #ffd }`. |
| _tables.scss:111 | `#666` | new-token | `--grp-table-row-label-font-color` | `tr.grp-row-label td { color: #666 }`. |
| _tables.scss:154 | `#d4d4d4` | new-token | `--grp-table-tfoot-border-top-color` | `tfoot td { border-top: 1px solid #d4d4d4 }`. A single section rule, deliberately NOT the tabular-inline cell grid that shares this value - see the split callout. |
| _tables.scss:391 | `#e0e0e0` | new-token | `--grp-table-background-color-shade` | Reversed gradient (sorted/hover header): shade first. |
| _tables.scss:391 | `#eee` | map-existing | `$grp-table-background-color` | Second stop. |
| _tables.scss:396 | `#e0e0e0` | new-token | `--grp-table-background-color-shade` | Reversed gradient (sorted/hover header): shade first. |
| _tables.scss:396 | `#eee` | map-existing | `$grp-table-background-color` | Second stop. |
| _tables.scss:399 | `#eee` | map-existing | `$grp-table-background-color` | Forward gradient: base first. |
| _tables.scss:399 | `#e0e0e0` | new-token | `--grp-table-background-color-shade` | Second stop. |
| _tables.scss:404 | `#eee` | map-existing | `$grp-table-background-color` | Forward gradient: base first. |
| _tables.scss:404 | `#e0e0e0` | new-token | `--grp-table-background-color-shade` | Second stop. |
| _tables.scss:407 | `#e0e0e0` | new-token | `--grp-table-background-color-shade` | Reversed gradient (sorted/hover header): shade first. |
| _tables.scss:407 | `#eee` | map-existing | `$grp-table-background-color` | Second stop. |

### `grappelli/sass/partials/layout/_changelist.scss` (34)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _changelist.scss:10 | `#fff` | new-token | `--grp-control-outline-color` | `@mixin grp-pagination li { border: 1px solid #fff }`. The white halo drawn AROUND a control sitting on the grey module surface - a full outline, not the 1px bevel between stacked bands. |
| _changelist.scss:28 | `#59afcc` | new-token | `--grp-link-color-subtle` | `li a { color: #59afcc }`, pagination link. |
| _changelist.scss:29 | `#d9d9d9` | new-token | `--grp-pagination-border-color` | `li a { border-color: #d9d9d9 }`, resting state. |
| _changelist.scss:32 | `#444` | map-existing | `$grp-font-color` | `li a:hover { color: #444 }`. |
| _changelist.scss:33 | `#bdbdbd` | new-token | `--grp-pagination-border-color-active` | `li a:hover { border-color: #bdbdbd }`. Darker than the resting #d9d9d9 at :29. |
| _changelist.scss:34 | `#eee` | new-token | `--grp-pagination-background-color` | `li a:hover { background-image: linear-gradient(#eee, #e0e0e0) }`. |
| _changelist.scss:34 | `#e0e0e0` | new-token | `--grp-pagination-background-color-shade` | Second stop. |
| _changelist.scss:39 | `#444` | map-existing | `$grp-font-color` | `li span { color: #444 }`, the current page. |
| _changelist.scss:40 | `#bdbdbd` | new-token | `--grp-pagination-border-color-active` | `li span { border-color: #bdbdbd }`, same emphasised state as :33. |
| _changelist.scss:41 | `#eee` | new-token | `--grp-pagination-background-color` | `li span { background-image: linear-gradient(#eee, #e0e0e0) }`. |
| _changelist.scss:41 | `#e0e0e0` | new-token | `--grp-pagination-background-color-shade` | Second stop. |
| _changelist.scss:99 | `#59afcc` | new-token | `--grp-link-color-subtle` | `a.grp-date-hierarchy-back { color: #59afcc }`. |
| _changelist.scss:104 | `#444` | map-existing | `$grp-font-color` | `a.grp-date-hierarchy-back:hover { color: #444 }`. |
| _changelist.scss:122 | `#fff` | new-token | `--grp-control-outline-color` | `form#grp-changelist-search-form { border: 1px solid #fff }`. Same halo role as :10. |
| _changelist.scss:151 | `#444` | map-existing | `$grp-font-color` | `.grp-pulldown-handler:hover { color: #444 }`. |
| _changelist.scss:160 | `#333` | new-token | `--grp-overlay-shadow-color` | `.grp-pulldown-state-open { box-shadow: 0 10px 50px #333 }`. The drop shadow under a floating overlay; shared with _jquery-ui.scss:20. |
| _changelist.scss:163 | `#444` | map-existing | `$grp-font-color` | `.grp-pulldown-state-open .grp-pulldown-handler { color: #444 }`. |
| _changelist.scss:164 | `#fff` | new-token | `--grp-pulldown-handler-text-shadow-color` | `text-shadow: 0 1px 0 #fff` on the open pulldown handler. A letterpress highlight, not a surface or a border. |
| _changelist.scss:167 | `#ccc` | map-existing | `$grp-button-border-color` | `.grp-pulldown-handler { border-bottom: 1px solid #ccc !important }`. The handler is styled by @include grp-button-states, so its border belongs to the button family. |
| _changelist.scss:172 | `#444` | map-existing | `$grp-font-color` | `.grp-pulldown-handler:hover { color: #444 }` in the open state. |
| _changelist.scss:189 | `#fff` | new-token | `--grp-control-outline-color` | `.grp-pulldown-content { border-top: 1px solid #fff !important }`. The seam between handler and content, part of the same halo as :224. LEAST CERTAIN of the four - could equally be read as a row bevel. |
| _changelist.scss:224 | `#fff` | new-token | `--grp-control-outline-color` | `.grp-filter .grp-pulldown-container { border: 1px solid #fff }`. Same halo role as :10. |
| _changelist.scss:251 | `#59afcc` | new-token | `--grp-link-color-subtle` | `.grp-row a:not(.grp-button) { color: #59afcc }`, a filter choice. |
| _changelist.scss:255 | `#444` | map-existing | `$grp-font-color` | `.grp-row a:not(.grp-button):hover { color: #444 }`. |
| _changelist.scss:313 | `#333` | new-token | `--grp-dark-item-border-color` | `li.grp-changelist-actions .grp-horizontal-list li { border: 1px solid #333 }`. The actions bar renders on the dark fixed footer. |
| _changelist.scss:325 | `#59afcc` | new-token | `--grp-dark-link-color` | `.grp-horizontal-list a { color: #59afcc }`. Same literal as :28/:99/:251 but sitting on a #222 chip, not on the light module surface - see the split callout. |
| _changelist.scss:327 | `#111` | new-token | `--grp-dark-chip-border-color` | `.grp-horizontal-list a { border: 1px solid #111 }`. |
| _changelist.scss:328 | `#222` | new-token | `--grp-dark-background-color` | `.grp-horizontal-list a { background: #222 }`. |
| _changelist.scss:331 | `#fff` | new-token | `--grp-font-color-inverted` | `.grp-horizontal-list a:hover { color: #fff }`. |
| _changelist.scss:332 | `#222` | new-token | `--grp-dark-chip-border-color-hover` | `.grp-horizontal-list a:hover { border: 1px solid #222 }`. Lifts to the surface colour on hover. |
| _changelist.scss:333 | `#555` | new-token | `--grp-dark-background-color-hover` | `.grp-horizontal-list a:hover { background: #555 }`. |
| _changelist.scss:340 | `#111` | new-token | `--grp-dark-chip-border-color` | `.grp-horizontal-list span { border: 1px solid #111 !important }`, the disabled chip. Same role as :327. |
| _changelist.scss:341 | `#222` | new-token | `--grp-dark-background-color` | `.grp-horizontal-list span { background: #222 !important }`. |
| _changelist.scss:382 | `#ffd` | new-token | `--grp-table-row-selected-background-color` | `body.grp-change-list table.grp-table tr.grp-selected th, td { background: #ffd }`. Same role as _tables.scss:106. |

## Task 7

### `grappelli/sass/partials/layout/_modules.scss` (30)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _modules.scss:36 | `#f5f5f5` | new-token | `--grp-text-shadow-color` | `@mixin grp-module-h2 { text-shadow: 0 1px 0 #f5f5f5 }`. |
| _modules.scss:37 | `#ccc` | map-existing | `$grp-module-border-color` | `@mixin grp-module-h2 { border-bottom: 1px solid #ccc }`. |
| _modules.scss:54 | `#f5f5f5` | new-token | `--grp-text-shadow-color` | `@mixin grp-module-h3 { text-shadow: 0 1px 0 #f5f5f5 }`. |
| _modules.scss:55 | `#f5f5f5` | new-token | `--grp-module-heading-border-top-color` | `@mixin grp-module-h3 { border-top: 1px solid #f5f5f5 }`. Same literal as the text-shadow on the line above, opposite behaviour in dark mode - see the split callout. |
| _modules.scss:56 | `#ccc` | map-existing | `$grp-module-border-color` | `@mixin grp-module-h3 { border-bottom: 1px solid #ccc }`. |
| _modules.scss:71 | `#f5f5f5` | new-token | `--grp-text-shadow-color` | `@mixin grp-module-h4 { text-shadow: 0 1px 0 #f5f5f5 }`. |
| _modules.scss:72 | `#f5f5f5` | new-token | `--grp-module-heading-border-top-color` | `@mixin grp-module-h4 { border-top: 1px solid #f5f5f5 }`. |
| _modules.scss:73 | `#ccc` | map-existing | `$grp-module-border-color` | `@mixin grp-module-h4 { border-bottom: 1px solid #ccc }`. |
| _modules.scss:157 | `#c4e9f5` | new-token | `--grp-module-h2-collapse-handler-text-shadow-color` | `h2.grp-collapse-handler { text-shadow: 0 1px 0 #c4e9f5 }`. Letterpress on the BLUE collapse chip, so it cannot share --grp-text-shadow-color. |
| _modules.scss:161 | `#ccc` | map-existing | `$grp-module-border-color` | `&.grp-open > h2.grp-collapse-handler { border-bottom: 1px solid #ccc }`. |
| _modules.scss:183 | `#fff` | new-token | `--grp-module-h3-collapse-handler-text-shadow-color` | `h3.grp-collapse-handler { text-shadow: 0 1px 0 #fff }`. Letterpress on the lighter blue h3 chip. |
| _modules.scss:187 | `#cee9f2` | new-token | `--grp-module-h3-collapse-handler-border-top-color` | `border-top: 1px solid lighten(#cee9f2, 5)` == #e2f2f7. DERIVED: hoist to Region A. The last lighten()/darken() left in this file. |
| _modules.scss:188 | `#d9d9d9` | new-token | `--grp-module-h3-collapse-handler-border-bottom-color` | `border-bottom: 1px solid #d9d9d9`. Pairs with :187. |
| _modules.scss:262 | `#fff` | map-existing | `$grp-row-border-top-color` | `@mixin grp-row { border-top: 1px solid #fff }`. This is the token's canonical home - it was declared in Task 2 and is currently unused. |
| _modules.scss:263 | `#ddd` | map-existing | `$grp-row-border-bottom-color` | `@mixin grp-row { border-bottom: 1px solid #ddd }`. |
| _modules.scss:310 | `#ddd` | map-existing | `$grp-row-border-bottom-color` | `.grp-cell { border-right: 1px solid #ddd }`. The same bevel idiom rotated 90 degrees; mirrored at rtl.scss:439/:447. |
| _modules.scss:315 | `#fff` | map-existing | `$grp-row-border-top-color` | `.grp-cell + .grp-cell { border-left: 1px solid #fff }`. Highlight partner of :310; mirrored at rtl.scss:433. |
| _modules.scss:335 | `#fff` | map-existing | `$grp-row-border-top-color` | `.grp-row + .grp-module > .grp-row:first-child { border-top: 1px solid #fff }`. |
| _modules.scss:350 | `#fff` | map-existing | `$grp-row-border-top-color` | `@mixin grp-listing { border-top: 1px solid #fff }`. |
| _modules.scss:444 | `#fff` | map-existing | `$grp-row-border-top-color` | `.grp-module .grp-module { border-top: 1px solid #fff }`. The light-theme counterpart of $grp-predelete-module-border-top-color, which overrides it two lines below. |
| _modules.scss:501 | `#fff` | map-existing | `$grp-row-border-top-color` | `.grp-tabular .grp-th, .grp-td { border-left: 1px solid #fff }`. Tabular cell bevel highlight; mirrored at rtl.scss:462 and :506. |
| _modules.scss:502 | `#e0e0e0` | new-token | `--grp-tabular-cell-border-inline-end-color` | `.grp-tabular .grp-th, .grp-td { border-right: 1px solid #e0e0e0 }`. Shade partner of :501. Distinct from --grp-table-cell-border-color: this is the div-table inline grid, not a real <table>. |
| _modules.scss:511 | `#aaa` | new-token | `--grp-tabular-head-font-color` | `.grp-thead { color: #aaa }`. |
| _modules.scss:534 | `#d4d4d4` | new-token | `--grp-tabular-cell-border-color` | The tabular-inline body cell grid (`.grp-tbody .grp-th, .grp-td`), all four edges. Mirrored at rtl.scss:491/492/495/507. |
| _modules.scss:535 | `#d4d4d4` | new-token | `--grp-tabular-cell-border-color` | The tabular-inline body cell grid (`.grp-tbody .grp-th, .grp-td`), all four edges. Mirrored at rtl.scss:491/492/495/507. |
| _modules.scss:539 | `#d4d4d4` | new-token | `--grp-tabular-cell-border-color` | The tabular-inline body cell grid (`.grp-tbody .grp-th, .grp-td`), all four edges. Mirrored at rtl.scss:491/492/495/507. |
| _modules.scss:548 | `#d4d4d4` | new-token | `--grp-tabular-cell-border-color` | The tabular-inline body cell grid (`.grp-tbody .grp-th, .grp-td`), all four edges. Mirrored at rtl.scss:491/492/495/507. |
| _modules.scss:570 | `#d4d4d4` | new-token | `--grp-tabular-cell-border-color` | The tabular-inline body cell grid (`.grp-tbody .grp-th, .grp-td`), all four edges. Mirrored at rtl.scss:491/492/495/507. |
| _modules.scss:574 | `#d4d4d4` | new-token | `--grp-tabular-cell-border-color` | The tabular-inline body cell grid (`.grp-tbody .grp-th, .grp-td`), all four edges. Mirrored at rtl.scss:491/492/495/507. |
| _modules.scss:582 | `#aaa` | new-token | `--grp-tabular-head-font-color` | `.grp-tfoot { color: #aaa }`. Same role as :511. |

### `grappelli/sass/partials/layout/_tools.scss` (15)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _tools.scss:16 | `#fff` | new-token | `--grp-font-color-inverted` | `@mixin grp-object-tools a { color: #fff }` on the grey/blue pill. |
| _tools.scss:17 | `#777` | new-token | `--grp-object-tools-border-color` | `a { border: 1px solid #777 }`. |
| _tools.scss:19 | `#999` | new-token | `--grp-object-tools-gradient-from` | `a { background-image: linear-gradient(#999, #888) }`. |
| _tools.scss:19 | `#888` | new-token | `--grp-object-tools-background-color` | Second stop. |
| _tools.scss:27 | `#2987a6` | new-token | `--grp-object-tools-border-color-hover` | `a:hover { border: 1px solid #2987a6 }`. |
| _tools.scss:28 | `#36b0d9` | new-token | `--grp-object-tools-background-color-hover` | `a:hover { background-image: linear-gradient(#36b0d9, #36b0d9) }`. Both stops are the same colour. |
| _tools.scss:28 | `#36b0d9` | new-token | `--grp-object-tools-background-color-hover` | Second stop, same value and role. |
| _tools.scss:33 | `#666` | new-token | `--grp-object-tools-add-gradient-from` | MIXIN ARGUMENT: `grp-background-gradient-icon-combo($object-tools-add-link, #666, #444, ...)`. The argument becomes the variable; the mixin body is untouched. |
| _tools.scss:33 | `#444` | new-token | `--grp-object-tools-add-background-color` | MIXIN ARGUMENT, second gradient stop. NOT $grp-font-color despite the shared #444. |
| _tools.scss:38 | `#36b0d9` | new-token | `--grp-object-tools-background-color-hover` | MIXIN ARGUMENT, add-link hover top stop. |
| _tools.scss:38 | `#309bbf` | map-existing | `$grp-form-button-background-color` | MIXIN ARGUMENT, bottom stop. The brand accent used as a background - the button token, not $grp-link-color. |
| _tools.scss:47 | `#999` | new-token | `--grp-object-tools-gradient-from` | MIXIN ARGUMENT, viewsite-link resting top stop. Same pair as :19. |
| _tools.scss:47 | `#888` | new-token | `--grp-object-tools-background-color` | MIXIN ARGUMENT, bottom stop. |
| _tools.scss:52 | `#36b0d9` | new-token | `--grp-object-tools-background-color-hover` | MIXIN ARGUMENT, viewsite-link hover top stop. |
| _tools.scss:52 | `#309bbf` | map-existing | `$grp-form-button-background-color` | MIXIN ARGUMENT, bottom stop. |

### `grappelli/sass/partials/layout/_buttons.scss` (8)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _buttons.scss:5 | `#fff` | new-token | `--grp-font-color-inverted` | `.button-state-blue { color: #fff }`. Note: white on the #e1f0f5 background of the next line is near-invisible; that is pre-existing and in practice overridden by callers. Classified by role as written. |
| _buttons.scss:7 | `#e1f0f5` | map-existing | `$grp-button-background-color` | `.button-state-blue { background-color: #e1f0f5 }`. Exactly the token's declared value and role. |
| _buttons.scss:13 | `#eee` | new-token | `--grp-button-state-grey-background-color` | `.button-state-grey { background-color: #eee }`. $grp-button-background-color-hover holds this value but names a hover; grp-button-states(grey, blue) uses grey as the RESTING state, so the roles differ. |
| _buttons.scss:19 | `#ccc` | map-existing | `$grp-button-border-hover-color` | `.button-state-dark-grey { border: $grp-button-border-hover; border-color: #ccc }` - a longhand re-statement of the shorthand on the previous line. Mapping it to the same variable keeps the two from ever diverging. |
| _buttons.scss:20 | `#dbdbdb` | new-token | `--grp-button-state-dark-grey-background-color` | `.button-state-dark-grey { background-color: #dbdbdb }`. |
| _buttons.scss:25 | `#fdfdfd` | new-token | `--grp-button-state-white-background-color` | `.button-state-white { background-color: #fdfdfd }`. A button surface, not $grp-form-field-background-color which happens to share the value. |
| _buttons.scss:29 | `#fff` | new-token | `--grp-font-color-inverted` | `.button-state-red { color: #fff }`. |
| _buttons.scss:31 | `#bf3030` | map-existing | `$grp-form-button-delete-background-color` | `.button-state-red { background-color: #bf3030 }`. The destructive-button red, not $grp-font-color-error which shares the value but is a text role. |

### `grappelli/sass/partials/layout/_delete-confirmation.scss` (4)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _delete-confirmation.scss:22 | `#ddd` | new-token | `--grp-delete-confirmation-nesting-border-color` | `> li { border-left: 4px solid #ddd }`. A 4px nesting rail, not the 1px row bevel that shares its value. |
| _delete-confirmation.scss:46 | `#ddd` | map-existing | `$grp-row-border-bottom-color` | `> ul { border-top: 1px solid #ddd }`, the rule closing off the section above. |
| _delete-confirmation.scss:54 | `#fff` | map-existing | `$grp-row-border-top-color` | `> li { border-top: 1px solid #fff }`. |
| _delete-confirmation.scss:55 | `#ddd` | map-existing | `$grp-row-border-bottom-color` | `> li { border-bottom: 1px solid #ddd }`. The canonical row bevel pair with :54. |

### `grappelli/sass/partials/forms/_forms.scss` (10)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _forms.scss:111 | `#555555` | map-existing | `$grp-form-field-font-color` | `.grp-readonly { color: #555555 }`. Long-form spelling of the token value #555. |
| _forms.scss:112 | `#ccc` | map-existing | `$grp-form-field-border-color` | `.grp-readonly { border: 1px dotted #ccc }`. |
| _forms.scss:354 | `#ccc` | map-existing | `$grp-module-border-color` | `.selector-available, .selector-chosen { border: 1px solid #ccc }`. A module-like panel. |
| _forms.scss:356 | `#ddd` | new-token | `--grp-selector-background-color` | `.selector-available, .selector-chosen { background: #ddd }`. A surface, not the #ddd row bevel. |
| _forms.scss:398 | `#666` | new-token | `--grp-selector-filter-font-color` | `.selector-filter { color: #666 }`. |
| _forms.scss:399 | `#e4e4e4` | new-token | `--grp-selector-filter-border-color` | `.selector-filter { border-top: 1px solid #e4e4e4 }`. |
| _forms.scss:400 | `#e4e4e4` | new-token | `--grp-selector-filter-border-color` | `.selector-filter { border-bottom: 1px solid #e4e4e4 }`. |
| _forms.scss:568 | `#fff` | new-token | `--grp-font-color-inverted` | `@mixin errornote { color: #fff }` over `background: $grp-font-color-error`. |
| _forms.scss:692 | `#fff` | map-existing | `$grp-row-border-top-color` | `h3 + * + ul.errorlist { border-top: 1px solid #fff }`. |
| _forms.scss:693 | `#ddd` | map-existing | `$grp-row-border-bottom-color` | `h3 + * + ul.errorlist { border-bottom: 1px solid #ddd }`. Row bevel pair with :692. |

### `grappelli/sass/partials/forms/_autocompletes.scss` (2)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _autocompletes.scss:54 | `#fdfdfd` | map-existing | `$grp-form-field-background-color` | `div.grp-loader { background: #fdfdfd url(...) }`. The literal is only the colour component of the shorthand; the url() is untouched. |
| _autocompletes.scss:129 | `#555` | map-existing | `$grp-form-field-font-color` | `a.grp-m2m-remove { color: #555 }`, text inside an autocomplete field. |

## Task 8

### `grappelli/sass/partials/custom/_jquery-ui.scss` (47)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _jquery-ui.scss:9 | `#ccc` | map-existing | `$grp-module-border-color` | `.ui-widget-content { border: 1px solid #ccc }`. |
| _jquery-ui.scss:17 | `#888` | new-token | `--grp-ui-widget-border-color` | `@mixin grp-ui-widget { border: 1px solid #888 }`. The floating widget's outer frame, deliberately stronger than $grp-module-border-color. |
| _jquery-ui.scss:19 | `#eee` | map-existing | `$grp-module-background-color` | `@mixin grp-ui-widget { background: #eee }`. |
| _jquery-ui.scss:20 | `#333` | new-token | `--grp-overlay-shadow-color` | `box-shadow: 0 10px 50px #333`. Same overlay shadow as _changelist.scss:160. |
| _jquery-ui.scss:30 | `#eee` | map-existing | `$grp-module-background-color` | `.ui-widget-content { background: #eee }`. |
| _jquery-ui.scss:31 | `#222222` | new-token | `--grp-ui-widget-font-color` | `.ui-widget-content { color: #222222 }`. TEXT, not a surface - the only #222 role in the codebase that is a foreground colour. It must go LIGHT in dark mode while every other #222 goes darker. |
| _jquery-ui.scss:41 | `#cccccc` | new-token | `--grp-ui-widget-header-background-color` | `.ui-widget-header { background: #cccccc }`. A surface, not the #ccc border family. |
| _jquery-ui.scss:42 | `#222222` | new-token | `--grp-ui-widget-font-color` | `.ui-widget-header { color: #222222 }`. Same text role as :31. |
| _jquery-ui.scss:58 | `#cee9f2` | new-token | `--grp-ui-widget-item-background-color` | `.ui-widget-content .ui-state-default { background: #CEE9F2 }`. Source spells it uppercase. |
| _jquery-ui.scss:130 | `#ffffcc` | new-token | `--grp-sortable-helper-background-color` | `.grp-module.ui-sortable-helper .grp-th, .grp-td { background: #ffffcc !important }`. The drag ghost. |
| _jquery-ui.scss:144 | `#ffffcc` | new-token | `--grp-sortable-helper-background-color` | Same drag-ghost role as :130, stacked-inline selector list. |
| _jquery-ui.scss:182 | `#bdbdbd` | new-token | `--grp-datepicker-header-border-color` | `.ui-datepicker-header { border: 1px solid #bdbdbd }`. |
| _jquery-ui.scss:233 | `#bbb` | new-token | `--grp-datepicker-select-border-color` | `.ui-datepicker-title select { border: 1px solid #bbb }`. |
| _jquery-ui.scss:295 | `#ccc` | map-existing | `$grp-button-border-color` | `td a.ui-state-default { border-color: #ccc }`, a calendar day rendered as a button. |
| _jquery-ui.scss:299 | `#fff` | new-token | `--grp-font-color-inverted` | `a.ui-state-hover { color: #fff !important }` over the #444 of :301. |
| _jquery-ui.scss:301 | `#444` | new-token | `--grp-item-background-color-hover` | `a.ui-state-hover { background: #444 !important }`. The dark hover surface shared by every jQuery UI item. |
| _jquery-ui.scss:305 | `#fff` | new-token | `--grp-datepicker-day-active-background-color` | `a.ui-state-active { background: #fff }`. A widget surface, not the page canvas. |
| _jquery-ui.scss:309 | `#bababa` | new-token | `--grp-ui-widget-item-active-border-color` | `a.ui-state-highlight { border-color: #bababa }`. |
| _jquery-ui.scss:310 | `#d6d6d6` | new-token | `--grp-ui-widget-item-active-background-color` | `a.ui-state-highlight { background: #d6d6d6 }`. |
| _jquery-ui.scss:316 | `#bababa` | new-token | `--grp-ui-widget-item-active-border-color` | `.ui-datepicker-today a { border-color: #bababa }`. |
| _jquery-ui.scss:317 | `#d6d6d6` | new-token | `--grp-ui-widget-item-active-background-color` | `.ui-datepicker-today a { background: #d6d6d6 }`. |
| _jquery-ui.scss:323 | `#fff` | new-token | `--grp-datepicker-day-active-background-color` | `.ui-datepicker-current-day a { background: #fff }`. Same role as :305. |
| _jquery-ui.scss:344 | `#aaa` | new-token | `--grp-datepicker-button-font-color` | `.ui-datepicker-buttonpane button { color: #aaa }`. |
| _jquery-ui.scss:346 | `#c7c7c7` | new-token | `--grp-ui-widget-item-border-color` | `.ui-datepicker-buttonpane button { border: 1px solid #c7c7c7 }`. |
| _jquery-ui.scss:355 | `#444` | map-existing | `$grp-font-color` | `button.ui-datepicker-current { color: #444 }`. |
| _jquery-ui.scss:357 | `#cee9f2` | new-token | `--grp-ui-widget-item-background-color` | `button.ui-datepicker-current { background: #cee9f2 }`. Same role as :58. |
| _jquery-ui.scss:360 | `#fff` | new-token | `--grp-font-color-inverted` | `.ui-datepicker-current.ui-state-hover { color: #fff !important }`. |
| _jquery-ui.scss:361 | `#444` | new-token | `--grp-datepicker-current-border-color-hover` | `border-color: #444 !important`. Same value as the hover surface but a distinct role; the three hover borders in this file are #444, #666 and #333, so they cannot share one token. |
| _jquery-ui.scss:362 | `#444` | new-token | `--grp-item-background-color-hover` | `background: #444 !important`. |
| _jquery-ui.scss:439 | `#999` | new-token | `--grp-datepicker-append-font-color` | `.ui-datepicker-append { color: #999 }`. |
| _jquery-ui.scss:449 | `#ccc` | new-token | `--grp-datepicker-day-disabled-background-color` | `td.ui-state-disabled span { background: #ccc }`. A surface, not the #ccc border family; must move with :450. |
| _jquery-ui.scss:450 | `#555` | new-token | `--grp-datepicker-day-disabled-font-color` | `td.ui-state-disabled span { color: #555 !important }`. NOT $grp-form-field-font-color: it must stay legible against :449, and mapping it to the field text colour would flip it light-on-light in dark mode. |
| _jquery-ui.scss:496 | `#c7c7c7` | new-token | `--grp-ui-widget-item-border-color` | `li.row.ui-state-default { border: 1px solid #c7c7c7 !important }`. |
| _jquery-ui.scss:497 | `#e1f0f5` | map-existing | `$grp-button-background-color` | `li.row.ui-state-default { background: #e1f0f5 }`. |
| _jquery-ui.scss:500 | `#fff` | new-token | `--grp-font-color-inverted` | `li.row.ui-state-default:hover { color: #fff }`. |
| _jquery-ui.scss:501 | `#666` | new-token | `--grp-timepicker-item-border-color-hover` | `li.row:hover { border: 1px solid #666 !important }`. |
| _jquery-ui.scss:502 | `#444` | new-token | `--grp-item-background-color-hover` | `li.row:hover { background: #444 }`. |
| _jquery-ui.scss:507 | `#444` | map-existing | `$grp-font-color` | `li.row.ui-state-active { color: #444 }`. |
| _jquery-ui.scss:508 | `#bababa` | new-token | `--grp-ui-widget-item-active-border-color` | `li.row.ui-state-active { border: 1px solid #bababa !important }`. |
| _jquery-ui.scss:509 | `#d6d6d6` | new-token | `--grp-ui-widget-item-active-background-color` | `li.row.ui-state-active { background: #d6d6d6 }`. |
| _jquery-ui.scss:531 | `#888` | map-existing | `$grp-font-color-quiet` | `.ui-menu li:first-child span { color: #888 }`, the menu group label. |
| _jquery-ui.scss:557 | `#444` | map-existing | `$grp-font-color` | `li.ui-menu-item a { color: #444 }`. |
| _jquery-ui.scss:559 | `#c7c7c7` | new-token | `--grp-ui-widget-item-border-color` | `li.ui-menu-item a { border: 1px solid #c7c7c7 }`. |
| _jquery-ui.scss:561 | `#cee9f2` | new-token | `--grp-ui-widget-item-background-color` | `li.ui-menu-item a { background: #cee9f2 }`. |
| _jquery-ui.scss:568 | `#fff` | new-token | `--grp-font-color-inverted` | `li.ui-menu-item a:hover { color: #fff }`. |
| _jquery-ui.scss:569 | `#333` | new-token | `--grp-menu-item-border-color-hover` | `li.ui-menu-item a:hover { border: 1px solid #333 }`. |
| _jquery-ui.scss:570 | `#444` | new-token | `--grp-item-background-color-hover` | `li.ui-menu-item a:hover { background: #444 }`. |

### `grappelli/sass/partials/custom/_select2-admin.scss` (29)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| _select2-admin.scss:25 | `#ccc` | new-token | `--grp-form-field-box-shadow-focus-color` | `box-shadow: 0 0 6px #ccc !important` on a focused select2. Identical to the literal in `@mixin grp-form-field-box-shadow-focus` in _grp-default.scss Region D - see the open question at the end. |
| _select2-admin.scss:59 | `#555` | map-existing | `$grp-form-field-font-color` | `.select2-selection__rendered { color: #555 }`, the rendered value of a form control. |
| _select2-admin.scss:87 | `#9a9a9a` | new-token | `--grp-form-field-placeholder-font-color` | `.select2-selection__placeholder { color: #9a9a9a }`. Note this equals the computed $grp-help-font-color; that is a coincidence, not a shared role. |
| _select2-admin.scss:113 | `#eee` | new-token | `--grp-disabled-background-color` | `.select2-container--disabled .select2-selection--single { background-color: #eee }`. |
| _select2-admin.scss:149 | `#9a9a9a` | new-token | `--grp-form-field-placeholder-font-color` | Same placeholder role as :87, multiple variant. |
| _select2-admin.scss:209 | `#555` | map-existing | `$grp-form-field-font-color` | `.select2-selection__choice { color: #555 }`. |
| _select2-admin.scss:210 | `#e1f0f5` | map-existing | `$grp-button-background-color` | `.select2-selection__choice { background-color: #e1f0f5 }`, a removable chip styled as a button. |
| _select2-admin.scss:211 | `#ccc` | map-existing | `$grp-button-border-color` | `.select2-selection__choice { border: 1px solid #ccc }`. |
| _select2-admin.scss:248 | `#9a9a9a` | new-token | `--grp-select2-focus-border-color` | `.select2-container--focus .select2-selection--multiple { border: solid #9a9a9a 1px }`. NOT $grp-form-field-border-focus-color, which is #aaa. |
| _select2-admin.scss:253 | `#eee` | new-token | `--grp-disabled-background-color` | Same disabled surface as :113, multiple variant. |
| _select2-admin.scss:277 | `#fff` | non-thematic | _dead declaration_ | `background-color: #fff` immediately overridden by `background-color: #eee` on the next line of the SAME rule. It survives into the shipped CSS (verified in the baseline) but paints nothing in any theme; tokenising it would create a token that can never be observed. |
| _select2-admin.scss:278 | `#eee` | map-existing | `$grp-module-background-color` | `.select2-dropdown { background-color: #eee }`, the effective dropdown surface. |
| _select2-admin.scss:297 | `#eee` | map-existing | `$grp-module-background-color` | `.select2-search--dropdown { background-color: #eee }`. |
| _select2-admin.scss:332 | `#fff` | non-thematic | _dead declaration_ | Overridden by `background-color: #eee` on the next line. Same pattern as :277. |
| _select2-admin.scss:333 | `#eee` | map-existing | `$grp-module-background-color` | `.select2-results { background-color: #eee }`. |
| _select2-admin.scss:339 | `#fff` | non-thematic | _dead declaration_ | Overridden by `background-color: #eee` on the next line. Same pattern as :277. |
| _select2-admin.scss:340 | `#eee` | map-existing | `$grp-module-background-color` | `.select2-results > .select2-results__options { background-color: #eee }`. |
| _select2-admin.scss:346 | `#555` | map-existing | `$grp-form-field-font-color` | `.select2-results__option { color: #555 }`. |
| _select2-admin.scss:348 | `#ccc` | map-existing | `$grp-button-border-color` | `.select2-results__option { border: 1px solid #ccc }`. |
| _select2-admin.scss:349 | `#e1f0f5` | map-existing | `$grp-button-background-color` | `.select2-results__option { background-color: #e1f0f5 }`. |
| _select2-admin.scss:392 | `#9a9a9a` | new-token | `--grp-disabled-font-color` | `.select2-results__option[aria-disabled=true] { color: #9a9a9a }`. Same literal as the placeholder at :87 but a different role - see the split callout. |
| _select2-admin.scss:393 | `#ccc` | map-existing | `$grp-button-border-color` | `[aria-disabled=true] { border-color: #ccc }`. |
| _select2-admin.scss:394 | `#eee` | new-token | `--grp-disabled-background-color` | `[aria-disabled=true] { background-color: #eee }`. |
| _select2-admin.scss:398 | `#fff` | new-token | `--grp-font-color-inverted` | `[aria-selected=true] { color: #fff }` over the #333 of :400. |
| _select2-admin.scss:399 | `#333` | new-token | `--grp-select2-result-selected-border-color` | `border-color: darken(#333, 10)` == #1a1a1a. DERIVED: hoist to Region A as `darken($grp-select2-result-selected-background-color, 10)`. |
| _select2-admin.scss:400 | `#333` | new-token | `--grp-select2-result-selected-background-color` | `[aria-selected=true] { background-color: #333 }`. |
| _select2-admin.scss:437 | `#fff` | new-token | `--grp-font-color-inverted` | `.select2-results__option--highlighted { color: #fff }` over the accent of :439. |
| _select2-admin.scss:438 | `#309bbf` | new-token | `--grp-select2-result-highlighted-border-color` | `border-color: darken(#309bbf, 10)` == #267a96. DERIVED: hoist to Region A as `darken($grp-form-button-background-color, 10)`. |
| _select2-admin.scss:439 | `#309bbf` | map-existing | `$grp-form-button-background-color` | `.select2-results__option--highlighted { background-color: #309bbf }`, the brand accent as a surface. |

## Task 9

### `grappelli/sass/rtl.scss` (26)

| file:line | literal | classification | token | note |
|---|---|---|---|---|
| rtl.scss:41 | `#343434` | map-existing | `$grp-dark-border-highlight-color` | LTR counterpart screen.scss:351, which spells this as `lighten(#222, 7)`. The literal here IS that computed value (#343434), so once :351 is hoisted this reuses the same token. |
| rtl.scss:42 | `#090909` | map-existing | `$grp-dark-border-shade-color` | LTR counterpart screen.scss:352 (`darken(#222, 10)` == #090909). |
| rtl.scss:54 | `#343434` | map-existing | `$grp-dark-border-highlight-color` | `ul#grp-user-tools { border-right: 1px solid #343434 }`. The LTR sheet puts the SHADE on this element (screen.scss:347); RTL puts the highlight on the mirrored edge. A deliberate RTL choice, but it reuses an existing token - no new token needed. |
| rtl.scss:61 | `#090909` | map-existing | `$grp-dark-border-shade-color` | `> li:last-child { border-right: 1px solid #090909 }`. |
| rtl.scss:162 | `#999` | map-existing | `$grp-object-tools-gradient-from` | MIXIN ARGUMENT, add-link resting top stop. Counterpart _tools.scss:47 (RTL uses the viewsite pair for add-link because the sprite is mirrored). |
| rtl.scss:162 | `#888` | map-existing | `$grp-object-tools-background-color` | MIXIN ARGUMENT, bottom stop. |
| rtl.scss:166 | `#36b0d9` | map-existing | `$grp-object-tools-background-color-hover` | MIXIN ARGUMENT, add-link hover top stop. Counterpart _tools.scss:38. |
| rtl.scss:166 | `#309bbf` | map-existing | `$grp-form-button-background-color` | MIXIN ARGUMENT, bottom stop. |
| rtl.scss:175 | `#999` | map-existing | `$grp-object-tools-gradient-from` | MIXIN ARGUMENT, viewsite-link resting top stop. Counterpart _tools.scss:47. |
| rtl.scss:175 | `#888` | map-existing | `$grp-object-tools-background-color` | MIXIN ARGUMENT, bottom stop. |
| rtl.scss:179 | `#36b0d9` | map-existing | `$grp-object-tools-background-color-hover` | MIXIN ARGUMENT, viewsite-link hover top stop. Counterpart _tools.scss:52. |
| rtl.scss:179 | `#309bbf` | map-existing | `$grp-form-button-background-color` | MIXIN ARGUMENT, bottom stop. |
| rtl.scss:433 | `#fff` | map-existing | `$grp-row-border-top-color` | `.grp-cell { border-left: 1px solid #fff }`. Counterpart _modules.scss:315. |
| rtl.scss:439 | `#ddd` | map-existing | `$grp-row-border-bottom-color` | `.grp-cell + .grp-cell { border-right: 1px solid #ddd }`. Counterpart _modules.scss:310. |
| rtl.scss:447 | `#ddd` | map-existing | `$grp-row-border-bottom-color` | `.grp-cell:last-of-type { border-right: 1px solid #ddd !important }`. Counterpart _modules.scss:310. |
| rtl.scss:462 | `#fff` | map-existing | `$grp-row-border-top-color` | `.grp-tabular .grp-th, .grp-td { border-left: 1px solid #fff }`. Counterpart _modules.scss:501. |
| rtl.scss:463 | `#e0e0e0` | map-existing | `$grp-tabular-cell-border-inline-end-color` | `border-right: 1px solid #e0e0e0`. Counterpart _modules.scss:502. |
| rtl.scss:491 | `#d4d4d4` | map-existing | `$grp-tabular-cell-border-color` | Counterpart _modules.scss:534. |
| rtl.scss:492 | `#d4d4d4` | map-existing | `$grp-tabular-cell-border-color` | Counterpart _modules.scss:535. |
| rtl.scss:495 | `#d4d4d4` | map-existing | `$grp-tabular-cell-border-color` | `:last-of-type { border-left: 1px solid #d4d4d4 }`. Counterpart _modules.scss:548 (mirrored edge). |
| rtl.scss:506 | `#fff` | map-existing | `$grp-row-border-top-color` | `:first-of-type { border-left: 1px solid #fff }`. The LTR sheet uses #d4d4d4 on this edge (_modules.scss:539); RTL uses the tabular bevel highlight instead. Still an existing token - the counterpart is _modules.scss:501. |
| rtl.scss:507 | `#d4d4d4` | map-existing | `$grp-tabular-cell-border-color` | Counterpart _modules.scss:539/:570 (mirrored edge). |
| rtl.scss:564 | `#e4e4e4` | map-existing | `$grp-table-cell-border-inline-start-color` | `tbody tr td, th { border-right: 1px solid #e4e4e4 }`. Counterpart _tables.scss:79. |
| rtl.scss:576 | `#e0e0e0` | map-existing | `$grp-table-cell-border-color` | `tr.grp-row-even, tr.grp-row-odd { border-right: 1px solid #e0e0e0 }`. Counterpart _tables.scss:96. |
| rtl.scss:700 | `#e1f0f5` | map-existing | `$grp-button-background-color` | `.grp-pulldown-state-open .grp-pulldown-handler { background-color: #e1f0f5 }`. Counterpart _buttons.scss:7, reached in LTR through `@include grp-button-states(blue, blue)`. |
| rtl.scss:804 | `#fdfdfd` | map-existing | `$grp-form-field-background-color` | `div.grp-loader { background: #fdfdfd url(...) }`. Counterpart _autocompletes.scss:54. |

---

## Summary

| classification | occurrences |
|---|---:|
| map-existing | 94 |
| new-token | 172 |
| non-thematic | 4 |
| **total** | **270** |

`map-existing` covers two situations, and Task 9 depends on the difference:

- **16 variables that Task 2 already declares** (77 occurrences). These exist today.
- **9 variables created earlier in this same plan** (17 occurrences), every one of them in
  `rtl.scss`. Task 9 runs last, so by then Tasks 5-8 have declared them; from Task 9's
  point of view they are ordinary existing variables. This is what makes
  "**RTL introduces no new tokens**" true - see the RTL section below.

Task 2 variables reused: `$grp-button-background-color`, `$grp-button-border-color`, `$grp-button-border-hover-color`, `$grp-font-color`, `$grp-font-color-quiet`, `$grp-form-button-background-color`, `$grp-form-button-delete-background-color`, `$grp-form-field-background-color`, `$grp-form-field-border-color`, `$grp-form-field-font-color`, `$grp-group-background-color`, `$grp-module-background-color`, `$grp-module-border-color`, `$grp-row-border-bottom-color`, `$grp-row-border-top-color`, `$grp-table-background-color`.

Created earlier in the plan, reused by `rtl.scss`: `$grp-dark-border-highlight-color`, `$grp-dark-border-shade-color`, `$grp-object-tools-background-color`, `$grp-object-tools-background-color-hover`, `$grp-object-tools-gradient-from`, `$grp-table-cell-border-color`, `$grp-table-cell-border-inline-start-color`, `$grp-tabular-cell-border-color`, `$grp-tabular-cell-border-inline-end-color`.

Four of the Task 2 variables - `$grp-row-border-top-color`, `$grp-row-border-bottom-color`,
`$grp-table-background-color` and `$grp-button-background-color` - are declared by Task 2
but currently consumed nowhere, or only through a compound border shorthand. This
inventory puts them to work in exactly the role their names already describe, which is
why the new-token count is not higher.

## Proposed new tokens

The light value **must equal the literal it replaces**, or the byte-equivalence gate fails.

| token | light value | sites | role |
|---|---|---:|---|
| `--grp-body-background-color` | `#fff` | 1 | the page canvas |
| `--grp-button-state-dark-grey-background-color` | `#dbdbdb` | 1 | the `.button-state-dark-grey` surface |
| `--grp-button-state-grey-background-color` | `#eee` | 1 | the `.button-state-grey` surface |
| `--grp-button-state-white-background-color` | `#fdfdfd` | 1 | the `.button-state-white` surface |
| `--grp-control-outline-color` | `#fff` | 4 | the halo around a control raised off the module surface |
| `--grp-dark-background-color` | `#222` | 5 | the dark chrome surface (header nav, login panel, actions bar) |
| `--grp-dark-background-color-hover` | `#555` | 1 | that surface, hovered |
| `--grp-dark-border-highlight-color` | `#343434` *(derived)* | 1 | raised hairline between user-tools items |
| `--grp-dark-border-shade-color` | `#090909` *(derived)* | 4 | recessed hairline between dark chrome items |
| `--grp-dark-chip-border-color` | `#111` | 3 | hairline around a chip on dark chrome |
| `--grp-dark-chip-border-color-hover` | `#222` | 1 | that hairline, hovered |
| `--grp-dark-font-color-quiet` | `#eee` | 2 | subdued text on dark chrome |
| `--grp-dark-gradient-from` | `#333` | 1 | top stop of the dark chrome gradient |
| `--grp-dark-item-border-color` | `#333` | 1 | outline of an item group on dark chrome |
| `--grp-dark-link-color` | `#59afcc` | 1 | a link on dark chrome |
| `--grp-dark-row-border-bottom-color` | `#000` | 1 | recessed edge of a row on dark chrome |
| `--grp-dark-row-border-top-color` | `#333` | 2 | raised edge of a row on dark chrome |
| `--grp-datepicker-append-font-color` | `#999` | 1 | the datepicker append hint |
| `--grp-datepicker-button-font-color` | `#aaa` | 1 | datepicker button-pane text |
| `--grp-datepicker-current-border-color-hover` | `#444` | 1 | the hovered "today" button outline |
| `--grp-datepicker-day-active-background-color` | `#fff` | 2 | the selected/current calendar day surface |
| `--grp-datepicker-day-disabled-background-color` | `#ccc` | 1 | a disabled calendar day surface |
| `--grp-datepicker-day-disabled-font-color` | `#555` | 1 | a disabled calendar day label |
| `--grp-datepicker-header-border-color` | `#bdbdbd` | 1 | the datepicker header frame |
| `--grp-datepicker-select-border-color` | `#bbb` | 1 | the month/year select in the datepicker |
| `--grp-delete-confirmation-nesting-border-color` | `#ddd` | 1 | the 4px nesting rail in the delete tree |
| `--grp-disabled-background-color` | `#eee` | 3 | the surface of a disabled control or option |
| `--grp-disabled-font-color` | `#9a9a9a` | 1 | text of a disabled option |
| `--grp-doc-code-background-color` | `#f2f2e6` | 2 | surface of a documentation code chip |
| `--grp-doc-code-border-color` | `#d9d9c3` | 2 | outline of a documentation code chip |
| `--grp-doc-color` | `#d94800` | 1 | the documentation-page accent rule |
| `--grp-doc-rule-color` | `#c30` | 2 | documentation section and code-source rules |
| `--grp-fixed-footer-item-background-color` | `#444` | 1 | the dark band behind a fixed-footer item |
| `--grp-font-color-inverted` | `#fff` | 15 | text sitting on a dark or saturated chip |
| `--grp-form-field-box-shadow-focus-color` | `#ccc` | 1 | the focus glow around a form field |
| `--grp-form-field-placeholder-font-color` | `#9a9a9a` | 2 | placeholder text in a form control |
| `--grp-item-background-color-hover` | `#444` | 4 | the dark surface a jQuery UI item takes on hover |
| `--grp-link-color-subtle` | `#59afcc` | 4 | a link inside a data surface (table header, pagination, filters) |
| `--grp-login-current-page-border-color` | `#2c8eaf` *(derived)* | 2 | side edges of the current-page pill in the login header |
| `--grp-login-module-border-top-color` | `#f6f6f6` | 1 | top edge of the light module nested in the dark login panel |
| `--grp-mark-background-color` | `#ff9` | 2 | the `<mark>`/`<ins>` highlight block |
| `--grp-mark-font-color` | `#000` | 2 | text inside that highlight |
| `--grp-menu-item-border-color-hover` | `#333` | 1 | a hovered autocomplete menu item outline |
| `--grp-module-h2-collapse-handler-text-shadow-color` | `#c4e9f5` | 1 | letterpress on the h2 collapse chip |
| `--grp-module-h3-collapse-handler-border-bottom-color` | `#d9d9d9` | 1 | recessed edge of the open h3 collapse chip |
| `--grp-module-h3-collapse-handler-border-top-color` | `#e2f2f7` *(derived)* | 1 | raised edge of the open h3 collapse chip |
| `--grp-module-h3-collapse-handler-text-shadow-color` | `#fff` | 1 | letterpress on the h3 collapse chip |
| `--grp-module-heading-border-top-color` | `#f5f5f5` | 2 | the raised top edge of a module heading |
| `--grp-nav-dropdown-item-border-top-color` | `#3c3c3c` *(derived)* | 1 | raised hairline between nav dropdown items |
| `--grp-object-tools-add-background-color` | `#444` | 1 | the add-link pill surface |
| `--grp-object-tools-add-gradient-from` | `#666` | 1 | top stop of the add-link pill gradient |
| `--grp-object-tools-background-color` | `#888` | 2 | the object-tools pill surface |
| `--grp-object-tools-background-color-hover` | `#36b0d9` | 4 | the object-tools pill surface, hovered |
| `--grp-object-tools-border-color` | `#777` | 1 | the object-tools pill outline |
| `--grp-object-tools-border-color-hover` | `#2987a6` | 1 | that outline, hovered |
| `--grp-object-tools-gradient-from` | `#999` | 2 | top stop of the object-tools pill gradient |
| `--grp-overlay-shadow-color` | `#333` | 2 | drop shadow under a floating overlay |
| `--grp-pagination-background-color` | `#eee` | 2 | the pagination button surface |
| `--grp-pagination-background-color-shade` | `#e0e0e0` | 2 | second stop of the pagination gradient |
| `--grp-pagination-border-color` | `#d9d9d9` | 1 | a resting pagination button border |
| `--grp-pagination-border-color-active` | `#bdbdbd` | 2 | a hovered or current pagination button border |
| `--grp-pulldown-handler-text-shadow-color` | `#fff` | 1 | letterpress under the open pulldown handler |
| `--grp-select2-focus-border-color` | `#9a9a9a` | 1 | a focused multi-select frame |
| `--grp-select2-result-highlighted-border-color` | `#267a96` *(derived)* | 1 | a keyboard-highlighted select2 result outline |
| `--grp-select2-result-selected-background-color` | `#333` | 1 | a selected select2 result surface |
| `--grp-select2-result-selected-border-color` | `#1a1a1a` *(derived)* | 1 | a selected select2 result outline |
| `--grp-selector-background-color` | `#ddd` | 1 | the filter-horizontal selector panel surface |
| `--grp-selector-filter-border-color` | `#e4e4e4` | 2 | edges of the selector filter bar |
| `--grp-selector-filter-font-color` | `#666` | 1 | text in the selector filter bar |
| `--grp-sortable-helper-background-color` | `#ffffcc` | 2 | the drag ghost while sorting inlines |
| `--grp-submit-row-shadow-color` | `#bbb` | 1 | glow around a submit-row button |
| `--grp-table-background-color-shade` | `#e0e0e0` | 6 | second stop of the table-header gradient |
| `--grp-table-cell-border-color` | `#e0e0e0` | 2 | divider between table body cells |
| `--grp-table-cell-border-inline-start-color` | `#e4e4e4` | 1 | the lighter leading edge of a table body cell |
| `--grp-table-row-background-color` | `#fff` | 1 | an unstriped data row |
| `--grp-table-row-background-color-alt` | `#f4f4f4` | 1 | the zebra stripe |
| `--grp-table-row-label-font-color` | `#666` | 1 | text in a table label row |
| `--grp-table-row-selected-background-color` | `#ffd` | 2 | a selected data row |
| `--grp-table-tfoot-border-top-color` | `#d4d4d4` | 1 | the rule above a table footer |
| `--grp-tabular-cell-border-color` | `#d4d4d4` | 6 | the tabular-inline body cell grid |
| `--grp-tabular-cell-border-inline-end-color` | `#e0e0e0` | 1 | trailing edge of a tabular-inline cell |
| `--grp-tabular-head-font-color` | `#aaa` | 2 | tabular-inline head and foot text |
| `--grp-text-shadow-color` | `#f5f5f5` | 4 | letterpress highlight under text on light grey chrome |
| `--grp-timepicker-item-border-color-hover` | `#666` | 1 | a hovered timepicker row outline |
| `--grp-ui-widget-border-color` | `#888` | 1 | the floating jQuery UI widget frame |
| `--grp-ui-widget-font-color` | `#222222` | 2 | text inside a jQuery UI widget |
| `--grp-ui-widget-header-background-color` | `#cccccc` | 1 | the jQuery UI widget header surface |
| `--grp-ui-widget-item-active-background-color` | `#d6d6d6` | 3 | an active/highlighted jQuery UI item surface |
| `--grp-ui-widget-item-active-border-color` | `#bababa` | 3 | an active/highlighted jQuery UI item outline |
| `--grp-ui-widget-item-background-color` | `#cee9f2` | 3 | a resting jQuery UI item surface |
| `--grp-ui-widget-item-border-color` | `#c7c7c7` | 3 | a resting jQuery UI item outline |

**91 new tokens**, covering 172 occurrences. Added to Task 2's 91, the
token layer would emit 182.

### Derived tokens (must be computed in Region A)

These seven cover all 11 remaining `lighten()`/`darken()` call sites. Their Region A
declaration must produce exactly the value in the middle column.

| token | value | Region A expression | call sites |
|---|---|---|---|
| `--grp-login-current-page-border-color` | `#2c8eaf` | `darken($grp-form-button-background-color, 4)` | screen.scss:145,146 `darken(#309bbf, 4)` |
| `--grp-dark-border-shade-color` | `#090909` | `darken(#222, 10)` | screen.scss:301,308,347,352 `darken(#222, 10)`; rtl.scss:42,61 spell out #090909 |
| `--grp-dark-border-highlight-color` | `#343434` | `lighten(#222, 7)` | screen.scss:351 `lighten(#222, 7)`; rtl.scss:41,54 spell out #343434 |
| `--grp-nav-dropdown-item-border-top-color` | `#3c3c3c` | `lighten(#222, 10)` | screen.scss:307 `lighten(#222, 10)` |
| `--grp-module-h3-collapse-handler-border-top-color` | `#e2f2f7` | `lighten(#cee9f2, 5)` | _modules.scss:187 `lighten(#cee9f2, 5)` |
| `--grp-select2-result-selected-border-color` | `#1a1a1a` | `darken($grp-select2-result-selected-background-color, 10)` | _select2-admin.scss:399 `darken(#333, 10)` |
| `--grp-select2-result-highlighted-border-color` | `#267a96` | `darken($grp-form-button-background-color, 10)` | _select2-admin.scss:438 `darken(#309bbf, 10)` |

`darken(#222, 10)` and `lighten(#222, ...)` have no `$grp-*` base to derive from,
because `#222` itself only becomes a token (`--grp-dark-background-color`) in this
inventory. Task 5 should declare the literal base first, in Region A, and derive from it:

```scss
$grp-dark-background-color: #222 !default;
$grp-dark-border-shade-color: darken($grp-dark-background-color, 10) !default;      // #090909
$grp-dark-border-highlight-color: lighten($grp-dark-background-color, 7) !default;  // #343434
$grp-nav-dropdown-item-border-top-color: lighten($grp-dark-background-color, 10) !default; // #3c3c3c
```

## Split literals

25 of the 47 distinct colours have their call sites deliberately spread
across more than one token. Every one is listed. A token counts once here whether a
row declares it (`--grp-x`) or reuses it from `rtl.scss` (`$grp-x`).

### `#ffffff` -> 10 tokens (40 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-font-color-inverted` | 15 | text on a dark or saturated chip. Must stay near-white in dark mode, i.e. the exact opposite direction from the canvas. |
| `$grp-row-border-top-color` | 11 | the 1px bevel highlight between stacked bands inside a module: rows, cells, tabular cells, nested module tops. Becomes a *slightly lighter than surface* hairline. |
| `--grp-control-outline-color` | 4 | the full halo around a control raised off the grey module surface (pagination item, search form, pulldown). A theme may want this transparent while keeping row bevels. |
| _dead declaration_ | 3 | _select2-admin.scss:277/332/339, overridden by `background-color: #eee` on the very next line of the same rule. |
| `--grp-datepicker-day-active-background-color` | 2 | the selected/current calendar day - a widget surface with its own contrast budget against #d6d6d6 neighbours. |
| `--grp-body-background-color` | 1 | screen.scss:64, the page canvas. Goes near-black in dark mode - the single biggest divergence in the file. |
| `$grp-group-background-color` | 1 | _typo.scss:235, a raised light panel - the role the group background already names. |
| `--grp-module-h3-collapse-handler-text-shadow-color` | 1 | letterpress on the h3 collapse chip. Same reasoning, different chip colour. |
| `--grp-pulldown-handler-text-shadow-color` | 1 | letterpress under the open pulldown handler. A near-white text-shadow in dark mode reads as a glow. |
| `--grp-table-row-background-color` | 1 | _tables.scss:102, the unstriped data row, which must stay distinguishable from its zebra partner #f4f4f4. |

### `#eeeeee` -> 6 tokens (22 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `$grp-module-background-color` | 8 | genuine module, dropdown and widget surfaces. |
| `$grp-table-background-color` | 6 | the table-header gradient base - and the role the currently-dead `$grp-table-background-color` already names. |
| `--grp-disabled-background-color` | 3 | disabled select2 controls and options. Disabled is a *state*, not a surface, and should be able to grey out independently. |
| `--grp-dark-font-color-quiet` | 2 | screen.scss:125/132 - **text**, on the dark login header. Inverts relative to every other #eee in the codebase. |
| `--grp-pagination-background-color` | 2 | the pagination button gradient. Same value as the table header, different component; a theme may restyle pagination alone. |
| `--grp-button-state-grey-background-color` | 1 | _buttons.scss:13. `$grp-button-background-color-hover` holds this value but names a hover; `grp-button-states(grey, blue)` uses grey as the *resting* state, so the roles differ. |

### `#444444` -> 5 tokens (18 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `$grp-font-color` | 11 | hover and active text throughout the changelist, tables and jQuery UI. |
| `--grp-item-background-color-hover` | 4 | the dark **surface** a jQuery UI item takes on hover. Tying this to the body text colour would be nonsense once either moves. |
| `--grp-datepicker-current-border-color-hover` | 1 | _jquery-ui.scss:361, a border that happens to equal its own background today. |
| `--grp-fixed-footer-item-background-color` | 1 | screen.scss:632, the dark band behind a fixed-footer item. |
| `--grp-object-tools-add-background-color` | 1 | _tools.scss:33, a gradient stop passed as a mixin argument. |

### `#cccccc` -> 7 tokens (17 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `$grp-module-border-color` | 7 | module heading and panel borders, plus the `hr` rule. |
| `$grp-button-border-color` | 5 | button-like chips: calendar days, select2 choices and results, the pulldown handler seam. |
| `$grp-button-border-hover-color` | 1 | _buttons.scss:19, a longhand re-statement of the shorthand on the line above; sharing the variable keeps the two from diverging. |
| `--grp-datepicker-day-disabled-background-color` | 1 | _jquery-ui.scss:449 - a **surface**; it must stay legible against the #555 label on the next line. |
| `$grp-form-field-border-color` | 1 | _forms.scss:112, a readonly field. |
| `--grp-form-field-box-shadow-focus-color` | 1 | _select2-admin.scss:25, a focus glow. A shadow and a hairline have no reason to track each other. |
| `--grp-ui-widget-header-background-color` | 1 | _jquery-ui.scss:41 - a **surface**, not a border. |

### `#222222` -> 6 tokens (14 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-dark-background-color` | 5 | the dark chrome surface: header nav dropdown, login panel, changelist actions chips. |
| `--grp-dark-border-shade-color` | 4 | inside `darken(#222, 10)`. The literal is a derivation base; the emitted colour is #090909. |
| `--grp-ui-widget-font-color` | 2 | _jquery-ui.scss:31/42 - **text**, spelled `#222222`. The only foreground use of this colour in the codebase; it must go light in dark mode while every surface use goes darker. |
| `--grp-dark-border-highlight-color` | 1 | inside `lighten(#222, 7)`; emits #343434. |
| `--grp-dark-chip-border-color-hover` | 1 | _changelist.scss:332 - a **border** that lifts to the surface colour on hover. |
| `--grp-nav-dropdown-item-border-top-color` | 1 | inside `lighten(#222, 10)`; emits #3c3c3c. The design uses two different lifts, so this cannot share the #343434 token. |

### `#e0e0e0` -> 4 tokens (13 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-table-background-color-shade` | 6 | the second stop of the table-header gradient. |
| `--grp-table-cell-border-color` | 3 | _tables.scss:78/96 and rtl.scss:576 - a real `<table>` cell divider. A gradient stop and a hairline stop tracking each other once surfaces darken. |
| `--grp-pagination-background-color-shade` | 2 | the second stop of the pagination gradient. |
| `--grp-tabular-cell-border-inline-end-color` | 2 | _modules.scss:502 and rtl.scss:463 - the div-table tabular-inline grid, a different structure from a real table. |

### `#d4d4d4` -> 2 tokens (11 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-tabular-cell-border-color` | 10 | the tabular-inline body cell grid, all four edges, LTR and RTL. |
| `--grp-table-tfoot-border-top-color` | 1 | _tables.scss:154 - a single section rule above a table footer. Kept apart so a theme can strengthen that rule without thickening every cell edge in every tabular inline. |

### `#333333` -> 7 tokens (9 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-dark-row-border-top-color` | 2 | screen.scss:105/156, the raised edge of a row on dark chrome. |
| `--grp-overlay-shadow-color` | 2 | _changelist.scss:160 and _jquery-ui.scss:20 - a drop **shadow**. On a dark page a #333 shadow is invisible; it needs to go blacker and more opaque, independently of any surface. |
| `--grp-dark-gradient-from` | 1 | screen.scss:120, top stop of the login header gradient. |
| `--grp-dark-item-border-color` | 1 | _changelist.scss:313, the outline around an actions-bar item group. |
| `--grp-menu-item-border-color-hover` | 1 | _jquery-ui.scss:569. |
| `--grp-select2-result-selected-background-color` | 1 | _select2-admin.scss:400, a selected result chip. |
| `--grp-select2-result-selected-border-color` | 1 | _select2-admin.scss:399, inside `darken(#333, 10)`; emits #1a1a1a. |

### `#dddddd` -> 3 tokens (9 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `$grp-row-border-bottom-color` | 7 | the recessed half of the row/cell bevel pair. |
| `--grp-delete-confirmation-nesting-border-color` | 1 | _delete-confirmation.scss:22 - a 4px nesting rail, an order of magnitude heavier than a 1px bevel. |
| `--grp-selector-background-color` | 1 | _forms.scss:356 - a **surface**. |

### `#309bbf` -> 3 tokens (8 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `$grp-form-button-background-color` | 5 | the brand accent used as a **surface** (object-tools hover, highlighted select2 result). |
| `--grp-login-current-page-border-color` | 2 | screen.scss:145/146, inside `darken(#309bbf, 4)`; emits #2c8eaf. |
| `--grp-select2-result-highlighted-border-color` | 1 | _select2-admin.scss:438, inside `darken(#309bbf, 10)`; emits #267a96. Neither derived shade equals the existing `$grp-form-button-border-color` (#2b8aab, `darken(..., 5)`), so neither can reuse it. |

### `#555555` -> 3 tokens (7 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `$grp-form-field-font-color` | 5 | text rendered inside form controls. |
| `--grp-dark-background-color-hover` | 1 | _changelist.scss:333 - a **surface**. |
| `--grp-datepicker-day-disabled-font-color` | 1 | _jquery-ui.scss:450. It must stay legible against the `#ccc` on the line above; mapping it to the field text colour would flip it light-on-light in dark mode. |

### `#888888` -> 3 tokens (6 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-object-tools-background-color` | 4 | the bottom stop of the object-tools pill gradient (LTR and RTL). |
| `$grp-font-color-quiet` | 1 | _jquery-ui.scss:531, a menu group label - exactly the role that token names. |
| `--grp-ui-widget-border-color` | 1 | _jquery-ui.scss:17, the floating widget frame - deliberately stronger than the module border. |

### `#f5f5f5` -> 2 tokens (6 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-text-shadow-color` | 4 | letterpress under text on light grey chrome. |
| `--grp-module-heading-border-top-color` | 2 | a 1px bevel on the heading edge. At _modules.scss:54/55 both roles appear on consecutive lines: in dark mode the shadow must go dark or vanish while the bevel must go light-on-dark. |

### `#59afcc` -> 2 tokens (5 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-link-color-subtle` | 4 | a link on a **light** data surface (table header, pagination, date hierarchy, filter choices). In dark mode it must brighten substantially. |
| `--grp-dark-link-color` | 1 | _changelist.scss:325 - the same literal on a `#222` chip that is already dark in the light theme, so it barely needs to move. |

### `#666666` -> 5 tokens (5 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| _inside a `//` comment_ | 1 | _typo.scss:74, inside a commented-out block. Emits no CSS. |
| `--grp-object-tools-add-gradient-from` | 1 | _tools.scss:33, a gradient stop. |
| `--grp-selector-filter-font-color` | 1 | _forms.scss:398. |
| `--grp-table-row-label-font-color` | 1 | _tables.scss:111. |
| `--grp-timepicker-item-border-color-hover` | 1 | _jquery-ui.scss:501, a border. |

### `#999999` -> 2 tokens (5 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-object-tools-gradient-from` | 4 | the top stop of the object-tools pill gradient (LTR and RTL). |
| `--grp-datepicker-append-font-color` | 1 | _jquery-ui.scss:439 - **text**. |

### `#9a9a9a` -> 3 tokens (4 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-form-field-placeholder-font-color` | 2 | placeholder text. Note this value also equals the computed `$grp-help-font-color`; that is a coincidence, not a shared role. |
| `--grp-disabled-font-color` | 1 | _select2-admin.scss:392, a disabled option label. |
| `--grp-select2-focus-border-color` | 1 | _select2-admin.scss:248 - a **border**, and not `$grp-form-field-border-focus-color`, which is #aaa. |

### `#cee9f2` -> 2 tokens (4 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-ui-widget-item-background-color` | 3 | a resting jQuery UI item surface. |
| `--grp-module-h3-collapse-handler-border-top-color` | 1 | _modules.scss:187, inside `lighten(#cee9f2, 5)`; emits #e2f2f7, not #cee9f2. |

### `#e4e4e4` -> 2 tokens (4 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-selector-filter-border-color` | 2 | _forms.scss:399/400, the top and bottom edges of the selector filter bar. |
| `--grp-table-cell-border-inline-start-color` | 2 | _tables.scss:79 and rtl.scss:564, the lighter leading edge of a table body cell. |

### `#000000` -> 2 tokens (3 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-mark-font-color` | 2 | text inside the `<mark>`/`<ins>` highlight; it must stay legible against the yellow, whatever the page does. |
| `--grp-dark-row-border-bottom-color` | 1 | screen.scss:106, the recessed edge of a row on dark chrome. |

### `#aaaaaa` -> 2 tokens (3 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-tabular-head-font-color` | 2 | _modules.scss:511/582, tabular-inline head and foot text. |
| `--grp-datepicker-button-font-color` | 1 | _jquery-ui.scss:344. |

### `#bdbdbd` -> 2 tokens (3 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-pagination-border-color-active` | 2 | _changelist.scss:33/40, the hovered and current pagination button. |
| `--grp-datepicker-header-border-color` | 1 | _jquery-ui.scss:182. |

### `#fdfdfd` -> 2 tokens (3 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `$grp-form-field-background-color` | 2 | the autocomplete loader surface, which really is a field background. |
| `--grp-button-state-white-background-color` | 1 | _buttons.scss:25 - a **button** surface that merely shares the value. |

### `#bbbbbb` -> 2 tokens (2 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-datepicker-select-border-color` | 1 | _jquery-ui.scss:233, a hairline. |
| `--grp-submit-row-shadow-color` | 1 | screen.scss:614, a glow around a submit-row button. |

### `#d9d9d9` -> 2 tokens (2 occurrences)

| token | sites | why this group is separate |
|---|---:|---|
| `--grp-module-h3-collapse-handler-border-bottom-color` | 1 | _modules.scss:188, the recessed edge of the open h3 collapse chip. |
| `--grp-pagination-border-color` | 1 | _changelist.scss:29, the resting pagination button border. |

Together these 25 literals account for 223 of the 270 occurrences.
The remaining 22 distinct colours each resolve to a single token.

---

## RTL introduces no new tokens

All 26 literals in `rtl.scss` are `map-existing`. Two needed checking:

- **`#343434` and `#090909` (rtl.scss:41, 42, 54, 61) appear in no other file.**
  They are not orphans: they are the *computed* values of `lighten(#222, 7)` and
  `darken(#222, 10)` at screen.scss:351/352. The RTL sheet spelled the results out
  instead of calling the functions. Once Task 5 hoists those two derivations into
  Region A, Task 9 reuses the same tokens. Verified: `sass` compiles
  `lighten(#222, 7)` to `#343434` and `darken(#222, 10)` to `#090909`.
- **rtl.scss:54 and :506 put a different colour on the mirrored edge than LTR does.**
  At :54 the user-tools group takes the *highlight* where LTR (screen.scss:347) takes
  the shade; at :506 the first tabular cell takes the *bevel highlight* where LTR
  (_modules.scss:539) takes the #d4d4d4 grid colour. Both are deliberate RTL choices
  and both reuse a token that already exists for the LTR side. No new token.

## Notes for Tasks 5-9

1. **`_grp-default.scss` Region D still holds literals of its own** - `#fff`, `#444`,
   `#333`, `#222`, `#eee`, `#ccc`, `#e5e5e5`, `#dbdbdb`, `#bcdfeb`, `#a1d4e5`,
   `#cee9f2`, `#e1f0f5` in the gradient, box-shadow and button mixins. The scanner
   deliberately skips that file, so those are out of this inventory's scope, but
   several duplicate roles named here:
   `@mixin grp-gradient-dark` emits `linear-gradient(#333, #222)` (the same pair as
   screen.scss:120), `@mixin grp-form-field-box-shadow-focus` emits
   `0 0 6px #ccc` (the same glow as _select2-admin.scss:25), and each
   `@mixin grp-form-button-*-style` emits `color: #fff` / `color: #444` (the same
   inverted-text and footer-text roles). Whichever task tokenises Region D should
   reuse `--grp-dark-gradient-from`, `--grp-dark-background-color`,
   `--grp-form-field-box-shadow-focus-color` and `--grp-font-color-inverted` rather
   than mint parallel names.
2. **`rgba(51, 51, 51, .3)` at _select2-admin.scss:284 and :291** is the same colour as
   `--grp-overlay-shadow-color` written in decimal, so the hex scanner does not see it.
   It is the dropdown's drop shadow. Out of scope for this inventory by construction,
   but Task 8 will be editing those exact lines and should decide consciously whether
   to leave it or route it through the token.
3. **Mixin arguments are call-site literals.** The 16 occurrences inside
   `grp-background-gradient-icon-combo(...)` (_tools.scss:33/38/47/52, rtl.scss:162/166/175/179,
   _jquery-ui.scss:200-207) are classified like any other row: the argument becomes
   the variable, the mixin body is untouched. The `transparent` arguments at
   _jquery-ui.scss:200/207 are keywords, not hex, so they never entered the scan.

## Call sites I am least sure about

- **_changelist.scss:189** (`.grp-pulldown-content { border-top: 1px solid #fff }`).
  Grouped with the three `--grp-control-outline-color` halos because it belongs to the
  pulldown's own chrome, but it reads equally well as a row bevel
  (`$grp-row-border-top-color`). Both are `#fff` today, so the gate cannot tell them
  apart; only a dark-theme reviewer can.
- **_buttons.scss:5** (`.button-state-blue { color: #fff }` over `#e1f0f5`). White on
  pale blue is near-invisible; this looks like a latent bug that callers paper over by
  setting `color` themselves. Classified by role as written, but if a dark theme makes
  `.button-state-blue` genuinely blue, this token suddenly becomes load-bearing.
- **_typo.scss:235** (`pre.literal-block { background: #fff }`) mapped to
  `$grp-group-background-color`. Defensible - both are "the light raised panel" - but a
  code block arguably deserves its own surface.
- **_delete-confirmation.scss:46** (`> ul { border-top: 1px solid #ddd }`) mapped to
  `$grp-row-border-bottom-color`, i.e. the shade colour used on a *top* edge. Correct by
  value and by intent (it closes off the section above), slightly odd by name.

