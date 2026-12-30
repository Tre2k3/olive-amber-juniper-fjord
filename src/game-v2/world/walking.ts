import * as THREE from "three";
import type { Facing, FittedFrame } from "../assets/characters";

// These WebP turnarounds were exported looking the other way (a few have
// identical profiles). Correct their presentation without editing the files.
const mirrored = {
  left: new Set([
    "ped-cornrows-tank-man",
    "ped-floral-grandma",
    "ped-guayabera-elder",
    "ped-headphones-teen",
    "ped-mechanic-coverall-man",
    "ped-pink-church-grandma",
    "ped-puffs-little-girl",
    "ped-scrubs-nurse",
    "ped-silver-locs-reader",
    "ped-suit-briefcase-man",
  ]),
  right: new Set(["ped-floral-grandma", "ped-guayabera-elder", "ped-scrubs-nurse"]),
};

export function profileSign(id: string, face: Facing) {
  return (face === "left" || face === "right") && mirrored[face].has(id) ? -1 : 1;
}

// In the three-quarter PNGs, two shoes are visible. Trace the inner edge of
// the closer one from toe to thigh so the second shoe isn't also replicated.
// X and Y are source pixels; Y is measured UP from the visible sole.
const joints = [0, 8, 14, 20, 26, 34, 46, 63, 80, 96, 112];
const profiles: Record<string, [number[], number[]]> = {
  benji: [
    [56, 56, 59, 70, 78, 82, 81, 79, 76, 72, 67],
    [101, 101, 98, 91, 78, 69, 70, 70, 76, 80, 84],
  ],
  "ped-black-hoodie-man": [
    [66, 66, 71, 78, 79, 79, 79, 78, 75, 70, 65],
    [71, 71, 68, 65, 63, 62, 62, 63, 65, 67, 70],
  ],
  "ped-blue-hoodie-boy": [
    [62, 62, 65, 70, 75, 77, 77, 77, 76, 72, 66],
    [73, 73, 69, 61, 58, 56, 56, 56, 59, 61, 63],
  ],
  "ped-bucket-hat-oldman": [
    [58, 58, 60, 65, 68, 70, 70, 70, 67, 65, 64],
    [78, 78, 74, 65, 56, 55, 55, 55, 58, 60, 63],
  ],
  "ped-denim-girl": [
    [62, 62, 69, 74, 75, 76, 75, 74, 73, 69, 66],
    [82, 82, 79, 73, 67, 64, 64, 64, 65, 67, 69],
  ],
  "ped-green-jacket-man": [
    [63, 63, 68, 75, 76, 77, 78, 76, 75, 73, 69],
    [72, 72, 69, 62, 61, 60, 60, 60, 61, 65, 68],
  ],
  "ped-orange-woman": [
    [64, 64, 65, 67, 67, 67, 65, 64, 60, 57, 54],
    [74, 74, 68, 63, 61, 59, 59, 60, 62, 64, 66],
  ],
  "ped-pink-jacket-girl": [
    [46, 46, 49, 55, 62, 63, 64, 63, 61, 57, 53],
    [57, 57, 56, 55, 53, 53, 53, 53, 53, 55, 57],
  ],
  "ped-purple-tracksuit-kid": [
    [62, 62, 66, 70, 71, 73, 73, 73, 70, 69, 67],
    [75, 75, 72, 65, 62, 60, 60, 61, 61, 62, 64],
  ],
};

type Joint = {
  i: number;
  height: number;
  leg: number;
  ankle: number;
  knee: number;
};
type Rig = {
  rest: Float32Array;
  rows: Joint[];
  forward: number;
  length: number;
  soles: number[];
  benji: boolean;
};
const rigs = new WeakMap<THREE.BufferGeometry, Rig>();

/** The torso and two independently weighted legs share one material, index
 * buffer and draw. Side profiles sample the same trouser and shoe twice; the
 * far leg renders first, then the near leg covers it as they pass. */
