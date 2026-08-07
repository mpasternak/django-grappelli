#!/usr/bin/env node
/*  --------------------------------------------------------------------------------------------------
    GATE 3 - RENDERED CONTRAST SWEEP
    --------------------------------------------------------------------------------------------------
    Everything up to Task 14 was verified by static analysis of the token file.
    This script is the first thing that renders the theme and measures what a
    browser actually paints.

    For every visible element on every scenario in scenarios.mjs, in BOTH
    themes, it measures:

      * text            computed `color` against the composited backdrop
                        (4.5:1, or 3:1 for large text per WCAG 1.4.3)
      * svg fill        same, 3:1 (non-text contrast, WCAG 1.4.11)
      * sprite icons    the ACTUAL PIXELS of the spritesheet, cut out at the
                        element's background-position, alpha-composited over
                        the composited backdrop, 3:1

    The backdrop is not `body`. It is resolved by walking up to the first
    ancestor that paints something opaque, compositing every translucent layer
    on the way, and - critically - treating an element's OWN gradient as the
    backdrop for its OWN sprite. That is exactly the distinction the static
    analysis got wrong: an icon on a module header sits on the header gradient,
    not on the body surface.

    It also records, for every colour-bearing property, which stylesheet the
    winning declaration came from. Any element whose winning `color` /
    `background-color` / `background-image` / `border-color` comes from the
    vendored `jquery-ui.min.css` is light-theme colour leaking into dark, and
    is reported separately as Task 16's worklist.

    Usage:  node tools/theme/sweep.mjs [--out FILE] [--base URL]
    -------------------------------------------------------------------------------------------------- */

import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

import { SCENARIOS, THEMES, BASE, CREDS } from "./scenarios.mjs";

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const { chromium } = require(path.join(REPO, "demo", "node_modules", "playwright"));

const argv = process.argv.slice(2);
const argOf = (flag, dflt) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : dflt;
};
const OUT = argOf("--out", path.join(HERE, "sweep-results.md"));
const ROOT = argOf("--base", BASE);
const ONLY = argOf("--only", null);

const VIEWPORT = { width: 1440, height: 900 };
const DPR = 1;

/* --------------------------------------------------------------------------------------------------
   The in-page collector. Everything below runs inside the browser.
   -------------------------------------------------------------------------------------------------- */

