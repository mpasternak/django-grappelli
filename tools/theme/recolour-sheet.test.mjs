// tools/theme/recolour-sheet.test.mjs
//
// Verifies the two-step dark spritesheet transform (build/recolour-sheet.mjs,
// re-exported by ./recolour-sheet.mjs) against the measured evidence table
// from the task brief.
//
// The whole point of this test is the red row: it MUST fail the 3:1 floor
// on #333 after step 1 alone, and MUST pass after step 2. If it passes
// after step 1, step 2 is not running and this test is worthless.

import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import {
  hexToRgb,
  rgbToHex,
  flipLightness,
  ensureContrastFloor,
  contrastRatio,
  DEFAULT_BG,
  CONTRAST_FLOOR,
} from "./recolour-sheet.mjs";

const BODY_BG = hexToRgb("#2b2b2b");
const HEADER_BG = hexToRgb("#333333");

let failures = 0;

function assert(cond, message) {
  if (!cond) {
    failures += 1;
    console.error(`FAIL: ${message}`);
  } else {
    console.log(`ok: ${message}`);
  }
}

function approx(a, b, eps = 0.02) {
  return Math.abs(a - b) <= eps;
}

// ---- Table rows: after step 1 only -------------------------------------

const ROWS = [
  { name: "grey", source: "#4a4a4a", flipped: "#b5b5b5", vsBody: 6.91, vsHeader: 6.16 },
  { name: "green", source: "#4f9e2f", flipped: "#81d061", vsBody: 7.5, vsHeader: 6.7 },
  { name: "teal", source: "#309bbf", flipped: "#40abcf", vsBody: 5.36, vsHeader: 4.78 },
  { name: "red", source: "#bf3030", flipped: "#cf4040", vsBody: 3.01, vsHeader: 2.68 },
];

console.log("--- step 1 (flip HSL lightness) ---");
for (const row of ROWS) {
  const src = hexToRgb(row.source);
  const step1 = flipLightness(src);
  const hex = rgbToHex(step1);

  assert(
    hex === row.flipped,
    `${row.name}: ${row.source} flips to ${row.flipped} (got ${hex})`
  );

  const bodyRatio = contrastRatio(step1, BODY_BG);
  const headerRatio = contrastRatio(step1, HEADER_BG);
  assert(
    approx(bodyRatio, row.vsBody),
    `${row.name}: step 1 contrast vs #2b2b2b ~= ${row.vsBody}:1 (got ${bodyRatio.toFixed(2)})`
  );
  assert(
    approx(headerRatio, row.vsHeader),
    `${row.name}: step 1 contrast vs #333 ~= ${row.vsHeader}:1 (got ${headerRatio.toFixed(2)})`
  );
}

// The load-bearing assertion: red fails the 3:1 floor on #333 after step 1.
{
  const step1Red = flipLightness(hexToRgb("#bf3030"));
  const ratio = contrastRatio(step1Red, HEADER_BG);
  assert(
    ratio < CONTRAST_FLOOR,
    `red: step 1 alone FAILS 3:1 on #333 (got ${ratio.toFixed(2)}:1) - proves step 2 is necessary`
  );
}

// ---- Step 2: raise lightness until the floor is cleared on #333 --------

console.log("\n--- step 2 (raise lightness to clear 3:1 on #333) ---");
for (const row of ROWS) {
  const src = hexToRgb(row.source);
  const step1 = flipLightness(src);
  const step2 = ensureContrastFloor(step1, HEADER_BG, CONTRAST_FLOOR);
  const ratio = contrastRatio(step2, HEADER_BG);

  assert(
    ratio >= CONTRAST_FLOOR,
    `${row.name}: step 2 output clears 3:1 on #333 (got ${ratio.toFixed(2)}:1)`
  );
}

