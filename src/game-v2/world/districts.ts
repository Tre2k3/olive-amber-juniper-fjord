import * as THREE from "three";
import type { Solid } from "../core/types";
import type { Spawnable } from "../assets/characters";
import { characters } from "../assets/characters";
import { addGround } from "./ground";
import { concreteSlab, surface, paintedScan } from "./kits/materials";
import { streetTree } from "./kits/trees";
import { dressRiverfront, riverWaterMaterial } from "./riverfront-production";
import { carBody } from "./kits/vehicles";
import { dressFront } from "./kits/city";
import { dressBowlingAlley } from "./kits/bowling-production";

export type DistrictAnchors = {
  bowlDoor: { x: number; z: number };
  pier: { x: number; z: number };
  bait: { x: number; z: number };
  meetStart: { x: number; z: number };
  truckOrder: { x: number; z: number };
};

type Pace = (
  asset: Spawnable,
  x: number,
  z: number,
  pts: { x: number; z: number }[],
  speed: number,
) => void;

function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  parent: THREE.Object3D,
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function solid(solids: Solid[], minX: number, maxX: number, minZ: number, maxZ: number) {
  solids.push({ minX, maxX, minZ, maxZ });
}

function glowMat(color: number, intensity = 0.55) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.35,
  });
  return mat;
}

function sign(title: string, sub: string, titleColor: string, subColor: string) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#10080e";
  g.fillRect(0, 0, 768, 320);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = titleColor;
  g.font = "700 120px sans-serif";
  g.fillText(title, 384, 120);
  g.fillStyle = subColor;
  g.font = "700 64px sans-serif";
  g.fillText(sub, 384, 230);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xfff1e4,
    emissiveMap: tex,
    emissiveIntensity: 0.7,
    roughness: 0.4,
  });
}

function lamp(
  x: number,
  y: number,
  z: number,
  color: number,
  parent: THREE.Object3D,
  into: THREE.PointLight[],
) {
  const light = new THREE.PointLight(color, 0, 16, 2);
  light.position.set(x, y, z);
  parent.add(light);
  into.push(light);
}

function road(parent: THREE.Object3D, x: number, z: number, w: number, d: number) {
  box(
    w,
    0.06,
    d,
    x,
    0.03,
    z,
    surface("/game-v2/materials/asphalt.jpg", Math.max(1, w / 3.4), Math.max(1, d / 3.4), 0.95),
    parent,
  );
  addGround({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y: 0.06 });
}

function walk(parent: THREE.Object3D, x: number, z: number, w: number, d: number) {
  box(w, 0.1, d, x, 0.12, z, concreteSlab(Math.round(x + z)), parent);
  addGround({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y: 0.17 });
}

/** Bowling, river, food trucks, and the night-run meet. All on the same street graph. */
export function buildDistricts(
  parent: THREE.Object3D,
  solids: Solid[],
  glow: THREE.MeshStandardMaterial[],
  lamps: THREE.PointLight[],
  pace: Pace,
): DistrictAnchors {
  const brick = new THREE.MeshStandardMaterial({ color: 0x2a2428, roughness: 0.86 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.8 });
  const pink = glowMat(0xff3ea5, 0.8);
  const warm = glowMat(0xffb45a, 0.45);
  glow.push(pink, warm);

  bowling(parent, solids, glow, lamps, brick, pink);
  river(parent, solids, glow, lamps, wood, warm);
  trucks(parent, solids, glow, lamps, warm);
  meet(parent, solids, glow, lamps, warm);

  pace(
    characters.pedestrian.female02,
    90,
    -10.2,
    [
      { x: 78, z: -10.2 },
      { x: 102, z: -10.2 },
    ],
    0.9,
  );
  pace(
    characters.pedestrian.male02,
    -16,
    -40,
    [
      { x: -16, z: -14 },
      { x: -16, z: -58 },
    ],
    0.95,
  );
  pace(
    characters.pedestrian.female01,
    70,
    20,
    [
      { x: 62, z: 20 },
      { x: 82, z: 20 },
    ],
    0.8,
  );
  pace(
    characters.pedestrian.male04,
    -36,
    -30.2,
    [
      { x: -50, z: -30.2 },
      { x: -24, z: -30.2 },
    ],
    0.85,
  );

  return {
    bowlDoor: { x: 92, z: -15.2 },
    pier: { x: -16, z: -70 },
    bait: { x: -30, z: -55.6 },
    meetStart: { x: -40, z: -36 },
    truckOrder: { x: 72, z: 20 },
  };
}