const COLLECTOR = function (opts) {
    const TEXT_FLOOR = 4.5;
    const LARGE_FLOOR = 3.0;
    const NONTEXT_FLOOR = 3.0;

    /* ---- colour maths (WCAG 2.x, verbatim) ---- */
    function chan(c) {
        c = c / 255;
        return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    function lum(rgb) {
        return 0.2126 * chan(rgb[0]) + 0.7152 * chan(rgb[1]) + 0.0722 * chan(rgb[2]);
    }
    function ratio(a, b) {
        const la = lum(a), lb = lum(b);
        const hi = Math.max(la, lb), lo = Math.min(la, lb);
        return (hi + 0.05) / (lo + 0.05);
    }
    function over(fg, bg) {
        const a = fg[3];
        if (a >= 1) return [fg[0], fg[1], fg[2], 1];
        return [
            fg[0] * a + bg[0] * (1 - a),
            fg[1] * a + bg[1] * (1 - a),
            fg[2] * a + bg[2] * (1 - a),
            1,
        ];
    }
    function hex(rgb) {
        const h = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
        return "#" + h(rgb[0]) + h(rgb[1]) + h(rgb[2]);
    }
    function parseColor(s) {
        if (!s) return [0, 0, 0, 0];
        s = s.trim();
        if (s === "transparent") return [0, 0, 0, 0];
        let m = s.match(/^rgba?\(([^)]+)\)$/i);
        if (m) {
            const parts = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
            return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
        }
        m = s.match(/^#([0-9a-f]{3,8})$/i);
        if (m) {
            let h = m[1];
            if (h.length === 3) h = h.split("").map((c) => c + c).join("");
            if (h.length === 6) h += "ff";
            return [
                parseInt(h.slice(0, 2), 16),
                parseInt(h.slice(2, 4), 16),
                parseInt(h.slice(4, 6), 16),
                parseInt(h.slice(6, 8), 16) / 255,
            ];
        }
        return null;
    }

    /* ---- split a computed background-image into top-level layers ---- */
    function splitLayers(v) {
        const out = [];
        let depth = 0, cur = "";
        for (const ch of v) {
            if (ch === "(") depth++;
            if (ch === ")") depth--;
            if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
            cur += ch;
        }
        if (cur.trim()) out.push(cur.trim());
        return out;
    }
    /* Colour stops of a gradient layer, as rgba tuples. */
    function gradientStops(layer) {
        if (!/gradient\(/i.test(layer)) return [];
        const inner = layer.slice(layer.indexOf("(") + 1, layer.lastIndexOf(")"));
        const parts = splitLayers(inner);
        const stops = [];
        for (const p of parts) {
            const m = p.match(/(rgba?\([^)]*\)|#[0-9a-f]{3,8}|\b[a-z]+\b)/i);
            if (!m) continue;
            const c = parseColor(m[1]);
            if (c && c[3] > 0) stops.push(c);
        }
        return stops;
    }

    /* ---- the backdrop resolver ----
       Returns a list of candidate opaque backdrop colours for `el`: one per
       gradient stop of the nearest painting ancestor, composited down through
       every translucent layer above it. Includes `el`'s own background, which
       is what makes an icon sit on its own module-header gradient. */
    /*  The bottom of every stack is the UA canvas, not white by assumption.
        The CSS system colour `Canvas` resolves to whatever the browser will
        actually paint under the page, honouring `color-scheme`. Measured, so
        that a theme which sets `color-scheme: dark` is scored against the dark
        canvas rather than against a white one that never appears. */
    const CANVAS = (() => {
        const probe = document.createElement("div");
        probe.style.cssText = "background-color:Canvas;position:absolute;left:-9999px";
        document.body.appendChild(probe);
        const c = parseColor(getComputedStyle(probe).backgroundColor) || [255, 255, 255, 1];
        probe.remove();
        return [c[0], c[1], c[2], 1];
    })();

    const bdCache = new WeakMap();
    function backdrops(el) {
        if (!el || el === document.documentElement.parentNode) return [CANVAS];
        if (bdCache.has(el)) return bdCache.get(el);
        const cs = getComputedStyle(el);
        const opacity = parseFloat(cs.opacity);
        const bc = parseColor(cs.backgroundColor) || [0, 0, 0, 0];
        const stops = [];
        for (const layer of splitLayers(cs.backgroundImage || "none")) {
            for (const s of gradientStops(layer)) stops.push(s);
        }
        let self = [];
        if (stops.length && bc[3] > 0) self = stops.map((s) => over(s, bc));
        else if (stops.length) self = stops.slice();
        else if (bc[3] > 0) self = [bc];

        if (isNaN(opacity) === false && opacity < 1) {
            self = self.map((c) => [c[0], c[1], c[2], c[3] * opacity]);
        }
        let result;
        if (!self.length) {
            result = backdrops(el.parentElement);
        } else if (self.every((c) => c[3] >= 0.999)) {
            result = self.slice(0, 6);
        } else {
            const parent = backdrops(el.parentElement);
            const out = [];
            for (const l of self) for (const p of parent) out.push(over(l, p));
            result = out.slice(0, 6);
        }
        bdCache.set(el, result);
        return result;
    }

    /* Composite the element's opacity chain onto a foreground colour. */
    function chainOpacity(el) {
        let o = 1, n = el;
        while (n && n.nodeType === 1) {
            const v = parseFloat(getComputedStyle(n).opacity);
            if (!isNaN(v)) o *= v;
            n = n.parentElement;
        }
        return o;
    }

    /* ---- cascade origin: which stylesheet won this property ---- */
    const SHEETS = [];
    for (const sheet of document.styleSheets) {
        let rules;
        try { rules = sheet.cssRules; } catch (e) { continue; }
        SHEETS.push({ href: sheet.href || "(inline)", rules });
    }
    function specificity(sel) {
        let a = 0, b = 0, c = 0;
        const s = sel.replace(/\[[^\]]*\]/g, (m) => { b++; return ""; })
            .replace(/::[a-z-]+/gi, () => { c++; return ""; })
            .replace(/:not\(/gi, "(");
        a += (s.match(/#[\w-]+/g) || []).length;
        b += (s.match(/\.[\w-]+/g) || []).length;
        b += (s.match(/:[a-z-]+/gi) || []).length;
        c += (s.match(/(^|[\s>+~(])[a-z][\w-]*/gi) || []).length;
        return a * 10000 + b * 100 + c;
    }
    function walkRules(rules, fn) {
        for (const r of rules) {
            if (r.type === 1) fn(r);
            else if (r.cssRules) walkRules(r.cssRules, fn);
        }
    }
    /*  A rule written as a shorthand whose value contains var() is a
        "pending-substitution value": CSSOM cannot expand it, so
        getPropertyValue("background-color") returns "" for
        `background: var(--x)`. Every themed grappelli rule is exactly that
        shape, so ignoring shorthands would credit the vendored jQuery UI
        sheet with declarations grappelli actually overrides. */
    const SHORTHANDS = {
        "background-color": ["background"],
        "background-image": ["background"],
        "border-color": ["border", "border-color"],
        "border-top-color": ["border", "border-top", "border-color"],
        "color": [],
        "fill": [],
    };
    function declOf(rule, prop) {
        const direct = rule.style.getPropertyValue(prop);
        if (direct) return { value: direct, via: prop };
        for (const sh of SHORTHANDS[prop] || []) {
            const v = rule.style.getPropertyValue(sh);
            if (v) return { value: v, via: sh };
        }
        return null;
    }
    function originOf(el, prop) {
        let best = null;
        for (let si = 0; si < SHEETS.length; si++) {
            const sheet = SHEETS[si];
            walkRules(sheet.rules, (r) => {
                const decl = declOf(r, prop);
                if (!decl) return;
                const val = decl.value;
                let matches = false;
                for (const sel of r.selectorText.split(",")) {
                    try { if (el.matches(sel.trim())) { matches = true; break; } } catch (e) { /* :hover etc */ }
                }
                if (!matches) return;
                const important = r.style.getPropertyPriority(decl.via) === "important" ? 1 : 0;
                const spec = specificity(r.selectorText);
                const key = [important, spec, si];
                if (!best || key[0] > best.key[0] ||
                    (key[0] === best.key[0] && (key[1] > best.key[1] ||
                        (key[1] === best.key[1] && key[2] >= best.key[2])))) {
                    best = { key, href: sheet.href, selector: r.selectorText, value: val, via: decl.via };
                }
            });
        }
        if (!best) return null;
        return {
            sheet: (best.href || "(inline)").split("/").pop(),
            selector: best.selector, value: best.value, via: best.via,
        };
    }

    /* ---- sprite pixel reading ---- */
    const sheetData = {};
    function loadSheet(url) {
        if (sheetData[url] !== undefined) return sheetData[url];
        try {
            const img = window.__sweepImages && window.__sweepImages[url];
            if (!img) { sheetData[url] = null; return null; }
            const cv = document.createElement("canvas");
            cv.width = img.naturalWidth; cv.height = img.naturalHeight;
            const ctx = cv.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(img, 0, 0);
            sheetData[url] = { w: cv.width, h: cv.height, data: ctx.getImageData(0, 0, cv.width, cv.height).data };
        } catch (e) {
            sheetData[url] = null;
        }
        return sheetData[url];
    }
    function resolvePos(v, elSize, imgSize) {
        if (v.endsWith("%")) return (parseFloat(v) / 100) * (elSize - imgSize);
        return parseFloat(v);
    }
    /* Best contrast any pixel of the sprite region achieves against `bd`,
       plus the colour of the pixel that achieves it and how much of the box
       is inked. An icon is legible when its strongest pixels clear 3:1. */
    function spriteMeasure(el, cs, url, bd) {
        const sheet = loadSheet(url);
        if (!sheet) return null;
        const rect = el.getBoundingClientRect();
        const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
        const pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
        const bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0;
        const bt = parseFloat(cs.borderTopWidth) || 0, bbw = parseFloat(cs.borderBottomWidth) || 0;
        const boxW = Math.max(0, rect.width - bl - br);
        const boxH = Math.max(0, rect.height - bt - bbw);
        if (boxW < 1 || boxH < 1) return null;
        const px = resolvePos((cs.backgroundPositionX || "0px").split(",")[0].trim(), boxW, sheet.w);
        const py = resolvePos((cs.backgroundPositionY || "0px").split(",")[0].trim(), boxH, sheet.h);
        const sx = Math.round(-px), sy = Math.round(-py);
        let bestR = 0, bestC = null, inked = 0, total = 0;
        let sumR = 0, sumG = 0, sumB = 0, sumA = 0;
        for (let y = 0; y < Math.ceil(boxH); y++) {
            const iy = sy + y;
            if (iy < 0 || iy >= sheet.h) continue;
            for (let x = 0; x < Math.ceil(boxW); x++) {
                const ix = sx + x;
                if (ix < 0 || ix >= sheet.w) continue;
                const o = (iy * sheet.w + ix) * 4;
                const a = sheet.data[o + 3] / 255;
                total++;
                if (a <= 0.05) continue;
                inked++;
                const c = over([sheet.data[o], sheet.data[o + 1], sheet.data[o + 2], a], bd);
                sumR += c[0] * a; sumG += c[1] * a; sumB += c[2] * a; sumA += a;
                const r = ratio(c, bd);
                if (r > bestR) { bestR = r; bestC = c; }
            }
        }
        if (!inked) return null;
        return {
            best: bestR,
            bestColor: bestC,
            mean: sumA ? [sumR / sumA, sumG / sumA, sumB / sumA, 1] : null,
            inked, total,
        };
    }

    /* ---- element enumeration ---- */
    function shortSel(el) {
        const bits = [];
        let n = el, depth = 0;
        while (n && n.nodeType === 1 && depth < 3) {
            let s = n.tagName.toLowerCase();
            if (n.id) { s += "#" + n.id; bits.unshift(s); break; }
            const cls = (n.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 3);
            if (cls.length) s += "." + cls.join(".");
            bits.unshift(s);
            n = n.parentElement; depth++;
        }
        return bits.join(" > ");
    }
    function hasOwnText(el) {
        for (const n of el.childNodes) {
            if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim().length) return true;
        }
        return false;
    }
    function visible(el, cs, rect) {
        if (rect.width < 1 || rect.height < 1) return false;
        if (cs.visibility === "hidden" || cs.display === "none") return false;
        if (parseFloat(cs.opacity) === 0) return false;
        if (cs.clip === "rect(0px, 0px, 0px, 0px)") return false;
        if (rect.bottom < -2000 || rect.top > document.documentElement.scrollHeight + 2000) return false;
        return true;
    }

    const root = opts.scope ? document.querySelector(opts.scope) : document.body;
    if (!root) return { records: [], leaks: [] };
    const all = [root, ...root.querySelectorAll("*")];
    const records = [];
    const leaks = [];
    const seen = new Set();

    for (const el of all) {
        const tag = el.tagName.toLowerCase();
        if (tag === "script" || tag === "style" || tag === "link" || tag === "head") continue;
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (!visible(el, cs, rect)) continue;
        const bds = backdrops(el);
        const chainOp = chainOpacity(el);
        const sel = shortSel(el);
        const isUI = /(^|\s)(ui-|select2)/.test(el.getAttribute("class") || "");

        /* --- text --- */
        if (hasOwnText(el)) {
            const fs = parseFloat(cs.fontSize);
            const fw = parseInt(cs.fontWeight, 10) || 400;
            const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
            const floor = large ? LARGE_FLOOR : TEXT_FLOOR;
            let fg = parseColor(cs.color) || [0, 0, 0, 1];
            fg = [fg[0], fg[1], fg[2], fg[3] * chainOp];
            let worst = Infinity, worstBd = null;
            for (const bd of bds) {
                const r = ratio(over(fg, bd), bd);
                if (r < worst) { worst = r; worstBd = bd; }
            }
            const key = "T|" + sel + "|" + hex(fg) + "|" + hex(worstBd);
            if (!seen.has(key)) {
                seen.add(key);
                records.push({
                    kind: "text", sel, floor,
                    fg: hex(over(fg, worstBd)), bg: hex(worstBd),
                    ratio: worst, fontSize: fs, fontWeight: fw, large,
                    sample: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40),
                    ui: isUI,
                    origin: worst < floor ? originOf(el, "color") : null,
                    bgOrigin: worst < floor ? originOf(el, "background-color") : null,
                });
            }
        }

        /* --- svg fill (the theme toggle icons) ---
           A <svg> holding nothing but <symbol>/<defs> paints no pixels, so it
           has no foreground to measure. It still occupies layout, which the
           structural probe reports separately. */
        const defsOnly = tag === "svg" &&
            [...el.children].every((c) => /^(symbol|defs|title|desc)$/i.test(c.tagName));
        if (!defsOnly && (tag === "svg" || tag === "path" || tag === "use")) {
            const f = parseColor(cs.fill);
            if (f && f[3] > 0) {
                const fg = [f[0], f[1], f[2], f[3] * chainOp];
                let worst = Infinity, worstBd = null;
                for (const bd of bds) {
                    const r = ratio(over(fg, bd), bd);
                    if (r < worst) { worst = r; worstBd = bd; }
                }
                const key = "S|" + sel + "|" + hex(fg) + "|" + hex(worstBd);
                if (!seen.has(key)) {
                    seen.add(key);
                    records.push({
                        kind: "svg", sel, floor: NONTEXT_FLOOR,
                        fg: hex(over(fg, worstBd)), bg: hex(worstBd), ratio: worst,
                        ui: isUI, origin: worst < NONTEXT_FLOOR ? originOf(el, "fill") : null,
                    });
                }
            }
        }

        /* --- sprite icons --- */
        const bgi = cs.backgroundImage || "none";
        if (bgi !== "none") {
            for (const layer of splitLayers(bgi)) {
                const m = layer.match(/url\(["']?([^"')]+)["']?\)/);
                if (!m) continue;
                const url = m[1];
                if (!/\.(png|gif|jpe?g|svg)(\?|$)/i.test(url)) continue;
                let worst = null;
                for (const bd of bds) {
                    const meas = spriteMeasure(el, cs, url, bd);
                    if (!meas) continue;
                    if (!worst || meas.best < worst.m.best) worst = { m: meas, bd };
                }
                if (!worst) continue;
                /* A tiled background is a texture, not an icon. WCAG 1.4.11
                   does not apply to it and forcing 3:1 would draw a loud grid
                   over the changelist; Task 13 held these to light parity
                   instead. Recorded with no floor and judged separately. */
                const tiled = !/no-repeat/.test((cs.backgroundRepeat || "").split(",")[0]);
                const key = "I|" + sel + "|" + url.split("/").pop() + "|" + hex(worst.bd);
                if (seen.has(key)) continue;
                seen.add(key);
                records.push({
                    kind: tiled ? "texture" : "icon", floor: tiled ? 0 : NONTEXT_FLOOR, sel,
                    image: url.split("/").pop(),
                    fg: hex(worst.m.bestColor), meanFg: worst.m.mean ? hex(worst.m.mean) : null,
                    bg: hex(worst.bd), ratio: worst.m.best,
                    inked: worst.m.inked, box: Math.round(rect.width) + "x" + Math.round(rect.height),
                    ui: isUI,
                    origin: worst.m.best < NONTEXT_FLOOR ? originOf(el, "background-image") : null,
                    bgOrigin: worst.m.best < NONTEXT_FLOOR ? originOf(el, "background-color") : null,
                });
            }
        }

        /*  --- jQuery UI leakage ---
            Two conditions, both required. The cascade winner must come from
            the vendored sheet, AND the value the browser actually computed
            must be the vendored value - an empirical confirmation, so a
            mistake in the specificity arithmetic above cannot invent a leak
            that Task 16 would then chase. */
        if (isUI) {
            for (const prop of ["color", "background-color", "background-image", "border-top-color", "border-left-color"]) {
                const o = originOf(el, prop);
                if (!o) continue;
                if (!/jquery-ui/i.test(o.sheet)) continue;
                const computed = cs.getPropertyValue(prop);
                if (prop === "background-image") {
                    if (/^(none|initial)$/.test(o.value.trim()) || /^(none|initial)$/.test(computed.trim())) continue;
                } else {
                    const want = parseColor((o.value.match(/(rgba?\([^)]*\)|#[0-9a-f]{3,8})/i) || [])[1] || "");
                    const got = parseColor(computed);
                    if (!want || !got) continue;
                    // the declared colour must be what actually got painted
                    if (hex(want) !== hex(got) || Math.abs(want[3] - got[3]) > 0.01) continue;
                    // a colour on a zero-width border paints nothing
                    if (/border/.test(prop)) {
                        const w = prop === "border-top-color" ? cs.borderTopWidth : cs.borderLeftWidth;
                        if (parseFloat(w || "0") === 0 || cs.borderTopStyle === "none") continue;
                    }
                }
                const key = "L|" + o.selector + "|" + prop;
                if (seen.has(key)) continue;
                seen.add(key);
                leaks.push({
                    sel, prop, selector: o.selector, value: o.value.trim(),
                    sheet: o.sheet, computed, bg: hex(bds[0]),
                });
            }
        }
    }
    return { records, leaks };
};

/*  --------------------------------------------------------------------------------------------------
    STRUCTURAL PROBE
    --------------------------------------------------------------------------------------------------
    Contrast arithmetic cannot see a control that is not painted at all, an
    asset that stayed on its light variant, or a box that overflows. This runs
    on every page in both themes and reports things that are simply wrong.
    -------------------------------------------------------------------------------------------------- */

const STRUCTURAL = function () {
    const out = [];
    const theme = document.documentElement.dataset.theme || "(unset)";

    /* 1. the theme toggle must paint exactly one icon */
    const btn = document.querySelector(".theme-toggle");
    if (btn) {
        const icons = [...btn.querySelectorAll("svg")];
        const shown = icons.filter((s) => getComputedStyle(s).display !== "none");
        if (shown.length !== 1) {
            out.push({
                id: "toggle-icon-count",
                severity: "critical",
                detail: `theme toggle paints ${shown.length} icons (expected exactly 1) with data-theme="${theme}"; ` +
                    `visible: [${shown.map((s) => s.getAttribute("class")).join(", ") || "none"}]`,
            });
        }
        const r = btn.getBoundingClientRect();
        const ul = btn.closest("ul");
        if (ul) {
            const ur = ul.getBoundingClientRect();
            if (r.right > ur.right + 1 || r.left < ur.left - 1 || r.bottom > ur.bottom + 1) {
                out.push({
                    id: "toggle-overflows-user-tools",
                    severity: "important",
                    detail: `toggle box ${JSON.stringify(r.toJSON())} escapes #grp-user-tools ${JSON.stringify(ur.toJSON())}`,
                });
            }
        }
    } else if (!/login/.test(location.pathname)) {
        out.push({ id: "toggle-missing", severity: "important", detail: "no .theme-toggle on this page" });
    }

    /* 2. a <svg> of nothing but <symbol> must not take up layout */
    for (const s of document.querySelectorAll("svg")) {
        const defsOnly = [...s.children].every((c) => /^(symbol|defs|title|desc)$/i.test(c.tagName));
        if (!defsOnly || !s.children.length) continue;
        const cs = getComputedStyle(s);
        const r = s.getBoundingClientRect();
        if (cs.display !== "none" && (r.width > 0 || r.height > 0)) {
            out.push({
                id: "defs-svg-in-layout",
                severity: "important",
                detail: `svg.${s.getAttribute("class") || "(no class)"} holds only <symbol> but is display:${cs.display}, ` +
                    `occupying ${Math.round(r.width)}x${Math.round(r.height)}px at y=${Math.round(r.top + scrollY)}`,
            });
        }
    }

    /* 3. the page canvas must be painted by the theme, not by the UA default */
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
    const clear = (v) => /^rgba\(0, 0, 0, 0\)$|^transparent$/.test(v);
    if (clear(bodyBg) && clear(htmlBg)) {
        out.push({
            id: "unpainted-canvas",
            severity: theme === "dark" ? "critical" : "minor",
            detail: `neither <html> nor <body> paints a background (body=${bodyBg}, html=${htmlBg}); ` +
                "the page falls back to the user agent's white canvas, and every transparent " +
                "element composites over white",
        });
    }

    /* 4. horizontal overflow */
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1) {
        out.push({
            id: "horizontal-overflow",
            severity: "important",
            detail: `document scrollWidth ${de.scrollWidth} > clientWidth ${de.clientWidth}`,
        });
    }

    /* 5. assets: every image URL the page actually paints */
    const assets = new Set();
    for (const el of document.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        // A background declared on a display:none element is never fetched and
        // never painted. jQuery UI's own ui-icons_*.png sits on exactly such
        // spans (grappelli hides them and draws its own arrows), and counting
        // it would report a light asset shipping into dark that nobody sees.
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        const bgi = cs.backgroundImage;
        if (bgi && bgi !== "none") {
            for (const m of bgi.matchAll(/url\(["']?([^"')]+)["']?\)/g)) assets.add(m[1].split("/").pop());
        }
    }
    for (const img of document.querySelectorAll("img")) {
        const cs = getComputedStyle(img);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        if (img.currentSrc) assets.add(img.currentSrc.split("/").pop());
    }
    return { findings: out, assets: [...assets] };
};

/* --------------------------------------------------------------------------------------------------
   Driver
   -------------------------------------------------------------------------------------------------- */

const FREEZE_CSS = `
*, *::before, *::after {
    animation-duration: 0s !important;
    animation-delay: 0s !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0s !important;
    transition-delay: 0s !important;
    caret-color: transparent !important;
}
`;

async function preloadSprites(page) {
    // Decode every background-image the page references so the collector can
    // read its pixels synchronously from a canvas.
    await page.evaluate(async () => {
        const urls = new Set();
        for (const el of document.querySelectorAll("*")) {
            const bgi = getComputedStyle(el).backgroundImage;
            if (!bgi || bgi === "none") continue;
            for (const m of bgi.matchAll(/url\(["']?([^"')]+)["']?\)/g)) urls.add(m[1]);
        }
        window.__sweepImages = window.__sweepImages || {};
        await Promise.all([...urls].map((u) => new Promise((res) => {
            if (window.__sweepImages[u]) return res();
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => { window.__sweepImages[u] = img; res(); };
            img.onerror = () => res();
            img.src = u;
        })));
    });
}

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
    await ctx.addInitScript((t) => {
        try { localStorage.setItem("theme", t); } catch (e) { /* about:blank */ }
    }, theme);
    return ctx;
}

async function run() {
    const browser = await chromium.launch();
    const all = [];
    const leaksAll = [];
    const scenarioLog = [];
    const structural = [];
    const assetsByTheme = { light: new Set(), dark: new Set() };

    for (const theme of THEMES) {
        for (const sc of SCENARIOS) {
            if (ONLY && sc.id !== ONLY) continue;
            const ctx = await makeContext(browser, theme, sc);
            let page;
            try {
                if (sc.auth !== false) await login(ctx);
                page = await ctx.newPage();
                page.on("dialog", (d) => d.dismiss().catch(() => {}));
                await page.addStyleTag; // noop, style injected after load
                await page.goto(ROOT + sc.path, { waitUntil: "networkidle", timeout: 30000 });
                await page.addStyleTag({ content: FREEZE_CSS });
                if (sc.setup) await sc.setup(page);
                await page.waitForTimeout(250);
                await preloadSprites(page);

                const themeAttr = await page.evaluate(() => document.documentElement.dataset.theme);
                const dark = await page.evaluate(() =>
                    getComputedStyle(document.body).backgroundColor);
                scenarioLog.push({ theme, id: sc.id, themeAttr, bodyBg: dark, ok: true });

                const st = await page.evaluate(STRUCTURAL);
                for (const f of st.findings) structural.push({ ...f, theme, scenario: sc.id });
                for (const a of st.assets) assetsByTheme[theme].add(a);

                const { records, leaks } = await page.evaluate(COLLECTOR, {});
                for (const r of records) all.push({ ...r, theme, scenario: sc.id, state: "rest" });
                for (const l of leaks) leaksAll.push({ ...l, theme, scenario: sc.id });

                for (const hv of sc.hovers || []) {
                    const loc = page.locator(hv).first();
                    if (!(await loc.count())) continue;
                    try {
                        await loc.hover({ timeout: 3000 });
                        await page.waitForTimeout(150);
                        await preloadSprites(page);
                        const res = await page.evaluate(COLLECTOR, { scope: null });
                        // keep only records whose selector path mentions the hovered element
                        const hovered = await loc.evaluate((el) => {
                            const bits = [];
                            let n = el, d = 0;
                            while (n && n.nodeType === 1 && d < 3) {
                                let s = n.tagName.toLowerCase();
                                if (n.id) { s += "#" + n.id; bits.unshift(s); break; }
                                const cls = (n.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 3);
                                if (cls.length) s += "." + cls.join(".");
                                bits.unshift(s); n = n.parentElement; d++;
                            }
                            return bits.join(" > ");
                        });
                        for (const r of res.records) {
                            if (!r.sel.includes(hovered.split(" > ").pop())) continue;
                            all.push({ ...r, theme, scenario: sc.id, state: "hover:" + hv });
                        }
                    } catch (e) { /* element moved or covered */ }
                }
                if (sc.teardown) await sc.teardown(page);
            } catch (e) {
                scenarioLog.push({ theme, id: sc.id, ok: false, error: String(e).split("\n")[0] });
            } finally {
                if (page) await page.close().catch(() => {});
                await ctx.close();
            }
        }
    }
    await browser.close();
    return {
        all, leaksAll, scenarioLog, structural,
        assets: { light: [...assetsByTheme.light].sort(), dark: [...assetsByTheme.dark].sort() },
    };
}

/* --------------------------------------------------------------------------------------------------
   Reporting
   -------------------------------------------------------------------------------------------------- */

function key(r) {
    return [r.kind, r.sel, r.fg, r.bg, r.state, r.image || ""].join("|");
}

function report({ all, leaksAll, scenarioLog, structural, assets }) {
    const fails = all.filter((r) => r.ratio < r.floor - 1e-9);

    // A dark failure is "pre-existing in light" when the same selector + kind
    // also fails in light. The token layer reproduces light byte for byte, so
    // a light failure predates this branch by construction.
    const lightFailSel = new Set(
        fails.filter((r) => r.theme === "light").map((r) => r.kind + "|" + r.sel + "|" + (r.image || ""))
    );

    const dedup = new Map();
    for (const f of fails) {
        const k = f.theme + "|" + key(f);
        const prev = dedup.get(k);
        if (!prev || f.ratio < prev.ratio) dedup.set(k, { ...f, scenarios: new Set([f.scenario]) });
        else prev.scenarios.add(f.scenario);
    }
    const rows = [...dedup.values()].map((f) => ({
        ...f,
        preexisting: f.theme === "dark" && lightFailSel.has(f.kind + "|" + f.sel + "|" + (f.image || "")),
    }));
    rows.sort((a, b) => a.ratio - b.ratio);

    const darkNew = rows.filter((r) => r.theme === "dark" && !r.preexisting);
    const darkInherited = rows.filter((r) => r.theme === "dark" && r.preexisting);
    const lightRows = rows.filter((r) => r.theme === "light");

    const L = [];
    const now = new Date().toISOString().slice(0, 10);
    L.push("# Gate 3 - rendered contrast sweep");
    L.push("");
    L.push(`Generated ${now} by \`tools/theme/sweep.mjs\` against the \`demo/\` project`);
    L.push(`served from ${ROOT}, using **freshly compiled** \`screen.css\`/\`rtl.css\``);
    L.push("(the committed `grappelli/static/grappelli/stylesheets/*.css` are stale until Task 17).");
    L.push("");
    L.push("Method: WCAG 2.x relative luminance. Each channel linearised with");
    L.push("`c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4`, weighted `0.2126R + 0.7152G + 0.0722B`,");
    L.push("ratio `(Ll + 0.05) / (Ld + 0.05)`. Floors: **4.5:1** text (3:1 for large text),");
    L.push("**3:1** non-text. The backdrop is the first opaque ancestor background, composited");
    L.push("through every translucent layer, **including the element's own gradient** - which is");
    L.push("how an icon on a module header is measured against the header, not against `body`.");
    L.push("Sprite icons are measured from the **actual PNG pixels** cut at the element's");
    L.push("`background-position` and alpha-composited over that backdrop; the reported ratio is");
    L.push("the best any pixel of the icon achieves, i.e. how visible the icon is at its strongest.");
    L.push("");
    L.push("## Headline");
    L.push("");
    L.push("| | measurements | failures |");
    L.push("|---|---|---|");
    for (const t of THEMES) {
        const m = all.filter((r) => r.theme === t).length;
        const f = rows.filter((r) => r.theme === t).length;
        L.push(`| ${t} | ${m} | ${f} |`);
    }
    L.push("");
    L.push(`- **dark failures introduced by this branch: ${darkNew.length}**`);
    L.push(`- dark failures that also fail in light (inherited): ${darkInherited.length}`);
    L.push(`- pre-existing light failures (recorded, NOT fixed): ${lightRows.length}`);
    L.push(`- jQuery UI declarations winning the cascade from the vendored sheet: ${leaksAll.length ? new Set(leaksAll.map((l) => l.selector + "|" + l.prop)).size : 0}`);
    const structKinds = new Set(structural.map((s) => s.id));
    L.push(`- structural defects (things contrast arithmetic cannot see): ${structKinds.size} distinct`);
    L.push("");

    /* ---- structural defects first: they outrank every ratio ---- */
    L.push("## 0. Structural defects - things no contrast check could have found");
    L.push("");
    if (!structural.length) L.push("_none_");
    else {
        const grouped = new Map();
        for (const s of structural) {
            const k = s.id + "|" + s.severity + "|" + s.detail.replace(/\d+(\.\d+)?/g, "N");
            if (!grouped.has(k)) grouped.set(k, { ...s, themes: new Set(), scenarios: new Set() });
            grouped.get(k).themes.add(s.theme);
            grouped.get(k).scenarios.add(s.scenario);
        }
        const order = { critical: 0, important: 1, minor: 2 };
        const list = [...grouped.values()].sort((a, b) => order[a.severity] - order[b.severity]);
        L.push("| severity | id | detail | themes | scenarios |");
        L.push("|---|---|---|---|---|");
        for (const s of list) {
            const scn = [...s.scenarios];
            L.push(`| **${s.severity}** | \`${s.id}\` | ${s.detail} | ${[...s.themes].join(", ")} | ${scn.length > 6 ? scn.length + " pages" : scn.join(", ")} |`);
        }
    }
    L.push("");

    const table = (list) => {
        if (!list.length) return ["_none_", ""];
        const out = [];
        out.push("| ratio | floor | kind | element | fg | bg | where |");
        out.push("|---|---|---|---|---|---|---|");
        for (const r of list) {
            const where = [...r.scenarios].join(", ") + (r.state !== "rest" ? ` (${r.state})` : "");
            const el = "`" + r.sel + "`" + (r.image ? " + `" + r.image + "`" : "") +
                (r.sample ? ' "' + r.sample.replace(/\|/g, "/") + '"' : "");
            out.push(`| **${r.ratio.toFixed(2)}** | ${r.floor} | ${r.kind} | ${el} | \`${r.fg}\` | \`${r.bg}\` | ${where} |`);
        }
        out.push("");
        return out;
    };

    L.push("## 1. Dark-theme failures introduced by this branch (blocking)");
    L.push("");
    L.push(...table(darkNew));
    L.push("## 2. Dark-theme failures whose light counterpart also fails (inherited)");
    L.push("");
    L.push("These are real, but the same element fails in the light theme too, so they");
    L.push("predate the branch. Listed because a dark failure can never be excused by");
    L.push("pointing at light - the ratio still has to be judged on its own.");
    L.push("");
    L.push(...table(darkInherited));
    L.push("## 3. Pre-existing light-theme failures (recorded, not fixed)");
    L.push("");
    L.push("The token layer reproduces the light theme byte for byte (Gate 1), so every");
    L.push("row here exists on `master` today.");
    L.push("");
    L.push(...table(lightRows));

    L.push("## 4. jQuery UI leakage - Task 16's worklist");
    L.push("");
    L.push("`base.html:11` loads the vendored, minified `jquery-ui.min.css` **before**");
    L.push("`screen.css`. Every row below is a declaration whose winning source in the");
    L.push("cascade is that vendored sheet, i.e. a colour `_jquery-ui.scss` never overrode.");
    L.push("They are light-theme colours and they render identically in dark.");
    L.push("");
    const leakKey = (l) => l.selector + "|" + l.prop;
    const leakMap = new Map();
    for (const l of leaksAll) {
        const k = leakKey(l);
        if (!leakMap.has(k)) leakMap.set(k, { ...l, scenarios: new Set(), themes: new Set() });
        leakMap.get(k).scenarios.add(l.scenario);
        leakMap.get(k).themes.add(l.theme);
    }
    if (!leakMap.size) L.push("_none observed_");
    else {
        L.push("| property | winning selector (jquery-ui.min.css) | value | seen on | in |");
        L.push("|---|---|---|---|---|");
        for (const l of [...leakMap.values()].sort((a, b) => a.selector.localeCompare(b.selector))) {
            L.push(`| \`${l.prop}\` | \`${l.selector}\` | \`${l.value}\` | \`${l.sel}\` | ${[...l.scenarios].join(", ")} |`);
        }
    }
    L.push("");

    L.push("## 5. Scenario coverage");
    L.push("");
    L.push("| theme | scenario | data-theme | body background | status |");
    L.push("|---|---|---|---|---|");
    for (const s of scenarioLog) {
        L.push(`| ${s.theme} | ${s.id} | ${s.themeAttr || "-"} | ${s.bodyBg || "-"} | ${s.ok ? "ok" : "**FAILED: " + s.error + "**"} |`);
    }
    L.push("");

    L.push("## 6. Sprite backdrops actually observed");
    L.push("");
    L.push("Every distinct (sprite element, backdrop) pair the renderer produced, dark theme.");
    L.push("This is the list Task 13 could not derive from the token file: it says which");
    L.push("surfaces genuinely carry an icon.");
    L.push("");
    const icons = all.filter((r) => r.kind === "icon" && r.theme === "dark");
    const iconMap = new Map();
    for (const r of icons) {
        const k = r.sel + "|" + r.bg + "|" + r.state;
        if (!iconMap.has(k) || iconMap.get(k).ratio > r.ratio) iconMap.set(k, r);
    }
    L.push("| element | sprite | backdrop | best icon pixel | ratio | state |");
    L.push("|---|---|---|---|---|---|");
    for (const r of [...iconMap.values()].sort((a, b) => a.ratio - b.ratio)) {
        L.push(`| \`${r.sel}\` | ${r.image} | \`${r.bg}\` | \`${r.fg}\` | ${r.ratio.toFixed(2)} | ${r.state} |`);
    }
    L.push("");

    L.push("## 6b. Tiled textures - held to light parity, not to a 3:1 floor");
    L.push("");
    L.push("A repeating background is decorative: WCAG 1.4.11 exempts it, and forcing 3:1");
    L.push("would print a loud grid over every changelist. Task 13's rule is a **ceiling**");
    L.push("instead - `dark <= max(2.0, light x 1.5)` - so the dark texture is no louder");
    L.push("than the light one it replaces.");
    L.push("");
    const tex = all.filter((r) => r.kind === "texture");
    const texKey = (r) => r.sel;
    const texMap = new Map();
    for (const r of tex) {
        if (!texMap.has(texKey(r))) texMap.set(texKey(r), {});
        texMap.get(texKey(r))[r.theme] = r;
    }
    L.push("| element | light image | light ratio | dark image | dark ratio | ceiling | verdict |");
    L.push("|---|---|---|---|---|---|---|");
    for (const [sel, pair] of texMap) {
        const l = pair.light, d = pair.dark;
        const ceil = l ? Math.max(2.0, l.ratio * 1.5) : 2.0;
        const ok = !d || d.ratio <= ceil;
        L.push(`| \`${sel}\` | ${l ? l.image : "-"} | ${l ? l.ratio.toFixed(2) : "-"} | ${d ? d.image : "-"} | ${d ? d.ratio.toFixed(2) : "-"} | ${ceil.toFixed(2)} | ${ok ? "ok" : "**TOO LOUD**"} |`);
    }
    L.push("");

    L.push("## 7. Assets actually painted, per theme");
    L.push("");
    L.push("Every image URL the renderer requested. An asset present in the dark column");
    L.push("that has no `-dark` in its name is a light asset shipping into the dark theme.");
    L.push("");
    const onlyLight = assets.light.filter((a) => !assets.dark.includes(a));
    const onlyDark = assets.dark.filter((a) => !assets.light.includes(a));
    const both = assets.dark.filter((a) => assets.light.includes(a));
    L.push("| swapped for dark (light -> dark) |");
    L.push("|---|");
    for (const a of onlyLight) L.push(`| \`${a}\` -> \`${onlyDark.find((d) => d.replace("-dark", "") === a) || "?"}\` |`);
    L.push("");
    L.push("| painted **unchanged** in both themes |");
    L.push("|---|");
    for (const a of both) L.push(`| \`${a}\` |`);
    L.push("");

    L.push("## 8. How to read this");
    L.push("");
    L.push("- **Section 0 outranks every ratio.** A control that paints nothing has no");
    L.push("  contrast to measure; arithmetic cannot see it, and neither could any of the");
    L.push("  static gates. Fix section 0 first.");
    L.push("- **Section 1 is the only blocking list.** Section 2 is real but inherited, and");
    L.push("  section 3 exists on `master` today - Gate 1 proves the light theme is");
    L.push("  byte-identical, so a light failure predates this branch by construction.");
    L.push("  Neither excuses a dark failure; both are recorded so that nobody tries.");
    L.push("- **Icon ratios are the best pixel, not the average.** An icon whose strongest");
    L.push("  pixel misses 3:1 has no legible part at all. An icon that clears it may still");
    L.push("  have soft edges - that is what antialiasing is.");
    L.push("- **A backdrop here can be a gradient stop.** Where an element paints a");
    L.push("  gradient, every stop is a candidate backdrop and the worst one is reported,");
    L.push("  because the icon spans the whole gradient.");
    L.push("- **Section 4 is empirically confirmed, not inferred.** A row appears only when");
    L.push("  the cascade winner is the vendored sheet *and* the browser's computed value");
    L.push("  equals that sheet's declared value. Rules where grappelli wins through a");
    L.push("  `background: var(...)` shorthand are excluded - CSSOM cannot expand a");
    L.push("  pending-substitution shorthand, and counting those produced a long list of");
    L.push("  leaks that do not exist.");
    L.push("");

    return L.join("\n");
}

const results = await run();
if (process.env.SWEEP_DUMP) {
    fs.writeFileSync(process.env.SWEEP_DUMP, JSON.stringify(results, (k, v) =>
        v instanceof Set ? [...v] : v, 1));
}
const md = report(results);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, md);

/* Deduped exactly as the report does, so the console line and the artifact
   never disagree: one row per (theme, kind, element, colours, state). */
const uniq = new Map();
for (const r of results.all.filter((x) => x.ratio < x.floor - 1e-9)) {
    const k = [r.theme, r.kind, r.sel, r.fg, r.bg, r.state, r.image || ""].join("|");
    if (!uniq.has(k) || uniq.get(k).ratio > r.ratio) uniq.set(k, r);
}
const fails = [...uniq.values()];
const darkFails = fails.filter((r) => r.theme === "dark").length;
const lightFails = fails.filter((r) => r.theme === "light").length;
console.log(`measurements: ${results.all.length}`);
console.log(`distinct failures - dark: ${darkFails}   light (pre-existing): ${lightFails}`);
console.log(`jquery-ui leaked declarations: ${new Set(results.leaksAll.map((l) => l.selector + "|" + l.prop)).size}`);
console.log(`wrote ${OUT}`);
const broken = results.scenarioLog.filter((s) => !s.ok);
if (broken.length) {
    console.error("SCENARIOS THAT DID NOT RENDER:");
    for (const b of broken) console.error(`  ${b.theme}/${b.id}: ${b.error}`);
    process.exitCode = 3;
}
