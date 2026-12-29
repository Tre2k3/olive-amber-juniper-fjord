// CAPTURE_QA=1 saves a street-level shot of each resident from the running game.
import assert from "node:assert/strict";
import { closeBrowser, installHardTimeout, launchBrowser, preparePage } from "./smoke-lib.mjs";

const residents = [
  { id: "ped-sunset-skater", axis: "z", min: -28, max: -19.5, lane: 78.45, yaw: -Math.PI / 2 },
  { id: "ped-river-jogger", axis: "x", min: -11, max: 8.5, lane: -65.38, yaw: Math.PI },
  { id: "ped-denim-photographer", axis: "x", min: 65.2, max: 69.8, lane: -48.25, yaw: 0 },
  { id: "ped-olive-shopper", axis: "x", min: 19.65, max: 22.1, lane: -7.35, yaw: Math.PI },
];

process.env.SMOKE_HEADED ??= "0";
const clearGuard = installHardTimeout("Neighborhood cast");
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await preparePage(page, { mouseControls: false });
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:8080/", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => window.__SACK_V2_INPUT__?.peds && window.__SACK_LOAD_DIAG__?.().frames > 1,
    null,
    { timeout: 120000 },
  );
  await page.waitForFunction(
    (ids) => {
      const { actors } = window.__SACK_V2_INPUT__.spriteState();
      return ids.every((id) => {
        const actor = actors.find((a) => a.id === id);
        return ["front", "back", "left", "right", "walk"].every((v) => actor?.views[v]?.loaded);
      });
    },
    residents.map((r) => r.id),
    { timeout: 60000 },
  );
  const actors = await page.evaluate(() => window.__SACK_V2_INPUT__.spriteState().actors);
  const ids = actors.map((a) => a.id).filter((id) => id.startsWith("ped-"));
  assert.equal(new Set(ids).size, ids.length, "A pedestrian appears in two places");
  for (const { id } of residents) {
    const folder = id.slice(4).replaceAll("-", "_");
    const actor = actors.find((a) => a.id === id);
    for (const view of ["front", "back", "left", "right", "walk"]) {
      assert.equal(
        new URL(actor.views[view].src).pathname,
        `/game-v2/characters/pedestrians/${folder}/${view}.webp`,
        id + "/" + view,
      );
    }
  }
  console.log(`PASS: ${ids.length} unique pedestrians, all 20 new textures loaded`);

  // Fixed game time: the slowest round trip takes about 22 seconds including stops.
  const samples = await page.evaluate(() => {
    const api = window.__SACK_V2_INPUT__;
    return Array.from({ length: 120 }, () => {
      api.simulate(0.25);
      return api.peds();
    });
  });
  for (const { id, axis, min, max, lane } of residents) {
    const path = samples.map((frame) => frame.find((p) => p.id === id));
    const across = axis === "x" ? "z" : "x";
    assert.ok(
      path.every((p) => Math.abs(p[across] - lane) < 0.1),
      id + " left the walk",
    );
    const points = path.map((p) => p[axis]);
    for (const end of [min, max]) {
      const atEnd = (v) => Math.abs(v - end) < 0.1;
      assert.ok(
        points.some((v, i) => atEnd(v) && atEnd(points[i + 1]) && atEnd(points[i + 2])),
        id + " did not stop at " + end,
      );
    }
  }
  console.log("PASS: four sidewalk routes, both stops reached and held");

  for (const { id, yaw } of residents) {
    const actor = await page.evaluate(
      async ({ id, yaw }) => {
        const api = window.__SACK_V2_INPUT__;
        const p = api.peds().find((a) => a.id === id);
        const offset = id === "ped-river-jogger" ? 1.6 : 1.12;
        api.setShot({
          place: "street",
          x: p.x + offset * Math.cos(yaw) - 0.75 * Math.sin(yaw),
          z: p.z - offset * Math.sin(yaw) - 0.75 * Math.cos(yaw),
          yaw,
          facing: "back",
          night: false,
          dist: 3.4,
          height: 1.35,
          lookY: 1,
        });
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        return api.spriteState().actors.find((a) => a.id === id);
      },
      { id, yaw },
    );
    if (process.env.CAPTURE_QA === "1")
      await page.screenshot({
        path: `/workspace/screenshots/neighborhood-cast/${id}.png`,
        timeout: 60000,
      });
    const { left, right, top, bottom } = actor.screenBounds;
    assert.ok(actor.visible && actor.opacity === 1 && actor.loaded, id + " not rendered");
    assert.ok(left >= 0 && right <= 1280 && top >= 0 && bottom <= 720, id + " outside camera");
    console.log("PASS: " + id + " in frame, " + actor.pose);
  }
  // Turn into the direction of travel and watch for the live stride texture.
  for (const { id, axis } of residents) {
    const sawWalk = await page.evaluate(
      ({ id, axis }) => {
        const api = window.__SACK_V2_INPUT__;
        const actor = () => api.spriteState().actors.find((a) => a.id === id);
        for (let i = 0; i < 80; i++) {
          const before = actor();
          api.simulate(0.1);
          const after = actor();
          const delta = after[axis] - before[axis];
          if (Math.abs(delta) < 0.04) continue;
          const dir = Math.sign(delta);
          api.setShot({
            place: "street",
            x: after.x + (axis === "x" ? dir : 0.8),
            z: after.z + (axis === "z" ? dir : 0.8),
            yaw: axis === "x" ? (-dir * Math.PI) / 2 : dir === 1 ? Math.PI : 0,
            dist: 3.4,
          });
          api.simulate(1 / 60);
          const frame = actor();
          if (
            frame.visible &&
            frame.pose === "front-walk" &&
            new URL(frame.src).pathname.endsWith("/walk.webp")
          )
            return true;
        }
        return false;
      },
      { id, axis },
    );
    assert.ok(sawWalk, id + " did not display a moving stride");
  }
  console.log("PASS: four approaching pedestrians used their walk frames");
  assert.deepEqual(errors, []);
} finally {
  await closeBrowser(browser);
  clearGuard();
}
