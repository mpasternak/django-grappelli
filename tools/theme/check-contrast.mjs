// tools/theme/check-contrast.mjs  -- Gate 2, the token contrast floor.
//
// Compiles screen.scss, reads the LIGHT token block out of :root and the DARK
// token block out of html[data-theme=dark], then walks the pairing table below
// and asserts a floor on every pair, in BOTH themes.
//
// WHY THE PAIRING TABLE IS THE ARTIFACT
// -------------------------------------
// A contrast checker is only as good as its pairings. "#a8a8a8 passes 4.5:1"
// is meaningless until you say against WHAT, and the token file cannot answer
// that - the answer lives in the rules, in twenty partials. So the table is
// written out by hand, one row per (foreground, surface) pair that actually
// occurs in the compiled CSS, with a note on every row whose pairing is not
// self-evident from the two names. A wrong row makes this gate worse than
// useless, so review the table, not the exit code.
//
// Several foregrounds get SEVERAL rows. Which surface is the hardest one
// differs between the themes - body text meets #fff in light and #333 in dark
// - so picking one "worst case" per token would silently stop testing the
// other. Every surface a foreground genuinely lands on gets its own row.
//
// COMPLETENESS
// ------------
// Every token in the sheet must appear either as a foreground in the table or
// in NOT_A_FOREGROUND with a reason. The gate fails if any token is in
// neither, so a token added later cannot slip through unclassified.
//
// THE FOUR KINDS
// --------------
//   text        4.5:1. WCAG 1.4.3 (all Grappelli type is under 18pt/14pt bold).
//   nontext     3.0:1. WCAG 1.4.11 - the boundary of an actual UI component
//               (a field, a button, a focus ring, a floating widget frame) and
//               graphics that carry meaning (an error row's rule).
//   decorative  No floor. A hairline between two table rows, a gradient
//               partner, a bevel, a letterpress shadow: WCAG 1.4.11 explicitly
//               does not apply, and forcing 3:1 on them would draw a loud grid
//               over every changelist. Instead they are held to LIGHT-THEME
//               PARITY, which is the design's actual goal for them: a
//               decorative pair may not be meaningfully louder in dark than it
//               is in light. Bound: dark <= max(2.0, light * 1.5).
//   disabled    Reported only. WCAG 1.4.3 and 1.4.11 both exempt inactive
//               components; light fails these too, and "fixing" them in dark
//               only would make disabled text indistinguishable from enabled.
//
// PRE-EXISTING LIGHT FAILURES are reported in their own section and never
// affect the exit code - fixing them would change the compiled light CSS and
// break Gate 1. A DARK failure always fails the gate. That asymmetry is the
// whole point: a dark defect can never be excused by pointing at light.
//
// Contrast is WCAG 2.x relative luminance, never Rec.601 luma:
//   linear = c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4   (c in 0..1)
//   L      = 0.2126 R + 0.7152 G + 0.0722 B
//   ratio  = (Ll + 0.05) / (Ld + 0.05)

import { execFileSync } from 'node:child_process';

const SHEET = 'grappelli/sass/screen.scss';

const TEXT_FLOOR = 4.5;
const NONTEXT_FLOOR = 3.0;
// A decorative pair may be at most this loud in dark outright, or half again
// as loud as the same pair is in light, whichever is more permissive.
const DECORATIVE_ABSOLUTE = 2.0;
const DECORATIVE_RELATIVE = 1.5;

/* ── colour maths ─────────────────────────────────────────────────────── */

const CSS_KEYWORDS = { white: '#ffffff', black: '#000000', transparent: null };

function parseColour(value) {
  const v = String(value).trim().toLowerCase();
  if (v in CSS_KEYWORDS) return CSS_KEYWORDS[v] && parseColour(CSS_KEYWORDS[v]);
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);
  if (!m) return null;             // url(...), a var() alias, anything non-colour
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