export function stridePlane(size: FittedFrame, id: string, face: Facing) {
  const unit = size.h / size.pxH;
  const center = size.pxW / 2 + size.centerPx;
  const sole = size.pxH - size.footPad;
  const forward = face === "left" ? -1 : face === "right" ? 1 : 0;
  const benji = id === "benji";
  const profile = profiles[id]?.[forward === 1 ? 1 : 0];
  const sign = profileSign(id, face);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rows: Joint[] = [];
  const soles: number[] = [];
  const hip = 122;
  const split = id === "ped-sunset-skater" ? (face === "front" ? 10 : -6) : 0;
  function row(y: number, left: number, right: number, leg: number, first = false) {
    const i = positions.length / 3;
    // Benji's high tops and turned-up cuffs form one rigid piece.
    const cuff = benji ? 46 : 28;
    const ankle = THREE.MathUtils.clamp((hip - y) / (hip - cuff), 0, 1);
    const knee = benji ? 4 * ankle * (1 - ankle) : Math.max(0, 1 - Math.abs(y - 69) / 41);
    rows.push({ i, height: y, leg, ankle, knee });
    if (y === 0) soles.push(i);
    const offset = forward && profile ? forward * (benji && forward > 0 ? 3 : 19) * ankle : 0;
    for (const x of [left, right]) {
      positions.push((x - center + offset) * unit, y * unit, forward && leg < 0 ? -0.004 : 0);
      uvs.push(x / size.pxW, (size.footPad + y) / size.pxH);
    }
    if (!first) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
  }
  for (const leg of [-1, 1]) {
    for (const [i, y] of [-size.footPad, ...joints, hip].entries()) {
      let left = 0,
        right = size.pxW;
      if (!forward) {
        if (leg === -1) right = center + split;
        else left = center + split;
      } else if (profile && y < hip) {
        const edge = profile[Math.max(i - 1, 0)]!;
        if (forward === 1) right = edge;
        else left = edge;
      } else if (id === "ped-pink-church-grandma" && leg < 0) {
        right = 80; // Keep the cane on the near layer only.
      }
      row(y, left, right, leg, i === 0);
    }
  }
  for (const y of [hip, 170, 224, sole]) row(y, 0, size.pxW, 0, y === hip);

  const geometry = new THREE.PlaneGeometry();
  geometry.deleteAttribute("normal");
  const attr = new THREE.Float32BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", attr);
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  if (benji && forward) {
    // Both legs sample the same sneaker. Shade the far one as it passes
    // behind the near leg so two white soles don't merge into one shape.
    const colors = new Float32Array(positions.length).fill(1);
    for (const { i, leg, ankle } of rows) {
      if (leg < 0) colors.fill(1 - 0.26 * ankle, 3 * i, 3 * (i + 2));
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  geometry.setIndex(indices);
  rigs.set(geometry, {
    rest: new Float32Array(positions),
    rows,
    forward: forward * sign,
    length: unit * 320,
    soles,
    benji,
  });
  return geometry;
}

// Work in the approved 320-pixel silhouette. The support shoe stays flat.
// The other heel peels up, swings under the knee, then levels before contact.
function benjiStep(geometry: THREE.BufferGeometry, rig: Rig, phase: number, gait: number) {
  const { rest, rows, forward } = rig;
  const pos = geometry.getAttribute("position");
  const unit = rig.length / 320;
  const weight = THREE.MathUtils.smoothstep(gait, 0, 0.95);
  const run = THREE.MathUtils.smoothstep(gait, 1.8, 12);
  const wave = Math.sin(phase * Math.PI);
  const travel = 1 - 2 * Math.abs((((phase % 2) + 2) % 2) - 1);
  const rise = (wave * wave * (5 + 2 * run) - 3) * weight;
  const tilt = (0.31 + run * 0.09) * weight;
  const reach = (37 + run * 8) * weight;
  const pitch = -forward * tilt * Math.abs(wave) * (0.7 - travel * Math.sign(wave));
  const cos = Math.cos(pitch),
    sin = Math.sin(pitch);
  for (const { i, leg, ankle, knee, height } of rows) {
    const swing = wave * leg > 0;
    const lift = swing ? wave * wave : 0;
    // Keep the support foot moving at constant speed; ease the free foot
    // at the ends so it sweeps past the other shoe instead of lingering.
    const foot = swing ? -Math.cos(phase * Math.PI) * leg : travel * leg;
    const dx = forward
      ? forward *
        ((foot * reach - lift * 7 * weight) * ankle +
          knee * (lift * 10 + 1.5) * weight +
          (1 - ankle) * weight * 2.5 -
          weight * travel * 5 * Math.max(0, 1 - Math.abs(height - 170) / 48))
      : (-leg * ankle * (9 + lift * 3) - wave * (1 - ankle) * 3) * weight;
    const dy = (1 - ankle) * rise + ankle * weight * lift * (forward ? 9 + run * 4 : 14 + run * 3);
    for (let v = i; v < i + 2; v++) {
      let x = rest[3 * v]!,
        y = rest[3 * v + 1]!;
      if (forward && swing && ankle > 0) {
        // Rotate about the middle of the sole. Compensate for toe drop and
        // blend rotation out in the shin so neither thigh tears at the hip.
        const blend = ankle * ankle;
        const pivot = y - 22 * unit;
        const rx = (cos - 1) * x - sin * pivot;
        const ry = sin * x + (cos - 1) * pivot + 34 * unit * Math.abs(sin);
        x += blend * rx;
        y += blend * ry;
      }
      pos.setXY(v, x + dx * unit, y + dy * unit);
    }
  }
  pos.needsUpdate = true;
}

/** A phase unit is a single footfall. During the support half-cycle the
 * ground shoe travels backwards at constant speed relative to the body. */
export function stride(geometry: THREE.BufferGeometry, phase: number, gait: number) {
  const rig = rigs.get(geometry);
  if (!rig) return;
  if (rig.benji) return benjiStep(geometry, rig, phase, gait);
  const { rest, rows, forward, length } = rig;
  const wave = Math.sin(phase * Math.PI);
  const stride = THREE.MathUtils.clamp(gait / 0.85, 0.38, 1);
  const run = Math.min(1, gait / 5);
  const swing = 1 - 2 * Math.abs((((phase % 2) + 2) % 2) - 1);
  const pos = geometry.getAttribute("position");
  for (const { i, leg, height, ankle, knee } of rows) {
    const lift = Math.max(0, wave * leg);
    const dx = forward
      ? forward *
        (swing * leg * ankle * (0.17 + run * 0.035) +
          knee * lift * 0.075 -
          swing * Math.max(0, 1 - Math.abs(height - 154) / 58) * 0.012)
      : -wave * ((1 - ankle) * 0.016 + ankle * 0.01);
    const dy = ankle * lift * (0.059 + run * 0.02) + (1 - ankle) * wave * wave * 0.012;
    for (let v = i; v < i + 2; v++) {
      pos.setXY(v, rest[3 * v]! + dx * length * stride, rest[3 * v + 1]! + dy * length * stride);
    }
  }
  pos.needsUpdate = true;
}

/** Sample actual deformed vertices for gameplay QA, not the requested phase. */
export function strideSoles(geometry: THREE.BufferGeometry) {
  const rig = rigs.get(geometry);
  if (!rig) return null;
  const pos = geometry.getAttribute("position");
  return rig.soles.map((i) => {
    // The card corners extend through transparent padding. A pitched shoe
    // needs the point at the center of its sole, not a transparent corner.
    if (rig.benji && rig.forward) {
      const a = rig.rest[i * 3]!,
        b = rig.rest[(i + 1) * 3]!;
      const t = -a / (b - a);
      return {
        x: THREE.MathUtils.lerp(pos.getX(i), pos.getX(i + 1), t),
        y: THREE.MathUtils.lerp(pos.getY(i), pos.getY(i + 1), t),
      };
    }
    return { x: pos.getX(i) - rig.rest[i * 3]!, y: pos.getY(i) };
  });
}
