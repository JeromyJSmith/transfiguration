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
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.goto(url);
    assert.equal(response.status(), 200);
    assert.match(await page.title(), /Transfiguration/);
    // Preview crawlers read the server response before the player runs.
    const card = await page.evaluate(
      (html) => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const tags = Object.fromEntries(
          Array.from(doc.head.querySelectorAll("meta"), (tag) => [
            tag.getAttribute("property") || tag.name,
            tag.content,
          ]),
        );
        return { tags, icon: doc.head.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href") };
      },
      await response.text(),
    );
    const base = "https://jeromyjsmith.github.io/transfiguration/";
    assert.equal(card.tags["og:url"], base);
    assert.equal(card.tags["og:title"], await page.title());
    assert.equal(card.tags["twitter:card"], "summary_large_image");
    assert.equal(card.tags["twitter:image"], card.tags["og:image"]);
    assert.ok(card.tags["og:image:alt"]);
    for (const [src, w, h] of [
      [card.tags["og:image"], 1200, 630],
      [card.icon, 256, 256],
    ]) {
      assert.ok(src.startsWith(base + "assets/"));
      const dimensions = await page.evaluate(async (relative) => {
        const img = new Image();
        img.src = relative;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }, src.slice(base.length));
      assert.deepEqual(dimensions, [w, h]);
    }
    const tracks = page.locator("#collection button");
    const total = 15;
    const last = total - 1;
    await page.waitForFunction(
      (count) => document.querySelectorAll("#collection button").length === count && music.readyState >= 2,
      total,
    );
    assert.equal(await tracks.count(), total);
    assert.match(await tracks.nth(1).getAttribute("aria-label"), /Coral · 2:54/);
    assert.match(await tracks.nth(2).getAttribute("aria-label"), /Tangerine · 2:20/);
    const waitForTrack = async (index, playing) => {
      await page.waitForFunction(
        ({ index, playing }) => {
          const track = pressings[index];
          return (
            current === index &&
            music.readyState >= 2 &&
            Math.abs(music.duration - track.seconds) < 0.05 &&
            music.currentSrc.endsWith(track.src) &&
            music.paused !== playing &&
            el("total").textContent === fmt(track.seconds) &&
            +el("seek").max === track.seconds &&
            +needle.getAttribute("aria-valuemax") === track.seconds &&
            collection.children[index].getAttribute("aria-pressed") === "true" &&
            el("pressing").textContent.startsWith(track.name)
          );
        },
        { index, playing },
      );
    };
    await page.locator("#play").click();
    await page.waitForFunction(() => music.currentTime > 0.5 && state.left > 0.01 && state.right > 0.01);
    assert.equal(await page.evaluate(() => music.duration.toFixed(1)), "171.6");
    await page.locator("#play").click();

    // Sample the alpha of the rotating surface above the film, clear of the tonearm.
    async function alphaAt(time) {
      await page.locator("#seek").fill(String(time));
      await page.waitForFunction((t) => {
        if (Math.abs(music.currentTime - t) > 0.05 || music.seeking) return false;
        return (
          t < 3 ||
          t >= 10.3 ||
          (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - (t - 3)) < 0.1)
        );
      }, time);
      return page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return document.getElementById("deck").getContext("2d").getImageData(390, 775, 1, 1).data[3];
      });
    }
    assert.equal(await alphaAt(5), 0);
    assert.equal(await alphaAt(9.15), 0);
    const blend = await alphaAt(9.75);
    assert(blend > 90 && blend < 160);
    for (const time of [10.31, 27, 105, 171.25]) assert.equal(await alphaAt(time), 255);
    await page.locator("#play").click();
    await waitForTrack(1, true);
    await page.locator("#previous").click();
    await waitForTrack(0, true);
    await page.locator("#next").click();
    await waitForTrack(1, true);
    await page.locator("#play").click();
    await tracks.nth(0).click();
    await waitForTrack(0, false);
    await page.locator("#previous").click();
    await waitForTrack(last, false);
    await page.locator("#next").click();
    await waitForTrack(0, false);
    const colors = new Set(),
      recordings = new Set(),
      waves = new Set();
    for (let i = 0; i < total; i++) {
      await tracks.nth(i).click();
      await waitForTrack(i, false);
      const info = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        const swatch = document.createElement("canvas");
        swatch.width = swatch.height = 1;
        const ctx = swatch.getContext("2d");
        ctx.drawImage(el("deck"), 210, 715, 15, 15, 0, 0, 1, 1);
        return [
          ctx.getImageData(0, 0, 1, 1).data.slice(0, 3).join(","),
          music.currentSrc,
          el("wave").toDataURL(),
        ];
      });
      colors.add(info[0]);
      recordings.add(info[1]);
      waves.add(info[2]);
      await page.locator("#play").click();
      await page.waitForFunction(() => music.currentTime > 0.12 && state.left > 0.003 && state.right > 0.003);
      await page.locator("#play").click();
      console.log(await tracks.nth(i).getAttribute("aria-label"), info[0]);
    }
    assert.equal(colors.size, total);
    assert.equal(recordings.size, total);
    assert.equal(waves.size, total);
    await page.locator("#loop").click();
    await alphaAt(156.2);
    await page.locator("#play").click();
    await page.waitForFunction((index) => current === index && music.currentTime < 1 && !music.paused, last);
    await page.locator("#loop").click();
    await page.locator("#seek").fill("156.2");
    await page.waitForFunction(() => music.ended);
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.locator("#play").click();
    await page.waitForFunction(() => !music.paused && music.currentTime < 1);
    const shortest = await page.evaluate(() => {
      const lengths = pressings.map((track) => track.seconds);
      const duration = Math.min(...lengths);
      return { index: lengths.indexOf(duration), duration };
    });
    await tracks.nth(shortest.index).click();
    await waitForTrack(shortest.index, true);
    await page.locator("#play").click();
    // Compare the seed bed and mature cap area in each third of the shortest song.
    for (let cycle = 0; cycle < 3; cycle++) {
      const samples = [];
      for (const phase of [0.14, 0.68]) {
        const time = Number((((cycle + phase) * shortest.duration) / 3).toFixed(2));
        await alphaAt(time);
        samples.push(
          await page.evaluate(() => {
            const sample = document.createElement("canvas");
            sample.width = sample.height = 1;
            const ctx = sample.getContext("2d");
            ctx.drawImage(el("illustration"), 405, 290, 90, 60, 0, 0, 1, 1);
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
            return r + g + b;
          }),
        );
      }
      assert(samples[1] > samples[0] + 50);
    }
    await page.locator("#artwork").click();
    await page.locator("#large-art canvas").waitFor();
    await page.locator("#art-play").click();
    await page.locator("#art-next").click();
    await waitForTrack((shortest.index + 1) % total, true);
    await page.locator("#close-art").click();
    await page.locator("#artwork canvas").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Passed all 15 versions, VU meters, vinyl colors, waveforms, melt, track controls, automatic advance, repeat, phone layout and replay.",
    );
  } finally {
    await context.close();
  }
}
check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
