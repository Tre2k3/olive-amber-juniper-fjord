import * as THREE from "three";
import { BALL_R, LANE_LENGTH, RACK, freshRoll, tickRoll } from "../play/bowling";
import type { SliceWorld } from "./slice";

/** A pair of regulars taking practice throws on lane two. Lane three, Benji’s
 * controls, score, rewards and sound cues belong entirely to the player. */
export function buildVenueLife(world: SliceWorld) {
  const entrance = world.exterior.getObjectByName("901-bowl-entrance");
  const apron = world.exterior.getObjectByName("901-bowl-camera-floor");
  const frameLane = (active: boolean) => {
    if (entrance) entrance.visible = !active;
    if (apron) apron.visible = active;
  };
  const lane = world.districts.bowlDoor.x - 2.3;
  const line = -18.15;
  const deck = 0.15;
  const pins = world.exterior.children.filter((m) => m.name === "lane-two-pin");
  // Move two otherwise stationary extras off the HQ rope, not duplicate sprites.
  const regulars = world.pedestrians.filter((ped) =>
    ["ped-jersey-teen-boy", "ped-locs-leather-woman"].includes(ped.userData.asset?.id),
  );
  if (regulars.length !== 2 || pins.length !== RACK.length)
    return { frameLane, update() {}, state: () => null };
  const rack = new THREE.Group();
  rack.name = "901-practice-lane";
  rack.userData.dynamic = true;
  for (const [i, pin] of pins.entries()) {
    pin.position.set(lane + RACK[i].u, deck, line - LANE_LENGTH - RACK[i].s);
    rack.add(pin);
  }
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xad2680, roughness: 0.25, metalness: 0.16 }),
  );
  const grip = new THREE.MeshBasicMaterial({ color: 0x1e1122 });
  const hole = new THREE.SphereGeometry(0.014, 6, 5);
  for (const x of [-1, 0, 1]) {
    const finger = new THREE.Mesh(hole, grip);
    finger.position.set(x * 0.025, x ? 0.023 : -0.024, BALL_R - 0.007);
    ball.add(finger);
  }
  rack.add(ball);
  world.exterior.add(rack);

  let turn = 0;
  let time = 0;
  const fresh = () => {
    const roll = freshRoll(
      RACK.map(() => true),
      turn + 1,
    );
    roll.aim = [-0.42, 0.12, -0.27, -0.05][turn % 4];
    return roll;
  };
  let roll = fresh();
  const smooth = THREE.MathUtils.smoothstep;
  const duration = 7.8;
  const start = 1.38;

  function update(dt: number, player: THREE.Vector3) {
    // Freeze the lane when it's out of view; don't run offscreen pin physics.
    rack.visible = Math.abs(player.x - lane) < 23 && Math.abs(player.z + 20) < 23;
    if (!rack.visible && time > 0) return;
    time += dt;
    if (time >= duration) {
      time -= duration;
      turn++;
      roll = fresh();
    }
    if (time >= start && roll.phase !== "done")
      tickRoll(roll, { dt, hold: roll.approach < (turn % 2 ? 0.71 : 0.76), steer: 0 });

    const active = regulars[turn % 2];
    const friend = regulars[1 - (turn % 2)];
    const aimX = lane + roll.aim * 0.46;
    const step = smooth(time, 0, start);
    const swing = Math.min(1, roll.approach / (turn % 2 ? 0.71 : 0.76));
    const leave = smooth(time, 4.6, 6.6);
    const join = smooth(time, 6.1, duration);
    const shifted = smooth(time, 3.6, 5.15);
    // The outgoing bowler crosses behind the line before returning to their
    // friend. The friend steps into the open approach after it clears.
    function move(ped: THREE.Group, x: number, z: number, lookX: number, lookZ: number) {
      const dx = x - ped.position.x;
      const dz = z - ped.position.z;
      const distance = Math.hypot(dx, dz);
      const speed = distance < 0.5 && dt > 0 ? distance / dt : 0;
      const data = ped.userData;
      data.gait = speed;
      data.phase = (data.phase ?? 0) + (speed * dt) / 0.74;
      data.heading = speed > 0.2 ? Math.atan2(dx, dz) : Math.atan2(lookX - x, lookZ - z);
      ped.position.set(x, deck, z);
    }
    const x = THREE.MathUtils.lerp(lane - 0.94, aimX - 0.235, step);
    move(
      active,
      THREE.MathUtils.lerp(x, lane - 2.6, leave),
      -16.82 - swing * 1.12 + leave * 0.32 + join * 0.8,
      leave > 0.5 ? lane - 0.94 : lane,
      leave > 0.5 ? -16.82 : -29.3,
    );
    move(
      friend,
      lane - 2.6 + 1.66 * join,
      -16.82 + 0.19 * shifted * (1 - join),
      lane,
      time < 4.4 ? -29.3 : -17.9,
    );

    const b = roll.ball;
    ball.visible = roll.phase !== "done" && time > 0.9;
    if (!b) {
      const pickup = smooth(time, 0.9, start);
      ball.position.set(
        THREE.MathUtils.lerp(lane - 1.15, aimX, pickup),
        THREE.MathUtils.lerp(0.94, deck + BALL_R, swing ** 4),
        THREE.MathUtils.lerp(-18.98, active.position.z, pickup) +
          Math.sin(swing * Math.PI) * 0.21 -
          0.21 * swing,
      );
      ball.rotation.set(0, 0, 0);
    } else {
      ball.position.set(lane + b.u, deck + BALL_R, line - b.s);
      ball.rotation.x = -b.s / BALL_R;
    }
    const lift = smooth(time, 5.3, 6.05) - smooth(time, 6.35, 7.15);
    pins.forEach((pin, i) => {
      const down = roll.fallen[i] && time < 6.1;
      const tilt = down ? THREE.MathUtils.damp(-pin.rotation.x, 1.47, 11, dt) : 0;
      pin.rotation.x = -tilt;
      pin.rotation.z = Math.sign(-RACK[i].u) * tilt * 0.27;
      pin.position.y = deck + Math.sin(tilt) * 0.09 + lift * 1.95;
    });
  }
  // Position both people in the alley before the first render or collision step.
  update(0, regulars[0].position);
  return {
    frameLane,
    update,
    state: () => ({
      turn,
      time,
      phase: roll.phase,
      actor: regulars[turn % 2].userData.asset.id,
      bowlers: regulars.map((p) => ({ x: p.position.x, z: p.position.z, gait: p.userData.gait })),
      ball: ball.visible ? ball.position.toArray() : null,
      fallen: pins.filter((pin) => pin.rotation.x < -0.1).length,
    }),
  };
}
