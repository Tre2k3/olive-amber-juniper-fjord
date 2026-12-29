import * as THREE from "three";
import { canvasTex, sharedScan } from "./materials";

/**
 * Beale's neon (board 7). Sign art is glowing tubing on pure black, drawn
 * additively so the black disappears. Each sign joins the city's glow list,
 * so it follows day / golden / night with every other emissive in Memphis.
 * A 1×1 black placeholder holds the shader steady until the art arrives.
 */
const dark = (() => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
})();

export function neonPanel(
  parent: THREE.Object3D,
  glow: THREE.MeshStandardMaterial[],
  file: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: new THREE.Color(1.9, 1.9, 1.9),
    emissiveMap: dark,
    roughness: 1,
    metalness: 0,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  sharedScan(file.startsWith("/") ? file : `/game-v2/places/beale/${file}`, 1, 1).then(
    (t) => {
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      mat.emissiveMap = t;
    },
    () => {
      /* stays dark */
    },
  );
  glow.push(mat);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  sign.position.set(x, y, z);
  sign.rotation.y = ry;
  sign.renderOrder = 2;
  sign.name = `neon-${(file.split("/").pop() ?? file).replace(/\.jpg$/, "")}`;
  parent.add(sign);
  return sign;
}

/** Wrap the LIVE awning in a lightbox. The short ends face approaching pedestrians. */
function tinyMarquee(
  parent: THREE.Group,
  glow: THREE.MeshStandardMaterial[],
  iron: THREE.MeshStandardMaterial,
) {
  const map = canvasTex((ctx, w, h) => {
    ctx.fillStyle = "#180e29";
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "italic 900 155px Arial, sans-serif";
    ctx.shadowBlur = 20;
    ctx.shadowColor = ctx.fillStyle = "#ff2187";
    ctx.fillText("TINY", w / 2 + 5, h / 2 + 11);
    ctx.fillStyle = "#fff2df";
    ctx.fillText("TINY", w / 2, h / 2 + 4);
    ctx.shadowColor = "#03aaff";
    ctx.fillStyle = "#77f8ff";
    for (const dir of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(w / 2 + dir * 224, h / 2 + 24 * i - 5, dir * (300 - Math.abs(i) * 85), 10);
      }
    }
    // Keep all the lamps in the texture, even on the low-power rendering path.
    ctx.fillStyle = "#fff3ac";
    ctx.shadowColor = "#ff9e29";
    ctx.shadowBlur = 13;
    for (const y of [16, h - 16]) {
      for (let x = 20; x < w; x += 40) {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 1200, 180);
  const face = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff });
  glow.push(face);
  // The upper edge stays below the existing neon LIVE MUSIC artwork.
  const casing = new THREE.Mesh(new THREE.BoxGeometry(6, 0.94, 1.2), iron);
  casing.position.set(74, 2.95, -62.08);
  parent.add(casing);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.96, 0.9), face);
  sign.position.set(74, 2.95, -61.47);
  parent.add(sign);

  const bill = canvasTex((ctx, w, h) => {
    ctx.fillStyle = "#210d2f";
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 8;
    ctx.shadowBlur = 16;
    ctx.shadowColor = ctx.strokeStyle = "#ff3880";
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffce80";
    ctx.font = "bold 40px Arial, sans-serif";
    ctx.fillText("TONIGHT", w / 2, 75);
    ctx.fillStyle = "#fff1db";
    ctx.font = "italic 900 84px Arial, sans-serif";
    ctx.fillText("TINY", w / 2, 174, w - 46);
    ctx.fillStyle = "#77f8ff";
    ctx.font = "bold 38px Arial, sans-serif";
    ctx.fillText("2 SETS", w / 2, 235);
  }, 288, 288);
  const poster = new THREE.MeshStandardMaterial({ map: bill, emissiveMap: bill, emissive: 0xffffff });
  glow.push(poster);
  const panel = new THREE.PlaneGeometry(1.1, 0.88);
  for (const dir of [-1, 1]) {
    const side = new THREE.Mesh(panel, poster);
    side.rotation.y = dir * Math.PI / 2;
    side.position.set(74 + dir * 3.01, 2.95, -62.08);
    parent.add(side);
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.04, 0.12), iron);
  box.position.set(77.31, 1.57, -62.65);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poster);
  wall.position.set(77.31, 1.57, -62.58);
  parent.add(box, wall);
}

/** The south frontage faces +z at z ≈ −62.8; second-floor signs sit above the awnings. */
export function dressBealeNeon(parent: THREE.Object3D, glow: THREE.MeshStandardMaterial[]) {
  const g = new THREE.Group();
  g.name = "beale-neon";
  neonPanel(g, glow, "blues-club.jpg", 4.8, 2.7, 63.4, 4.75, -62.66);
  neonPanel(g, glow, "live-music.jpg", 4.2, 2.36, 74, 4.6, -62.62);
  neonPanel(g, glow, "bar-b-q.jpg", 4.0, 2.25, 51.7, 4.7, -62.62);
  // Projecting blade signs, read from up and down the street.
  neonPanel(g, glow, "beale-st.jpg", 1.9, 1.9, 57.3, 5.4, -61.9, Math.PI / 2);
  neonPanel(g, glow, "memphis-vertical.jpg", 1.25, 3.9, 45.0, 5.6, -61.95, Math.PI / 2);
  // Iron brackets for the blades.
  const iron = new THREE.MeshStandardMaterial({ color: 0x22262a, metalness: 0.6, roughness: 0.45 });
  tinyMarquee(g, glow, iron);
  for (const [x, y] of [
    [57.3, 6.45],
    [45.0, 7.65],
  ] as const) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.0), iron);
    arm.position.set(x, y, -62.3);
    g.add(arm);
  }
  parent.add(g);
}
