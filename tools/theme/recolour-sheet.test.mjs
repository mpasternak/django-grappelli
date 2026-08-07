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
  compositeOver,
  fitCompositedContrast,
  recolourTexturePixel,
  recolourIconColour,
  recolourPlatePixel,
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

// ---- Step 0: a near-white pixel is ALREADY a light-on-dark glyph -------
//
// grappelli draws object-tools-add-link and object-tools-viewsite-link solid
// white, because the object-tools chip they sit on is dark in BOTH themes.
// Flipping white gives black, and step 2 can only drag black back up to the
// grey that grazes the floor: 12.63:1 in, 3.03:1 out on a module header and
// 1.12:1 on the hovered teal chip. Step 0 is what stops that round trip.

console.log("\n--- step 0 (near-white pixels are left alone) ---");
{
  const { isLightOnDarkGlyph, recolourIconColour, PRESERVE_LIGHTNESS } = await import(
    "./recolour-sheet.mjs"
  );

  const WHITE = hexToRgb("#ffffff");
  const HOVERED_CHIP = hexToRgb("#277d9a");
  const RESTING_CHIP = hexToRgb("#3d3d3d");

  // The load-bearing assertion: steps 1+2 alone make white WORSE.
  const withoutStep0 = ensureContrastFloor(flipLightness(WHITE), HEADER_BG, CONTRAST_FLOOR);
  assert(
    contrastRatio(withoutStep0, HEADER_BG) < contrastRatio(WHITE, HEADER_BG),
    `steps 1+2 alone take white from ${contrastRatio(WHITE, HEADER_BG).toFixed(2)}:1 down to ` +
      `${contrastRatio(withoutStep0, HEADER_BG).toFixed(2)}:1 on #333 (${rgbToHex(withoutStep0)}) - ` +
      `the loss step 0 exists to prevent`
  );
  assert(
    contrastRatio(withoutStep0, HOVERED_CHIP) < CONTRAST_FLOOR,
    `and to ${contrastRatio(withoutStep0, HOVERED_CHIP).toFixed(2)}:1 on the hovered #277d9a chip, below the floor`
  );

  const out = recolourIconColour(WHITE, HEADER_BG, CONTRAST_FLOOR);
  assert(rgbToHex(out) === "#ffffff", `white is passed through untouched (got ${rgbToHex(out)})`);
  assert(
    contrastRatio(out, RESTING_CHIP) >= CONTRAST_FLOOR &&
      contrastRatio(out, HOVERED_CHIP) >= CONTRAST_FLOOR,
    `preserved white clears 3:1 on both object-tools chips ` +
      `(resting #3d3d3d ${contrastRatio(out, RESTING_CHIP).toFixed(2)}:1, ` +
      `hovered #277d9a ${contrastRatio(out, HOVERED_CHIP).toFixed(2)}:1)`
  );
  assert(
    PRESERVE_LIGHTNESS > 0.5 && PRESERVE_LIGHTNESS < 1,
    `the threshold is a near-white one, not a "lighter than mid grey" one (got ${PRESERVE_LIGHTNESS})`
  );

  // Step 0 is a narrow exception, not a new default: every ordinary
  // dark-on-light glyph colour must still go through the flip.
  for (const row of ROWS) {
    const rgb = hexToRgb(row.source);
    assert(
      !isLightOnDarkGlyph(rgb),
      `${row.name} (${row.source}) is not near-white, so it still flips`
    );
    assert(
      rgbToHex(recolourIconColour(rgb, HEADER_BG, CONTRAST_FLOOR)) !== row.source,
      `${row.name}: the full transform still changes it`
    );
  }

  // And the two icons the rendered sweep caught, read back out of the
  // shipped dark sheet at their real spritesheet coordinates.
  const OBJECT_TOOLS = [
    { name: "object-tools-add-link", x: 0, y: 17933, w: 24, h: 24 },
    { name: "object-tools-viewsite-link", x: 0, y: 18157, w: 24, h: 24 },
  ];
  const sheet = "grappelli/static/grappelli/images/spritesheet-dark-1694777276.png";
  if (!fs.existsSync(sheet)) {
    console.log(`skip: ${sheet} has not been generated yet`);
  } else {
    const png = PNG.sync.read(fs.readFileSync(sheet));
    for (const s of OBJECT_TOOLS) {
      let worst = Infinity;
      let opaque = 0;
      for (let y = s.y; y < s.y + s.h; y += 1) {
        for (let x = s.x; x < s.x + s.w; x += 1) {
          const i = (png.width * y + x) * 4;
          if (png.data[i + 3] === 0) continue;
          opaque += 1;
          const ratio = contrastRatio(
            { r: png.data[i], g: png.data[i + 1], b: png.data[i + 2] },
            HOVERED_CHIP
          );
          if (ratio < worst) worst = ratio;
        }
      }
      assert(opaque > 0, `${s.name}: found ${opaque} opaque pixel(s) in the dark sheet`);
      assert(
        worst >= CONTRAST_FLOOR,
        `${s.name}: every pixel clears 3:1 on the hovered #277d9a chip (worst ${worst.toFixed(2)}:1)`
      );
    }
  }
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


// ---- the TEXTURE transform (a separate entry point, a separate criterion) --
//
// The icon transform's 3:1 floor is the wrong criterion for a semi-transparent
// texture: changelist-results.png is one white colour at 60% alpha, and
// judging that pixel as if it were an opaque glyph over-corrects it to roughly
// twice the light theme's visibility. The texture path instead fits the
// COMPOSITED pixel to light-theme parity. These assertions pin both halves:
// that the icon path still over-corrects (so the split is necessary), and that
// the texture path lands on parity.

console.log("\n--- texture mode (composited light-theme parity) ---");

const TEXTURE_SRC = { r: 255, g: 255, b: 255 };   // changelist-results.png
const TEXTURE_ALPHA = 153;                        // 60%
const LIGHT_BG = hexToRgb("#eeeeee");
const DARK_MODULE = hexToRgb("#2b2b2b");

const lightComposite = compositeOver(TEXTURE_SRC, TEXTURE_ALPHA, LIGHT_BG);
const lightRatio = contrastRatio(lightComposite, LIGHT_BG);
assert(
  approx(lightRatio, 1.092, 0.005),
  `the light original composites to ${rgbToHex(lightComposite)} = ${lightRatio.toFixed(3)}:1 over #eee - the parity target`
);

// What the ICON transform would do to the same pixel.
const asIcon = ensureContrastFloor(flipLightness(TEXTURE_SRC), DEFAULT_BG, CONTRAST_FLOOR);
const asIconRatio = contrastRatio(compositeOver(asIcon, TEXTURE_ALPHA, DARK_MODULE), DARK_MODULE);
assert(
  asIconRatio > 1.9 * lightRatio,
  `the icon transform over-corrects it to ${asIconRatio.toFixed(3)}:1 over #2b2b2b, ` +
    `${(asIconRatio / lightRatio).toFixed(2)}x the light original - which is why the texture path exists`
);

// What the TEXTURE transform does.
const asTexture = recolourTexturePixel(
  TEXTURE_SRC.r, TEXTURE_SRC.g, TEXTURE_SRC.b, TEXTURE_ALPHA,
  { bg: DARK_MODULE, target: 1.092 }
);
const asTextureRatio = contrastRatio(
  compositeOver(asTexture, TEXTURE_ALPHA, DARK_MODULE), DARK_MODULE
);
assert(
  approx(asTextureRatio, lightRatio, 0.02),
  `the texture transform lands at ${asTextureRatio.toFixed(3)}:1 over #2b2b2b, parity with the light original's ${lightRatio.toFixed(3)}:1`
);
assert(
  asTexture.a === TEXTURE_ALPHA,
  "the texture transform preserves alpha"
);
assert(
  recolourTexturePixel(1, 2, 3, 0, { bg: DARK_MODULE }).r === 1,
  "a fully transparent pixel is left untouched by the texture transform"
);

// The shipped asset itself.
{
  const file = "grappelli/static/grappelli/images/backgrounds/changelist-results-dark.png";
  if (!fs.existsSync(file)) {
    assert(false, `${file}: missing`);
  } else {
    const png = PNG.sync.read(fs.readFileSync(file));
    const { data } = png;
    let worst = 0;
    let checked = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;
      const ratio = contrastRatio(
        compositeOver({ r: data[i], g: data[i + 1], b: data[i + 2] }, a, DARK_MODULE),
        DARK_MODULE
      );
      if (ratio > worst) worst = ratio;
      checked += 1;
    }
    assert(checked > 0, `${file}: has at least one non-transparent pixel (found ${checked})`);
    assert(
      worst <= lightRatio + 0.05,
      `${file}: its loudest composited pixel is ${worst.toFixed(3)}:1 over #2b2b2b, no louder than the light original's ${lightRatio.toFixed(3)}:1`
    );
  }
}


