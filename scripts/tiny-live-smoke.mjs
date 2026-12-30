// Run against the game preview. CAPTURE_QA=1 also saves the venue and both sets.
import assert from "node:assert/strict";
import { closeBrowser, installHardTimeout, launchBrowser, preparePage } from "./smoke-lib.mjs";

process.env.SMOKE_HEADED ??= "0";
const clearTimeoutGuard = installHardTimeout("Tiny live");
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const requests = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith("/game-v2/tiny/")) requests.push(path);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && res.url().includes("/game-v2/tiny/"))
      errors.push(`${res.status()} ${res.url()}`);
  });
  const shot = async (name) => {
    if (process.env.CAPTURE_QA === "1")
      await page.screenshot({
        path: `/workspace/screenshots/tiny-live/${name}.png`,
        timeout: 60000,
      });
  };
  const position = () =>
    page.evaluate(() => {
      const { place, x, z } = window.__SACK_V2__;
      return { place, x, z };
    });
  const show = page.getByTestId("tiny-live");
  const audio = show.locator("audio");
  const waitForSet = async (set, after = 0) => {
    await page.waitForFunction(
      ({ file, time }) => {
        const a = document.querySelector('[data-testid="tiny-live"] audio');
        return a?.currentSrc.endsWith(file) && !a.paused && !a.error && a.currentTime > time;
      },
      { file: `/game-v2/tiny/set-${set}.mp3`, time: after + 0.35 },
    );
  };
  await preparePage(page, { mouseControls: false });
  // Reproduce a callback queued before the world finished building, even on fast CI.
  await page.addInitScript(() => {
    // Observe the actual composite, not a second copy of the timing algorithm.
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.closest('[data-testid="tiny-live"]')) {
        window.fanFrames = new Set();
        window.shoulders = [];
        window.feet = [];
      }
      return clear.apply(this, args);
    };
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      // A walk pose may be drawn in three parts. Count unique atlas cells,
      // using the torso origin for a split sprite.
      if (/\/game-v2\/tiny\/(fans|cheer|arrivals)\.webp$/.test(image.src)) {
        const [x, y] = args;
        const transform = this.getTransform();
        if (y % (image.height / 2) === 0) {
          window.fanFrames.add([image.src, x, y].join(":"));
          window.shoulders.push(transform.b / transform.a);
        } else {
          // Measure the bottom of each leg in actual screen coordinates.
          const [, , , , left, top, width, height] = args;
          const shoe = transform.transformPoint({ x: left + width / 2, y: top + height });
          window.feet.push(shoe.y);
        }
      }
      if (image.src?.endsWith("/game-v2/tiny/mouths.webp")) {
        window.lastLip = {
          shape: args[0] / args[2],
          row: args[1] / args[3],
          zoom: this.getTransform().a / this.canvas.height,
        };
      }
      return draw.call(this, image, ...args);
    };
    const request = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) =>
      request((now) => {
        const firstFrame = window.__SACK_LOAD_DIAG__?.().frames === 0;
        callback(firstFrame ? now - 1700 : now);
      });
  });
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:8080/", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () =>
      window.__SACK_V2_INPUT__?.peds &&
      document.querySelector('[data-testid="loading-screen"]')?.getAttribute("aria-hidden") ===
        "true" &&
      window.__SACK_LOAD_DIAG__?.().frames > 1,
    null,
    { timeout: 120000 },
  );
  assert.deepEqual(requests, [], "Boot must not download concert assets");
  const initial = await page.evaluate(() => window.__SACK_V2_INPUT__.renderState());
  assert.ok(
    initial.fov >= 35 &&
      initial.fov < 90 &&
      initial.playerScreen.headY < initial.playerScreen.feetY,
    "An early frame timestamp must not invert the camera",
  );
  const cast = await page.evaluate(() => window.__SACK_V2_INPUT__.peds().map((p) => p.id));
  for (const id of ["ped-guitar-patch-man", "ped-turquoise-bomber-woman"])
    assert.ok(cast.includes(id), `Missing street pedestrian: ${id}`);
  console.log("PASS: new street characters, no show assets at boot");

  const settle = () =>
    page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    });
  if (process.env.CAPTURE_QA === "1") {
    for (const id of ["ped-guitar-patch-man", "ped-turquoise-bomber-woman"]) {
      await page.evaluate((id) => {
        const api = window.__SACK_V2_INPUT__;
        const person = api.peds().find((p) => p.id === id);
        api.setShot({
          x: person.x - 1.2,
          z: person.z + 1,
          yaw: Math.PI,
          place: "street",
          night: false,
          dist: 3.6,
          height: 1.35,
          lookY: 1,
        });
      }, id);
      await settle();
      await shot(id);
    }
  }
  await page.evaluate(() =>
    window.__SACK_V2_INPUT__.setShot({
      x: 74.4,
      z: -59.5,
      yaw: Math.PI,
      facing: "back",
      place: "street",
      night: true,
    }),
  );
  await page.getByTestId("interaction-prompt").filter({ hasText: /Tiny/i }).waitFor();
  await settle();
  await shot("beale");
  const entrance = await position();
  await page.keyboard.press("KeyE");
  await show.waitFor();
  await waitForSet(1);
  await page.keyboard.down("KeyW");
  await waitForSet(1, await audio.evaluate((a) => a.currentTime));
  await page.keyboard.up("KeyW");
  assert.deepEqual(await position(), entrance, "Movement leaked into the street during the show");
  await shot("set-1");
  await audio.evaluate((a) => {
    a.currentTime = 9.05;
  });
  await waitForSet(1, 9.05);
  await page.getByTestId("tiny-cheer").click();
  await page.getByTestId("tiny-cheer").filter({ hasText: "1" }).waitFor();
  await shot("high-note");
  await page.keyboard.press("Space");
  await page.waitForFunction(
    () => document.querySelector('[data-testid="tiny-live"] audio')?.paused,
  );
  const camera = page.getByTestId("tiny-camera");
  const checkLip = async (seconds, shape, set) => {
    await audio.evaluate((a, seconds) => {
      window.lastLip = null;
      a.currentTime = seconds;
    }, seconds);
    await page.waitForFunction(() => window.lastLip);
    const lip = await page.evaluate(() => window.lastLip);
    assert.equal(lip.shape, shape, "Wrong lip shape at " + seconds);
    assert.equal(Math.floor(lip.row / 4) + 1, set, "Wrong costume at " + seconds);
    return lip;
  };
  for (const [time, count] of [
    [0.05, 2],
    [3.2, 6],
    [6.35, 8],
    [0.05, 2],
  ]) {
    await audio.evaluate((a, t) => {
      window.lastLip = null;
      a.currentTime = t;
    }, time);
    await page.waitForFunction(() => window.lastLip);
    assert.equal(await page.evaluate(() => window.fanFrames.size), count, "Crowd at " + time);
    await shot("audience-" + count);
  }
  console.log("PASS: fans gather in stages, and seeking back resets the audience");
  await page.keyboard.press("KeyC");
  await camera.filter({ hasText: "Close" }).waitFor();
  const note = await checkLip(7.8, 13, 1);
  assert.ok(note.zoom > 2);
  await shot("close-1");
  assert.equal((await checkLip(8.13, 14, 1)).row, note.row, "Lip change must work within a pose");
  await checkLip(24.6, 0, 1);
  await checkLip(27.05, 9, 1);
  await shot("handheld");
  await checkLip(7.8, 13, 1);
  await camera.click();
  await page.waitForFunction(() => window.lastLip.zoom < 1.1);
  assert.ok(await audio.evaluate((a) => a.paused && Math.abs(a.currentTime - 7.8) < 0.01));
  await camera.click();
  await camera.filter({ hasText: "Auto" }).waitFor();
  const pausedAt = await audio.evaluate((a) => a.currentTime);
  for (const muted of [true, false]) {
    await page.keyboard.press("KeyX");
    await page.waitForFunction(
      (value) => document.querySelector('[data-testid="tiny-live"] audio')?.muted === value,
      muted,
    );
  }
  await page.keyboard.press("Space");
  await waitForSet(1, pausedAt);
  console.log("PASS: street entry, playback, input isolation, pause, mute and resume");

  await page.getByTestId("tiny-switch").click();
  await waitForSet(2);
  await shot("set-2");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("tiny-cheer").click();
  await page.getByTestId("tiny-cheer").filter({ hasText: "2" }).waitFor();
  await shot("portrait");
  await page.keyboard.press("Space");
  await page.waitForFunction(
    () => document.querySelector('[data-testid="tiny-live"] audio')?.paused,
  );
  await checkLip(49.18, 14, 2);
  await shot("close-2");
  await checkLip(49.7, 0, 2);
  await shot("breath");
  await checkLip(50.28, 15, 2);
  await checkLip(50.9, 0, 2);
  await checkLip(51.41, 14, 2);
  const danceAt = async (time) => {
    await audio.evaluate((a, seconds) => {
      window.lastLip = null;
      a.currentTime = seconds;
    }, time);
    await page.waitForFunction(() => window.lastLip);
    return page.evaluate(() => ({ shoulders: window.shoulders, feet: window.feet }));
  };
  // On the wide portrait shot the entire pit is visible. Sample more than
  // one step (including offbeats), then rewind to verify deterministic poses.
  const frames = [];
  for (const time of [15, 15.27, 15.55, 15.82, 16.1, 16.37, 16.65, 16.92]) {
    const frame = await danceAt(time);
    assert.equal(frame.shoulders.length, 8);
    assert.equal(frame.feet.length, 16);
    frames.push(frame);
  }
  assert.deepEqual(await danceAt(15), frames[0], "Seeking must restore the same dance step");
  for (let i = 0; i < 8; i++) {
    const roll = frames.map(({ shoulders }) => shoulders[i]);
    const step = frames.map(({ feet }) => feet[i * 2] - feet[i * 2 + 1]);
    assert.ok(Math.max(...roll) - Math.min(...roll) > 0.04, "Still shoulders: fan " + i);
    assert.ok(Math.min(...step) < -2 && Math.max(...step) > 2, "No weight shift: fan " + i);
  }
  await shot("dancing");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await danceAt(15.55);
  assert.deepEqual(still.shoulders, Array(8).fill(0));
  assert.equal(still.feet.length, 0, "Reduced motion should draw whole resting poses");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await checkLip(51.41, 14, 2);
  console.log(
    "PASS: eight dancers shift weight, roll shoulders, rewind and respect reduced motion",
  );
  await page.keyboard.press("Space");
  await waitForSet(2, 51.41);
  console.log("PASS: singing, breaths, seek, both costumes and camera changes while paused");
  // preparePage keeps Chromium foregrounded, so simulate a hidden document explicitly.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(
    () => document.querySelector('[data-testid="tiny-live"] audio')?.paused,
  );
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.ok(await audio.evaluate((a) => a.paused), "Returning to the tab must not autoplay");
  await page.keyboard.press("Space");
  await waitForSet(2, await audio.evaluate((a) => a.currentTime));
  const second = await audio.elementHandle();
  await page.getByTestId("tiny-exit").click();
  await show.waitFor({ state: "detached" });
  await page.waitForFunction((a) => a.paused, second);
  assert.deepEqual(
    await position(),
    entrance,
    "Leaving the show must preserve the street position",
  );
  console.log("PASS: second recording, portrait controls, background pause and exit cleanup");

  await page.keyboard.press("Escape");
  await page.getByTestId("tiny-open").click();
  await show.waitFor();
  await page.keyboard.press("Escape");
  await show.waitFor({ state: "detached" });
  await page.getByTestId("pause-menu").waitFor({ state: "hidden" });
  await page.keyboard.down("KeyW");
  await page.waitForFunction((z) => Math.abs(window.__SACK_V2__.z - z) > 0.05, entrance.z);
  await page.keyboard.up("KeyW");
  assert.deepEqual(errors, []);
  console.log("PASS: pause-menu entry and Escape back to playable Memphis");
} finally {
  await closeBrowser(browser);
  clearTimeoutGuard();
}
