// Real runtime: two neighbors converse, Beale fans arrive, hold and disperse.
import assert from "node:assert/strict";
import { closeBrowser, installHardTimeout, launchBrowser, preparePage } from "./smoke-lib.mjs";

process.env.SMOKE_HEADED ??= "0";
const clearGuard = installHardTimeout("Street life");
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 648 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await preparePage(page, { mouseControls: false });
  const url = new URL(process.env.GAME_URL || "http://127.0.0.1:8080/");
  url.searchParams.set("qa", "1");
  await page.goto(url.href, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => window.__SACK_V2_INPUT__?.benchLine && window.__SACK_LOAD_DIAG__?.().frames > 1,
    null,
    { timeout: 120000 },
  );
  const capture = async (name) => {
    if (process.env.CAPTURE_QA !== "1") return;
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    await page.screenshot({
      path: "/workspace/screenshots/street-life/" + name + ".png",
      timeout: 60000,
    });
  };
  const line = (seconds) =>
    page.evaluate((seconds) => {
      const api = window.__SACK_V2_INPUT__;
      api.simulate(seconds);
      return api.benchLine();
    }, seconds);
  await page.evaluate(() => {
    const api = window.__SACK_V2_INPUT__;
    api.freezeCapture(true); // Avoid simulation time drifting between slow screenshots.
    api.setShot({ x: -25, z: 0, yaw: 0 });
    api.simulate(0.1);
    api.setShot({
      x: -26.9,
      z: 6.95,
      yaw: 0,
      dist: 3.85,
      height: 1.45,
      lookY: 1.05,
      place: "street",
      facing: "back",
      night: false,
    });
  });
  await page.waitForFunction(() => {
    const api = window.__SACK_V2_INPUT__;
    api.simulate(1 / 60);
    return api.benchLine();
  });
  assert.match(await line(0.2), /Tiny/);
  await capture("invitation");
  assert.match(await line(3.4), /dressed/);
  await capture("reply");
  await line(2.05);
  await capture("laugh");
  console.log("PASS: neighbors take turns on the bench");
  const home = await page.evaluate(() => {
    const api = window.__SACK_V2_INPUT__;
    const waiting = api.peds().filter((p) => p.x > 69 && p.x < 78 && p.z < -60.7 && p.z > -62);
    api.setShot({
      x: 74,
      z: -58.75,
      yaw: Math.PI,
      dist: 4.25,
      height: 1.75,
      lookY: 1.4,
      place: "street",
      facing: "back",
      night: true,
    });
    return waiting;
  });
  console.log("Waiting:", home);
  assert.equal(home.length, 4);
  const names = home.map((p) => p.id);
  for (const id of ["ped-lavender-fan", "ped-yellow-fan"]) assert.ok(names.includes(id));
  assert.equal(await line(0.1), "");
  await capture("doors");
  const advance = (seconds) =>
    page.evaluate(
      ({ names, seconds }) => {
        const api = window.__SACK_V2_INPUT__;
        api.simulate(seconds);
        return api.peds().filter((p) => names.includes(p.id));
      },
      { names, seconds },
    );
  const midway = await advance(1.15);
  await capture("arriving");
  const near = await advance(4.5);
  console.log("Arrived:", near);
  for (const [i, p] of near.entries()) {
    const d = (v) => Math.abs(v.x - 74);
    assert.ok(d(p) < d(midway[i]) && d(midway[i]) < d(home[i]), p.id + " should approach on foot");
    assert.ok(d(p) < 2.3 && d(p) >= 0.8 && p.z < -60.7, p.id + " must leave an aisle");
  }
  assert.deepEqual(await advance(4), near, "no pacing while waiting");
  await capture("marquee");
  await page.getByTestId("interaction-prompt").filter({ hasText: /Tiny/i }).waitFor();
  await page.evaluate(() => window.__SACK_V2_INPUT__.setPos(62, -59));
  assert.deepEqual(await advance(3), near, "queue turned around too soon");
  await page.evaluate(() => window.__SACK_V2_INPUT__.setPos(50, -59));
  assert.deepEqual(await advance(6), home, "visitors should disperse when Benji walks away");
  console.log("PASS: four fans approach the marquee, leave an aisle, hold, then disperse");
  const walk = await page.evaluate(() => {
    const api = window.__SACK_V2_INPUT__;
    const push = (x, z, away) => {
      api.setShot({ x, z, yaw: Math.PI, place: "street", night: false });
      api.setStick(0, away);
      api.simulate(1);
      const { player, cam } = api.cameraState();
      const moving = !!api.spriteState().player.stride;
      api.setStick(0, 0);
      api.simulate(0.7);
      return { z: player.z, distance: Math.hypot(player.x - cam.x, player.z - cam.z), moving };
    };
    return [push(1, -64, -0.4), push(-3, -64, 0.4), push(-3, -65, -0.2)];
  });
  assert.ok(walk[0].z <= -63.3 && walk[0].z > -63.5 && !walk[0].moving, "bench collision");
  assert.ok(walk[1].z >= -65.8 && walk[1].z < -65.6 && !walk[1].moving, "rail collision");
  assert.ok(walk[2].moving && walk[2].z > -63, "clear promenade");
  assert.ok(
    walk.every((p) => p.distance > 4),
    "camera collapsed over Benji",
  );
  await capture("riverfront");
  console.log("PASS: bench and railing stop feet, not the camera");
  assert.deepEqual(errors, []);
} finally {
  await closeBrowser(browser);
  clearGuard();
}