// The load-bearing assertion: red PASSES the 3:1 floor on #333 after step 2.
{
  const step1Red = flipLightness(hexToRgb("#bf3030"));
  const step2Red = ensureContrastFloor(step1Red, HEADER_BG, CONTRAST_FLOOR);
  const ratio = contrastRatio(step2Red, HEADER_BG);
  assert(
    ratio >= CONTRAST_FLOOR,
    `red: step 2 output (${rgbToHex(step2Red)}) PASSES 3:1 on #333 (got ${ratio.toFixed(2)}:1)`
  );
  assert(
    !(step2Red.r === step1Red.r && step2Red.g === step1Red.g && step2Red.b === step1Red.b),
    `red: step 2 actually changed the colour (step1=${rgbToHex(step1Red)}, step2=${rgbToHex(step2Red)})`
  );
}

// A colour that already clears the floor after step 1 (grey) should be left
// untouched by step 2 - no needless lift.
{
  const step1Grey = flipLightness(hexToRgb("#4a4a4a"));
  const step2Grey = ensureContrastFloor(step1Grey, HEADER_BG, CONTRAST_FLOOR);
  assert(
    step1Grey.r === step2Grey.r && step1Grey.g === step2Grey.g && step1Grey.b === step2Grey.b,
    `grey: already clears 3:1 after step 1, so step 2 is a no-op (step1=${rgbToHex(step1Grey)}, step2=${rgbToHex(step2Grey)})`
  );
}

// Alpha handling: fully transparent input must be passed through untouched.
{
  const { recolourPixel } = await import("./recolour-sheet.mjs");
  const out = recolourPixel(0xbf, 0x30, 0x30, 0, { bg: HEADER_BG });
  assert(
    out.r === 0xbf && out.g === 0x30 && out.b === 0x30 && out.a === 0,
    "fully transparent pixel (a=0) is left completely untouched"
  );

  const outOpaque = recolourPixel(0xbf, 0x30, 0x30, 255, { bg: HEADER_BG });
  assert(outOpaque.a === 255, "alpha is preserved on an opaque pixel");
  assert(
    contrastRatio(outOpaque, HEADER_BG) >= CONTRAST_FLOOR,
    "fully opaque red pixel clears 3:1 on #333 after the full transform"
  );
}

// ---- Whole-sheet check: every non-transparent pixel of the generated ---
// dark spritesheet clears 3:1 on #333. This is the property the task cares
// about in the end, checked against the real deliverable rather than only
// a handful of table colours.

console.log("\n--- whole-sheet check (generated dark spritesheet) ---");
{
  const imagesDir = path.join(
    path.dirname(new URL(import.meta.url).pathname),
    "..",
    "..",
    "grappelli",
    "static",
    "grappelli",
    "images"
  );
  const candidates = fs.existsSync(imagesDir)
    ? fs.readdirSync(imagesDir).filter((f) => /^spritesheet-dark-\d+\.png$/.test(f))
    : [];

  if (candidates.length === 0) {
    console.log("skip: no spritesheet-dark-*.png found yet in grappelli/static/grappelli/images");
  } else {
    for (const file of candidates) {
      const full = path.join(imagesDir, file);
      const png = PNG.sync.read(fs.readFileSync(full));
      const { data } = png;
      let checked = 0;
      let worst = Infinity;

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) continue;
        const rgb = { r: data[i], g: data[i + 1], b: data[i + 2] };
        const ratio = contrastRatio(rgb, DEFAULT_BG);
        if (ratio < worst) worst = ratio;
        checked += 1;
      }

      assert(
        checked > 0,
        `${file}: has at least one non-transparent pixel (found ${checked})`
      );
      assert(
        worst >= CONTRAST_FLOOR - 1e-9,
        `${file}: every one of ${checked} non-transparent pixels clears 3:1 on #333 (worst ratio ${worst.toFixed(3)}:1)`
      );
    }
  }
}

console.log(`\n${failures === 0 ? "ALL PASSED" : `${failures} FAILURE(S)`}`);
process.exit(failures === 0 ? 0 : 1);
