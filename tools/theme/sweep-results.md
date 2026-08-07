# Gate 3 - rendered contrast sweep

Generated 2026-08-07 by `tools/theme/sweep.mjs` against the `demo/` project
served from http://127.0.0.1:8018, using **freshly compiled** `screen.css`/`rtl.css`
(the committed `grappelli/static/grappelli/stylesheets/*.css` are stale until Task 17).

Method: WCAG 2.x relative luminance. Each channel linearised with
`c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4`, weighted `0.2126R + 0.7152G + 0.0722B`,
ratio `(Ll + 0.05) / (Ld + 0.05)`. Floors: **4.5:1** text (3:1 for large text),
**3:1** non-text. The backdrop is the first opaque ancestor background, composited
through every translucent layer, **including the element's own gradient** - which is
how an icon on a module header is measured against the header, not against `body`.
Sprite icons are measured from the **actual PNG pixels** cut at the element's
`background-position` and alpha-composited over that backdrop; the reported ratio is
the best any pixel of the icon achieves, i.e. how visible the icon is at its strongest.

## Headline

| | measurements | failures |
|---|---|---|
| light | 1201 | 79 |
| dark | 1201 | 11 |

- **dark failures introduced by this branch: 7**
- dark failures that also fail in light (inherited): 4
- pre-existing light failures (recorded, NOT fixed): 79
- jQuery UI declarations winning the cascade from the vendored sheet: 3
- structural defects (things contrast arithmetic cannot see): 5 distinct

## 0. Structural defects - things no contrast check could have found

| severity | id | detail | themes | scenarios |
|---|---|---|---|---|
| **critical** | `toggle-icon-count` | theme toggle paints 0 icons (expected exactly 1) with data-theme="light"; visible: [none] | light | 24 pages |
| **critical** | `toggle-icon-count` | theme toggle paints 0 icons (expected exactly 1) with data-theme="dark"; visible: [none] | dark | 24 pages |
| **critical** | `unpainted-canvas` | neither <html> nor <body> paints a background (body=rgba(0, 0, 0, 0), html=rgba(0, 0, 0, 0)); the page falls back to the user agent's white canvas, and every transparent element composites over white | dark | rtl-dashboard, rtl-changeform |
| **important** | `defs-svg-in-layout` | svg.base-svgs holds only <symbol> but is display:inline, occupying 300x150px at y=802 | light, dark | 26 pages |
| **important** | `toggle-missing` | no .theme-toggle on this page | light, dark | related-popup |
| **important** | `horizontal-overflow` | document scrollWidth 960 > clientWidth 700 | light, dark | toggle-narrow |
| **minor** | `unpainted-canvas` | neither <html> nor <body> paints a background (body=rgba(0, 0, 0, 0), html=rgba(0, 0, 0, 0)); the page falls back to the user agent's white canvas, and every transparent element composites over white | light | rtl-dashboard, rtl-changeform |

## 1. Dark-theme failures introduced by this branch (blocking)

