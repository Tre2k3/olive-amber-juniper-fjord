// Exercise the in-game clock, routes and street conversations in the production renderer.
import assert from "node:assert/strict";
import { closeBrowser, installHardTimeout, launchBrowser, preparePage } from "./smoke-lib.mjs";

process.env.SMOKE_HEADED ??= "0";
const clearGuard = installHardTimeout("Daily life");
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 648 }, hasTouch: true });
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
    () => window.__SACK_V2_INPUT__?.routines && window.__SACK_LOAD_DIAG__?.().frames > 1,
    null,
    { timeout: 120000 },
  );
  const capture = async (name) => {
    if (process.env.CAPTURE_QA !== "1") return;
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    await page.screenshot({
      path: "/workspace/screenshots/daily/" + name + ".png",
      timeout: 60000,
    });
  };
  const frame = (seconds = 0.1) =>
    page.evaluate((dt) => {
      const api = window.__SACK_V2_INPUT__;
      api.simulate(dt);
      return {
        ...api.routines(),
        line: api.benchLine(),
        dialogue: window.__SACK_V2__.dialogue,
      };
    }, seconds);
  const position = (x, z, options = {}) =>
    page.evaluate(
      ({ x, z, options }) => {
        window.__SACK_V2_INPUT__.setShot({
          x,
          z,
          yaw: Math.PI,
          place: "street",
          facing: "back",
          dist: 4,
          height: 1.6,
          lookY: 1.12,
          ...options,
        });
      },
      { x, z, options },
    );
  const skip = () => page.evaluate(() => window.__SACK_V2_INPUT__.toggleNight());
  await page.evaluate(() => window.__SACK_V2_INPUT__.freezeCapture(true));
  await position(-24, 0, { night: false });
  const start = await frame();
  assert.equal(start.period, "day");
  console.log("Active walkers:", start.people.map((p) => p.id).join(", "));
  assert.equal(new Set(start.people.map((p) => p.id)).size, 12);
  for (const [name, x, z, opener, reply] of [
    ["court", 57.72, -12.28, /got next/, /ball/],
    ["beale", 43.8, -60.28, /piano/, /nephew/],
    ["food", 67.5, 19.62, /lunch/, /Veli/],
  ]) {
    await position(x, z);
    await page.waitForFunction(() => {
      const api = window.__SACK_V2_INPUT__;
      api.simulate(1 / 60);
      return api.benchLine();
    });
    assert.match((await frame(0.32)).line, opener);
    await capture(name);
    assert.match((await frame(3.4)).line, reply);
    console.log("PASS: greeting and reply at", name);
  }
  await position(56.4, -16);
  assert.equal((await frame()).line, "", "No captions through the fence");
  await position(0, 201.2, { place: "home" });
  const indoor = await frame();
  assert.equal((await frame(4)).minute, indoor.minute, "Clock paused inside");
  await position(60, -43, { night: false });
  const before = await frame();
  await skip();
  const after = await frame(0.05);
  assert.equal(after.period, "golden");
  for (const p of after.people) {
    const prev = before.people.find((other) => other.id === p.id);
    assert.ok(Math.hypot(p.x - prev.x, p.z - prev.z) < 0.35, "No teleport: " + p.name);
  }
  const sunset = await frame(14);
  const settled = sunset.people.filter((p) => p.settled);
  console.log(
    "Sunset arrivals:",
    settled.map((p) => p.name),
  );
  assert.ok(settled.length >= 6, "The evening meetups should be underway");
  for (const who of ["Elle", "Shay"])
    assert.ok(
      settled.some((p) => p.name === who),
      who,
    );
  await position(23.62, -5.65);
  await frame(0.2);
  await capture("meetup");
  await frame(12);
  await position(43.8, -60.28);
  const dark = await frame();
  assert.equal(dark.period, "night", "Sunset should become night without a manual skip");
  assert.match(dark.line, /knee/);
  await capture("after-dark");
  await skip();
  assert.equal((await frame()).period, "morning");
  await skip();
  await position(60, -43);
  const noon = await frame();
  assert.equal(noon.period, "day");
  const cam = noon.people.find((p) => p.name === "Cam");
  await position(cam.x - 0.98, cam.z - 0.9, { yaw: 0, dist: 3.8 });
  await page.evaluate(() => window.__SACK_V2_INPUT__.press("KeyE"));
  const chat = await frame(0.25);
  assert.match(chat.dialogue, /^Cam — .*marquee/);
  assert.ok(chat.people.some((p) => p.name === "Cam" && p.talking));
  await capture("talk");
  const end = await frame(8);
  assert.ok(!end.people.some((p) => p.talking), "Rejoined walk");
  assert.ok(end.minute > noon.minute, "Clock runs outdoors");
  await position(60, -43);
  const resumed = await frame(4);
  const walked = resumed.people.find((p) => p.name === "Cam");
  assert.ok(Math.abs(walked.x - cam.x) > 0.4, "Cam should walk away after his line");
  console.log("PASS: natural movement, meetup, night dialogue, four periods, talk and resume");
  await page.setViewportSize({ width: 844, height: 390 });
  await position(60, -43, { night: false });
  const tap = (name) => page.getByRole("button", { name, exact: true }).tap({ timeout: 45000 });
  await tap("N");
  assert.equal((await frame(12)).period, "golden");
  await position(23.62, -5.65);
  await frame();
  await tap("E");
  assert.match((await frame()).dialogue, /^Shay — /);
  await capture("landscape-talk");
  await page.setViewportSize({ width: 390, height: 844 });
  await frame(5);
  await tap("N");
  await tap("N");
  await position(43.8, -60.28);
  const morning = await frame();
  assert.equal(morning.period, "morning");
  assert.match(morning.line, /piano/);
  await capture("portrait-morning");
  const wallet = await page.locator(".hud-wallet > :nth-child(2)").boundingBox();
  const mission = await page.locator(".hud-objective").boundingBox();
  assert.ok(wallet.y + wallet.height <= mission.y, "Clock and objective must not overlap");
  console.log("PASS: landscape time and talk buttons, portrait morning HUD");
  assert.deepEqual(errors, []);
} finally {
  await closeBrowser(browser);
  clearGuard();
}
