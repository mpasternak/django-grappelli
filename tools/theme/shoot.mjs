#!/usr/bin/env node
/*  --------------------------------------------------------------------------------------------------
    GATE 4 - SCREENSHOT MATRIX
    --------------------------------------------------------------------------------------------------
    Every scenario in scenarios.mjs, in both themes, plus the three toggle
    states. Demoted from "the gate" to a backstop because Gate 1 proves
    byte-equivalence more strongly - it still catches what Gate 1 cannot model:
    a dropped rule, a changed selector, a layout shift.

    Frozen so it does not flake:
      * pinned Chromium (playwright 1.62.1, chromium r1234), recorded in the manifest
      * fixed viewport 1440x900 and deviceScaleFactor 1
      * reducedMotion=reduce plus a stylesheet that zeroes every animation and
        transition (`loading-small.gif` animates, and jQuery fades run on load)
      * clock frozen at 2026-08-07T12:00:00Z, timezone UTC, locale pinned
      * dynamic regions masked (the CSRF token, any element carrying a
        timestamp) so a re-run diffs to zero

    Usage:  node tools/theme/shoot.mjs [--out DIR] [--base URL]
    -------------------------------------------------------------------------------------------------- */

import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

import { SCENARIOS, THEMES, BASE, CREDS } from "./scenarios.mjs";

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const PW = path.join(REPO, "demo", "node_modules", "playwright");
const { chromium } = require(PW);

const argv = process.argv.slice(2);
const argOf = (flag, dflt) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : dflt;
};
const OUT = argOf("--out", path.join(HERE, "screenshots"));
const ROOT = argOf("--base", BASE);

const VIEWPORT = { width: 1440, height: 900 };
const DPR = 1;
const CLOCK = new Date("2026-08-07T12:00:00Z");

const FREEZE_CSS = `
*, *::before, *::after {
    animation: none !important;
    transition: none !important;
    caret-color: transparent !important;
}
/* the spinner is an animated GIF; CSS cannot stop it, so hide it outright */
#grp-loading, .grp-loading, img[src*="loading"] { visibility: hidden !important; }
`;

/* Regions whose content is not a function of the stylesheet. */
const MASK_SELECTORS = [
    "input[name=csrfmiddlewaretoken]",
    ".grp-timestamp",
];

async function login(context) {
    const page = await context.newPage();
    await page.goto(ROOT + "/admin/login/", { waitUntil: "domcontentloaded" });
    await page.fill("#id_username", CREDS.username);
    await page.fill("#id_password", CREDS.password);
    await Promise.all([
        page.waitForNavigation({ waitUntil: "domcontentloaded" }),
        page.click("input[type=submit]"),
    ]);
    await page.close();
}

async function makeContext(browser, theme, opts = {}) {
    const ctx = await browser.newContext({
        viewport: opts.viewport || VIEWPORT,
        deviceScaleFactor: DPR,
        colorScheme: theme === "dark" ? "dark" : "light",
        reducedMotion: "reduce",
        locale: opts.locale || "en-US",
        extraHTTPHeaders: opts.locale ? { "Accept-Language": opts.locale } : {},
        timezoneId: "UTC",
    });
    if (theme !== "auto") {
        await ctx.addInitScript((t) => {
            try { localStorage.setItem("theme", t); } catch (e) { /* about:blank */ }
        }, theme);
    } else {
        await ctx.addInitScript(() => {
            try { localStorage.removeItem("theme"); } catch (e) { /* about:blank */ }
        });
    }
    return ctx;
}

async function shoot(page, file, masks) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
        path: file,
        fullPage: true,
        mask: masks,
        maskColor: "#ff00ff",
        animations: "disabled",
        caret: "hide",
    });
    const buf = fs.readFileSync(file);
    return { bytes: buf.length, sha256: crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16) };
}

const manifest = [];

const browser = await chromium.launch();
fs.mkdirSync(OUT, { recursive: true });

for (const theme of THEMES) {
    for (const sc of SCENARIOS) {
        const ctx = await makeContext(browser, theme, sc);
        let page;
        const file = path.join(OUT, `${sc.id}--${theme}.png`);
        try {
            if (sc.auth !== false) await login(ctx);
            page = await ctx.newPage();
            await page.clock.install({ time: CLOCK });
            page.on("dialog", (d) => d.dismiss().catch(() => {}));
            await page.goto(ROOT + sc.path, { waitUntil: "networkidle", timeout: 30000 });
            await page.addStyleTag({ content: FREEZE_CSS });
            if (sc.setup) await sc.setup(page);
            await page.waitForTimeout(300);
            const masks = MASK_SELECTORS.map((s) => page.locator(s));
            const info = await shoot(page, file, masks);
            manifest.push({ theme, scenario: sc.id, title: sc.title, closes: sc.closes || "", file: path.basename(file), ...info });
            if (sc.teardown) await sc.teardown(page);
        } catch (e) {
            manifest.push({ theme, scenario: sc.id, file: path.basename(file), error: String(e).split("\n")[0] });
        } finally {
            if (page) await page.close().catch(() => {});
            await ctx.close();
        }
    }
}

/*  --------------------------------------------------------------------------------------------------
    THE THREE TOGGLE STATES
    --------------------------------------------------------------------------------------------------
    Clicking the toggle must cycle auto -> dark -> light -> auto (starting from
    a light OS preference) and the icon must change with it. Cropped to
    #grp-user-tools so the icon is legible at 1x.
    -------------------------------------------------------------------------------------------------- */
{
    const ctx = await makeContext(browser, "auto");
    await login(ctx);
    const page = await ctx.newPage();
    await page.clock.install({ time: CLOCK });
    await page.goto(ROOT + "/admin/", { waitUntil: "networkidle" });
    await page.addStyleTag({ content: FREEZE_CSS });

    const state = async () => page.evaluate(() => ({
        attr: document.documentElement.dataset.theme,
        stored: localStorage.getItem("theme"),
        visibleIcons: [...document.querySelectorAll(".theme-toggle svg")]
            .filter((s) => getComputedStyle(s).display !== "none")
            .map((s) => s.getAttribute("class")),
        bodyBg: getComputedStyle(document.body).backgroundColor,
    }));

    const seq = [];
    for (let i = 0; i < 4; i++) {
        const s = await state();
        const file = path.join(OUT, `toggle-state-${i}-${s.attr}.png`);
        const tools = page.locator("#grp-user-tools");
        await tools.screenshot({ path: file, animations: "disabled" });
        const buf = fs.readFileSync(file);
        seq.push({ step: i, ...s, file: path.basename(file), bytes: buf.length });
        await page.click(".theme-toggle");
        await page.waitForTimeout(200);
    }
    manifest.push({ toggleCycle: seq });
    await page.close();
    await ctx.close();
}

await browser.close();

const pwVersion = require(path.join(PW, "package.json")).version;
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({
    generated: new Date().toISOString(),
    playwright: pwVersion,
    viewport: VIEWPORT,
    deviceScaleFactor: DPR,
    clock: CLOCK.toISOString(),
    base: ROOT,
    note: "Served from demo/ with FRESHLY COMPILED screen.css/rtl.css; grappelli/static/*.css are stale until Task 17.",
    shots: manifest,
}, null, 2));

const failed = manifest.filter((m) => m.error);
console.log(`wrote ${manifest.filter((m) => !m.error && m.file).length} screenshots to ${OUT}`);
if (failed.length) {
    console.error("FAILED:");
    for (const f of failed) console.error(`  ${f.theme}/${f.scenario}: ${f.error}`);
    process.exitCode = 3;
}
