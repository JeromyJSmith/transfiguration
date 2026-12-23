const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const [url, profile] = process.argv.slice(2);
assert(url && profile, "Provide the player URL and a dedicated browser profile directory.");

async function check() {
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 900 },
    args: ["--mute-audio", "--disable-background-networking"],
  });
  try {
    const page = context.pages()[0];
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.goto(url);
    assert.equal(response.status(), 200);
    await page.locator("#play").click();
    await page.waitForFunction(() => music.currentTime > 0.5 && state.left > 0.01 && state.right > 0.01);
    assert.equal(await page.evaluate(() => music.duration.toFixed(1)), "171.6");
    await page.locator("#play").click();

    // Sample the alpha of the rotating surface above the film, clear of the tonearm.
    async function alphaAt(time) {
      await page.locator("#seek").fill(String(time));
      await page.waitForFunction((t) => {
        if (Math.abs(music.currentTime - t) > 0.05 || music.seeking) return false;
        return t < 3 || t >= 9.3 || (!video.seeking && video.readyState >= 2 &&
          Math.abs(video.currentTime - (t - 3)) < 0.1);
      }, time);
      return page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return document.getElementById("deck").getContext("2d").getImageData(390, 775, 1, 1).data[3];
      });
    }
    assert.equal(await alphaAt(5), 0);
    const blend = await alphaAt(8.88);
    assert(blend > 90 && blend < 160);
    for (const time of [9.31, 27, 105, 171.25]) assert.equal(await alphaAt(time), 255);
    await page.locator("#play").click();
    await page.waitForFunction(() => music.ended);
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.locator("#play").click();
    await page.waitForFunction(() => !music.paused && music.currentTime < 1);
    assert.deepEqual(errors, []);
    console.log("Passed playback, VU meters, melt, vinyl, phone layout and replay.");
  } finally {
    await context.close();
  }
}
check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