const toLinear = (c8) => {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const relativeLuminance = ({ r, g, b }) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/* ── the pairing table ────────────────────────────────────────────────── */
// [ foreground token, surface token, kind, note ]

const PAIRS = [
  /* --- body type ------------------------------------------------------ */
  ['--grp-font-color', '--grp-body-background-color', 'text', 'body text on the page'],
  ['--grp-font-color', '--grp-module-background-color', 'text', 'body text on a module'],
  ['--grp-font-color', '--grp-group-background-color', 'text', 'body text on a group card'],
  ['--grp-font-color', '--grp-context-navigation-background-color', 'text', 'the breadcrumbs bar'],
  ['--grp-font-color', '--grp-table-row-background-color', 'text', 'a changelist cell'],
  ['--grp-font-color', '--grp-table-row-background-color-alt', 'text', 'a changelist cell on the zebra stripe'],
  ['--grp-font-color', '--grp-table-row-selected-background-color', 'text', 'a selected changelist row'],
  ['--grp-font-color', '--grp-table-background-color', 'text', 'a table header cell (the chrome band; the LIGHTEST surface body type lands on in dark)'],
  ['--grp-font-color', '--grp-module-h2-gradient-from', 'text', 'an h2 module title'],
  ['--grp-font-color', '--grp-module-h4-gradient-from', 'text', 'an h4 module title'],
  ['--grp-font-color', '--grp-module-h2-collapse-handler-gradient-from', 'text', 'the h2 collapse chip label'],
  ['--grp-font-color', '--grp-module-h3-collapse-handler-gradient-from', 'text', 'the h3 collapse chip label'],
  ['--grp-font-color', '--grp-pagination-background-color', 'text', 'a page number'],
  ['--grp-font-color', '--grp-messagelist-background-color', 'text', 'an info message'],
  ['--grp-font-color', '--grp-messagelist-success-background-color', 'text', 'a success message'],
  ['--grp-font-color', '--grp-messagelist-warning-background-color', 'text', 'a warning message'],
  ['--grp-font-color', '--grp-messagelist-error-background-color', 'text', 'an error message'],
  ['--grp-font-color', '--grp-predelete-background-color', 'text', 'a row marked for deletion'],
  ['--grp-font-color', '--grp-selector-background-color', 'text', 'the m2m selector panel'],
  ['--grp-font-color', '--grp-sortable-helper-background-color', 'text', 'the drag ghost while sorting inlines'],
  ['--grp-font-color', '--grp-doc-code-background-color', 'text', 'a documentation code block'],
  ['--grp-font-color', '--grp-button-state-grey-background-color', 'text', '.button-state-grey sets this colour explicitly'],
  ['--grp-font-color', '--grp-button-state-dark-grey-background-color', 'text', '.button-state-dark-grey sets this colour explicitly'],
  ['--grp-font-color', '--grp-disabled-background-color', 'text', 'a disabled control still shows enabled-looking type'],

  ['--grp-font-color-quiet', '--grp-body-background-color', 'text', 'secondary type on the page'],
  ['--grp-font-color-quiet', '--grp-module-background-color', 'text', 'secondary type on a module'],
  ['--grp-font-color-quiet', '--grp-table-row-background-color', 'text', 'secondary type in a changelist row'],
  ['--grp-font-color-quiet', '--grp-table-background-color', 'text', 'secondary type on the chrome band'],

  ['--grp-help-font-color', '--grp-module-background-color', 'text', 'p.grp-help under a field'],
  ['--grp-help-font-color', '--grp-body-background-color', 'text', 'p.grp-help outside a module'],

  ['--grp-font-color-error', '--grp-module-background-color', 'text', 'a field error list'],
  ['--grp-font-color-error', '--grp-body-background-color', 'text', 'a form-wide error'],
  ['--grp-font-color-error', '--grp-table-row-background-color', 'text', 'an error inside a changelist row'],
  ['--grp-font-color-error', '--grp-predelete-background-color', 'text', 'an error on a row marked for deletion'],

  ['--grp-form-label-font-color', '--grp-module-background-color', 'text', 'a field label'],
  ['--grp-form-label-font-color', '--grp-body-background-color', 'text', 'a label outside a module'],
  ['--grp-form-field-font-color', '--grp-form-field-background-color', 'text', 'what the user typed'],
  ['--grp-form-field-font-color', '--grp-form-field-background-color-focus', 'text', 'the same while focused'],
  ['--grp-form-field-font-color', '--grp-form-field-background-color-interactive', 'text', 'the same in an autocomplete field'],
  ['--grp-form-field-placeholder-font-color', '--grp-form-field-background-color', 'text', 'the placeholder'],

  ['--grp-tabular-head-font-color', '--grp-module-background-color', 'text', 'a tabular-inline column heading'],
  ['--grp-tabular-head-font-color', '--grp-module-h4-gradient-from', 'text', 'the same, when the inline is inside an h4 block'],
  ['--grp-table-row-label-font-color', '--grp-table-row-background-color', 'text', 'a row label cell'],
  ['--grp-table-row-label-font-color', '--grp-table-row-background-color-alt', 'text', 'the same on the zebra stripe'],
  ['--grp-selector-filter-font-color', '--grp-selector-background-color', 'text', 'the selector filter box'],

  /* --- inverted type on chips ----------------------------------------- */
  // ONE token paints all of these, which is why the brand fills below are
  // held dark rather than raised: it also paints text on the header chrome,
  // so it cannot flip to a dark value in dark mode.
  ['--grp-font-color-inverted', '--grp-form-button-gradient-from', 'text', 'a submit button label, measured against the LIGHTEST gradient stop'],
  ['--grp-font-color-inverted', '--grp-form-button-background-color', 'text', 'the same, against the fill'],
  ['--grp-font-color-inverted', '--grp-form-button-gradient-from-hover', 'text', 'a hovered submit button'],
  ['--grp-font-color-inverted', '--grp-form-button-delete-gradient-from', 'text', 'a delete button'],
  ['--grp-font-color-inverted', '--grp-form-button-reset-gradient-from', 'text', 'a reset button'],
  ['--grp-font-color-inverted', '--grp-form-button-cancel-gradient-from', 'text', 'a cancel button'],
  ['--grp-font-color-inverted', '--grp-button-background-color', 'text', '.button-state-blue'],
  ['--grp-font-color-inverted', '--grp-object-tools-gradient-from', 'text', 'an object-tools chip, lightest stop'],
  ['--grp-font-color-inverted', '--grp-object-tools-add-gradient-from', 'text', 'the add-link chip, lightest stop'],
  ['--grp-font-color-inverted', '--grp-object-tools-background-color-hover', 'text', 'a hovered object-tools chip'],
  ['--grp-font-color-inverted', '--grp-dark-gradient-from', 'text', 'header / login-panel type, via grp-gradient-dark'],
  ['--grp-font-color-inverted', '--grp-errornote-background-color', 'text', 'the errornote banner'],
  ['--grp-font-color-inverted', '--grp-item-background-color-hover', 'text', 'a hovered jQuery UI menu item'],
  ['--grp-font-color-inverted', '--grp-select2-result-selected-background-color', 'text', 'a selected select2 result'],

  ['--grp-form-button-font-color-hover', '--grp-footer-form-button-gradient-from-hover', 'text', 'a hovered button in the fixed footer, lightest stop'],
  ['--grp-form-button-font-color-hover', '--grp-footer-form-button-background-color-hover', 'text', 'the same, against the fill'],

  /* --- links ---------------------------------------------------------- */
  ['--grp-link-color', '--grp-body-background-color', 'text', 'a link on the page'],
  ['--grp-link-color', '--grp-module-background-color', 'text', 'a link on a module'],
  ['--grp-link-color', '--grp-table-row-background-color', 'text', 'a changelist link'],
  ['--grp-link-color', '--grp-table-row-background-color-alt', 'text', 'the same on the zebra stripe'],
  ['--grp-link-color', '--grp-table-row-selected-background-color', 'text', 'the same on a selected row'],
  ['--grp-link-color', '--grp-module-h2-gradient-from', 'text', 'a link inside an h2 module title'],
  ['--grp-link-color-hover', '--grp-body-background-color', 'text', 'a hovered link on the page'],
  ['--grp-link-color-hover', '--grp-module-background-color', 'text', 'a hovered link on a module'],
  ['--grp-link-color-hover', '--grp-table-row-background-color', 'text', 'a hovered changelist link'],
  ['--grp-link-color-bright', '--grp-dark-gradient-from', 'text', 'a nav / user-tools link (screen.scss uses this only on the dark chrome)'],
  ['--grp-link-color-bright', '--grp-dark-background-color', 'text', 'the same, against the gradient bottom'],
  ['--grp-link-color-quiet', '--grp-body-background-color', 'text', 'a documentation link (_base.scss)'],
  ['--grp-link-color-quiet-hover', '--grp-body-background-color', 'text', 'hovered'],
  ['--grp-link-color-subtle', '--grp-module-background-color', 'text', 'a changelist filter / pulldown link'],
  ['--grp-link-color-subtle', '--grp-table-background-color', 'text', 'a sort link in a table header'],

  /* --- the dark chrome ------------------------------------------------ */
  ['--grp-dark-font-color-quiet', '--grp-dark-gradient-from', 'text', 'secondary type on the header'],
  ['--grp-dark-font-color-quiet', '--grp-dark-background-color', 'text', 'the same, against the gradient bottom'],
  ['--grp-dark-link-color', '--grp-dark-gradient-from', 'text', 'a link on the changelist actions bar'],
  ['--grp-dark-link-color', '--grp-dark-background-color', 'text', 'the same, against the gradient bottom'],
  // NOT --grp-dark-link-color: _changelist.scss switches the label to
  // --grp-font-color-inverted in the same :hover rule that switches the fill,
  // so the link colour is never painted on the hover fill. Verified against
  // the rendered chip, which computes rgb(255,255,255) on rgb(85,85,85).
  ['--grp-font-color-inverted', '--grp-dark-background-color-hover', 'text', 'the same, hovered'],

  /* --- widgets -------------------------------------------------------- */
  ['--grp-ui-widget-font-color', '--grp-ui-widget-header-background-color', 'text', 'a datepicker month/year label'],
  ['--grp-ui-widget-font-color', '--grp-ui-widget-item-background-color', 'text', 'a datepicker "today" cell'],
  ['--grp-ui-widget-font-color', '--grp-ui-widget-item-active-background-color', 'text', 'a highlighted widget item'],
  ['--grp-datepicker-button-font-color', '--grp-ui-widget-header-background-color', 'text', 'the datepicker prev/next buttons'],
  ['--grp-datepicker-append-font-color', '--grp-form-field-background-color', 'text', 'the unit suffix appended to a datepicker field'],
  ['--grp-mark-font-color', '--grp-mark-background-color', 'text', '<mark> from the vendored reset'],

  /* --- documentation typography --------------------------------------- */
  ['--grp-doc-color', '--grp-body-background-color', 'text', 'an RTE heading'],
  ['--grp-doc-rule-color', '--grp-body-background-color', 'nontext', 'an RTE horizontal rule - a graphic, not type'],

  /* --- disabled (reported, never asserted) ---------------------------- */
  ['--grp-changelist-disabled-font-color', '--grp-module-background-color', 'disabled', 'a filter entry with no matching rows'],
  ['--grp-disabled-font-color', '--grp-disabled-background-color', 'disabled', 'a disabled select2 control'],
  ['--grp-datepicker-day-disabled-font-color', '--grp-datepicker-day-disabled-background-color', 'disabled', 'a day outside the allowed range'],

  /* --- UI component boundaries (3:1) ---------------------------------- */
  // The surface named is what the boundary is drawn AGAINST - the thing the
  // eye needs to separate the control from, i.e. what surrounds it, not what
  // fills it. Where a control appears both on a module and on the bare page,
  // both are listed.
  ['--grp-form-field-border-color', '--grp-module-background-color', 'nontext', 'a text input on a module'],
  ['--grp-form-field-border-color', '--grp-body-background-color', 'nontext', 'a text input on the bare page'],
  ['--grp-form-field-border-color', '--grp-form-field-background-color', 'nontext', 'the same outline against the field it encloses'],
  ['--grp-form-field-border-focus-color', '--grp-module-background-color', 'nontext', 'the focused-field outline'],
  ['--grp-form-field-border-focus-color', '--grp-form-field-background-color-focus', 'nontext', 'the same against the focused fill'],
  ['--grp-select2-focus-border-color', '--grp-module-background-color', 'nontext', 'a focused select2 control'],
  ['--grp-select2-focus-border-color', '--grp-form-field-background-color', 'nontext', 'the same against the field it encloses'],

  ['--grp-button-border-color', '--grp-module-background-color', 'nontext', 'a .grp-button on a module'],
  ['--grp-button-border-color', '--grp-body-background-color', 'nontext', 'a .grp-button on the bare page'],
  ['--grp-button-border-hover-color', '--grp-module-background-color', 'nontext', 'hovered'],
  ['--grp-button-border-focus-color', '--grp-module-background-color', 'nontext', 'the focus ring'],
  ['--grp-button-border-focus-color', '--grp-body-background-color', 'nontext', 'the focus ring on the bare page'],

  ['--grp-form-button-border-color', '--grp-body-background-color', 'nontext', 'the submit button edge against the page'],
  ['--grp-form-button-border-color-hover', '--grp-body-background-color', 'nontext', 'hovered'],
  ['--grp-form-button-delete-border-color', '--grp-body-background-color', 'nontext', 'the delete button edge'],
  ['--grp-form-button-delete-border-color-hover', '--grp-body-background-color', 'nontext', 'hovered'],
  ['--grp-form-button-reset-border-color', '--grp-body-background-color', 'nontext', 'the reset button edge'],
  ['--grp-form-button-reset-border-color-hover', '--grp-body-background-color', 'nontext', 'hovered'],
  ['--grp-form-button-cancel-border-color', '--grp-body-background-color', 'nontext', 'the cancel button edge'],
  ['--grp-form-button-cancel-border-color-hover', '--grp-body-background-color', 'nontext', 'hovered'],

  ['--grp-object-tools-border-color', '--grp-module-background-color', 'nontext', 'an object-tools chip edge'],
  ['--grp-object-tools-border-color-hover', '--grp-module-background-color', 'nontext', 'hovered'],
  ['--grp-ui-widget-border-color', '--grp-body-background-color', 'nontext', 'the frame of a floating widget over the page'],
  ['--grp-ui-widget-border-color', '--grp-module-background-color', 'nontext', 'the same over a module'],

  // An error row's rule is a status indicator, not decoration.
  ['--grp-error-row-border-color', '--grp-table-row-background-color', 'nontext', 'the outline of a row in error'],
  ['--grp-error-row-border-color', '--grp-module-background-color', 'nontext', 'the same on a module'],
  ['--grp-error-row-border-top-color', '--grp-table-row-background-color', 'nontext', 'its top edge'],
  ['--grp-error-row-border-bottom-color', '--grp-table-row-background-color', 'nontext', 'its bottom edge'],

  /* --- decorative (light-theme parity, no floor) ---------------------- */
  ['--grp-context-navigation-border-color', '--grp-context-navigation-background-color', 'decorative', 'the rule under the breadcrumbs'],
  ['--grp-group-border-color', '--grp-body-background-color', 'decorative', 'a group card edge'],
  ['--grp-group-border-closed-color', '--grp-body-background-color', 'decorative', 'the same, collapsed'],
  ['--grp-module-border-color', '--grp-module-background-color', 'decorative', 'a module edge'],
  ['--grp-module-border-top-color', '--grp-module-background-color', 'decorative', 'the divider between two stacked modules'],
  ['--grp-module-heading-border-top-color', '--grp-module-h2-gradient-from', 'decorative', 'the bevel above a module heading'],
  ['--grp-row-border-top-color', '--grp-module-background-color', 'decorative', 'a row bevel, top (the lighter of the pair in BOTH themes)'],
  ['--grp-row-border-bottom-color', '--grp-module-background-color', 'decorative', 'a row bevel, bottom'],
  ['--grp-tabular-cell-border-color', '--grp-module-background-color', 'decorative', 'the tabular-inline cell grid'],
  ['--grp-tabular-cell-border-inline-end-color', '--grp-module-background-color', 'decorative', 'its inline-end rule (the quieter of the two)'],
  ['--grp-delete-confirmation-nesting-border-color', '--grp-module-background-color', 'decorative', 'the nesting rail on the delete page'],
  ['--grp-control-outline-color', '--grp-module-background-color', 'decorative', 'the halo around a changelist control'],

  ['--grp-table-border-color', '--grp-table-background-color', 'decorative', 'the table frame'],
  ['--grp-table-cell-border-color', '--grp-table-row-background-color', 'decorative', 'the cell grid'],
  ['--grp-table-cell-border-inline-start-color', '--grp-table-row-background-color', 'decorative', 'its inline-start rule'],
  ['--grp-table-tfoot-border-top-color', '--grp-table-background-color', 'decorative', 'the tfoot rule'],

  ['--grp-pagination-border-color', '--grp-pagination-background-color', 'decorative', 'a page-number edge'],
  ['--grp-pagination-border-color-active', '--grp-pagination-background-color', 'decorative', 'the current page'],

  ['--grp-messagelist-border-color', '--grp-messagelist-background-color', 'decorative', 'the info message edge'],
  ['--grp-messagelist-success-border-color', '--grp-messagelist-success-background-color', 'decorative', 'success'],
  ['--grp-messagelist-warning-border-color', '--grp-messagelist-warning-background-color', 'decorative', 'warning'],
  ['--grp-messagelist-error-border-color', '--grp-messagelist-error-background-color', 'decorative', 'error'],

  ['--grp-dark-border-shade-color', '--grp-dark-background-color', 'decorative', 'the shade edge of the header chrome'],
  ['--grp-dark-border-highlight-color', '--grp-dark-background-color', 'decorative', 'its highlight edge'],
  ['--grp-nav-dropdown-item-border-top-color', '--grp-dark-background-color', 'decorative', 'a nav dropdown item divider'],
  ['--grp-dark-row-border-top-color', '--grp-dark-background-color', 'decorative', 'a dark row bevel, top'],
  ['--grp-dark-row-border-bottom-color', '--grp-dark-background-color', 'decorative', 'a dark row bevel, bottom'],
  ['--grp-dark-chip-border-color', '--grp-dark-background-color', 'decorative', 'an actions-bar chip edge'],
  ['--grp-dark-chip-border-color-hover', '--grp-dark-background-color-hover', 'decorative', 'the same, hovered'],
  ['--grp-dark-item-border-color', '--grp-dark-background-color', 'decorative', 'an actions-bar list item edge'],
  ['--grp-login-module-border-top-color', '--grp-dark-background-color', 'decorative', 'the bevel above the login module'],

  ['--grp-module-h2-collapse-handler-text-shadow-color', '--grp-module-h2-collapse-handler-gradient-from', 'decorative', 'letterpress on the h2 collapse chip'],
  ['--grp-module-h3-collapse-handler-text-shadow-color', '--grp-module-h3-collapse-handler-gradient-from', 'decorative', 'letterpress on the h3 collapse chip'],
  ['--grp-module-h3-collapse-handler-border-top-color', '--grp-module-h3-collapse-handler-gradient-from', 'decorative', 'its top bevel'],
  ['--grp-module-h3-collapse-handler-border-bottom-color', '--grp-module-h3-collapse-handler-gradient-to', 'decorative', 'its bottom bevel'],

  ['--grp-predelete-border-top-color', '--grp-predelete-background-color', 'decorative', 'predelete bevel, top'],
  ['--grp-predelete-border-bottom-color', '--grp-predelete-background-color', 'decorative', 'predelete bevel, bottom'],
  ['--grp-predelete-border-inline-start-color', '--grp-predelete-background-color', 'decorative', 'predelete edge, start'],
  ['--grp-predelete-border-inline-end-color', '--grp-predelete-background-color', 'decorative', 'predelete edge, end'],
  ['--grp-predelete-border-strong-color', '--grp-predelete-background-color', 'decorative', 'the strong predelete edge (the only one that flips: stronger means darker in light, lighter here)'],
  ['--grp-predelete-module-border-top-color', '--grp-predelete-background-color', 'decorative', 'a nested predelete module bevel'],

  ['--grp-selector-filter-border-color', '--grp-selector-background-color', 'decorative', 'the selector filter box edge'],
  ['--grp-ui-widget-item-border-color', '--grp-ui-widget-item-background-color', 'decorative', 'a widget item edge'],
  ['--grp-ui-widget-item-active-border-color', '--grp-ui-widget-item-active-background-color', 'decorative', 'a highlighted widget item edge'],
  ['--grp-datepicker-header-border-color', '--grp-ui-widget-header-background-color', 'decorative', 'the datepicker header rule'],
  ['--grp-datepicker-select-border-color', '--grp-ui-widget-header-background-color', 'decorative', 'the month/year select edge'],
  ['--grp-datepicker-current-border-color-hover', '--grp-item-background-color-hover', 'decorative', 'the hovered "today" outline'],
  ['--grp-timepicker-item-border-color-hover', '--grp-item-background-color-hover', 'decorative', 'a hovered timepicker cell'],
  ['--grp-menu-item-border-color-hover', '--grp-item-background-color-hover', 'decorative', 'a hovered menu item'],
  ['--grp-select2-result-selected-border-color', '--grp-select2-result-selected-background-color', 'decorative', 'the selected result edge'],
  ['--grp-select2-result-highlighted-border-color', '--grp-form-button-background-color', 'decorative', 'the highlighted result edge, drawn on the brand fill'],
  ['--grp-login-current-page-border-color', '--grp-form-button-background-color', 'decorative', 'the current-page pill on the login header'],

  ['--grp-footer-form-button-border-color-hover', '--grp-footer-form-button-background-color-hover', 'decorative', 'a footer button edge'],
  ['--grp-footer-form-button-delete-border-color-hover', '--grp-footer-form-button-delete-background-color-hover', 'decorative', 'the delete variant'],
  ['--grp-footer-form-button-reset-border-color-hover', '--grp-footer-form-button-reset-background-color-hover', 'decorative', 'the reset variant'],
  ['--grp-footer-form-button-cancel-border-color-hover', '--grp-footer-form-button-cancel-background-color-hover', 'decorative', 'the cancel variant'],

  ['--grp-text-shadow-color', '--grp-module-background-color', 'decorative', 'the general letterpress highlight'],
  ['--grp-pulldown-handler-text-shadow-color', '--grp-module-background-color', 'decorative', 'letterpress on an open pulldown handler'],
  ['--grp-submit-row-shadow-color', '--grp-body-background-color', 'decorative', 'the submit row drop shadow'],
  ['--grp-overlay-shadow-color', '--grp-body-background-color', 'decorative', 'the shadow under a floating overlay'],
  ['--grp-form-field-box-shadow-color', '--grp-form-field-background-color', 'decorative', 'the inset highlight in a field'],
  ['--grp-form-field-box-shadow-focus-color', '--grp-body-background-color', 'decorative', 'the focus glow around a field'],
  ['--grp-doc-code-border-color', '--grp-doc-code-background-color', 'decorative', 'the code-block edge'],

  /* --- the Django bridge ----------------------------------------------- */
  // Nine aliases, so their contrast is whatever the Grappelli tokens behind
  // them contrast to - but the PAIRINGS are Django's, not Grappelli's, and
  // those are the ones autocomplete.css actually draws. Checking them here is
  // the only place a bad alias choice can show up.
  ['--body-fg', '--body-bg', 'text', 'select2 field and result text'],
  ['--body-fg', '--darkened-bg', 'text', 'text on a multi-select chip'],
  ['--body-fg', '--selected-bg', 'text', 'the already-selected result'],
  ['--body-quiet-color', '--body-bg', 'text', 'the select2 placeholder'],
  ['--body-quiet-color', '--darkened-bg', 'text', "the chip's remove cross"],
  ['--primary-fg', '--primary', 'text', 'the highlighted result'],
  ['--border-color', '--body-bg', 'nontext', 'the select2 control outline'],
  ['--border-color', '--darkened-bg', 'nontext', 'the chip outline'],
  ['--error-fg', '--body-bg', 'nontext', 'the outline of a select2 control in error'],
];

/* ── tokens that are not foregrounds ─────────────────────────────────── */
// Every one of these is either a surface (it appears as a `bg` above), a URL,
// or a token no rule consumes. Listing them explicitly is what lets the gate
// prove the pairing table is complete.

const NOT_A_FOREGROUND = new Map([
  // Surfaces and gradient stops.
  ['--grp-body-background-color', 'surface: the page'],
  ['--grp-group-background-color', 'surface: a group card'],
  ['--grp-module-background-color', 'surface: a module'],
  ['--grp-context-navigation-background-color', 'surface: the breadcrumbs bar'],
  ['--grp-pagination-background-color', 'surface: a page number'],
  ['--grp-pagination-background-color-shade', 'surface: its gradient partner'],
  ['--grp-messagelist-background-color', 'surface: an info message'],
  ['--grp-messagelist-success-background-color', 'surface: a success message'],
  ['--grp-messagelist-warning-background-color', 'surface: a warning message'],
  ['--grp-messagelist-error-background-color', 'surface: an error message'],
  ['--grp-errornote-background-color', 'surface: the errornote banner'],
  ['--grp-object-tools-gradient-from', 'surface: an object-tools chip, top stop'],
  ['--grp-object-tools-background-color', 'surface: the same, bottom stop'],
  ['--grp-object-tools-background-color-hover', 'surface: hovered'],
  ['--grp-object-tools-add-gradient-from', 'surface: the add-link chip, top stop'],
  ['--grp-object-tools-add-background-color', 'surface: the same, bottom stop'],
  ['--grp-dark-background-color', 'surface: the header / login chrome'],
  ['--grp-dark-gradient-from', 'surface: its top stop'],
  ['--grp-dark-background-color-hover', 'surface: a hovered actions-bar chip'],
  ['--grp-module-h2-gradient-from', 'surface: an h2 module header, top stop'],
  ['--grp-module-h2-gradient-to', 'surface: its bottom stop'],
  ['--grp-module-h3-gradient-from', 'surface: an h3 module header, top stop'],
  ['--grp-module-h3-gradient-to', 'surface: its bottom stop'],
  ['--grp-module-h4-gradient-from', 'surface: an h4 module header, top stop'],
  ['--grp-module-h4-gradient-to', 'surface: its bottom stop'],
  ['--grp-module-h2-collapse-handler-gradient-from', 'surface: the h2 collapse chip'],
  ['--grp-module-h2-collapse-handler-gradient-to', 'surface: its bottom stop'],
  ['--grp-module-h3-collapse-handler-gradient-from', 'surface: the h3 collapse chip'],
  ['--grp-module-h3-collapse-handler-gradient-to', 'surface: its bottom stop'],
  ['--grp-table-background-color', 'surface: a table header cell'],
  ['--grp-table-background-color-shade', 'surface: its gradient partner'],
  ['--grp-table-row-background-color', 'surface: a data row'],
  ['--grp-table-row-background-color-alt', 'surface: the zebra stripe'],
  ['--grp-table-row-selected-background-color', 'surface: a selected row'],
  ['--grp-predelete-background-color', 'surface: a row marked for deletion'],
  ['--grp-predelete-background-color-shade', 'surface: its gradient partner'],
  ['--grp-form-field-background-color', 'surface: a text input'],
  ['--grp-form-field-background-color-focus', 'surface: the same, focused'],
  ['--grp-form-field-background-color-interactive', 'surface: an autocomplete field'],
  ['--grp-form-button-background-color', 'surface: the submit button fill'],
  ['--grp-form-button-gradient-from', 'surface: its top stop'],
  ['--grp-form-button-background-color-hover', 'surface: hovered'],
  ['--grp-form-button-gradient-from-hover', 'surface: hovered, top stop'],
  ['--grp-footer-form-button-background-color-hover', 'surface: the footer variant'],
  ['--grp-footer-form-button-gradient-from-hover', 'surface: the footer variant, top stop'],
  ['--grp-form-button-delete-background-color', 'surface: the delete button fill'],
  ['--grp-form-button-delete-gradient-from', 'surface: its top stop'],
  ['--grp-form-button-delete-background-color-hover', 'surface: hovered'],
  ['--grp-form-button-delete-gradient-from-hover', 'surface: hovered, top stop'],
  ['--grp-footer-form-button-delete-background-color-hover', 'surface: the footer variant'],
  ['--grp-footer-form-button-delete-gradient-from-hover', 'surface: the footer variant, top stop'],
  ['--grp-form-button-reset-background-color', 'surface: the reset button fill'],
  ['--grp-form-button-reset-gradient-from', 'surface: its top stop'],
  ['--grp-form-button-reset-background-color-hover', 'surface: hovered'],
  ['--grp-form-button-reset-gradient-from-hover', 'surface: hovered, top stop'],
  ['--grp-footer-form-button-reset-background-color-hover', 'surface: the footer variant'],
  ['--grp-footer-form-button-reset-gradient-from-hover', 'surface: the footer variant, top stop'],
  ['--grp-form-button-cancel-background-color', 'surface: the cancel button fill'],
  ['--grp-form-button-cancel-gradient-from', 'surface: its top stop'],
  ['--grp-form-button-cancel-background-color-hover', 'surface: hovered'],
  ['--grp-form-button-cancel-gradient-from-hover', 'surface: hovered, top stop'],
  ['--grp-footer-form-button-cancel-background-color-hover', 'surface: the footer variant'],
  ['--grp-footer-form-button-cancel-gradient-from-hover', 'surface: the footer variant, top stop'],
  ['--grp-selector-background-color', 'surface: the m2m selector panel'],
  ['--grp-button-background-color', 'surface: .button-state-blue'],
  ['--grp-button-background-color-hover', 'surface: hovered'],
  ['--grp-button-state-grey-background-color', 'surface: .button-state-grey'],
  ['--grp-button-state-dark-grey-background-color', 'surface: .button-state-dark-grey'],
  ['--grp-button-state-white-background-color', 'surface: .button-state-white, which sets no colour of its own'],
  ['--grp-ui-widget-header-background-color', 'surface: a widget header'],
  ['--grp-ui-widget-item-background-color', 'surface: a resting widget item'],
  ['--grp-ui-widget-item-active-background-color', 'surface: a highlighted widget item'],
  ['--grp-item-background-color-hover', 'surface: a hovered widget item'],
  ['--grp-sortable-helper-background-color', 'surface: the drag ghost'],
  ['--grp-datepicker-day-active-background-color', 'surface: the selected day, which inherits its type colour'],
  ['--grp-datepicker-day-disabled-background-color', 'surface: a disabled day'],
  ['--grp-disabled-background-color', 'surface: a disabled control'],
  ['--grp-select2-result-selected-background-color', 'surface: a selected select2 result'],
  ['--grp-fixed-footer-item-background-color', 'surface: an item in the fixed footer'],
  ['--grp-doc-code-background-color', 'surface: a code block'],
  ['--grp-mark-background-color', 'surface: <mark>'],

  // Not colours at all.
  ['--grp-spritesheet', 'a URL. Icon contrast is asserted per pixel by tools/theme/recolour-sheet.test.mjs (3:1 against #333, the lightest surface an icon may sit on)'],
  ['--grp-bg-changelist-results', 'a URL. A 60%-alpha texture; measured as a composite in the task-13 report, not as a token'],
  ['--grp-bg-sortable-placeholder', 'a URL, same treatment'],
  ['--grp-bg-form-select', 'a URL. The <select> chevron plate; its dark variant is fitted per pixel to the LIGHT asset\'s own contrast against the field, and recolour-sheet.test.mjs asserts that parity'],

  // Declared, never consumed.
  ['--grp-form-button-font-color', 'no rule reads this token (only its -hover sibling is consumed); kept because removing it would narrow the !default override surface'],

  // Bridge aliases that are only ever surfaces on Django's side.
  ['--body-bg', 'Django bridge: a surface (select2 field and dropdown)'],
  ['--darkened-bg', 'Django bridge: a surface (chip, disabled control, search band)'],
  ['--selected-bg', 'Django bridge: a surface (the already-selected result)'],
  ['--primary', 'Django bridge: a surface (the highlighted result)'],
]);

/* ── read the two token blocks out of the compiled sheet ─────────────── */

function compile() {
  return execFileSync('./node_modules/.bin/sass',
    [SHEET, '--style=compressed', '--no-source-map'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function declarationsIn(block) {
  const map = new Map();
  for (const decl of block.split(';')) {
    const i = decl.indexOf(':');
    if (i > 0 && decl.trim().startsWith('--')) {
      map.set(decl.slice(0, i).trim(), decl.slice(i + 1).trim());
    }
  }
  return map;
}

function blockAfter(css, selectorRe) {
  const m = selectorRe.exec(css);
  if (!m) return null;
  const start = css.indexOf('{', m.index);
  const end = css.indexOf('}', start);
  return css.slice(start + 1, end);
}

const css = compile();

const lightBlock = blockAfter(css, /:root\{/);
if (!lightBlock) { console.error('could not find the :root token block'); process.exit(2); }
const darkBlock = blockAfter(css, /html\[data-theme=(?:"dark"|'dark'|dark)\]\{/);
if (!darkBlock) { console.error('could not find the html[data-theme=dark] token block'); process.exit(2); }

const light = declarationsIn(lightBlock);
// The dark theme is an OVERLAY: a token it does not restate keeps its light
// value, which is the correct semantics for the cascade and the correct thing
// to measure.
const dark = new Map(light);
for (const [k, v] of declarationsIn(darkBlock)) dark.set(k, v);

// Resolve the bridge aliases (`var(--grp-x)`) to the colour behind them.
function resolveAliases(map) {
  const out = new Map(map);
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (const [k, v] of out) {
      const m = /^var\((--[a-z0-9-]+)\)$/.exec(v);
      if (m && out.has(m[1]) && out.get(m[1]) !== v) { out.set(k, out.get(m[1])); changed = true; }
    }
    if (!changed) break;
  }
  return out;
}

const THEMES = [
  ['light', resolveAliases(light)],
  ['dark', resolveAliases(dark)],
];

/* ── completeness: no token may be unclassified ──────────────────────── */

let structural = 0;
const foregrounds = new Set(PAIRS.map(([fg]) => fg));
for (const token of light.keys()) {
  if (foregrounds.has(token) || NOT_A_FOREGROUND.has(token)) continue;
  console.log(`UNCLASSIFIED ${token}: add it to the pairing table as a foreground, ` +
              'or to NOT_A_FOREGROUND with a reason');
  structural += 1;
}
for (const token of [...foregrounds, ...PAIRS.map(([, bg]) => bg)]) {
  if (!light.has(token)) {
    console.log(`UNKNOWN TOKEN ${token} referenced by the pairing table but never declared`);
    structural += 1;
  }
}
for (const token of NOT_A_FOREGROUND.keys()) {
  if (!light.has(token)) {
    console.log(`STALE NOT_A_FOREGROUND entry ${token}: no such token`);
    structural += 1;
  }
}

/* ── measure ─────────────────────────────────────────────────────────── */

const results = new Map();          // theme -> rows

for (const [theme, tokens] of THEMES) {
  const rows = [];
  for (const [fg, bg, kind, note] of PAIRS) {
    const cf = parseColour(tokens.get(fg));
    const cb = parseColour(tokens.get(bg));
    if (!cf || !cb) {
      console.log(`UNMEASURABLE ${theme}: ${fg} (${tokens.get(fg)}) on ${bg} (${tokens.get(bg)})`);
      structural += 1;
      continue;
    }
    rows.push({ fg, bg, kind, note, ratio: contrastRatio(cf, cb) });
  }
  results.set(theme, rows);
}

const floorFor = (kind) => (kind === 'text' ? TEXT_FLOOR : kind === 'nontext' ? NONTEXT_FLOOR : null);
const fmt = (r) => r.toFixed(2).padStart(6);

const lightRows = results.get('light');
const darkRows = results.get('dark');

const lightFailures = lightRows.filter((r) => floorFor(r.kind) && r.ratio < floorFor(r.kind));
const darkFailures = [];
const darkLoud = [];

darkRows.forEach((r, i) => {
  const floor = floorFor(r.kind);
  if (floor) {
    if (r.ratio < floor) darkFailures.push(r);
    return;
  }
  if (r.kind !== 'decorative') return;
  const lightRatio = lightRows[i].ratio;
  const bound = Math.max(DECORATIVE_ABSOLUTE, lightRatio * DECORATIVE_RELATIVE);
  if (r.ratio > bound) darkLoud.push({ ...r, lightRatio, bound });
});

/* ── report ──────────────────────────────────────────────────────────── */

console.log(`pairs: ${PAIRS.length}   tokens: ${light.size}   ` +
            `(text ${PAIRS.filter((p) => p[2] === 'text').length}, ` +
            `nontext ${PAIRS.filter((p) => p[2] === 'nontext').length}, ` +
            `decorative ${PAIRS.filter((p) => p[2] === 'decorative').length}, ` +
            `disabled ${PAIRS.filter((p) => p[2] === 'disabled').length})`);
console.log(`floors: text ${TEXT_FLOOR}:1, non-text ${NONTEXT_FLOOR}:1, ` +
            `decorative <= max(${DECORATIVE_ABSOLUTE}, light x ${DECORATIVE_RELATIVE}), disabled exempt\n`);

if (process.env.VERBOSE) {
  console.log('all pairs (light / dark):');
  darkRows.forEach((r, i) => {
    console.log(`  ${fmt(lightRows[i].ratio)} ${fmt(r.ratio)}  ${r.kind.padEnd(10)} ` +
                `${r.fg} on ${r.bg}  -- ${r.note}`);
  });
  console.log('');
}

if (darkFailures.length) {
  console.log(`DARK FAILURES (${darkFailures.length}) -- these fail the gate:`);
  for (const r of darkFailures) {
    console.log(`  ${fmt(r.ratio)} < ${floorFor(r.kind)}  ${r.fg} on ${r.bg}  -- ${r.note}`);
  }
  console.log('');
}

if (darkLoud.length) {
  console.log(`DARK DECORATIVE PAIRS LOUDER THAN LIGHT (${darkLoud.length}) -- these fail the gate:`);
  for (const r of darkLoud) {
    console.log(`  ${fmt(r.ratio)} > ${r.bound.toFixed(2)} (light is ${r.lightRatio.toFixed(2)})  ` +
                `${r.fg} on ${r.bg}  -- ${r.note}`);
  }
  console.log('');
}

console.log(`PRE-EXISTING LIGHT-THEME FAILURES (${lightFailures.length}) -- recorded, NOT fixed:`);
console.log('  Fixing any of these would change the compiled light CSS and break Gate 1.');
for (const r of lightFailures) {
  const d = darkRows.find((x) => x.fg === r.fg && x.bg === r.bg);
  console.log(`  ${fmt(r.ratio)} < ${floorFor(r.kind)}  (dark: ${fmt(d.ratio)})  ` +
              `${r.fg} on ${r.bg}  -- ${r.note}`);
}
console.log('');

const disabled = darkRows.filter((r) => r.kind === 'disabled');
console.log(`DISABLED-STATE PAIRS (${disabled.length}) -- exempt under WCAG 1.4.3, reported for the record:`);
disabled.forEach((r) => {
  const l = lightRows.find((x) => x.fg === r.fg && x.bg === r.bg);
  console.log(`  light ${fmt(l.ratio)}  dark ${fmt(r.ratio)}  ${r.fg} on ${r.bg}  -- ${r.note}`);
});
console.log('');

if (structural) {
  console.log(`FAIL: ${structural} structural problem(s) with the pairing table`);
}

const failed = structural + darkFailures.length + darkLoud.length;
if (failed) {
  console.log(`FAIL  ${darkFailures.length} dark floor violation(s), ` +
              `${darkLoud.length} loud decorative pair(s), ${structural} structural`);
  process.exit(1);
}
console.log(`OK  every dark pair clears its floor; ${lightFailures.length} pre-existing light failure(s) recorded`);
process.exit(0);