// ---- the PLATE transform (a third entry point, a third criterion) --------
//
// form-select.png is an opaque WHITE plate with a chevron knocked out of it,
// painted at the trailing edge of every <select>. Against the white field it
// sits on it is invisible; only the chevron is ever seen. The icon transform
// gets this exactly wrong - its step 0 reads a white pixel as a deliberate
// light-on-dark glyph and passes it straight through, so on a dark field the
// plate survives at full white. These assertions pin the failure mode as well
// as the fix, so nobody can "simplify" this asset back onto the icon path.

console.log("\n--- plate mode (per-pixel light-theme contrast parity) ---");

const PLATE_LIGHT_FIELD = hexToRgb("#fdfdfd"); // $grp-form-field-background-color
const PLATE_DARK_FIELD = hexToRgb("#212121");  // $grp-dark-ramp-sunken
const PLATE_WHITE = { r: 255, g: 255, b: 255 };
const PLATE_CHEVRON = hexToRgb("#797979");

// The failure mode: the icon transform leaves the plate at full white.
const plateAsIcon = recolourIconColour(PLATE_WHITE);
assert(
  rgbToHex(plateAsIcon) === "#ffffff" &&
    contrastRatio(plateAsIcon, PLATE_DARK_FIELD) > 15,
  `the icon transform leaves the white plate at ${rgbToHex(plateAsIcon)} = ` +
    `${contrastRatio(plateAsIcon, PLATE_DARK_FIELD).toFixed(2)}:1 on the dark field - ` +
    "a bright square on every select, which is why the plate path exists"
);

