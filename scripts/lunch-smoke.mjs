import assert from "node:assert/strict";
import { closeBrowser, installHardTimeout, launchBrowser, preparePage } from "./smoke-lib.mjs";

process.env.SMOKE_HEADED ??= "0";
const clearGuard = installHardTimeout("Lunch rush");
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
    () => window.__SACK_V2_INPUT__?.lunch && window.__SACK_LOAD_DIAG__?.().frames > 1,
    null,
    { timeout: 120000 },
  );
  const result = await page.evaluate(() => {
    const api = window.__SACK_V2_INPUT__;
    api.freezeCapture(true);
    api.setShot({ place: "street", x: 70, z: 22.4, yaw: 0, night: false, dollars: 240 });
    const guests = api.lunch().guests.map(() => ({
      phases: [],
      poses: [],
      bites: 0,
      tray: false,
      visits: 0,
      server: null,
    }));
    let preempted = false;
    let queued = false;
    let reply = false;
    let returned = false;
    for (let frame = 0; frame < 820; frame++) {
      if (frame === 272)
        api.setShot({
          place: "street",
          x: 72.5,
          z: 19.65,
          yaw: Math.PI,
          dist: 3.25,
          height: 1.7,
          lookY: 1.07,
        });
      api.simulate(0.1);
      const snap = api.lunch();
      if (!snap.visible) throw Error("Customers not loaded");
      const at = snap.guests.filter((g) => g.truck === "brothers");
      const serving = at.filter((g) => g.phase === "receive" || g.phase === "order");
      if (serving.length > 1) throw Error("Two orders at one window");
      if (serving.length && at.some((g) => g.phase === "queue")) queued = true;
      if (snap.line.includes("said ONE")) reply = true;
      snap.guests.forEach((g, i) => {
        const record = guests[i];
        record.visits = g.visits;
        if (!record.phases.includes(g.phase)) record.phases.push(g.phase);
        if (g.visits) return;
        if (!record.poses.includes(g.pose)) record.poses.push(g.pose);
        record.bites = Math.max(record.bites, g.bites);
        if (g.phase === "receive" && g.t > 2.5 && g.t < 3.05 && g.tray) record.tray = true;
        if (g.pose === "pickup") record.server = g.brother;
      });
      // Take priority during the physical handoff, then let the queue resume.
      if (!preempted && serving[0]?.phase === "receive" && serving[0].t > 2.5) {
        api.press("KeyE");
        api.simulate(0.1);
        const menu = api.foodCourtState();
        const waiting = api.lunch().guests.filter((g) => g.truck === "brothers");
        if (menu.open !== "brothers" || menu.box || waiting.some((g) => g.phase !== "queue"))
          throw Error("Player did not get a free counter: " + JSON.stringify([menu, waiting]));
        api.press("FoodClose");
        preempted = true;
      }
      if (
        guests.every((g) => g.visits && g.phases.includes("break")) &&
        snap.guests.every((g) => g.phase !== "break" && g.phase !== "leave")
      ) {
        returned = true;
        break;
      }
    }
    const before = window.__SACK_V2__.dollars;
    api.setShot({ place: "street", x: 70, z: 22.4, yaw: 0 });
    api.press("KeyE");
    api.simulate(0.1);
    api.press("FoodOrder:brothers:0");
    api.simulate(0.1);
    const paid = before - window.__SACK_V2__.dollars;
    return { guests, preempted, queued, reply, before, paid, returned };
  });
  console.log(JSON.stringify(result));
  assert.ok(result.preempted && result.queued && result.reply && result.returned);
  assert.equal(result.before, 240);
  assert.equal(result.paid, 12);
  assert.equal(result.guests.length, 4);
  assert.deepEqual([result.guests[2].server, result.guests[1].server], [0, 1]);
  for (const g of result.guests) {
    // A free window can clear the queue within one sample.
    assert.deepEqual(
      g.phases.filter((p) => p !== "queue"),
      ["approach", "stepUp", "order", "receive", "carry", "sit", "dine", "leave", "break"],
    );
    assert.ok(g.tray && g.visits > 0);
    assert.equal(g.bites, 3);
    for (const pose of ["reach", "pickup", "chat", "listen", "eat"])
      assert.ok(g.poses.includes(pose), pose);
    assert.ok(g.poses.includes("hold") || g.poses.includes("takeout"));
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: all three trucks, live queue interruption, handoffs, shared meals, departures and player payment",
  );
} finally {
  await closeBrowser(browser);
  clearGuard();
}
