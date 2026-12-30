import * as THREE from "three";
import type { Solid } from "../core/types";
import { characterMaterial, solePlane, solidCutout } from "./feet";
import { bench } from "./kits/props";

const turnSeconds = 3.4;
type Period = "day" | "golden" | "night";
type Bench = {
  atlas: string;
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  fenceZ?: number;
  opener?: Record<Period, [string, string]>;
  exchange: string[];
};

// The apron, the JUKE frontage and the food court are raised above street level.
// Keep these seats against the fence/window/table and out of the walking lanes.
const benches: Bench[] = [
  {
    atlas: "bench",
    x: -25.4,
    y: 0,
    z: 8.45,
    facing: -1,
    exchange: [
      "Tiny’s on tonight.|You coming?",
      "Baby, I’m already|dressed!",
      "Wings after|the show?",
      "You buying|this time?",
      "I bought the last|two plates!",
      "And ate ’em both!",
    ],
  },
  {
    atlas: "court",
    x: 56.35,
    y: 0.073,
    z: -13.95,
    facing: 1,
    fenceZ: -14.9,
    opener: {
      day: ["We got next?", "Soon as they|find the ball."],
      golden: ["One more before|the lights come on?", "Make it quick.|I’m hungry."],
      night: ["Last game under|the lights?", "You said that|three games ago."],
    },
    exchange: [
      "You see my|crossover?",
      "I saw you lose|a shoe.",
      "Still got the layup.",
      "In one sock!",
    ],
  },
  {
    atlas: "beale",
    x: 42.4,
    y: 0.17,
    z: -61.95,
    facing: 1,
    opener: {
      day: ["Hear that piano?", "Sound check.|That’s my nephew."],
      golden: ["Beale’s lighting up.", "Save me a seat|for Tiny."],
      night: ["How’s your knee|tonight?", "Depends on|the bass line."],
    },
    exchange: [
      "Remember our|first dance?",
      "You stepped on|my shoes.",
      "You kept dancing!",
      "Couldn't get|my feet out!",
    ],
  },
  {
    atlas: "food",
    x: 66,
    y: 0.17,
    z: 17.45,
    facing: 1,
    opener: {
      day: ["What’s for lunch?", "I can smell Veli’s|from here."],
      golden: ["Wings or a|fish plate?", "You get one,|I’ll get the other."],
      night: ["After the show,|we eat.", "I ordered during|the encore."],
    },
    exchange: [
      "You want fries?",
      "No, I’m good.",
      "Then whose hand|is in my bag?",
      "Just checking|the salt!",
    ],
  },
];

// The west picnic table in districts.ts has its top at y = 0.82.
// Match the red-striped takeout boxes handed over at the truck window.
function setTable(street: THREE.Group, x: number) {
  const paper = new THREE.MeshStandardMaterial({ color: 0xf5efdf });
  const red = new THREE.MeshStandardMaterial({ color: 0xcc3029 });
  const lunch = new THREE.Group();
  lunch.position.set(x, 0.82, 18.5);
  street.add(lunch);
  for (const side of [-1, 1]) {
    function put(
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      dx: number,
      y: number,
      z: number,
    ) {
      const item = new THREE.Mesh(geometry, material);
      item.position.set(side * dx, y, z);
      lunch.add(item);
      return item;
    }
    put(new THREE.BoxGeometry(0.35, 0.12, 0.25), paper, 0.47, 0.06, -0.12);
    put(new THREE.BoxGeometry(0.37, 0.02, 0.27), paper, 0.47, 0.13, -0.12);
    put(new THREE.BoxGeometry(0.24, 0.006, 0.15), red, 0.47, 0.143, -0.12);
    put(new THREE.CylinderGeometry(0.078, 0.053, 0.2, 12), red, 0.83, 0.1, 0.02);
    put(new THREE.CylinderGeometry(0.082, 0.082, 0.019, 12), paper, 0.83, 0.21, 0.02);
    put(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 6), paper, 0.84, 0.27, 0.02).rotation.z =
      -side * 0.18;
  }
}

