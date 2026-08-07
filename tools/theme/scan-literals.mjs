// tools/theme/scan-literals.mjs - emits a TSV of every colour literal in scope.
//
// Scope = the SCSS that *consumes* the token layer. The skin file itself
// (_grp-default.scss) is excluded because Task 2 already owns every literal in
// it; the spritesheet, mueller grid and tinymce partials are excluded because
// they are vendored/generated and are not part of the theming surface.
//
// Output columns:
//   <file>:<line> \t <literal as written, lowercased> \t <normalised 6-digit>
//                 \t <trimmed source line>
//
// The normalised column exists because the source spells the same colour two
// ways: #ccc/#cccccc, #222/#222222 and #555/#555555 all occur. 270 occurrences
// use 50 distinct spellings but only 47 distinct colours. Verify with:
//   node tools/theme/scan-literals.mjs | wc -l                 # 270
//   node tools/theme/scan-literals.mjs | cut -f3 | sort -u | wc -l   # 47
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

const normalise = (h) =>
  /^#[0-9a-f]{3}$/.test(h) ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h;

for (const f of walk('grappelli/sass')) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      const lit = m[0].toLowerCase();
      console.log([`${f}:${i + 1}`, lit, normalise(lit), line.trim()].join('\t'));
    }
  });
}
