import * as THREE from "three";
import type { SliceWorld } from "./slice";
import type { FoodVendor } from "../play/food-court";
import { dinerMaterial, dinerSprite, type DinerPose } from "./diner-sprite";
import { positionSpeech, speechBalloon } from "./bench-chat";
import { neighborWindowX, RECEIVED_AT, serveNeighbor } from "./counter-animation";
import { bench } from "./kits/props";

type Truck = FoodVendor | "veli";
type Point = [number, number];
type Phase =
  | "approach"
  | "queue"
  | "stepUp"
  | "order"
  | "receive"
  | "carry"
  | "sit"
  | "dine"
  | "leave"
  | "break";
const clamp = THREE.MathUtils.clamp,
  smooth = THREE.MathUtils.smoothstep;
const customers = [
  {
    name: "Reese",
    truck: "veli",
    ask: "Ten lemon pepper,|all flats.",
    reply: "Got you.|Extra napkins!",
  },
  {
    name: "Jada",
    truck: "brothers",
    ask: "Wing plate|and fries, please.",
    reply: "Hot fries,|coming right up.",
  },
  {
    name: "Duke",
    truck: "brothers",
    ask: "Let me get|a wing plate.",
    reply: "Fresh batch.|Watch that sauce!",
  },
  {
    name: "Kim",
    truck: "catch901",
    ask: "One fish plate,|please.",
    reply: "Got your fish.|Tartar on the side.",
  },
] as const;
const conversations = [
  [
    "Try one of mine.",
    "You said ONE,|right?",
    "Where’d my|fries go?",
    "I thought we|were sharing!",
    "Tiny’s on later.",
    "Save me a spot|up front.",
  ],
  [
    "How’s that fish?",
    "Crispy all the|way through.",
    "Trade you a wing.",
    "Make it two.",
    "Bowling after this?",
    "Loser buys|next time.",
  ],
];

function tableAt(world: SliceWorld, x: number) {
  const seat = new THREE.Group();
  seat.position.set(x, 0.18, 17.42);
  seat.scale.set(1.36, 0.82, 1);
  bench(0, 0, 0, seat);
  world.exterior.add(seat);
  world.solids.street.push({
    minX: x - 1.1,
    maxX: x + 1.1,
    minZ: 17.14,
    maxZ: 17.92,
    cameraBlock: false,
  });
}

// An open lunch box with a hinged lid and three pieces that disappear on bites.
function lunchBox(parent: THREE.Group, fish: boolean) {
  const group = new THREE.Group();
  group.visible = false;
  const paper = new THREE.MeshStandardMaterial({ color: 0xfff8ea });
  const red = new THREE.MeshStandardMaterial({ color: 0xd13624 });
  const golden = new THREE.MeshStandardMaterial({ color: fish ? 0xebac43 : 0xb84c14 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.062, 0.29), paper);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.396, 0.018, 0.296), red);
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.035, 0.145);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.025, 0.29), paper);
  lid.position.z = -0.145;
  hinge.add(lid);
  const pieces = Array.from({ length: 3 }, (_, i) => {
    const piece = new THREE.Mesh(new THREE.IcosahedronGeometry(0.061, 0), golden);
    piece.scale.set(0.85, 0.86, fish ? 1.8 : 1.42);
    piece.position.set(0.11 * (i - 1), 0.075, 0.033 * (i % 2 ? 1 : -1));
    piece.rotation.y = (i - 1) * 0.2;
    group.add(piece);
    return piece;
  });
  group.add(base, stripe, hinge);
  parent.add(group);
  return (start: THREE.Vector3, seat: number, progress: number, bites: number) => {
    group.visible = progress > 0;
    if (!group.visible) return;
    const p = smooth(progress, 0, 0.72);
    group.position.set(
      THREE.MathUtils.lerp(start.x, seat, p),
      THREE.MathUtils.lerp(start.y, 0.855, p),
      THREE.MathUtils.lerp(start.z, 18.25, p),
    );
    hinge.rotation.x = 2.9 * smooth(progress, 0.68, 1);
    pieces.forEach((piece, i) => (piece.visible = progress > 0.75 && i >= bites));
  };
}

