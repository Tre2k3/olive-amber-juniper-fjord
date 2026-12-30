import * as THREE from "three";
import { FOOD_VENDORS, type FoodVendor } from "../play/food-court";

type WindowId = "veli" | FoodVendor;
export const VELI_ANCHOR = { x: 62, z: 22.4 };
export const RECEIVED_AT = 3.1;

export function neighborWindowX(id: WindowId, brother = 0) {
  if (id === "veli") return VELI_ANCHOR.x;
  return FOOD_VENDORS[id].x + (id === "brothers" ? (brother === 0 ? 0.67 : -0.67) : 0);
}

/** Continue the red band on the customers' illustrated carry cartons. */
export function takeoutBox(tray: THREE.Group, width: number, depth: number) {
  const carton = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.12, depth),
    new THREE.MeshBasicMaterial({ color: 0xeee9e2, toneMapped: false }),
  );
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.003, 0.015, depth + 0.003),
    new THREE.MeshBasicMaterial({ color: 0xd8302d, toneMapped: false }),
  );
  tray.add(carton, band);
}

/**
 * Catch has only one illustration. Trace the two inside sleeve edges down to
 * the wrists in its 512px cell; bend just those strips forward, over the apron.
 * The shoulders, face and apron stay fixed, all in the same draw call.
 */
export function cookCutout() {
  const rest: number[] = [],
    reach: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const unit = 1.9 / 460;
  const edges = [
    [215, 236, 318],
    [226, 234, 321],
    [238, 228, 329],
    [262, 218, 338],
    [283, 212, 345],
    [304, 213, 344],
    [331, 212, 342],
  ];
  // -1: left sleeve, 0: body, 1: right sleeve, in source-image coordinates.
  for (const arm of [0, -1, 1]) {
    const first = rest.length / 3;
    const rows = arm ? edges : [[0, 0, 512], [215, 0, 512], ...edges, [331, 0, 512], [512, 0, 512]];
    for (const [y, left, right] of rows) {
      const i = rest.length / 3;
      const bend = arm ? THREE.MathUtils.clamp((y - 215) / 89, 0, 1) : 0;
      for (const x of arm < 0 ? [0, left] : arm > 0 ? [right, 512] : [left, right]) {
        rest.push((x - 256) * unit, (256 - y) * unit, 0);
        reach.push((x - 256 - arm * bend * 30) * unit, (256 - y + 64 * bend) * unit, bend * 0.34);
        uv.push(x / 512, 1 - y / 512);
      }
      if (i > first) indices.push(i - 2, i, i - 1, i - 1, i, i + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(rest, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(reach, 3)];
  return geometry;
}

const smooth = THREE.MathUtils.smoothstep;

/** The player's serving clock counts down. Benji's receiving rig refines the grip afterwards. */
export function animateCounter(
  truck: THREE.Group,
  id: WindowId,
  left: number,
  player: THREE.Vector3,
  brother = 0,
) {
  present(truck, id, left > 0 ? 4 - left : -1, player, brother, false);
}

/** Called only on a free counter. The customer's carry cutout owns the carton at RECEIVED_AT. */
export function serveNeighbor(
  truck: THREE.Group,
  id: WindowId,
  elapsed: number,
  grip: THREE.Vector3,
  brother = 0,
) {
  present(truck, id, elapsed, grip, brother, true);
}

function present(
  truck: THREE.Group,
  id: WindowId,
  t: number,
  target: THREE.Vector3,
  brother: number,
  npc: boolean,
) {
  const data = truck.userData;
  const active = t >= 0 && t < 4;
  const frame = !active ? 0 : t < 0.8 ? 1 : t < 1.65 ? 2 : t < 2.3 ? 3 : 4;
  const release = id === "catch901" && !npc ? 0.7 : 2.3;
  const tray = truck.getObjectByName(id === "veli" ? "veli-customer-box" : `${id}-order-tray`)!;
  // Veli and the brothers already hold a carton in frames 1–3. Swap to the
  // physical carton precisely on the empty-hand key; never render two boxes.
  tray.visible = active && t >= release && t < (npc ? RECEIVED_AT : 3.65);
  if (id === "veli") {
    data.vendor.material.map = data.textures[frame];
    data.frame = frame;
  } else if (id === "brothers") {
    for (let i = 0; i < 2; i++) {
      const key = i === brother ? frame : 0;
      data.vendors[i].material.map = data.textures[i][key];
      data.frames[i] = key;
    }
  } else {
    const cook = data.vendors[0] as THREE.Mesh;
    const lift = smooth(t, release - 0.68, release);
    cook.morphTargetInfluences![0] = lift * (1 - smooth(t, release, release + 0.62));
    if (t >= release - 0.68 && t < release) {
      tray.visible = true;
      tray.rotation.y = 0;
      tray.position.set(-0.08, 1.63 + 0.23 * lift, -2.56 - 0.25 * lift);
      return;
    }
  }
  if (!tray.visible) return;
  const fish = id === "catch901";
  const x = fish ? -0.08 : id === "veli" ? 0.08 : neighborWindowX(id, brother) - truck.position.x;
  const y = fish ? 1.86 : id === "veli" ? 2.05 : brother === 0 ? 1.98 : 1.95;
  const z = fish ? -2.81 : -2.61;
  const p = smooth(t, release, release + 0.8);
  tray.rotation.y = 0;
  tray.position.copy(target).sub(truck.position);
  if (!npc) {
    tray.position.y += id === "veli" ? 0.74 : 1.06;
    if (id !== "veli") tray.position.z += 0.25;
  }
  // Move across the shelf first. At the nearest legal grip (z 23.7) the
  // bottom still clears the 1.56m counter as the back edge passes z 24.08.
  tray.position.set(
    THREE.MathUtils.lerp(x, tray.position.x, p),
    THREE.MathUtils.lerp(y, tray.position.y, smooth(t, release + 0.34, release + 0.8)),
    THREE.MathUtils.lerp(z, tray.position.z, smooth(t, release, release + 0.7)),
  );
}