function bowling(
  parent: THREE.Object3D,
  solids: Solid[],
  glow: THREE.MeshStandardMaterial[],
  lamps: THREE.PointLight[],
  brick: THREE.Material,
  pink: THREE.Material,
) {
  const x = 92;
  const z = -24;
  road(parent, 94, 0, 28, 9.1);
  walk(parent, 94, -6.35, 28, 2.35);
  walk(parent, 92, -11.2, 6, 7.2);

  const h = 5.4;
  // Cut away the entrance only for the dedicated lane camera.
  const entry = new THREE.Group();
  entry.name = "901-bowl-entrance";
  parent.add(entry);
  box(0.45, h, 16.4, x - 9, h / 2, z, brick, parent);
  box(0.45, h, 16.4, x + 9, h / 2, z, brick, parent);
  box(18.4, h, 0.45, x, h / 2, z - 8, brick, parent);
  box(7.6, h, 0.4, x - 5.2, h / 2, z + 8, brick, entry);
  box(7.6, h, 0.4, x + 5.2, h / 2, z + 8, brick, entry);
  box(18.6, 0.28, 16.8, x, 5.5, z, brick, parent);
  box(18.4, 0.16, 0.16, x, 5.35, z + 8.2, pink, parent);
  box(0.14, 3.4, 0.14, x - 1.35, 2.4, z + 8.25, pink, entry);
  box(0.14, 3.4, 0.14, x + 1.35, 2.4, z + 8.25, pink, entry);
  const face = sign("901", "BOWL", "#ff4fd8", "#7af0ff");
  glow.push(face);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3), face);
  board.position.set(x, 4.15, z + 8.35);
  entry.add(board);
  const glass = new THREE.MeshStandardMaterial({
    color: 0x163044,
    transparent: true,
    depthWrite: false,
    opacity: 0.22,
    roughness: 0.05,
    metalness: 0.25,
    emissive: 0x3de0ff,
    emissiveIntensity: 0.25,
  });
  glow.push(glass);
  box(2.5, 2.6, 0.06, x, 1.7, z + 8.15, glass, entry);

  solid(solids, x - 9, x - 1.3, z + 7.6, z + 8.4);
  solid(solids, x + 1.3, x + 9, z + 7.6, z + 8.4);
  solid(solids, x - 9, x + 9, z - 8.2, z - 7.4);
  solid(solids, x - 9.2, x - 8.6, z - 8, z + 8);
  solid(solids, x + 8.6, x + 9.2, z - 8, z + 8);

  const floor = new THREE.MeshStandardMaterial({ color: 0x241820, roughness: 0.8 });
  const apron = box(16.4, 0.08, 4.8, x, 0.08, z + 9.6, floor, parent);
  apron.name = "901-bowl-camera-floor";
  apron.visible = false;
  box(16.4, 0.08, 14.4, x, 0.08, z, floor, parent);
  addGround({ minX: x - 8.2, maxX: x + 8.2, minZ: z - 7.2, maxZ: z + 7.6, y: 0.12 });
  const lane = new THREE.MeshStandardMaterial({ color: 0xc9844a, roughness: 0.24 });
  const gutter = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.7 });
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.35 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xb82924, roughness: 0.5 });
  const profile = [
    [0.045, 0],
    [0.095, 0.07],
    [0.095, 0.17],
    [0.055, 0.28],
    [0.03, 0.35],
    [0.052, 0.41],
    [0.03, 0.47],
    [0, 0.49],
  ].map(([r, y]) => new THREE.Vector2(r!, y!));
  const shape = new THREE.LatheGeometry(profile, 12);
  for (let i = 0; i < 4; i++) {
    const lx = x - 4.6 + i * 2.3;
    box(1.7, 0.02, 12, lx, 0.14, z - 0.6, lane, parent);
    box(0.25, 0.04, 12, lx - 1, 0.14, z - 0.6, gutter, parent);
    box(0.25, 0.04, 12, lx + 1, 0.14, z - 0.6, gutter, parent);
    box(1.7, 0.01, 0.06, lx, 0.16, z + 5.5, bandMat, parent);
    for (let p = -2; p <= 2; p++) {
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 3), pinMat);
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.set(lx + p * 0.25, 0.17, z + 2.7 - Math.abs(p) * 0.12);
      parent.add(arrow);
    }
    if (i !== 2)
      for (let row = 0; row < 4; row++)
        for (let col = 0; col <= row; col++) {
          const pin = new THREE.Mesh(shape, pinMat);
          if (i === 1) pin.name = "lane-two-pin";
          pin.position.set(lx + (col - row / 2) * 0.25, 0.16, z - 5.3 - row * 0.25);
          parent.add(pin);
          const band = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.055, 10), bandMat);
          band.position.y = 0.35;
          pin.add(band);
        }
  }
  const seat = new THREE.MeshStandardMaterial({ color: 0x8e2438, roughness: 0.6 });
  box(1.4, 0.45, 6, x - 7.2, 0.4, z + 1, seat, parent);
  box(1.4, 0.45, 6, x + 7.2, 0.4, z + 1, seat, parent);
  solid(solids, x - 8, x - 6.4, z - 2, z + 4);
  solid(solids, x + 6.4, x + 8, z - 2, z + 4);
  box(
    2.2,
    1.1,
    0.4,
    x - 6.6,
    1.3,
    z + 4.5,
    new THREE.MeshStandardMaterial({ color: 0x6a4328, roughness: 0.7 }),
    parent,
  );
  lamp(x, 4.4, z + 6, 0xff4fd8, parent, lamps);
  lamp(x, 3.2, z - 2, 0xffb45a, parent, lamps);
  dressBowlingAlley(parent, x, z);
}

