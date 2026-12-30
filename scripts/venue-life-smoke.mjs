import assert from "node:assert/strict";
import { closeBrowser, installHardTimeout, launchBrowser, preparePage } from "./smoke-lib.mjs";

process.env.SMOKE_HEADED ??= "0";
const clearGuard = installHardTimeout("Lane two");
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1040, height: 585 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await preparePage(page, { mouseControls: false });
  const url = new URL(process.env.GAME_URL || "http://127.0.0.1:8080/");
  url.searchParams.set("qa", "1");
  await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(
    () => window.__SACK_V2_INPUT__?.venueLife && window.__SACK_LOAD_DIAG__?.().frames > 1,
    null,
    { timeout: 120000 },
  );
  const advance = (seconds) =>
    page.evaluate((s) => {
      const api = window.__SACK_V2_INPUT__;
      api.simulate(s);
      return api.venueLife();
    }, seconds);
  const capture = async (name) => {
    if (process.env.CAPTURE_QA !== "1") return;
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    await page.screenshot({
      path: "/workspace/screenshots/venue/" + name + ".png",
      timeout: 60000,
    });
  };
  await page.evaluate(() => {
    const api = window.__SACK_V2_INPUT__;
    api.freezeCapture(true);
    api.setShot({
      place: "street",
      x: 90.85,
      z: -19.5,
      yaw: -0.23,
      dist: 4.2,
      height: 1.43,
      lookY: 1.02,
      facing: "back",
    });
  });
  const first = await advance(0.1);
  assert.equal(first.bowlers.length, 2);
  const approach = await advance(1.64);
  assert.equal(approach.phase, "approach");
  assert.ok(approach.bowlers.some((p) => p.gait > 0.2));
  assert.ok(approach.ball[1] > 0.45);
  await capture("approach");
  const rolling = await advance(0.95);
  assert.equal(rolling.phase, "roll");
  assert.ok(rolling.ball[2] < -20 && rolling.ball[1] < 0.3);
  assert.equal(rolling.fallen, 0);
  await capture("rolling");
  assert.ok((await advance(1.52)).fallen > 0);
  await capture("impact");
  const other = await advance(4);
  assert.notEqual(other.actor, first.actor);
  assert.equal(other.fallen, 0);
  assert.ok(
    other.bowlers.every((p) => p.x < 91 && p.x > 86),
    "Nobody crosses Benji's lane",
  );
  await page.evaluate(() => {
    const api = window.__SACK_V2_INPUT__;
    api.setShot({ place: "street", ...api.activityState().bowlDoor, yaw: Math.PI });
    api.press("KeyE");
  });
  await advance(1.5);
  await capture("together");
  await page.setViewportSize({ width: 390, height: 844 });
  await advance(0.28);
  await capture("phone");
  const framing = await page.evaluate(() => window.__SACK_V2_INPUT__.renderState());
  assert.ok(framing.playerScreen.feetY < 844 && framing.playerScreen.headY > 0);
  await page.setViewportSize({ width: 1040, height: 585 });
  const result = await advance(2.3);
  assert.ok(result.fallen > 0);
  const player = await page.evaluate(() => window.__SACK_V2_INPUT__.activityState().bowl);
  assert.equal(player.phase, "aim");
  assert.equal(player.standing, 10);
  assert.equal(player.score, 0);
  await page.evaluate(() => window.__SACK_V2_INPUT__.setCharge(true));
  await advance(0.8);
  await capture("swing");
  await page.evaluate(() => window.__SACK_V2_INPUT__.setCharge(false));
  await advance(0.75);
  await capture("release");
  const rollingPlayer = await page.evaluate(() => window.__SACK_V2_INPUT__.activityState());
  assert.equal(rollingPlayer.bowl.phase, "roll");
  assert.ok(rollingPlayer.bowlBall.y >= 0.27 && rollingPlayer.bowlBall.z < -21);
  await advance(3);
  await page.evaluate(() => window.__SACK_V2_INPUT__.press("KeyE"));
  await advance(1.5);
  assert.equal(await page.evaluate(() => window.__SACK_V2_INPUT__.activityState().bowl), null);
  await capture("exit");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: two regulars walk, roll, knock pins down and switch while Benji’s rack stays intact",
  );
} finally {
  await closeBrowser(browser);
  clearGuard();
}