// One balloon for the current speaker; only repaint on a change of turns.
export function speechBalloon() {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 180;
  const ctx = canvas.getContext("2d")!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // Speech is a nearby caption. Draw it after the player and any pedestrians
  // crossing the sidewalk so a passing head can't hide half a sentence.
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, depthWrite: false, depthTest: false }),
  );
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 10;
  sprite.visible = false;
  let line = "";
  function say(remark: string) {
    if (remark === line) return;
    line = remark;
    const lines = remark.split("|");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#121726";
    ctx.strokeStyle = "#ffcf74";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(4, 4, 472, 145, 40);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(217, 149);
    ctx.lineTo(240, 178);
    ctx.lineTo(263, 149);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = "#fff8ed";
    ctx.font = "bold 48px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    lines.forEach((s, i) => ctx.fillText(s, 240, (lines.length === 1 ? 79 : 52) + i * 54, 425));
    map.needsUpdate = true;
  }
  return {
    sprite,
    view: new THREE.Vector3(),
    say,
    line: () => (sprite.visible ? line.replace("|", " ") : ""),
  };
}

export function positionSpeech(
  balloon: ReturnType<typeof speechBalloon>,
  camera: THREE.PerspectiveCamera,
  distance: number,
) {
  const { sprite, view } = balloon;
  // Project the speaker into the current camera. Keep the entire reply inside
  // narrow phone views, but don't pin a caption to an off-screen conversation.
  camera.updateMatrixWorld();
  view.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse);
  const halfView = -view.z / camera.projectionMatrix.elements[0]!;
  if (halfView <= 0 || Math.abs(view.x) > halfView * 1.25) {
    sprite.visible = false;
    return;
  }
  const width = Math.min(halfView * 1.45, THREE.MathUtils.clamp(distance * 0.37, 1.35, 2.9));
  const limit = halfView * 0.94 - width / 2;
  view.x = THREE.MathUtils.clamp(view.x, -limit, limit);
  sprite.position.copy(view.applyMatrix4(camera.matrixWorld));
  sprite.scale.set(width, width * 0.375, 1);
}

function seatPerson(index: number, material: THREE.MeshBasicMaterial, parent: THREE.Group) {
  // Each cell is 265 × 320 with five clear rows below the soles. Keep the same
  // seat and shoe anchors as they gesture; share a single texture across both.
  const geometry = solePlane(1.242, 1.5, 5, 320);
  const uv = geometry.getAttribute("uv");
  const card = new THREE.Mesh(geometry, material);
  card.position.x = index ? 0.47 : -0.47;
  parent.add(card);
  let lastCell = -1;
  return (pose: number, rear: boolean, angle: number, nod: number) => {
    const row = index + (rear ? 2 : 0);
    const cell = 3 * row + pose;
    if (cell !== lastCell) {
      for (let i = 0; i < 4; i++) {
        uv.setXY(i, (pose + (i % 2)) / 3, 1 - (row + (i >> 1)) / 4);
      }
      uv.needsUpdate = true;
      lastCell = cell;
    }
    // Partially follow an oblique camera without rotating off the bench.
    card.rotation.y = (rear ? Math.PI : 0) + angle;
    card.position.z = 0.23 + 0.31 * Math.abs(Math.sin(angle));
    card.scale.y = 1 + nod;
  };
}

