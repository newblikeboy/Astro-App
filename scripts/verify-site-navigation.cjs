const fs = require("node:fs");
const assert = require("node:assert/strict");
const { chromium } = require("../web/node_modules/playwright");
const AxeBuilder = require("../web/node_modules/@axe-core/playwright").default;

/** openGroup opens a real navigation disclosure using the keyboard on desktop and the visible toggle on mobile. */
async function openGroup(page, id) {
  const toggle = page.locator(".site-menu-toggle");
  if (await toggle.isVisible() && await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
  const trigger = page.locator(`[data-nav-group="${id}"]>.site-nav-trigger`);
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await page.locator(`#site-nav-${id}:visible`).waitFor();
  assert.equal(await trigger.getAttribute("aria-expanded"), "true");
}

/** verify checks bilingual responsive menus, disclosure dismissal, public-page parity and dedicated tool-page navigation without writes. */
async function verify() {
  const origin = process.env.NAV_QA_URL || "http://127.0.0.1:5173";
  const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  fs.mkdirSync("tmp/navigation-qa", { recursive: true });
  const errors = [];
  let views = 0;
  try {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    await context.addInitScript(() => { localStorage.setItem("m4y-language", "en"); localStorage.setItem("m4y-analytics", "no"); });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/api/**", route => route.request().method() === "GET" ? route.fallback() : route.abort());
    await page.goto(origin);
    await page.locator(".site-header-grouped").waitFor();
    for (const language of ["hi", "en"]) {
      await page.locator(".language-selector select").selectOption(language);
      for (const width of [320, 390, 768, 1024, 1180, 1280, 1440]) {
        await page.setViewportSize({ width, height: 950 });
        for (const id of ["kundli", "panchang", "planets", "bhakti", "gemstones"]) {
          await openGroup(page, id);
          assert.equal(await page.locator(".site-nav-dropdown:visible").count(), 1);
          const panel = await page.locator(`#site-nav-${id}`).boundingBox();
          assert.ok(panel.x >= 0 && panel.x + panel.width <= width + 1, `${language}/${width}/${id} menu clipped`);
          const rows = await page.locator(`#site-nav-${id} a`).evaluateAll(links => links.map(link => ({ href: link.getAttribute("href"), height: link.getBoundingClientRect().height, text: link.textContent })));
          assert.ok(rows.length && rows.every(row => row.height >= 43 && row.text.trim() && row.href.startsWith("/")), "inaccessible destination");
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false, `${language}/${width} overflow`);
          if (language === "hi" && [390, 1440].includes(width) && ["planets", "bhakti"].includes(id)) {
            await page.mouse.move(1, 1);
            await page.screenshot({ path: `tmp/navigation-qa/${id}-${width}.png` });
            const scan = await new AxeBuilder({ page }).include(".site-header-grouped").analyze();
            assert.deepEqual(scan.violations.filter(item => item.impact === "serious" || item.impact === "critical"), []);
          }
          await page.keyboard.press("Escape");
          assert.equal(await page.locator(`[data-nav-group="${id}"]>button`).getAttribute("aria-expanded"), "false");
          assert.equal(await page.locator(width <= 1180 ? ".site-menu-toggle" : `[data-nav-group="${id}"]>button`).evaluate(node => node === document.activeElement), true);
        }
        if (width <= 1180) {
          await page.keyboard.press("Escape");
          assert.equal(await page.locator(".site-menu-toggle").getAttribute("aria-expanded"), "false");
          assert.equal(await page.locator(".site-menu-toggle").evaluate(node => node === document.activeElement), true);
        }
        await openGroup(page, "planets");
        if (width <= 1180) await page.locator(".site-nav-backdrop").click({ position: { x: 12, y: 100 } });
        else await page.locator(".site-header .nav-wrap>.brand").click();
        assert.equal(await page.locator(".site-nav-dropdown:visible").count(), 0, "outside click did not dismiss menu");
        assert.equal(await page.locator('a[href^="/admin"]').count(), 0);
        views++;
      }
    }
    await page.setViewportSize({ width: 320, height: 594 });
    await page.locator(".site-menu-toggle").click();
    await page.getByRole("dialog").waitFor();
    const drawerBounds=await page.getByRole("dialog").boundingBox();
    assert.equal(Math.round(drawerBounds.x+drawerBounds.width),320,"sidebar must open from the right");
    assert.equal(Math.round((await page.locator(".site-nav-backdrop").boundingBox()).height),594,"backdrop does not cover the viewport");
    assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden");
    assert.equal(await page.locator("main").evaluate(node => node.inert), true);
    const focusable = page.locator('.site-drawer-open a:visible,.site-drawer-open button:visible');
    await focusable.last().focus(); await page.keyboard.press("Tab");
    assert.equal(await focusable.first().evaluate(node => node === document.activeElement), true, "drawer focus escaped forward");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await focusable.last().evaluate(node => node === document.activeElement), true, "drawer focus escaped backward");
    await page.screenshot({ path: "tmp/navigation-qa/mobile-sidebar-320.png" });
    await page.locator(".site-drawer-close").click();
    assert.equal(await page.locator("main").evaluate(node => node.inert), false);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), "hidden");
    assert.equal(await page.locator(".site-menu-toggle").evaluate(node => node === document.activeElement), true);
    await page.setViewportSize({ width: 1440, height: 950 });
    await page.locator(".language-selector select").selectOption("en");
    await page.locator('[data-nav-group="planets"]>button').hover();
    assert.equal(await page.locator("#site-nav-planets").isVisible(), true, "mouse hover did not open menu");
    await page.mouse.move(5, 5);
    await page.locator("#site-nav-planets").waitFor({ state: "hidden" });
    for (const path of ["/bhakti", "/puja-vidhi", "/vivah-muhurat", "/kundli-matching", "/shop"]) {
      await page.goto(origin + path);
      await page.locator(".site-header-grouped").waitFor();
      assert.equal(await page.locator(".site-header-grouped").count(), 1);
      assert.equal(await page.locator("[data-nav-group]").count(), 5);
      await openGroup(page, "planets");
      await page.locator('#site-nav-planets a[href="/planet-transits"]').click();
      await page.waitForURL("**/planet-transits");
      await page.locator(".tool-month li").first().waitFor();
    }
    const tools = {panchang:"/panchang",timings:"/daily-timings",choghadiya:"/choghadiya",hora:"/hora",positions:"/planet-positions",transits:"/planet-transits",combustion:"/planet-combustion",retrograde:"/planet-retrograde",eclipses:"/eclipses"};
    for (const [id, path] of Object.entries(tools)) {
      await page.goto(origin + `/?tool=${id}#panchang`);
      await page.waitForURL(url => url.pathname === path);
      await page.locator(`.tool-page-${id} h1`).waitFor();
      assert.equal(await page.locator(".daily-tabs,.sky-switch,.tool-page-aside,.tool-related-links").count(),0);
    }
    await page.goto(origin + "/planet-positions?place_id=delhi&date=2026-12-03&time=12:00");
    await page.locator(".tool-planet-table tbody tr").first().waitFor();
    await openGroup(page, "planets");
    await page.locator('#site-nav-planets a[href="/planet-retrograde"]').click();
    await page.locator(".tool-page-retrograde h1").waitFor();
    await page.goBack();
    await page.locator(".tool-planet-table tbody tr").first().waitFor();
    assert.equal(await page.locator("#tool-time").inputValue(),"12:00");
    await page.goForward();
    await page.locator(".tool-page-retrograde h1").waitFor();
    await page.reload();
    await page.locator(".tool-page-retrograde h1").waitFor();
    for (const path of ["/login", "/admin/login"]) {
      await page.goto(origin + path);
      await page.locator(".portal-header").waitFor();
      assert.equal(await page.locator(".site-header-grouped").count(), 0, "separate authentication layout changed");
    }
    assert.deepEqual(errors, []);
    const result = { views, publicPages: 5, directTools: Object.keys(tools).length, keyboardAndHover: true, mobileSidebar: "right", focusContained: true, backgroundInert: true, mobileDismissal: true, reloadAndHistory: true, seriousAccessibilityViolations: 0, errors };
    fs.writeFileSync("tmp/navigation-qa/validation.json", JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
  } finally { await browser.close(); }
}

verify().catch(error => { console.error(error); process.exitCode = 1; });
