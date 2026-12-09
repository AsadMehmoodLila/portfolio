import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const browser = await chromium.launch();
const origin = process.env.PORTFOLIO_URL || "http://127.0.0.1:4173";
const report = { checks: [], errors: [] };
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width === 390 });
    page.on("pageerror", error => report.errors.push(error.message));
    await page.goto(origin, { waitUntil: "networkidle" });
    if (width === 390) await page.locator("#services").evaluate(el => el.scrollIntoView({behavior: "instant"}));
    const day = page.getByRole("button", { name: "Switch to day mode" });
    const night = page.getByRole("button", { name: "Switch to night mode" });
    const activate = button => width === 390 ? button.tap() : button.click();
    const overlay = page.locator(".solar-cinematic");
    const phase = () => page.locator("html").getAttribute("data-day-phase");
    const warm = () => page.waitForFunction(() => document.documentElement.dataset.dayPhase === "warm");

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
      const nav = document.querySelector(".header-inner").getBoundingClientRect();
      const header = el.closest("header")?.getBoundingClientRect();
      const veil = getComputedStyle(document.body, "::before");
      return {
        inStrip: header && box.top >= nav.bottom - 1 && box.bottom <= header.bottom + 1,
        clipped: getComputedStyle(el).overflow === "hidden",
        behindText: veil.zIndex === "-1",
        shrinking: veil.animationName === "drain-palette" && veil.maskImage.includes("day-vortex.svg"),
      };
    });
    assert(Object.values(placement).every(Boolean), JSON.stringify(placement));
    const quote = await page.locator(".solar-quote").boundingBox();
    assert(quote.x >= 0 && quote.x + quote.width <= width);
    assert.equal(await overlay.evaluate(el => getComputedStyle(el).pointerEvents), "none");
    if (process.env.STRIKE_PREVIEW_DIR) {
      await page.screenshot({path: process.env.STRIKE_PREVIEW_DIR + "/strike-" + width + ".png"});
    }
    await page.waitForFunction(() => {
      const line = document.querySelector(".sun-dialogue");
      const shades = document.querySelector(".sun-shades");
      return line && shades && Number(getComputedStyle(line).opacity) > .95 && Number(getComputedStyle(shades).opacity) < .05;
    });
    assert.equal(await page.locator(".sun-dialogue").textContent(), "I meant to do that.");
    if (process.env.STRIKE_PREVIEW_DIR) {
      await page.screenshot({path: process.env.STRIKE_PREVIEW_DIR + "/punchline-" + width + ".png"});
    }
    await overlay.waitFor({state: "detached"});
    assert.equal(await phase(), "warm");

    await activate(night);
    await activate(day);
    await page.locator('.solar-cinematic[data-started="true"]').waitFor();
    await activate(night);
    await page.waitForTimeout(1300);
    assert.equal(await overlay.count(), 0);
    assert.equal(await page.locator("html").getAttribute("data-theme"), "night");
    await day.focus();
    await page.keyboard.press("Enter");
    await warm();
    assert.equal(await overlay.count(), 0);
    await activate(night);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await activate(day);
    assert.equal(await phase(), "warm");
    await page.waitForTimeout(3100);
    assert.equal(await overlay.count(), 0);
    report.checks.push(width + "px: cool hold, fighter returns the beam before warmth, shades fly off, punchline stays inside the navigation strip, spiral drains behind page text, warm finish, cancellation, keyboard and reduced-motion shortcuts");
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