function buildPair(
  { x, y, z, facing, atlas, opener, exchange, fenceZ }: Bench,
  street: THREE.Group,
  solids: Solid[],
  figureMats: THREE.MeshBasicMaterial[],
  balloon: ReturnType<typeof speechBalloon>,
) {
  const group = new THREE.Group();
  group.position.set(x, y + 0.01, z);
  group.rotation.y = facing === 1 ? 0 : Math.PI;
  street.add(group);
  if (atlas === "food") setTable(street, x);
  const seat = new THREE.Group();
  seat.scale.set(1.36, 0.82, 1);
  bench(0, 0, 0, seat);
  group.add(seat);
  solids.push({
    minX: x - 1.09,
    maxX: x + 1.09,
    minZ: z - (facing === 1 ? 0.25 : 0.48),
    maxZ: z + (facing === 1 ? 0.48 : 0.25),
    cameraBlock: false,
  });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24),
    new THREE.MeshBasicMaterial({
      color: 0x160e09,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.22, 0.49, 1);
  shadow.position.set(0, 0.007, 0.09);
  group.add(shadow);

  const pair = new THREE.Group();
  pair.visible = false;
  group.add(pair);
  const material = characterMaterial();
  material.map = new THREE.TextureLoader().load(`/game-v2/neighbors/${atlas}.webp`, solidCutout);
  figureMats.push(material);
  const neighbors = [seatPerson(0, material, pair), seatPerson(1, material, pair)];
  const turns = exchange.length + (opener ? 2 : 0);
  let time = Math.abs(x) % (turns * turnSeconds);
  let listening = false;
  let period: Period = "day";

  return (dt: number, player: THREE.Vector3, camera: THREE.PerspectiveCamera, now: Period) => {
    const distanceSq = (player.x - x) ** 2 + (player.z - z) ** 2;
    pair.visible = !!material.map?.image && distanceSq < 36 ** 2;
    if (!pair.visible) {
      listening = false;
      return;
    }
    // Gestures run at a distance, but let an arriving player hear the whole exchange.
    // The court fence keeps sideline captions out of a player's shot.
    const nearby = distanceSq < 5.5 ** 2 && (fenceZ === undefined || player.z > fenceZ);
    if (nearby && !listening) time = 0;
    listening = nearby;
    time = (time + dt) % (turnSeconds * turns);
    if (time <= dt) period = now;
    const turn = Math.floor(time / turnSeconds);
    const speaker = turn % 2;
    const beat = time - turn * turnSeconds;
    const dx = (camera.position.x - x) * facing;
    const dz = (camera.position.z - z) * facing - 0.23;
    const rear = dz < 0;
    const angle = Math.atan2(rear ? -dx : dx, Math.abs(dz)) * 0.4;
    const punchline = opener ? turn === turns - 1 : speaker === 1;
    for (let i = 0; i < neighbors.length; i++) {
      const talking = i === speaker && beat < 2.65;
      const laughing = punchline && beat > 2.15 + (i === speaker ? 0.15 : 0) && beat < 3.24;
      const nod = laughing ? Math.sin(beat * 19) * 0.012 : Math.sin(beat * 5 + i) * 0.005;
      neighbors[i](laughing ? 2 : talking ? 1 : 0, rear, angle, nod);
    }
    if (!nearby || beat >= 3.1) return;
    balloon.sprite.visible = true;
    balloon.say(opener && turn < 2 ? opener[period][turn] : exchange[turn - (opener ? 2 : 0)]);
    const { sprite } = balloon;
    sprite.position.set(x + facing * (speaker ? 0.47 : -0.47), y + 1.79, z + facing * 0.22);
    positionSpeech(balloon, camera, Math.hypot(dx, dz));
  };
}

export function buildBenchChat(
  street: THREE.Group,
  solids: Solid[],
  figureMats: THREE.MeshBasicMaterial[],
) {
  // Listening radii never overlap, so every bench can share one text canvas.
  const balloon = speechBalloon();
  street.add(balloon.sprite);
  const pairs = benches.map((spec) => buildPair(spec, street, solids, figureMats, balloon));
  function update(
    dt: number,
    player: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    now: Period = "day",
  ) {
    balloon.sprite.visible = false;
    for (const pair of pairs) pair(dt, player, camera, now);
  }

  return Object.assign(update, {
    line: balloon.line,
    silence: () => {
      balloon.sprite.visible = false;
    },
  });
}
