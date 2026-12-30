import * as THREE from "three";
import type { Solid } from "../core/types";
import { characterMaterial, solePlane, solidCutout } from "./feet";
import { bench } from "./kits/props";

const x = -25.4;
const z = 8.45;
const turnSeconds = 3.4;
const remarks = [
  ["Tiny’s on tonight.", "You coming?"],
  ["Baby, I’m already", "dressed!"],
  ["Wings after", "the show?"],
  ["You buying", "this time?"],
  ["I bought the last", "two plates!"],
  ["And ate ’em both!"],
];

// One balloon for the current speaker; only repaint on a change of turns.
function speechBalloon() {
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
  function say(lines: string[]) {
    line = lines.join(" ");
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
  return { sprite, say, line: () => (sprite.visible ? line : "") };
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

export function buildBenchChat(
  street: THREE.Group,
  solids: Solid[],
  figureMats: THREE.MeshBasicMaterial[],
) {
  const group = new THREE.Group();
  group.position.set(x, 0.01, z);
  group.rotation.y = Math.PI;
  street.add(group);
  const seat = new THREE.Group();
  seat.scale.set(1.36, 0.82, 1);
  bench(0, 0, 0, seat);
  group.add(seat);
  solids.push({
    minX: x - 1.09,
    maxX: x + 1.09,
    minZ: z - 0.48,
    maxZ: z + 0.25,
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
  material.map = new THREE.TextureLoader().load("/game-v2/neighbors/bench.webp", solidCutout);
  figureMats.push(material);
  const neighbors = [seatPerson(0, material, pair), seatPerson(1, material, pair)];
  const balloon = speechBalloon();
  pair.add(balloon.sprite);
  let time = 0;
  let lastTurn = -1;

  function update(dt: number, player: THREE.Vector3, camera: THREE.PerspectiveCamera) {
    const distanceSq = (player.x - x) ** 2 + (player.z - z) ** 2;
    pair.visible = !!material.map?.image && distanceSq < 36 ** 2;
    if (!pair.visible) {
      balloon.sprite.visible = false;
      return;
    }
    const nearby = distanceSq < 5.5 ** 2;
    if (nearby) time = (time + dt) % (turnSeconds * remarks.length);
    else time = 0;
    const turn = Math.floor(time / turnSeconds);
    const speaker = turn % 2;
    const beat = time - turn * turnSeconds;
    const rear = camera.position.z > z - 0.23;
    const dx = x - camera.position.x;
    const dz = z - 0.23 - camera.position.z;
    const angle = Math.atan2(rear ? -dx : dx, Math.abs(dz)) * 0.4;
    for (let i = 0; i < neighbors.length; i++) {
      const talking = nearby && i === speaker && beat < 2.65;
      const laughing = nearby && speaker === 1 && beat > 2.15 && beat < 3.24;
      const nod = laughing ? Math.sin(beat * 19) * 0.012 : Math.sin(beat * 5 + i) * 0.005;
      neighbors[i](laughing ? 2 : talking ? 1 : 0, rear, angle, nod);
    }
    balloon.sprite.visible = nearby && beat < 3.1;
    if (!balloon.sprite.visible) return;
    if (turn !== lastTurn) {
      balloon.say(remarks[turn]);
      lastTurn = turn;
    }
    const width = THREE.MathUtils.clamp(Math.hypot(dx, dz) * 0.37, 1.35, 2.9);
    balloon.sprite.scale.set(width, width * 0.375, 1);
    balloon.sprite.position.set(speaker ? 0.47 : -0.47, 1.78, 0.22);
  }

  return Object.assign(update, { line: balloon.line });
}
