const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const home =
  process.env.TEST_URL || pathToFileURL(path.resolve("public/index.html")).href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const errors = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      reducedMotion: "no-preference",
    });
    page.on("pageerror", (err) => errors.push(err.message));
    page.setDefaultTimeout(6000);
    await page.goto(home);
    const sculpture = page.locator(".sculpture");
    await page.waitForSelector(".sculpture.live");
    const frame = () =>
      sculpture.evaluate((el) => el.style.getPropertyValue("--shadow"));
    const initial = await frame();
    await page.waitForTimeout(1400);
    assert.notEqual(await frame(), initial);
    await page.screenshot({
      path: "test-results/mobile-motion.png",
      scale: "css",
    });
    await sculpture.tap();
    await page.waitForTimeout(350);
    assert.equal(await page.locator("main").getAttribute("data-view"), "home");
    await page.screenshot({
      path: "test-results/mobile-turn.png",
      scale: "css",
    });
    await page.locator(".tile").first().tap();
    await page.waitForSelector(".home[hidden]", { state: "attached" });
    const paused = await frame();
    await page.waitForTimeout(250);
    assert.equal(await frame(), paused);
    await page.locator(".brand").tap();
    await page.waitForSelector(".home:visible");
    await page.waitForTimeout(200);
    assert.notEqual(await frame(), paused);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(
      () => document.querySelector(".sculpture").disabled,
    );
    const still = await frame();
    await page.waitForTimeout(200);
    assert.equal(await frame(), still);
    await page.reload();
    assert.ok(await sculpture.isDisabled());
    assert.equal(await page.locator(".sculpture.live").count(), 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForSelector(".sculpture.live");
    await page.addInitScript(() => {
      const ctx = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (name, ...args) {
        return name === "webgl" ? null : ctx.call(this, name, ...args);
      };
    });
    await page.reload();
    assert.ok(await sculpture.isDisabled());
    await page.waitForTimeout(1200);
    await page.screenshot({ path: "test-results/fallback.png", scale: "css" });
    assert.deepEqual(errors, []);
    console.log(
      "Passed live motion, mobile tap, pause/resume, reduced motion and WebGL fallback.",
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
