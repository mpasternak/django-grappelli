/*  --------------------------------------------------------------------------------------------------
    SCENARIOS - shared by sweep.mjs (Gate 3) and shoot.mjs (Gate 4)
    --------------------------------------------------------------------------------------------------
    One entry per rendered state we care about. `setup` drives the page into
    that state; `hovers` lists elements whose :hover appearance is measured
    separately (the resting and hovered object-tools chips are different
    backdrops for the same sprite, and that difference is the whole reason
    Task 13 escalated object-tools to this sweep).

    Book pk 1 exists because seed_demo.py always writes 56 books starting at 1.
    -------------------------------------------------------------------------------------------------- */

export const BASE = process.env.DEMO_BASE || "http://127.0.0.1:8018";
export const CREDS = { username: "demo", password: "demo12345" };

const BOOK = "/admin/showcase/book";

/* Wait until a jQuery-UI overlay is actually painted, not merely in the DOM. */
async function visible(page, selector, timeout = 5000) {
    await page.waitForSelector(selector, { state: "visible", timeout });
}

export const SCENARIOS = [
    {
        id: "login",
        title: "Login",
        path: "/admin/login/",
        auth: false,
        closes: "-",
    },
    {
        id: "dashboard",
        title: "Dashboard / index",
        path: "/admin/",
        closes: "defect 1 (nav + breadcrumbs)",
        hovers: ["#grp-user-tools li a", "#grp-navigation .grp-row a"],
    },
    {
        id: "changelist",
        title: "Changelist (filters, date hierarchy, sortable columns, row actions)",
        path: BOOK + "/",
        closes: "defect 5 (filter styles)",
        hovers: [
            ".grp-changelist-results tbody tr",
            "#grp-content-title .grp-object-tools a",
            ".grp-changelist-actions button",
        ],
    },
    {
        id: "changelist-filter-open",
        title: "Changelist with the filter pulldown open",
        path: BOOK + "/",
        closes: "defect 5 (filter styles)",
        async setup(page) {
            await page.click(".grp-pulldown-handler, #grp-filter-handler, .grp-pulldown-container a");
            await page.waitForSelector(".grp-pulldown-content", { state: "visible", timeout: 5000 });
            await page.waitForTimeout(200);
        },
    },
    {
        id: "changelist-filtered",
        title: "Changelist with filters applied",
        path: BOOK + "/?status__exact=draft&featured__exact=1",
        closes: "defect 5",
    },
    {
        id: "changelist-search",
        title: "Changelist with search",
        path: BOOK + "/?q=contrast",
        closes: "defect 4 (search field icon)",
        async setup(page) {
            await page.focus("#grp-changelist-search-form input[type=text]").catch(() => {});
        },
    },
    {
        id: "changelist-datehierarchy",
        title: "Changelist date hierarchy drilled in",
        path: BOOK + "/?published__year=2024&published__month=3",
        closes: "-",
    },
    {
        id: "changelist-actions-armed",
        title: "Changelist with rows selected (action bar armed)",
        path: BOOK + "/",
        async setup(page) {
            await page.click(".grp-changelist-results tbody tr:nth-child(1) input[type=checkbox]");
            await page.click(".grp-changelist-results tbody tr:nth-child(3) input[type=checkbox]");
            await page.selectOption("select[name=action]", "make_featured").catch(() => {});
        },
    },
    {
        id: "changeform",
        title: "Change form (fieldsets, collapsibles, readonly, inlines, related widgets)",
        path: BOOK + "/1/change/",
        closes: "defect 2 (h2/h3 module titles), defect 3 (related widget)",
        hovers: [
            ".grp-collapse-handler",
            ".related-lookup",
            ".grp-button",
            "input[type=submit].grp-button",
            ".grp-add-handler",
            ".grp-delete-handler",
        ],
    },
    {
        id: "changeform-collapsed-opened",
        title: "Change form with the closed fieldset expanded",
        path: BOOK + "/1/change/",
        async setup(page) {
            const h = page.locator(".grp-collapse.grp-closed > .grp-collapse-handler").first();
            if (await h.count()) {
                await h.click();
                await page.waitForTimeout(300);
            }
        },
    },
    {
        id: "changeform-errors",
        title: "Change form in a validation error state",
        path: BOOK + "/1/change/",
        async setup(page) {
            await page.fill("#id_title", "invalid");
            await page.fill("#id_pages", "");
            await page.fill("#id_published_0", "");
            await page.click("input[name=_continue]");
            await page.waitForSelector(".grp-errors, .errors, ul.errorlist", { timeout: 10000 });
        },
    },
    {
        id: "addform",
        title: "Add form (empty inlines, empty related widgets)",
        path: BOOK + "/add/",
    },
    {
        id: "delete-confirmation",
        title: "Delete confirmation",
        path: BOOK + "/1/delete/",
        closes: "-",
        hovers: ["input[type=submit]", ".grp-cancel-link"],
    },
    {
        id: "related-popup",
        title: "Related-object lookup popup",
        path: "/admin/showcase/publisher/?_to_field=id&_popup=1",
    },
    {
        id: "datepicker",
        title: "jQuery UI datepicker open",
        path: BOOK + "/1/change/",
        async setup(page) {
            // grappelli binds the picker to the calendar trigger button, not to focus
            await page.locator("#id_published_0")
                .locator('xpath=following-sibling::*[contains(@class,"ui-datepicker-trigger")][1]')
                .click();
            await visible(page, "#ui-datepicker-div");
            await page.hover("#ui-datepicker-div td a").catch(() => {});
        },
        jqueryui: true,
    },
    {
        id: "timepicker",
        title: "grappelli timepicker open",
        path: BOOK + "/1/change/",
        async setup(page) {
            await page.locator("#id_published_1")
                .locator('xpath=following-sibling::*[contains(@class,"ui-timepicker-trigger")][1]')
                .click();
            await visible(page, "#ui-timepicker");
            await page.hover("#ui-timepicker li.row").catch(() => {});
        },
        jqueryui: true,
    },
    {
        id: "grp-autocomplete-fk",
        title: "grappelli FK autocomplete menu open",
        path: BOOK + "/1/change/",
        async setup(page) {
            const input = page.locator("#id_publisher-autocomplete");
            await input.click();
            await input.fill("");
            await input.type("Press", { delay: 60 });
            await visible(page, "ul.ui-autocomplete li.ui-menu-item", 8000);
            await page.hover("ul.ui-autocomplete li.ui-menu-item a").catch(() => {});
        },
        jqueryui: true,
    },
    {
        id: "grp-autocomplete-m2m",
        title: "grappelli M2M autocomplete menu open",
        path: BOOK + "/1/change/",
        async setup(page) {
            const input = page.locator("#id_genres-autocomplete");
            await input.click();
            await input.type("a", { delay: 60 });
            await visible(page, "ul.ui-autocomplete li.ui-menu-item", 8000);
        },
        jqueryui: true,
    },
    {
        id: "select2-autocomplete",
        title: "Django select2 autocomplete dropdown open",
        path: BOOK + "/1/change/",
        async setup(page) {
            await page.click(".select2-selection");
            await visible(page, ".select2-dropdown", 8000);
            await page.waitForTimeout(600);
            await page.hover(".select2-results__option").catch(() => {});
        },
    },
    {
        id: "sortable-drag",
        title: "Tabular inline mid-drag (ui-sortable helper + placeholder)",
        path: BOOK + "/1/change/",
        async setup(page) {
            const handle = page.locator(".grp-drag-handler.ui-sortable-handle").first();
            if (!(await handle.count())) return;
            // Centre it: at 1440x900 the first drag handle lands at y~857 and a
            // downward drag would leave the viewport, which jQuery UI ignores.
            await handle.evaluate((el) => el.scrollIntoView({ block: "center" }));
            await page.waitForTimeout(150);
            const box = await handle.boundingBox();
            if (!box) return;
            const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
            await page.mouse.move(cx, cy);
            await page.mouse.down();
            // jQuery UI sortable needs several discrete moves past its distance
            // threshold before it materialises the helper and the placeholder.
            for (let i = 1; i <= 10; i++) {
                await page.mouse.move(cx, cy + i * 12);
                await page.waitForTimeout(30);
            }
            await page.waitForTimeout(400);
            await page.waitForSelector(".ui-sortable-helper", { state: "attached", timeout: 5000 });
        },
        async teardown(page) {
            await page.mouse.up().catch(() => {});
        },
        jqueryui: true,
    },
    {
        id: "author-changelist",
        title: "Author changelist (date hierarchy on a DateField)",
        path: "/admin/showcase/author/",
    },
    {
        id: "genre-add",
        title: "Genre add form (prepopulated slug, minimal chrome)",
        path: "/admin/showcase/genre/add/",
    },
    {
        /*  SYNTHETIC. `table.grp-table.orderable` - the only consumer of
            nav-grabber.gif - appears nowhere in grappelli's templates or
            JavaScript; it is a hook left for third-party code, so no natural
            page can show the texture. Task 12 deferred judging the GIF on dark
            to this sweep, and the only honest way to answer is to put the
            class on a real table and look at it. Marked synthetic so nobody
            mistakes it for a page grappelli actually renders. */
        id: "nav-grabber-synthetic",
        title: "SYNTHETIC: nav-grabber.gif texture forced onto a table",
        path: BOOK + "/",
        async setup(page) {
            await page.evaluate(() => {
                const t = document.querySelector("#grp-changelist table");
                if (t) t.classList.add("grp-table", "orderable");
            });
            await page.waitForTimeout(200);
        },
    },
    {
        id: "toggle-narrow",
        title: "Theme toggle at a narrow viewport",
        path: "/admin/",
        viewport: { width: 700, height: 900 },
        hovers: ["#grp-user-tools .theme-toggle"],
    },
    {
        id: "rtl-dashboard",
        title: "Dashboard under dir=rtl",
        path: "/admin/",
        locale: "he",
        hovers: ["#grp-user-tools .theme-toggle"],
    },
    {
        id: "rtl-changeform",
        title: "Change form under dir=rtl",
        path: BOOK + "/1/change/",
        locale: "he",
    },
];

export const THEMES = ["light", "dark"];