export function buildLunch(world: SliceWorld, trucks: Record<Truck, THREE.Group>) {
  const street = world.exterior,
    area = new THREE.Group();
  area.name = "lunch-rush";
  street.add(area);
  const tables = [74, 80];
  for (const x of tables) tableAt(world, x);
  const art = dinerMaterial();
  world.figureMats.push(art);
  const balloon = speechBalloon();
  area.add(balloon.sprite);
  const waiting: Record<Truck, number[]> = { veli: [], brothers: [], catch901: [] };
  let nextBrother = 0;
  const people = customers.map(({ name, truck, ask, reply }, id) => {
    const pair = id >> 1,
      side = id % 2 ? 1 : -1;
    const tx = tables[pair]!,
      seat = tx + side * 0.54,
      aisle = tx + side * 1.92;
    const door = 70.44 + id * 0.96;
    const queueX = trucks[truck].position.x + (id === 0 ? 0.79 : id === 1 ? -1.18 : 1.22);
    const entry = [63.9, 68.2, 71.87, 76.16][id]!;
    const route: Point[] = [
      [door, 15.7],
      [entry, 16.15],
      [entry, 20.45],
      [queueX, 21.7],
    ];
    const avatar = dinerSprite(id, area, art);
    avatar.group.name = name;
    const carton = lunchBox(area, truck === "catch901");
    const boxStart = new THREE.Vector3();
    return {
      name,
      truck,
      ask,
      reply,
      id,
      pair,
      side,
      seat,
      aisle,
      route,
      avatar,
      carton,
      boxStart,
      x: door,
      z: [13.15, 11.9, 9.4, 11.9][id]!,
      homeZ: [13.15, 11.9, 9.4, 11.9][id]!,
      door,
      queueX,
      dx: 0,
      dz: 1,
      phase: "approach" as Phase,
      path: route.slice(),
      t: 0,
      step: 0,
      speed: [1.72, 1.3, 1.49, 1.18][id]!,
      brother: 0,
      bites: 0,
      visits: 0,
    };
  });
  type Guest = (typeof people)[number];
  function change(g: Guest, phase: Phase, path: Point[] = []) {
    g.t = 0;
    g.phase = phase;
    g.path = path;
  }
  function walk(g: Guest, dt: number) {
    const [x, z] = g.path[0]!;
    const dx = x - g.x,
      dz = z - g.z,
      d = Math.hypot(dx, dz);
    const step = Math.min(d, g.speed * dt * (g.phase === "carry" ? 0.85 : 1));
    if (d > 0.0001) {
      g.dx = dx / d;
      g.dz = dz / d;
      g.x += step * g.dx;
      g.z += step * g.dz;
      g.step += step / 0.64;
    }
    if (d <= step) g.path.shift();
    return g.path.length === 0;
  }

  const meals = [0, 0];
  // Each window serves a single line. Player orders take priority and never
  // share inventory, payment, receiver sprites or the NPCs' turn counter.
  function advance(g: Guest, dt: number, reserved: Truck | null) {
    const line = waiting[g.truck];
    g.t += dt;
    if (
      reserved === g.truck &&
      (g.phase === "stepUp" || g.phase === "order" || g.phase === "receive")
    ) {
      if (g.phase === "receive" && g.t >= RECEIVED_AT) collect(g);
      else change(g, "queue", [[g.queueX, 21.72]]);
    }
    switch (g.phase) {
      case "approach":
        if (walk(g, dt)) {
          line.push(g.id);
          change(g, "queue");
        }
        break;
      case "queue":
        if (g.path.length) {
          walk(g, dt);
          break;
        }
        if (line[0] === g.id && reserved !== g.truck) {
          g.brother = nextBrother;
          const at = neighborWindowX(g.truck, g.brother);
          change(g, "stepUp", [[at + (g.id === 1 ? -1 : 1) * 0.66, 23.29]]);
        }
        break;
      case "stepUp":
        if (walk(g, dt)) change(g, "order");
        break;
      case "order":
        if (g.t > 1.85) change(g, "receive");
        break;
      case "receive":
        if (g.t >= 4) collect(g);
        break;
      case "carry":
        if (walk(g, dt)) {
          g.boxStart.set(g.seat, 1.2, g.z + 0.09);
          change(g, "sit");
        }
        break;
      case "sit":
        if (g.t >= 0.85) change(g, "dine");
        break;
      case "dine":
        break;
      case "leave":
        if (walk(g, dt)) change(g, "break");
        break;
      case "break":
        if (g.t > 3 + g.id * 1.4) {
          g.bites = 0;
          change(g, "approach", g.route.slice());
        }
    }
  }
  function collect(g: Guest) {
    waiting[g.truck].shift();
    if (g.truck === "brothers") nextBrother = 1 - g.brother;
    // Walk around the ends, then slide onto the bench from the open side.
    change(g, "carry", [
      [g.x + (g.id === 1 ? 0 : 1), 22.15],
      [g.aisle, 20.25],
      [g.aisle, 17.68],
      [g.seat, 17.68],
    ]);
  }

  const view = new THREE.Vector3();
  let closest = 0;
  function speak(
    g: Guest,
    line: string,
    player: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    staff = false,
  ) {
    const distance = Math.hypot(player.x - g.x, player.z - g.z);
    if (distance > closest) return;
    const counter = g.phase === "receive" || g.phase === "order";
    const x = staff ? neighborWindowX(g.truck, g.brother) : g.x;
    view.set(x, staff ? 2.85 : counter ? 2.12 : 1.91, staff ? 24.55 : g.z);
    view.project(camera);
    if (view.z > 1 || view.z < 0 || Math.abs(view.x) > 0.99 || view.y > 0.87 || view.y < -0.95)
      return;
    closest = distance;
    balloon.sprite.visible = true;
    balloon.say(line);
    balloon.sprite.position.set(x, staff ? 2.85 : counter ? 2.12 : 1.91, staff ? 24.55 : g.z);
    positionSpeech(balloon, camera, balloon.sprite.position.distanceTo(camera.position));
    // The person at the window is taller on screen than the customer.
    // Lift the reply past the server's face without moving its tail sideways.
    if (counter && !staff) {
      const bubble = balloon.sprite.position;
      balloon.view.copy(bubble).project(camera);
      view.set(neighborWindowX(g.truck, g.brother), 2.94, 24.55).project(camera);
      if (view.z > 0 && view.z < 1 && view.y > balloon.view.y && view.y < 0.76) {
        balloon.view.y = view.y;
        bubble.copy(balloon.view.unproject(camera));
      }
    }
  }

  function present(
    g: Guest,
    player: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    reserved: Truck | null,
  ) {
    const { phase, t, avatar, x, z, id, side } = g;
    const dx = camera.position.x - x,
      dz = camera.position.z - z;
    const angle = Math.atan2(dx, dz);
    const forward = (g.dx * dx + g.dz * dz) / Math.max(0.1, Math.hypot(dx, dz));
    const moving = g.path.length > 0;
    const carrying = phase === "carry";
    const counter = phase === "order" || phase === "receive";
    const eating = phase === "dine" || phase === "sit";
    let sign = 1;
    let scale = 1;
    let pose: DinerPose = forward < -0.7 ? "back" : carrying ? "hold" : "front";
    if (moving && Math.abs(forward) < 0.73) {
      sign = Math.sign(g.dx * dz - g.dz * dx) || 1;
      pose = carrying ? "takeout" : "walk";
    } else if (counter) {
      // Keep the customer in profile, looking toward their server. Use the
      // same local palm for the flying 3-D carton and the receiving pose.
      const staffX = neighborWindowX(g.truck, g.brother);
      sign = (staffX - x) * dz - (24.72 - z) * dx > 0 ? 1 : -1;
      pose = phase === "receive" && t >= RECEIVED_AT ? "pickup" : "reach";
      if (phase === "order") speak(g, g.ask, player, camera);
      else if (t < 1.81) speak(g, g.reply, player, camera, true);
      else if (t > RECEIVED_AT) speak(g, "Thank you!", player, camera);
    } else if (phase === "queue" && !moving) {
      pose = "back";
      if (dz > 0) pose = "front";
      if (waiting[g.truck].length > 1 && t < 1.5) speak(g, "You in line?", player, camera);
    } else if (eating) {
      const time = meals[g.pair]!,
        turn = Math.floor(time / 3.15),
        beat = time % 3.15;
      const talking = time > 0 && id % 2 === turn % 2 && beat < 2.65;
      const bite = time > 0 && id % 2 !== turn % 2 && beat > 0.55 && beat < 1.92;
      const bites =
        Math.floor(turn / 2) +
        (turn % 2 !== id % 2 && beat >= 1.4 ? 1 : 0) +
        (turn % 2 === 1 && id % 2 === 1 ? 1 : 0);
      g.bites = Math.min(3, bites);
      scale =
        1 -
        0.21 * smooth(phase === "sit" ? t : 1, 0, 0.47) +
        0.008 * Math.sin(beat * (bite ? 15 : 6));
      if (phase === "sit" && t < 0.21) pose = "hold";
      else if (dz < -0.4) pose = "away";
      else {
        pose = talking ? "chat" : bite ? "eat" : "listen";
        sign = -side;
      }
      if (talking) speak(g, conversations[g.pair]![turn]!, player, camera);
    } else if (phase === "break") pose = dz < 0 ? "back" : "front";
    avatar.show(x, z, angle, pose, sign, g.step, moving, scale);
    // A passing customer between the lens and Benji must not fill the screen.
    const lensDistance = Math.hypot(dx, dz);
    const gap = Math.hypot(x - player.x, z - player.z);
    const obscures = gap < 1.15 && dx * (x - player.x) + dz * (z - player.z) > 0;
    avatar.group.visible = lensDistance > 0.93 && !(obscures && gap < 0.58);
    g.carton(
      g.boxStart,
      g.seat,
      phase === "sit" ? clamp((t - 0.21) / 0.63, 0, 1) : phase === "dine" ? 1 : 0,
      g.bites,
    );
    if (phase === "receive" && g.truck !== reserved)
      serveNeighbor(trucks[g.truck], g.truck, t, avatar.grip, g.brother);
  }

  // Start the first rush on the approach to the plaza. Thereafter keep
  // moving out to the street draw distance so leaving never resets a meal.
  let arrived = false;
  function update(
    dt: number,
    player: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    reserved: Truck | null,
    streetActive: boolean,
  ) {
    if (streetActive && Math.hypot(player.x - 71, player.z - 19) < 19) arrived = true;
    area.visible =
      arrived &&
      streetActive &&
      Math.abs(player.x - 71) < 33 &&
      Math.abs(player.z - 20) < 31 &&
      !!art.map?.image;
    balloon.sprite.visible = false;
    if (!area.visible) return;
    camera.updateMatrixWorld();
    closest = reserved ? -1 : 6;
    for (const g of people) advance(g, dt, reserved);
    for (let p = 0; p < 2; p++) {
      const a = people[p * 2]!,
        b = people[p * 2 + 1]!;
      if (a.phase !== "dine" || b.phase !== "dine") continue;
      meals[p]! += dt;
      if (meals[p]! < 3.15 * 6) continue;
      meals[p] = 0;
      for (const g of [a, b]) {
        g.visits++;
        change(g, "leave", [
          [g.aisle, 17.68],
          [g.aisle, 15.3],
          [g.door, 14],
          [g.door, g.homeZ],
        ]);
      }
    }
    for (const g of people) present(g, player, camera, reserved);
    if (balloon.sprite.visible || reserved) world.benchChat.silence();
  }
  return {
    update,
    state: () => ({
      visible: area.visible,
      line: balloon.line(),
      guests: people.map(({ name, x, z, truck, phase, t, brother, avatar, bites, visits }) => ({
        name,
        x,
        z,
        truck,
        phase,
        t,
        brother,
        pose: avatar.pose,
        bites,
        visits,
        tray: trucks[truck].getObjectByName(
          truck === "veli" ? "veli-customer-box" : truck + "-order-tray",
        )?.visible,
      })),
    }),
  };
}
