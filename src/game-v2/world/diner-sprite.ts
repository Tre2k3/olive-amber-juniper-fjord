import * as THREE from "three";
import { characterMaterial, solidCutout } from "./feet";
import { stride, stridePlane } from "./walking";
import { groundHeightAt } from "./ground";

const src = "/game-v2/neighbors/diners.webp";
// 240 × 320 cells, eleven drawings in three rows per diner. The carton is
// painted into pickup/hold/takeout, never layered over a second carried prop.
const cells = [
  "front",
  "walk",
  "back",
  "takeout",
  "hold",
  "chat",
  "eat",
  "away",
  "reach",
  "listen",
  "pickup",
] as const;
export type DinerPose = (typeof cells)[number];

export function dinerMaterial() {
  const mat = characterMaterial();
  mat.map = new THREE.TextureLoader().load(src, solidCutout);
  return mat;
}

export function dinerSprite(index: number, parent: THREE.Group, mat: THREE.MeshBasicMaterial) {
  const height = [1.81, 1.72, 1.86, 1.73][index]!;
  const group = new THREE.Group();
  const size = { w: 1.44, h: 1.92, src, footPad: 8, pxW: 240, pxH: 320, centerPx: 0 };
  const geo = stridePlane(size, "diner", "front");
  const uv = geo.getAttribute("uv"),
    base = uv.clone();
  const card = new THREE.Mesh(geo, mat);
  const shade = new THREE.Mesh(
    new THREE.CircleGeometry(0.35, 16),
    new THREE.MeshBasicMaterial({
      color: 0x140d12,
      opacity: 0.34,
      transparent: true,
      depthWrite: false,
    }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.scale.y = 0.58;
  group.add(card, shade);
  parent.add(group);
  let pose: DinerPose | undefined;
  let walking = false;
  const grip = new THREE.Vector3();
  const rest = geo.getAttribute("position").clone();
  const xyz = geo.getAttribute("position");
  // The profile illustrations are already in full stride. Bring the two feet
  // in under the hips on passing beats instead of duplicating either shoe.
  function stepProfile(phase: number) {
    const wave = Math.sin(Math.PI * phase);
    for (let i = 0; i < xyz.count; i++) {
      const x = rest.getX(i),
        y = rest.getY(i);
      const ankle = 1 - THREE.MathUtils.smoothstep(y, 0.09, 0.74);
      const side = i < 26 ? -1 : 1;
      const lift = Math.max(0, wave * side);
      xyz.setXY(
        i,
        x - side * ankle * 0.27 * wave * wave,
        y + 0.11 * ankle * lift + 0.018 * (1 - ankle) * wave * wave,
      );
    }
    xyz.needsUpdate = true;
  }
  function show(
    x: number,
    z: number,
    angle: number,
    frame: DinerPose,
    sign: number,
    phase: number,
    move: boolean,
    scale = 1,
  ) {
    if (pose !== frame) {
      const slot = cells.indexOf(frame);
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(
          i,
          ((slot % 4) + base.getX(i)) / 4,
          1 - (index * 3 + Math.floor(slot / 4) + 1 - base.getY(i)) / 12,
        );
      }
      uv.needsUpdate = true;
      pose = frame;
    }
    if (move && (frame === "walk" || frame === "takeout")) stepProfile(phase);
    else if (move || walking) stride(geo, move ? phase : 0, move ? 1 : 0);
    walking = move;
    group.position.set(x, groundHeightAt(x, z) + 0.012, z);
    card.rotation.y = angle;
    const k = height / 1.8;
    card.scale.set(sign * k, k * scale, 1);
    // Tip of the empty palm, then center of the painted carton in the next key.
    const palm = [0.335, 0.33, 0.36, 0.36][index]! * sign * k;
    grip.set(
      x + Math.cos(angle) * palm,
      group.position.y + height * 0.585,
      z - Math.sin(angle) * palm,
    );
  }
  return {
    group,
    grip,
    show,
    get pose() {
      return pose;
    },
  };
}
