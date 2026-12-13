const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const home = process.env.TEST_URL || "http://127.0.0.1:4173/";
(async () => {
  await require("node:fs/promises").mkdir("test-results", { recursive: true });
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const issues = [];
    await Promise.all(
      [
        [320, 480],
        [667, 375],
        [844, 390],
        [568, 320],
        [1024, 600],
        [1366, 768],
        [390, 844],
        [768, 1024],
        [701, 701],
      ].map(async ([width, height]) => {
        const p = await b.newPage({
          viewport: { width, height },
          isMobile: width < 900,
          hasTouch: true,
          reducedMotion: "reduce",
        });
        p.setDefaultTimeout(4000);
        await p.goto(home);
        await p.evaluate(() => document.fonts.ready);
        for (const name of [
          "home",
          "drums",
          "parklane",
          "you",
          "work",
          "studio",
          "contact",
        ]) {
          await p.evaluate((n) => (location.hash = n), name);
          await p.waitForSelector(
            'main[data-view="' +
              (["drums", "parklane"].includes(name) ? "project" : name) +
              '"]',
          );
          if (name === "parklane" || name === "drums")
            await p.waitForSelector(".devices.loaded");
          assert.equal(await p.title(), "kdv.one");
          assert.equal(
            await p.getByRole("heading", { level: 1 }).count(),
            1,
            width + name,
          );
          const overlap = await p.evaluate(() => {
            let visible = (sel) =>
              [...document.querySelectorAll(sel)].filter(
                (n) => n.getClientRects().length,
              );
            const elements = visible(
              "header a,.gallery .tile,.invitation,.stage h1,.home h1,.intro p,footer button,.location,.visit",
            );
            let result = [];
            for (let el of elements) {
              const r = el.getBoundingClientRect();
              if (
                r.top < -1 ||
                r.right > innerWidth + 2 ||
                r.left < -innerWidth * 0.07 ||
                r.bottom > document.documentElement.scrollHeight + 2
              )
                result.push(el.className + " outside");
            }
            const main = document.querySelector("main");
            if (
              main.scrollHeight > main.clientHeight + 1 ||
              main.scrollWidth > main.clientWidth + 1
            )
              result.push("clipped main");
            let g = document.querySelector(".gallery"),
              s = document.querySelector(".workspace section:not([hidden])");
            if (
              g.offsetWidth &&
              innerWidth <= 700 &&
              s.getBoundingClientRect().bottom >
                g.getBoundingClientRect().top + 1
            )
              result.push("gallery overlaps content");
            if (s.scrollWidth > s.clientWidth + 4 && !s.matches(".home"))
              result.push(
                "horizontal overflow " + (s.scrollWidth - s.clientWidth),
              );
            return result;
          });
          if (overlap.length) issues.push([width, name, overlap]);
          if (["home", "you", "work", "drums"].includes(name) && width < 900)
            await p.screenshot({
              path: "test-results/qa" + width + name + ".png",
              fullPage: true,
            });
        }
        await p.close();
      }),
    );
    assert.deepEqual(issues, []);
    console.log(
      "Passed nine additional layout checks for overflow and accessible headings.",
    );
    const page = await b.newPage({ reducedMotion: "reduce" });
    await page.goto(home);
    await page.locator("#next").click();
    await page.locator("#next").click();
    await page.goBack();
    await page.waitForSelector(
      "main[data-view=project] .active[data-entry=janet]",
    );
    await page.locator("nav a").first().click();
    await page.locator(".list [data-entry=parklane]").focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector(".stage[data-entry=parklane]:focus");
    await page.keyboard.press("Tab");
    assert(await page.locator(".stage .back:focus").count());
    console.log("History, keyboard focus passed");
    const off = await b.newPage({
      javaScriptEnabled: false,
      viewport: { width: 320, height: 480 },
    });
    await off.goto(home);
    assert.equal(await off.locator("article a").count(), 6);
    await off.screenshot({ path: "test-results/nojs.png" });
    const res = await page.goto(home + "nested/no-such-page");
    assert.equal(res.status(), 404);
    assert.equal(await page.title(), "kdv.one");
    console.log("No-script fallback and 404 passed");
    await page.goto(home + "#you");
    await page.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async () => {
            throw new Error("Permission denied");
          },
        },
      }),
    );
    await page.locator(".copy-address").click();
    assert.equal(
      await page.evaluate(() => getSelection().toString().trim()),
      "luca@kdv.one",
    );
    await page.locator(".contact").click();
    await page.locator("#copy").click();
    assert.equal(
      await page.evaluate(() => getSelection().toString().trim()),
      "luca@kdv.one",
    );
    console.log(
      "Manual email selection works when clipboard access is denied.",
    );
  } finally {
    await b.close();
  }
})();