function river(
  parent: THREE.Object3D,
  solids: Solid[],
  glow: THREE.MeshStandardMaterial[],
  lamps: THREE.PointLight[],
  wood: THREE.Material,
  warm: THREE.Material,
) {
  road(parent, -16, -36, 8, 52);
  walk(parent, -20.6, -36, 2.2, 52);
  walk(parent, -11.4, -36, 2.2, 52);
  for (let z = -16; z > -58; z -= 10) {
    streetTree(-24, z, parent, 1);
    streetTree(-8, z - 3, parent, 0.76);
  }

  const water = new THREE.Mesh(new THREE.PlaneGeometry(120, 36), riverWaterMaterial());
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.02, -84);
  parent.add(water);
  walk(parent, -8, -64, 70, 4.2);
  // Board: riverfront promenade pavers over the walkway.
  {
    const pavers = paintedScan(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }),
      "/game-v2/places/river/promenade.jpg",
      14,
      1,
    );
    const top = new THREE.Mesh(new THREE.PlaneGeometry(70, 4.2), pavers);
    top.rotation.x = -Math.PI / 2;
    top.position.set(-8, 0.176, -64);
    top.receiveShadow = true;
    top.name = "riverfront-pavers";
    parent.add(top);
  }

  const pierY = 0.42;
  box(4.2, 0.16, 16, -16, pierY, -72, wood, parent);
  addGround({ minX: -18.1, maxX: -13.9, minZ: -80, maxZ: -64, y: pierY + 0.08 });
  for (const pz of [-66, -70, -74, -78]) {
    box(0.22, 1.3, 0.22, -18.3, 0.5, pz, wood, parent);
    box(0.22, 1.3, 0.22, -13.7, 0.5, pz, wood, parent);
  }
  box(4.6, 0.08, 0.08, -16, 1.05, -78.5, wood, parent);
  solid(solids, -18.6, -18.1, -80, -64);
  solid(solids, -13.9, -13.4, -80, -64);

  const shack = new THREE.MeshStandardMaterial({ color: 0x6e4a32, roughness: 0.8 });
  box(5.5, 3.2, 4.2, -30, 1.6, -60, shack, parent);
  solid(solids, -32.8, -27.2, -62.2, -57.8);
  const bait = sign("BAIT", "TACKLE", "#e0b33a", "#f4efe4");
  glow.push(bait);
  const baitBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.3), bait);
  baitBoard.position.set(-30, 2.6, -57.8);
  parent.add(baitBoard);
  box(
    1.4,
    0.8,
    0.6,
    -27.2,
    0.55,
    -58.6,
    new THREE.MeshStandardMaterial({ color: 0x2c4a38, roughness: 0.6 }),
    parent,
  );

  // The old plank bridge is replaced by structural double-arch trusses.
  // Keep the original fishing pier, bait interaction and ground surfaces.
  dressRiverfront(parent, solids);

  lamp(-16, 3.2, -66, 0xffb45a, parent, lamps);
  lamp(-30, 3.4, -58, 0xffb45a, parent, lamps);
  // Downtown already owns the skyline; preserve the bridge sightline.
}