// The fix: each pixel reproduces the contrast it had against the LIGHT field.
for (const [label, src] of [["plate", PLATE_WHITE], ["chevron", PLATE_CHEVRON]]) {
  const lightRatioHere = contrastRatio(src, PLATE_LIGHT_FIELD);
  const out = recolourPlatePixel(src.r, src.g, src.b, 255, {
    lightBg: PLATE_LIGHT_FIELD,
    darkBg: PLATE_DARK_FIELD,
  });
  const darkRatioHere = contrastRatio(out, PLATE_DARK_FIELD);
  assert(
    approx(darkRatioHere, lightRatioHere, 0.05),
    `the ${label} reads ${darkRatioHere.toFixed(2)}:1 on the dark field, parity with ` +
      `its ${lightRatioHere.toFixed(2)}:1 on the light one (${rgbToHex(src)} -> ${rgbToHex(out)})`
  );
}

assert(
  recolourPlatePixel(1, 2, 3, 0, { darkBg: PLATE_DARK_FIELD }).r === 1,
  "a fully transparent pixel is left untouched by the plate transform"
);

// The shipped asset itself: every pixel within a hair of its light ratio,
// measured against the real light and dark fields.
{
  const light = "grappelli/static/grappelli/images/icons/form-select.png";
  const dark = "grappelli/static/grappelli/images/icons/form-select-dark.png";
  if (!fs.existsSync(light) || !fs.existsSync(dark)) {
    assert(false, `${dark}: missing (or its light original)`);
  } else {
    const lp = PNG.sync.read(fs.readFileSync(light));
    const dp = PNG.sync.read(fs.readFileSync(dark));
    assert(
      lp.width === dp.width && lp.height === dp.height,
      `${dark}: same geometry as the light original (${dp.width}x${dp.height})`
    );

    let worstErr = 0;
    let brightest = 0;
    let checked = 0;
    for (let i = 0; i < lp.data.length; i += 4) {
      const a = lp.data[i + 3];
      if (a === 0) continue;
      const lightHere = contrastRatio(
        compositeOver(
          { r: lp.data[i], g: lp.data[i + 1], b: lp.data[i + 2] },
          a,
          PLATE_LIGHT_FIELD
        ),
        PLATE_LIGHT_FIELD
      );
      const darkHere = contrastRatio(
        compositeOver(
          { r: dp.data[i], g: dp.data[i + 1], b: dp.data[i + 2] },
          dp.data[i + 3],
          PLATE_DARK_FIELD
        ),
        PLATE_DARK_FIELD
      );
      worstErr = Math.max(worstErr, Math.abs(darkHere - lightHere));
      brightest = Math.max(brightest, darkHere);
      checked += 1;
    }

    assert(checked > 0, `${dark}: has at least one non-transparent pixel (found ${checked})`);
    assert(
      worstErr <= 0.05,
      `${dark}: all ${checked} non-transparent pixels are within ${worstErr.toFixed(3)}:1 of ` +
        "the contrast their light counterparts have against the light field"
    );
    assert(
      brightest < 6,
      `${dark}: its loudest pixel is ${brightest.toFixed(2)}:1 on the dark field - ` +
        "the chevron, not a plate (the un-recoloured original would read 16:1 here)"
    );
  }
}

console.log(`\n${failures === 0 ? "ALL PASSED" : `${failures} FAILURE(S)`}`);
process.exit(failures === 0 ? 0 : 1);
