const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const fs = require("node:fs/promises");
const home =
  process.env.TEST_URL || pathToFileURL(path.resolve("public/index.html")).href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const errors = [];
  await fs.mkdir("test-results", { recursive: true });
  async function check(width, height, phone = false) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: phone,
      hasTouch: phone,
      reducedMotion: width === 1440 ? "no-preference" : "reduce",
    });
    page.setDefaultTimeout(4500);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push(response.url());
    });
    await page.goto(home);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".tile img")].every((i) => i.naturalWidth),
    );
    if (width === 1440) {
      await page.waitForSelector("html.revealing", { state: "attached" });
      await page.waitForSelector("html.opening", { state: "detached" });
    } else {
      assert.equal(await page.locator("html.opening").count(), 0);
    }
    const shot = async (label) =>
      page.screenshot({ path: "test-results/kdv" + width + label + ".png" });
    const view = async (name) => {
      await page.waitForSelector('main[data-view="' + name + '"]');
      assert.equal(await page.title(), "kdv.one");
    };
    const activate = async (locator) =>
      phone ? locator.tap() : locator.click();
    await shot("");
    await view("home");
    assert.equal(await page.locator(".home h1").textContent(), "kdv.one");
    assert.equal(await page.locator("nav sup").textContent(), "04");
    assert.deepEqual(await page.locator(".tile strong").allTextContents(), [
      "Janet’s",
      "Pomelo",
      "Dundrum",
      "Parklane",
      "You",
    ]);
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("h1 i,.tile,header a")].every((n) => {
            const r = n.getBoundingClientRect();
            return (
              r.left >= -innerWidth * 0.07 &&
              r.right <= innerWidth + 2 &&
              r.top >= 0 &&
              r.bottom <= innerHeight + 1
            );
          }),
      ),
      width + " layout overflow",
    );
    if (width !== 390 && width !== 1440) {
      await page.close();
      return;
    }
    for (let i = 0; i < 4; i++) {
      const tile = page.locator(".tile").nth(i);
      await activate(tile);
      await view("project");
      await page.waitForFunction(
        (i) =>
          document.querySelectorAll(".tile")[i].matches(".active") &&
          document.querySelector(".devices.loaded") &&
          [...document.querySelectorAll(".shot img")].every(
            (img) => img.naturalWidth > 0,
          ),
        i,
      );
      assert.equal(
        await page.locator(".stage h1").textContent(),
        await tile.getAttribute("aria-label"),
      );
      assert(
        (await page.locator(".visit").getAttribute("href")).startsWith(
          "https://",
        ),
      );
      assert(
        (
          await page
            .locator(phone ? ".shot .mobile" : ".shot .desktop")
            .evaluate((n) => n.currentSrc)
        ).endsWith(phone ? "mobile.jpg" : "desktop.jpg"),
      );
      if (i === 3) {
        assert.equal(
          await page.locator(".visit").getAttribute("href"),
          "https://www.parklanemotors.ie/",
        );
        await page.waitForTimeout(820);
        await shot("parklane");
      }
      if (i === 0) {
        await page.waitForTimeout(820);
        await shot("selected");
      }
    }
    await activate(page.locator("#next"));
    await view("you");
    assert.match(
      await page.locator(".invitation .action").getAttribute("href"),
      /^mailto:luca@kdv\.one\?subject=/,
    );
    await page.waitForTimeout(700);
    await shot("you");
    await activate(page.locator(".copy-address"));
    await page.waitForFunction(
      () =>
        document.querySelector(".copy-address span").textContent ===
        "Email copied",
    );
    await activate(page.locator("#prev"));
    await view("project");
    await activate(page.locator(".tile").last());
    await view("you");
    await activate(page.locator("nav a").first());
    await view("work");
    await activate(page.locator(".list a").last());
    await view("you");
    await activate(page.locator("nav a").first());
    await view("work");
    await activate(page.locator(".list a").nth(2));
    await view("project");
    await page.keyboard.press("Escape");
    await view("home");
    await activate(page.locator("nav a").last());
    await view("studio");
    await shot("studio");
    await activate(page.locator("#studio .action"));
    await view("contact");
    await shot("contact");
    assert.match(
      await page.locator("#contact .action").getAttribute("href"),
      /^mailto:luca@kdv\.one/,
    );
    await activate(page.locator("#copy"));
    await page.waitForFunction(
      () => document.querySelector("#copy").textContent === "Email copied",
    );
    await activate(page.locator(".privacy"));
    await page.waitForSelector("article");
    assert.equal(await page.title(), "kdv.one");
    await activate(page.locator(".back"));
    await view("contact");
    await activate(page.locator(".brand"));
    await view("home");
    if (!phone) {
      await page.mouse.move(450, 380);
      await page.mouse.wheel(0, 120);
      await view("project");
      await page.keyboard.press("Home");
      await view("home");
      await page.mouse.move(400, 370);
      await page.mouse.down();
      await page.mouse.move(400, 110, { steps: 5 });
      await page.mouse.up();
      await view("project");
    } else {
      await activate(page.locator("#next"));
      await view("project");
      await activate(page.locator("#prev"));
      await view("home");
    }
    await page.close();
  }
  try {
    await Promise.all(
      [
        [1440, 900],
        [1280, 720],
        [820, 1100],
        [390, 844, true],
        [375, 667, true],
        [320, 568, true],
      ].map((size) => check(...size)),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Passed six layouts, four desktop/mobile project pairs, You invitation, navigation, contact, copy, and privacy.",
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