function trucks(
  parent: THREE.Object3D,
  solids: Solid[],
  glow: THREE.MeshStandardMaterial[],
  lamps: THREE.PointLight[],
  warm: THREE.Material,
) {
  walk(parent, 72, 13, 4, 10);
  walk(parent, 72, 22, 22, 14);
  // Modeled vendor trucks are assembled by runtime; keep their collision aligned.
  for (const x of [62, 70, 78]) solid(solids, x - 1.8, x + 1.8, 24.4, 31.6);
  solid(solids, 59.3, 60.6, 23.3, 23.9);
  for (const x of [62, 70, 78]) lamp(x, 3.4, 24, 0xffb45a, parent, lamps);
  const table = new THREE.MeshStandardMaterial({ color: 0x6a4328, roughness: 0.75 });
  for (const tx of [66, 74, 80]) {
    box(2.4, 0.08, 1.1, tx, 0.78, 18.5, table, parent);
    box(0.12, 0.7, 0.12, tx - 1, 0.4, 18.1, table, parent);
    box(0.12, 0.7, 0.12, tx + 1, 0.4, 18.1, table, parent);
    box(0.12, 0.7, 0.12, tx - 1, 0.4, 18.9, table, parent);
    box(0.12, 0.7, 0.12, tx + 1, 0.4, 18.9, table, parent);
    solids.push({ minX: tx - 1.3, maxX: tx + 1.3, minZ: 17.9, maxZ: 19.1, cameraBlock: false });
  }
  const menu = sign("901 EATS", "ORDER AT WINDOW", "#ffb45a", "#f4efe4");
  glow.push(menu);
  const menuBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), menu);
  menuBoard.position.set(84, 2.2, 24);
  menuBoard.rotation.y = Math.PI;
  parent.add(menuBoard);
  box(
    0.12,
    2.4,
    0.12,
    84,
    1.2,
    24.1,
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }),
    parent,
  );
  // A sagging strand above the queue. Shared materials batch with the
  // deck at startup, and use the existing amber lamps after sunset.
  const iron = new THREE.MeshStandardMaterial({ color: 0x312529, roughness: 0.75 });
  for (const x of [60.5, 83]) {
    box(0.105, 4.65, 0.105, x, 2.325, 21, iron, parent);
    box(0.42, 0.55, 0.42, x, 0.275, 21, iron, parent);
    solid(solids, x - 0.2, x + 0.2, 20.8, 21.2);
  }
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = 60.5 + u * 22.5,
      y = 4.55 - 2.55 * u * (1 - u);
    points.push(new THREE.Vector3(x, y, 21));
    if (i % 2 === 0) continue;
    box(0.05, 0.16, 0.05, x, y - 0.08, 21, iron, parent);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.084, 9, 7), warm);
    bulb.position.set(x, y - 0.19, 21);
    parent.add(bulb);
  }
  parent.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.016, 5, false),
      iron,
    ),
  );
  // Screen the empty back edge of the lot. Leave both side aisles open.
  const wall = surface("/game-v2/materials/brick.jpg", 7, 1.5, 0.88, 0x99604b);
  box(26, 2.15, 0.23, 72, 1.075, 32.4, wall, parent);
  box(26, 0.14, 0.34, 72, 2.16, 32.4, iron, parent);
  solid(solids, 59, 85, 32.25, 32.55);
  for (const x of [61, 67, 74, 82, 86]) streetTree(x, 34, parent, 1.12);
}

