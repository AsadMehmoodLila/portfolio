import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const browser = await chromium.launch();
const origin = process.env.PORTFOLIO_URL || "http://127.0.0.1:4173";
const report = { checks: [], errors: [] };
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width <= 390 });
    page.on("pageerror", error => report.errors.push(error.message));
    await page.goto(origin, { waitUntil: "networkidle" });
    if (width === 390) await page.locator("#services").evaluate(el => el.scrollIntoView({behavior: "instant"}));
    const day = page.getByRole("button", { name: "Switch to day mode" });
    const night = page.getByRole("button", { name: "Switch to night mode" });
    const activate = async (button) => {
      const box = await button.boundingBox();
      assert(box, "The sticky theme toggle is visible");
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      if (width <= 390) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    };
    const overlay = page.locator(".solar-cinematic");
    const phase = () => page.locator("html").getAttribute("data-day-phase");
    const warm = () => page.waitForFunction(() => document.documentElement.dataset.dayPhase === "warm");

    const getLayout = () => page.evaluate(() => {
      const selectors = [".site-header", ".site-header .theme-toggle", "h1", "#work h2", "#services h2"];
      return [scrollY, document.documentElement.scrollHeight, ...selectors.flatMap(selector => {
        const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
        return [x, y, width, height];
      })];
    });
    const initial = await getLayout();
    const assertSteady = async () => {
      const current = await getLayout();
      assert(Math.max(...current.map((value, index) => Math.abs(value - initial[index]))) < 1,
        JSON.stringify({initial,current}));
    };
    const assertNight = async () => {
      const state = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme,
        page: getComputedStyle(document.body).backgroundColor,
        header: getComputedStyle(document.querySelector(".site-header")).backgroundColor,
        drain: getComputedStyle(document.body, "::before").animationName,
      }));
      assert.deepEqual(state, {
        theme: "night",
        page: "rgb(12, 16, 24)",
        header: "rgb(12, 16, 24)",
        drain: "none",
      });
      await assertSteady();
    };

    await activate(day);
    assert.equal(await phase(), "cool");
    await page.waitForTimeout(2200);
    assert.equal(await overlay.count(), 0);
    await page.waitForFunction(() => {
      const beam = document.querySelector(".solar-beam i");
      return beam && Number(getComputedStyle(beam).opacity) > .9
        && new DOMMatrix(getComputedStyle(beam).transform).a > .15;
    });
    assert.equal(await phase(), "cool", "The beam travels before impact");
    await page.waitForFunction(() => {
      const bolt = document.querySelector(".solar-return");
      return bolt && Number(getComputedStyle(bolt).opacity) > .85;
    });
    assert.equal(await phase(), "cool", "The returned shot warms the page when it reaches the sun");
    await warm();
    await page.waitForFunction(() => {
      const text = document.querySelector(".solar-projectile");
      const hole = document.querySelector(".solar-portal");
      return text && hole && Number(getComputedStyle(text).opacity) > .95 && Number(getComputedStyle(hole).opacity) > .95;
    });
    const placement = await overlay.evaluate(el => {
      const box = el.getBoundingClientRect();
      const nav = document.querySelector(".header-inner");
      const row = nav.getBoundingClientRect();
      const brand = nav.querySelector(".wordmark").getBoundingClientRect();
      const desktop = nav.querySelector(".desktop-nav");
      const actions = desktop.clientWidth ? desktop : nav.querySelector(".header-actions");
      const veil = getComputedStyle(document.body, "::before");
      return {
        inGap: box.top >= row.top && box.bottom <= row.bottom && box.left >= brand.right && box.right <= actions.getBoundingClientRect().left,
        clipped: getComputedStyle(el).overflow === "hidden",
        behindText: veil.zIndex === "-1",
        shrinking: veil.animationName === "drain-palette" && veil.maskImage.includes("day-vortex.svg"),
      };
    });
    assert(Object.values(placement).every(Boolean), JSON.stringify(placement));
    await assertSteady();
    const quote = await page.locator(".solar-quote").boundingBox();
    assert(quote && quote.x >= 0 && quote.x + quote.width <= width);
    assert.equal(await overlay.evaluate(el => getComputedStyle(el).pointerEvents), "none");
    if (process.env.STRIKE_PREVIEW_DIR) {
      await page.screenshot({path: process.env.STRIKE_PREVIEW_DIR + "/strike-" + width + ".png"});
    }
    if (width === 1440) await page.waitForFunction(() => {
      const line = document.querySelector(".sun-dialogue");
      const shades = document.querySelector(".sun-shades");
      return line && shades && Number(getComputedStyle(line).opacity) > .95 && Number(getComputedStyle(shades).opacity) < .05;
    });
    assert.equal(await page.locator(".sun-dialogue").isVisible(), width === 1440);
    if (process.env.STRIKE_PREVIEW_DIR) {
      await page.screenshot({path: process.env.STRIKE_PREVIEW_DIR + "/punchline-" + width + ".png"});
    }
    await overlay.waitFor({state: "detached"});
    assert.equal(await phase(), "warm");
    await assertSteady();

    await activate(night);
    await assertNight();
    await activate(day);
    await page.locator('html[data-solar-drain="active"]').waitFor();
    await activate(night);
    await assertNight();
    await page.waitForTimeout(1300);
    assert.equal(await overlay.count(), 0);
    assert.equal(await page.locator("html").getAttribute("data-theme"), "night");
    await day.evaluate(button => button.focus({ preventScroll: true }));
    await page.keyboard.press("Enter");
    await warm();
    assert.equal(await overlay.count(), 0);
    await activate(night);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await activate(day);
    assert.equal(await phase(), "warm");
    await page.waitForTimeout(3100);
    assert.equal(await overlay.count(), 0);
    report.checks.push(width + "px: cool hold, fighter returns the beam before warmth, shades fly off, scene stays clear of navigation, stationary page and scroll position, spiral drains behind page text, Night restores the dark background immediately after Day or during the spiral, keyboard and reduced-motion shortcuts");
    await page.close();
  }

  const offline = await browser.newPage();
  await offline.route("**/media/vfx/**", route => route.abort());
  await offline.goto(origin, {waitUntil:"networkidle"});
  await offline.getByRole("button", {name: "Switch to day mode"}).click();
  await offline.waitForFunction(() => document.documentElement.dataset.theme === "day" && document.documentElement.dataset.dayPhase === "warm");
  assert.equal(await offline.locator(".solar-cinematic").count(), 0);
  report.checks.push("Unavailable artwork falls back to warm day");
} catch (error) {
  report.errors.push(error.stack);
} finally {
  await browser.close();
}
report.passed = !report.errors.length;
await fs.writeFile("audit/theme-strike-results.json", JSON.stringify(report, null, 2));
console.log(report);
if (!report.passed) process.exitCode = 1;
