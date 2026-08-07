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