function meet(
  parent: THREE.Object3D,
  solids: Solid[],
  glow: THREE.MeshStandardMaterial[],
  lamps: THREE.PointLight[],
  warm: THREE.Material,
) {
  road(parent, -38, -36, 40, 8);
  walk(parent, -38, -30.4, 36, 2.2);
  const paint = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.5 });
  box(0.35, 0.02, 6, -40, 0.08, -36, paint, parent);
  box(0.35, 0.02, 6, -19.2, 0.08, -36, paint, parent);
  box(8, 0.2, 0.2, -40, 4.2, -32.2, paint, parent);
  box(0.12, 4.2, 0.12, -44, 2.1, -32.2, paint, parent);
  box(0.12, 4.2, 0.12, -36, 2.1, -32.2, paint, parent);
  const start = sign("START", "901", "#f4efe4", "#e0b33a");
  glow.push(start);
  const startBoard = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.3), start);
  startBoard.position.set(-40, 3.5, -32.05);
  parent.add(startBoard);
  const finish = sign("FINISH", "901", "#39ff14", "#e0b33a");
  glow.push(finish);
  const finishBoard = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.1), finish);
  finishBoard.position.set(-19.2, 3.2, -32.05);
  parent.add(finishBoard);
  box(0.12, 3.4, 0.12, -21.4, 1.7, -32.2, paint, parent);
  box(0.12, 3.4, 0.12, -17, 1.7, -32.2, paint, parent);

  const shop = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.75 });
  box(10, 4.2, 6, -50, 2.1, -26, shop, parent);
  solid(solids, -55, -45, -29, -23);
  const mod = sign("MOD", "SHOP", "#ff4d4d", "#f4efe4");
  glow.push(mod);
  const modBoard = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), mod);
  modBoard.position.set(-50, 3.2, -22.9);
  parent.add(modBoard);
  dressFront(parent, glow, -50, -23, 1, 8.4, 4.2, "MOD", 0xff4d4d);

  for (const [cx, kind] of [
    [-30, "coupe"],
    [-24, "sedan"],
    [-46, "suv"],
    [-34, "coupe"],
  ] as const) {
    const car = carBody(kind);
    car.position.set(cx, 0, -33.2);
    car.rotation.y = Math.PI;
    parent.add(car);
    solid(solids, cx - 1.1, cx + 1.1, -35.2, -31.2);
  }
  lamp(-40, 5, -34, 0xffe0b0, parent, lamps);
  lamp(-50, 4.2, -24, 0xff4d4d, parent, lamps);
  box(12, 0.9, 0.08, -28, 0.7, -39.2, warm, parent);
}