| ratio | floor | kind | element | fg | bg | where |
|---|---|---|---|---|---|---|
| **1.12** | 3 | icon | `ul.grp-object-tools > li > a.grp-add-link.grp-state-focus` + `spritesheet-dark-1694777276.png` | `#7c7c7c` | `#277d9a` | changelist (hover:#grp-content-title .grp-object-tools a) |
| **1.43** | 3 | text | `header#grp-content-title > header > h1` "ניהול אתר" | `#d8d8d8` | `#ffffff` | rtl-dashboard |
| **1.43** | 3 | text | `header#grp-content-title > h1` "שינוי book" | `#d8d8d8` | `#ffffff` | rtl-changeform |
| **2.60** | 3 | icon | `ul.grp-object-tools > li > a.grp-add-link.grp-state-focus` + `spritesheet-dark-1694777276.png` | `#7c7c7c` | `#3d3d3d` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, related-popup, author-changelist, nav-grabber-synthetic |
| **3.06** | 4.5 | text | `form#book_form > div > p.errornote` "Please correct the errors below." | `#ffffff` | `#e07373` | changeform-errors |
| **4.05** | 4.5 | text | `ul.grp-horizontal-list.grp-float-left > li.grp-action-counter > span.grp-button.grp-button-state-inactive.grp-action-counter` "0 of 20 selected" | `#8a8a8a` | `#2c2c2c` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, author-changelist, nav-grabber-synthetic |
| **4.05** | 4.5 | text | `ul.grp-horizontal-list.grp-float-left > li.grp-action-counter > span.grp-button.grp-button-state-inactive.grp-action-counter` "0 of 20 selected" | `#8a8a8a` | `#2c2c2c` | changelist (hover:.grp-changelist-actions button) |

## 2. Dark-theme failures whose light counterpart also fails (inherited)

These are real, but the same element fails in the light theme too, so they
predate the branch. Listed because a dark failure can never be excused by
pointing at light - the ratio still has to be judged on its own.

| ratio | floor | kind | element | fg | bg | where |
|---|---|---|---|---|---|---|
| **1.77** | 4.5 | text | `ul.grp-object-tools > li > a` "היסטוריה" | `#cccccc` | `#999999` | rtl-changeform |
| **4.08** | 4.5 | text | `div > div.grp-float-left > a.grp-button.grp-delete-link` "Delete" | `#e9d0d0` | `#a94141` | changeform, changeform-collapsed-opened, changeform-errors, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **4.10** | 4.5 | text | `ul > li.grp-float-left > a.grp-button.grp-cancel-link` "No, take me back" | `#d9d9d9` | `#656565` | delete-confirmation |
| **4.18** | 4.5 | text | `li.grp-float-left.grp-changelist-actions > div.grp-changelist-actions > button.grp-button` "Go" | `#cadadf` | `#2a6b80` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, author-changelist, nav-grabber-synthetic |

## 3. Pre-existing light-theme failures (recorded, not fixed)

The token layer reproduces the light theme byte for byte (Gate 1), so every
row here exists on `master` today.

| ratio | floor | kind | element | fg | bg | where |
|---|---|---|---|---|---|---|
| **1.28** | 4.5 | text | `ul.grp-object-tools > li > a` "History" | `#e6e6e6` | `#cccccc` | changeform, changeform-collapsed-opened, changeform-errors, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **1.89** | 4.5 | text | `th.sortable.column-title > div.grp-text > a` "Title" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-author > div.grp-text > a` "Author" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-publisher > div.grp-text > a` "Publisher" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-status > div.grp-text > a` "Status" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-pages > div.grp-text > a` "Pages" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-price > div.grp-text > a` "Price" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-featured > div.grp-text > a` "Featured" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-in_print > div.grp-text > a` "In print" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-cover_swatch > div.grp-text > a` "Cover" | `#59afcc` | `#e0e0e0` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **1.89** | 4.5 | text | `th.sortable.column-city > div.grp-text > a` "City" | `#59afcc` | `#e0e0e0` | related-popup |
| **1.89** | 4.5 | text | `th.sortable.column-founded > div.grp-text > a` "Founded" | `#59afcc` | `#e0e0e0` | related-popup |
| **1.89** | 4.5 | text | `th.sortable.column-email > div.grp-text > a` "Email" | `#59afcc` | `#e0e0e0` | author-changelist |
| **1.89** | 4.5 | text | `th.sortable.column-born > div.grp-text > a` "Born" | `#59afcc` | `#e0e0e0` | author-changelist |
| **1.89** | 3 | icon | `a#change_id_author` + `spritesheet-1694777276.png` | `#afafaf` | `#eeeeee` | addform |
| **2.00** | 4.5 | text | `div#ui-datepicker-div > div.ui-datepicker-buttonpane.ui-widget-content > button.ui-datepicker-close.ui-state-default.ui-priority-primary` "Done" | `#aaaaaa` | `#eeeeee` | datepicker |
| **2.15** | 4.5 | text | `ul > li > a` "2" | `#59afcc` | `#eeeeee` | changelist, changelist-filter-open, changelist-actions-armed, nav-grabber-synthetic |
| **2.15** | 4.5 | text | `ul > li > a.end` "3" | `#59afcc` | `#eeeeee` | changelist, changelist-filter-open, changelist-actions-armed, nav-grabber-synthetic |
| **2.15** | 4.5 | text | `ul > li.grp-showall > a` "Show all" | `#59afcc` | `#eeeeee` | changelist, changelist-filter-open, changelist-actions-armed, nav-grabber-synthetic |
| **2.15** | 4.5 | text | `ul > li.grp-results > a.total` "56 total" | `#59afcc` | `#eeeeee` | changelist-filtered, changelist-search, changelist-datehierarchy |
| **2.15** | 4.5 | text | `ul > li > a.grp-date-hierarchy-back` "2024" | `#59afcc` | `#eeeeee` | changelist-datehierarchy |
| **2.31** | 4.5 | text | `div#app_authentication and authorization > h2 > a.grp-section` "Authentication and Authorization" | `#309bbf` | `#dbdbdb` | dashboard, toggle-narrow |
| **2.31** | 4.5 | text | `div#app_showcase > h2 > a.grp-section` "Showcase" | `#309bbf` | `#dbdbdb` | dashboard, toggle-narrow, rtl-dashboard |
| **2.31** | 4.5 | text | `div#app_אימות והרשאות > h2 > a.grp-section` "אימות והרשאות" | `#309bbf` | `#dbdbdb` | rtl-dashboard |
| **2.32** | 4.5 | text | `div.module.grp-module.grp-thead > div.grp-tr > div.grp-th.number.required` "Number" | `#aaaaaa` | `#ffffff` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.32** | 4.5 | text | `div.module.grp-module.grp-thead > div.grp-tr > div.grp-th.title.required` "Title" | `#aaaaaa` | `#ffffff` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.32** | 4.5 | text | `div.module.grp-module.grp-thead > div.grp-tr > div.grp-th.pages.required` "Pages" | `#aaaaaa` | `#ffffff` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.32** | 4.5 | text | `div.module.grp-module.grp-thead > div.grp-tr > div.grp-th.position` "Position" | `#aaaaaa` | `#ffffff` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.43** | 4.5 | text | `div.field-box.l-2c-fluid.l-d-4 > div.c-2 > p.grp-help` "The full title, as printed on the cover." | `#9a9a9a` | `#eeeeee` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.43** | 4.5 | text | `fieldset.grp-module.grp-module-login > h1 > span.grp-current-page` "Log in" | `#ffffff` | `#4fb2d3` | login |
| **2.51** | 4.5 | text | `ul.grp-object-tools > li > a.grp-add-link.grp-state-focus` "Add book" | `#ffffff` | `#36b0d9` | changelist (hover:#grp-content-title .grp-object-tools a) |
| **2.51** | 3 | icon | `ul.grp-object-tools > li > a.grp-add-link.grp-state-focus` + `spritesheet-1694777276.png` | `#ffffff` | `#36b0d9` | changelist (hover:#grp-content-title .grp-object-tools a) |
| **2.52** | 3 | icon | `ul.grp-actions > li.grp-icon.grp-add-link > a` + `spritesheet-1694777276.png` | `#3fa3be` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.61** | 3 | icon | `span.selection > span.select2-selection.select2-selection--single > span.select2-selection__arrow` + `spritesheet-1694777276.png` | `#9f9f9f` | `#fdfdfd` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.64** | 4.5 | text | `ul > li.grp-float-left > a.grp-button.grp-cancel-link` "No, take me back" | `#e2e2e2` | `#8b8b8b` | delete-confirmation |
| **2.66** | 3 | icon | `a#lookup_id_publisher` + `spritesheet-1694777276.png` | `#339ebb` | `#e1f0f5` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.66** | 3 | icon | `a#lookup_id_translator` + `spritesheet-1694777276.png` | `#339ebb` | `#e1f0f5` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.66** | 3 | icon | `a#lookup_id_genres` + `spritesheet-1694777276.png` | `#339ebb` | `#e1f0f5` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.66** | 3 | icon | `div.c-2 > p.datetime > button.ui-datepicker-trigger` + `spritesheet-1694777276.png` | `#339ebb` | `#e1f0f5` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.66** | 3 | icon | `div.c-2 > p.datetime > button.ui-timepicker-trigger` + `spritesheet-1694777276.png` | `#339ebb` | `#e1f0f5` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.66** | 3 | icon | `div.c-2 > p.date > button.ui-datepicker-trigger` + `spritesheet-1694777276.png` | `#339ebb` | `#e1f0f5` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.67** | 4.5 | text | `li.grp-float-left.grp-changelist-actions > div.grp-changelist-actions > button.grp-button` "Go" | `#d1e4ea` | `#4892ab` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, author-changelist, nav-grabber-synthetic |
| **2.68** | 3 | icon | `form#grp-changelist-search-form > button.grp-search-button` + `spritesheet-1694777276.png` | `#339ebb` | `#eeeeee` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, related-popup, author-changelist, nav-grabber-synthetic |
| **2.68** | 3 | icon | `ul > li > a.grp-date-hierarchy-back` + `spritesheet-1694777276.png` | `#339ebb` | `#eeeeee` | changelist-datehierarchy |
| **2.68** | 3 | icon | `a#lookup_id_publisher` + `spritesheet-1694777276.png` | `#339ebb` | `#eeeeee` | changeform (hover:.related-lookup) |
| **2.69** | 4.5 | text | `th.sortable.column-last_name.sorted > div.grp-sortoptions > span.grp-sortpriority` "1" | `#888888` | `#e0e0e0` | author-changelist |
| **2.69** | 4.5 | text | `th.sortable.column-first_name.sorted > div.grp-sortoptions > span.grp-sortpriority` "2" | `#888888` | `#e0e0e0` | author-changelist |
| **2.76** | 4.5 | text | `div#model-group > a > strong` "Groups" | `#309bbf` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.76** | 4.5 | text | `div#model-user > a > strong` "Users" | `#309bbf` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.76** | 4.5 | text | `div#model-author > a > strong` "Authors" | `#309bbf` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.76** | 4.5 | text | `div#model-book > a > strong` "Books" | `#309bbf` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.76** | 4.5 | text | `div#model-chapter > a > strong` "Chapters" | `#309bbf` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.76** | 4.5 | text | `div#model-genre > a > strong` "Genres" | `#309bbf` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.76** | 4.5 | text | `div#model-publisher > a > strong` "Publishers" | `#309bbf` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.76** | 4.5 | text | `div#model-review > a > strong` "Reviews" | `#309bbf` | `#eeeeee` | dashboard, toggle-narrow, rtl-dashboard |
| **2.76** | 4.5 | text | `ul.grp-horizontal-list > li > a` "Home" | `#309bbf` | `#eeeeee` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, delete-confirmation, author-changelist, nav-grabber-synthetic |
| **2.76** | 3 | icon | `ul.grp-horizontal-list > li > a` + `spritesheet-1694777276.png` | `#309bbf` | `#eeeeee` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, delete-confirmation, author-changelist, nav-grabber-synthetic |
| **2.76** | 4.5 | text | `div.grp-filter > div.grp-pulldown-container > a.grp-button.grp-pulldown-handler` "Filter" | `#309bbf` | `#eeeeee` | changelist, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, related-popup, author-changelist, nav-grabber-synthetic |
| **2.76** | 3 | icon | `div.grp-filter > div.grp-pulldown-container > a.grp-button.grp-pulldown-handler` + `spritesheet-1694777276.png` | `#309bbf` | `#eeeeee` | changelist, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, related-popup, author-changelist, nav-grabber-synthetic |
| **2.76** | 4.5 | text | `ul > li > a` "2024" | `#309bbf` | `#eeeeee` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, changeform, changeform-collapsed-opened, changeform-errors, addform, delete-confirmation, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, author-changelist, genre-add, nav-grabber-synthetic, rtl-changeform |
| **2.76** | 3 | icon | `ul > li > a` + `spritesheet-1694777276.png` | `#309bbf` | `#eeeeee` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, genre-add, rtl-changeform |
| **2.76** | 4.5 | text | `div > strong > a` "Farid Fontaine" | `#309bbf` | `#eeeeee` | changeform, changeform-collapsed-opened, changeform-errors, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.76** | 4.5 | text | `ul.grp-nested-list > li > a` "A Study in Contrast" | `#309bbf` | `#eeeeee` | delete-confirmation |
| **2.77** | 3 | icon | `a#remove_id_publisher` + `spritesheet-1694777276.png` | `#9a9a9a` | `#fdfdfd` | changeform, changeform-collapsed-opened, changeform-errors, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.77** | 3 | icon | `a#remove_id_genres` + `spritesheet-1694777276.png` | `#9a9a9a` | `#fdfdfd` | changeform, changeform-collapsed-opened, changeform-errors, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **2.91** | 4.5 | text | `tr.grp-row.grp-row-even > th.field-title > a` "Dark Matter Design, Volume 3" | `#309bbf` | `#f4f4f4` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **2.91** | 4.5 | text | `tr.grp-row.grp-row-even > th.field-title > a` "Dark Matter Design, Volume 3" | `#309bbf` | `#f4f4f4` | changelist (hover:.grp-changelist-results tbody tr) |
| **2.91** | 4.5 | text | `tr.grp-row.grp-row-even > th.field-name > a` "Berlin Press" | `#309bbf` | `#f4f4f4` | related-popup |
| **2.91** | 4.5 | text | `tr.grp-row.grp-row-even > th.field-last_name > a` "Adler" | `#309bbf` | `#f4f4f4` | author-changelist |
| **3.06** | 4.5 | text | `div.grp-module > div.grp-row > label` "Status" | `#888888` | `#eeeeee` | changelist-filter-open |
| **3.06** | 4.5 | text | `tr > th.ui-datepicker-week-end > span` "Su" | `#888888` | `#eeeeee` | datepicker |
| **3.06** | 4.5 | text | `tr > th > span` "Mo" | `#888888` | `#eeeeee` | datepicker |
| **3.14** | 4.5 | text | `tr.grp-row.grp-row-even.grp-selected > th.field-title > a` "Dark Matter Design, Volume 3" | `#309bbf` | `#ffffdd` | changelist-actions-armed |
| **3.20** | 4.5 | text | `tr.grp-row.grp-row-odd > th.field-title > a` "Cascading Concerns, Volume 3" | `#309bbf` | `#ffffff` | changelist, changelist-filter-open, changelist-filtered, changelist-search, changelist-datehierarchy, changelist-actions-armed, nav-grabber-synthetic |
| **3.20** | 4.5 | text | `div.grp-row > a.grp-add-handler > strong` "Add another chapter" | `#309bbf` | `#ffffff` | changeform, changeform-collapsed-opened, changeform-errors, addform, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |
| **3.20** | 4.5 | text | `tr.grp-row.grp-row-odd > th.field-name > a` "London Press" | `#309bbf` | `#ffffff` | related-popup |
| **3.20** | 4.5 | text | `ul#select2-id_author-results > li.select2-results__option.select2-results__option--highlighted` "Ada Adler" | `#ffffff` | `#309bbf` | select2-autocomplete |
| **3.20** | 4.5 | text | `tr.grp-row.grp-row-odd > th.field-last_name > a` "Bauer" | `#309bbf` | `#ffffff` | author-changelist |
| **3.70** | 4.5 | text | `div > div.grp-float-left > a.grp-button.grp-delete-link` "Delete" | `#ebd2d2` | `#af4c4c` | changeform, changeform-collapsed-opened, changeform-errors, datepicker, timepicker, grp-autocomplete-fk, grp-autocomplete-m2m, select2-autocomplete, sortable-drag, rtl-changeform |

## 4. jQuery UI leakage - Task 16's worklist

`base.html:11` loads the vendored, minified `jquery-ui.min.css` **before**
`screen.css`. Every row below is a declaration whose winning source in the
cascade is that vendored sheet, i.e. a colour `_jquery-ui.scss` never overrode.
They are light-theme colours and they render identically in dark.

| property | winning selector (jquery-ui.min.css) | value | seen on | in |
|---|---|---|---|---|
| `color` | `.ui-widget-content` | `rgb(51, 51, 51)` | `div#ui-datepicker-div` | datepicker, grp-autocomplete-fk, grp-autocomplete-m2m |
| `border-top-color` | `.ui-widget.ui-widget-content` | `rgb(197, 197, 197)` | `div#ui-datepicker-div` | datepicker, grp-autocomplete-fk, grp-autocomplete-m2m |
| `border-left-color` | `.ui-widget.ui-widget-content` | `rgb(197, 197, 197)` | `div#ui-datepicker-div` | datepicker, grp-autocomplete-fk, grp-autocomplete-m2m |

## 5. Scenario coverage

| theme | scenario | data-theme | body background | status |
|---|---|---|---|---|
| light | login | light | rgb(255, 255, 255) | ok |
| light | dashboard | light | rgb(255, 255, 255) | ok |
| light | changelist | light | rgb(255, 255, 255) | ok |
| light | changelist-filter-open | light | rgb(255, 255, 255) | ok |
| light | changelist-filtered | light | rgb(255, 255, 255) | ok |
| light | changelist-search | light | rgb(255, 255, 255) | ok |
| light | changelist-datehierarchy | light | rgb(255, 255, 255) | ok |
| light | changelist-actions-armed | light | rgb(255, 255, 255) | ok |
| light | changeform | light | rgb(255, 255, 255) | ok |
| light | changeform-collapsed-opened | light | rgb(255, 255, 255) | ok |
| light | changeform-errors | light | rgb(255, 255, 255) | ok |
| light | addform | light | rgb(255, 255, 255) | ok |
| light | delete-confirmation | light | rgb(255, 255, 255) | ok |
| light | related-popup | light | rgb(255, 255, 255) | ok |
| light | datepicker | light | rgb(255, 255, 255) | ok |
| light | timepicker | light | rgb(255, 255, 255) | ok |
| light | grp-autocomplete-fk | light | rgb(255, 255, 255) | ok |
| light | grp-autocomplete-m2m | light | rgb(255, 255, 255) | ok |
| light | select2-autocomplete | light | rgb(255, 255, 255) | ok |
| light | sortable-drag | light | rgb(255, 255, 255) | ok |
| light | author-changelist | light | rgb(255, 255, 255) | ok |
| light | genre-add | light | rgb(255, 255, 255) | ok |
| light | nav-grabber-synthetic | light | rgb(255, 255, 255) | ok |
| light | toggle-narrow | light | rgb(255, 255, 255) | ok |
| light | rtl-dashboard | light | rgba(0, 0, 0, 0) | ok |
| light | rtl-changeform | light | rgba(0, 0, 0, 0) | ok |
| dark | login | dark | rgb(27, 27, 27) | ok |
| dark | dashboard | dark | rgb(27, 27, 27) | ok |
| dark | changelist | dark | rgb(27, 27, 27) | ok |
| dark | changelist-filter-open | dark | rgb(27, 27, 27) | ok |
| dark | changelist-filtered | dark | rgb(27, 27, 27) | ok |
| dark | changelist-search | dark | rgb(27, 27, 27) | ok |
| dark | changelist-datehierarchy | dark | rgb(27, 27, 27) | ok |
| dark | changelist-actions-armed | dark | rgb(27, 27, 27) | ok |
| dark | changeform | dark | rgb(27, 27, 27) | ok |
| dark | changeform-collapsed-opened | dark | rgb(27, 27, 27) | ok |
| dark | changeform-errors | dark | rgb(27, 27, 27) | ok |
| dark | addform | dark | rgb(27, 27, 27) | ok |
| dark | delete-confirmation | dark | rgb(27, 27, 27) | ok |
| dark | related-popup | dark | rgb(27, 27, 27) | ok |
| dark | datepicker | dark | rgb(27, 27, 27) | ok |
| dark | timepicker | dark | rgb(27, 27, 27) | ok |
| dark | grp-autocomplete-fk | dark | rgb(27, 27, 27) | ok |
| dark | grp-autocomplete-m2m | dark | rgb(27, 27, 27) | ok |
| dark | select2-autocomplete | dark | rgb(27, 27, 27) | ok |
| dark | sortable-drag | dark | rgb(27, 27, 27) | ok |
| dark | author-changelist | dark | rgb(27, 27, 27) | ok |
| dark | genre-add | dark | rgb(27, 27, 27) | ok |
| dark | nav-grabber-synthetic | dark | rgb(27, 27, 27) | ok |
| dark | toggle-narrow | dark | rgb(27, 27, 27) | ok |
| dark | rtl-dashboard | dark | rgba(0, 0, 0, 0) | ok |
| dark | rtl-changeform | dark | rgba(0, 0, 0, 0) | ok |

## 6. Sprite backdrops actually observed

Every distinct (sprite element, backdrop) pair the renderer produced, dark theme.
This is the list Task 13 could not derive from the token file: it says which
surfaces genuinely carry an icon.

| element | sprite | backdrop | best icon pixel | ratio | state |
|---|---|---|---|---|---|
| `ul.grp-object-tools > li > a.grp-add-link.grp-state-focus` | spritesheet-dark-1694777276.png | `#277d9a` | `#7c7c7c` | 1.12 | hover:#grp-content-title .grp-object-tools a |
| `ul.grp-object-tools > li > a.grp-add-link.grp-state-focus` | spritesheet-dark-1694777276.png | `#3d3d3d` | `#7c7c7c` | 2.60 | rest |
| `a#change_id_author` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#767676` | 3.13 | rest |
| `a#lookup_id_publisher` | spritesheet-dark-1694777276.png | `#1a5366` | `#44afcc` | 3.34 | rest |
| `a#lookup_id_translator` | spritesheet-dark-1694777276.png | `#1a5366` | `#44afcc` | 3.34 | rest |
| `a#lookup_id_genres` | spritesheet-dark-1694777276.png | `#1a5366` | `#44afcc` | 3.34 | rest |
| `div.c-2 > p.datetime > button.ui-datepicker-trigger` | spritesheet-dark-1694777276.png | `#1a5366` | `#44afcc` | 3.34 | rest |
| `div.c-2 > p.datetime > button.ui-timepicker-trigger` | spritesheet-dark-1694777276.png | `#1a5366` | `#44afcc` | 3.34 | rest |
| `div.c-2 > p.date > button.ui-datepicker-trigger` | spritesheet-dark-1694777276.png | `#1a5366` | `#44afcc` | 3.34 | rest |
| `ul.grp-tools > li.grp-delete-handler-container > a.grp-icon.grp-delete-handler` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#d34f4f` | 3.37 | hover:.grp-delete-handler |
| `span.selection > span.select2-selection.select2-selection--single > span.select2-selection__arrow` | spritesheet-dark-1694777276.png | `#212121` | `#787878` | 3.63 | rest |
| `ul.grp-tools > li > a.grp-icon.grp-drag-handler.ui-sortable-handle` | spritesheet-dark-1694777276.png | `#474700` | `#40abcf` | 3.66 | rest |
| `a#remove_id_publisher` | spritesheet-dark-1694777276.png | `#212121` | `#7b7b7b` | 3.82 | rest |
| `a#remove_id_genres` | spritesheet-dark-1694777276.png | `#212121` | `#7b7b7b` | 3.82 | rest |
| `div.grp-filter > div.grp-pulldown-container > a.grp-button.grp-pulldown-handler` | spritesheet-dark-1694777276.png | `#3a3a3a` | `#40abcf` | 4.30 | rest |
| `div.grp-filter > div.grp-pulldown-container.grp-pulldown-state-open > a.grp-button.grp-pulldown-handler` | spritesheet-dark-1694777276.png | `#1a5366` | `#bbbbbb` | 4.42 | rest |
| `a#lookup_id_publisher` | spritesheet-dark-1694777276.png | `#3a3a3a` | `#44afcc` | 4.47 | hover:.related-lookup |
| `ul.grp-tools > li.grp-delete-handler-container > a.grp-icon.grp-delete-handler` | spritesheet-dark-1694777276.png | `#474700` | `#bbbbbb` | 5.04 | rest |
| `ul.grp-actions > li.grp-icon.grp-add-link > a` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#42a7c2` | 5.07 | rest |
| `th.sortable.column-published.sorted > div.grp-sortoptions > a.grp-toggle.grp-descending` | spritesheet-dark-1694777276.png | `#333333` | `#a9a9a9` | 5.38 | rest |
| `th.sortable.column-name.sorted > div.grp-sortoptions > a.grp-toggle.grp-ascending` | spritesheet-dark-1694777276.png | `#333333` | `#a9a9a9` | 5.38 | rest |
| `th.sortable.column-last_name.sorted > div.grp-sortoptions > a.grp-toggle.grp-ascending` | spritesheet-dark-1694777276.png | `#333333` | `#a9a9a9` | 5.38 | rest |
| `th.sortable.column-first_name.sorted > div.grp-sortoptions > a.grp-toggle.grp-ascending` | spritesheet-dark-1694777276.png | `#333333` | `#a9a9a9` | 5.38 | rest |
| `form#grp-changelist-search-form > button.grp-search-button` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#44afcc` | 5.56 | rest |
| `ul > li > a.grp-date-hierarchy-back` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#44afcc` | 5.56 | rest |
| `ul.grp-horizontal-list > li > a` | spritesheet-dark-1694777276.png | `#262626` | `#40abcf` | 5.72 | rest |
| `ul > li > a` | spritesheet-dark-1694777276.png | `#262626` | `#40abcf` | 5.72 | rest |
| `div#ui-datepicker-div > div.ui-datepicker-header.ui-widget-header.ui-helper-clearfix > a.ui-datepicker-prev.ui-corner-all` | spritesheet-dark-1694777276.png | `#3a3a3a` | `#bbbbbb` | 5.92 | rest |
| `div#ui-datepicker-div > div.ui-datepicker-header.ui-widget-header.ui-helper-clearfix > a.ui-datepicker-next.ui-corner-all` | spritesheet-dark-1694777276.png | `#3a3a3a` | `#bbbbbb` | 5.92 | rest |
| `ul.grp-tools > li > a.grp-icon.grp-add-handler` | spritesheet-dark-1694777276.png | `#212121` | `#40abcf` | 6.09 | hover:.grp-add-handler |
| `a#add_id_author` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#b3b3b3` | 6.72 | rest |
| `ul.grp-tools > li.grp-delete-handler-container > a.grp-icon.grp-delete-handler` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#bbbbbb` | 7.38 | rest |
| `ul.grp-tools > li > a.grp-icon.grp-drag-handler.ui-sortable-handle` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#bebebe` | 7.62 | rest |
| `ul.grp-tools > li > a.grp-icon.grp-remove-handler` | spritesheet-dark-1694777276.png | `#2b2b2b` | `#bebebe` | 7.62 | rest |
| `a#grp-open-all` | spritesheet-dark-1694777276.png | `#262626` | `#bbbbbb` | 7.88 | rest |
| `a#grp-close-all` | spritesheet-dark-1694777276.png | `#262626` | `#bbbbbb` | 7.88 | rest |
| `ul.grp-tools > li > a.grp-icon.grp-open-handler` | spritesheet-dark-1694777276.png | `#212121` | `#bbbbbb` | 8.39 | rest |
| `ul.grp-tools > li > a.grp-icon.grp-close-handler` | spritesheet-dark-1694777276.png | `#212121` | `#bbbbbb` | 8.39 | rest |
| `ul.grp-tools > li > a.grp-icon.grp-add-handler` | spritesheet-dark-1694777276.png | `#212121` | `#bebebe` | 8.66 | rest |
| `select#id_form-0-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-1-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-2-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-3-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-4-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-5-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-6-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-7-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-8-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-9-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-10-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-11-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-12-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-13-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-14-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-15-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-16-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-17-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-18-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_form-19-status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `li.grp-float-left.grp-changelist-actions > div.grp-changelist-actions > select` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `div.grp-module > div.grp-row > select.grp-filter-choice` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |
| `select#id_status` | form-select.png | `#212121` | `#ffffff` | 16.10 | rest |

## 6b. Tiled textures - held to light parity, not to a 3:1 floor

A repeating background is decorative: WCAG 1.4.11 exempts it, and forcing 3:1
would print a loud grid over every changelist. Task 13's rule is a **ceiling**
instead - `dark <= max(2.0, light x 1.5)` - so the dark texture is no louder
than the light one it replaces.

| element | light image | light ratio | dark image | dark ratio | ceiling | verdict |
|---|---|---|---|---|---|---|
| `section#grp-changelist > div.grp-module.grp-changelist-results` | changelist-results.png | 1.09 | changelist-results-dark.png | 1.09 | 2.00 | ok |
| `div#chapters-group > div.tabular.inline-related.grp-module > div.ui-sortable-placeholder.grp-module.grp-tbody` | ui-sortable-placeholder.png | 1.25 | ui-sortable-placeholder-dark.png | 2.23 | 2.00 | **TOO LOUD** |
| `tbody > tr.grp-row.grp-row-even > td.action-checkbox` | nav-grabber.gif | 1.54 | nav-grabber.gif | 14.16 | 2.31 | **TOO LOUD** |
| `tbody > tr.grp-row.grp-row-odd > td.action-checkbox` | nav-grabber.gif | 1.69 | nav-grabber.gif | 15.13 | 2.54 | **TOO LOUD** |

## 7. Assets actually painted, per theme

Every image URL the renderer requested. An asset present in the dark column
that has no `-dark` in its name is a light asset shipping into the dark theme.

| swapped for dark (light -> dark) |
|---|
| `changelist-results.png` -> `changelist-results-dark.png` |
| `spritesheet-1694777276.png` -> `spritesheet-dark-1694777276.png` |
| `ui-sortable-placeholder.png` -> `ui-sortable-placeholder-dark.png` |

| painted **unchanged** in both themes |
|---|
| `form-select.png` |
| `icon-no.svg` |
| `icon-yes.svg` |
| `nav-grabber.gif` |

## 8. How to read this

- **Section 0 outranks every ratio.** A control that paints nothing has no
  contrast to measure; arithmetic cannot see it, and neither could any of the
  static gates. Fix section 0 first.
- **Section 1 is the only blocking list.** Section 2 is real but inherited, and
  section 3 exists on `master` today - Gate 1 proves the light theme is
  byte-identical, so a light failure predates this branch by construction.
  Neither excuses a dark failure; both are recorded so that nobody tries.
- **Icon ratios are the best pixel, not the average.** An icon whose strongest
  pixel misses 3:1 has no legible part at all. An icon that clears it may still
  have soft edges - that is what antialiasing is.
- **A backdrop here can be a gradient stop.** Where an element paints a
  gradient, every stop is a candidate backdrop and the worst one is reported,
  because the icon spans the whole gradient.
- **Section 4 is empirically confirmed, not inferred.** A row appears only when
  the cascade winner is the vendored sheet *and* the browser's computed value
  equals that sheet's declared value. Rules where grappelli wins through a
  `background: var(...)` shorthand are excluded - CSSOM cannot expand a
  pending-substitution shorthand, and counting those produced a long list of
  leaks that do not exist.
