import mouths from "../assets/tiny-mouth.json";
import levels from "../assets/tiny-intensity.json";

export type StageView = "Auto" | "Close" | "Stage";

// Seconds in each recording where an extended vocal gesture fits the performance.
const reaches = [
  [9.9, 36.9, 50.9, 80.1, 95, 119.8],
  [6, 15.8, 42.5, 62.1, 72.3, 88.9, 97.8, 113.6, 133.6, 150.6, 160.3, 200.9, 209.8],
];

// Draw the new neighbors behind the regulars. Each entrance has its own aisle
// and cue in seconds; negative cues put the first pair in place at the start.
const audience = [
  { seat: -0.314, start: 0.2, height: 0.63, cell: 0, regular: false },
  { seat: 0.089, start: 0.95, height: 0.56, cell: 3, regular: false },
  { seat: -0.092, start: 2.7, height: 0.59, cell: 1, regular: false },
  { seat: 0.316, start: 4.3, height: 0.61, cell: 2, regular: false },
  { seat: -0.205, start: -2, height: 0.68, cell: 1, regular: true },
  { seat: 0.204, start: -2, height: 0.69, cell: 2, regular: true },
  { seat: 0.422, start: 1.9, height: 0.71, cell: 3, regular: true },
  { seat: -0.428, start: 3.6, height: 0.7, cell: 0, regular: true },
];

export function runStage(
  canvas: HTMLCanvasElement,
  audio: HTMLAudioElement,
  set: number,
  asset: (name: string) => string,
  cheer: { current: number },
  camera: { current: StageView },
  ready: (ok: boolean) => void,
) {
  const ctx = canvas.getContext("2d")!;
  const less = window.matchMedia("(prefers-reduced-motion: reduce)");
  const images = [
    "room",
    set ? "gray" : "red",
    "players",
    "fans",
    "cheer",
    "mouths",
    "arrivals",
  ].map((name) => {
    const image = new Image();
    image.src = asset(name + ".webp");
    return image;
  });
  const [room, tiny, band, crowd, raised, face, neighbors] = images;
  const cues = mouths[set];
  const controls = canvas.parentElement?.querySelector(".tiny-deck");
  let controlsTop = 1;
  let lastView: StageView | null = null;
  let frame = 0,
    disposed = false,
    dirty = true,
    lastTime = -1,
    lastBeat = -1,
    lastFrame = -100;
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  resize.observe(canvas);
  if (controls) resize.observe(controls);
  function sprite(
    image: HTMLImageElement,
    cell: number,
    x: number,
    y: number,
    h: number,
    skew = 0,
    { shape = 0, stride = 0 } = {},
  ) {
    const sw = image.width / 2,
      sh = image.height / 2;
    const sx = (cell % 2) * sw,
      sy = Math.floor(cell / 2) * sh;
    const w = (h * sw) / sh;
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(1, 0, skew, 1, 0, 0);
    if (stride) {
      // On phones the whole walk down the aisle is visible. Keep each hip
      // anchored while alternating the lifted heel under the same torso.
      const hip = Math.round(sh * 0.61);
      const length = (h * (sh - hip)) / sh;
      const split = Math.round(
        sw * (image === neighbors && (cell === 0 || cell === 3) ? 0.46 : 0.5),
      );
      ctx.drawImage(image, sx, sy, sw, hip + 1, -w / 2, -h, w, h - length + h / sh);
      for (const side of [-1, 1]) {
        const offset = side === -1 ? 0 : split;
        const leg = side === -1 ? split : sw - split;
        ctx.drawImage(
          image,
          sx + offset,
          sy + hip,
          leg,
          sh - hip,
          -w / 2 + (w * offset) / sw,
          -length,
          (w * leg) / sw,
          length - 0.055 * h * Math.max(0, side * stride),
        );
      }
    } else {
      ctx.drawImage(image, sx, sy, sw, sh, -w / 2, -h, w, h);
    }
    if (image === tiny) {
      // 4 rows per costume, 16 mouth shapes per pose. Each patch already
      // accounts for the head tilt, fingers and the rim of the microphone.
      const px = h / (tiny.height / 2);
      const cw = face.width / 16,
        ch = face.height / 8;
      ctx.drawImage(
        face,
        shape * cw,
        (set * 4 + cell) * ch,
        cw,
        ch,
        -w / 2 + 164 * px,
        -h + 74 * px,
        cw * px,
        ch * px,
      );
    }
    ctx.restore();
  }
  function pool(x: number, y: number, w: number, h: number, color: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const t = audio.currentTime;
    const reaction = (now - cheer.current) / 1700;
    if (
      !dirty &&
      lastView === camera.current &&
      (now - lastFrame < 30 || (t === lastTime && reaction >= 1 && lastBeat >= 1))
    )
      return;
    if (dirty) {
      const scale = Math.min(
        2,
        window.devicePixelRatio || 1,
        2000 / Math.max(1, canvas.clientWidth),
      );
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      if (controls && canvas.clientHeight) {
        controlsTop =
          (controls.getBoundingClientRect().top - canvas.getBoundingClientRect().top) /
          canvas.clientHeight;
      }
      dirty = false;
    }
    lastView = camera.current;
    lastTime = t;
    lastBeat = reaction;
    lastFrame = now;
    const w = canvas.width,
      h = canvas.height;
    const size = Math.min(h, w * 1.16);
    if (size <= 0) return;
    const width = w / size;
    const beat = t / (set ? 1.1 : 0.94);
    const motion = less.matches ? 0 : 1;
    const sample = Math.floor(t * 8);
    const level = Number.parseInt(levels[set][sample] || "0", 16) / 15;
    // Use the same playback clock for the face, pose and camera. Short consonant
    // closures leave the mic up; longer instrumental breaks return to idle.
    const tick = Math.floor(t * 25);
    const shape = audio.ended ? 0 : Number.parseInt(cues[tick] ?? "0", 16);
    const active = !audio.ended && /[^0]/.test(cues.slice(Math.max(0, tick - 9), tick + 10));
    const high = reaches[set].some((cue) => Math.abs(t - cue) < 1.05);
    const pose = !active ? 0 : high ? 3 : Math.floor(beat / 2) % 3 === 1 ? 2 : 1;
    const sway = Math.sin(beat * Math.PI) * motion;
    const energy = motion * level;
    const excited = reaction < 1;
    // Hold the opening wide while the audience gathers.
    const phase = t % 22;
    const pushIn = t < 22 ? 6.6 : 1.6;
    const mix = Math.max(0, Math.min(1, (phase - pushIn) / 2.4, (13.6 - phase) / 2.4));
    const close =
      lastView === "Close"
        ? 1
        : lastView === "Stage" || audio.ended
          ? 0
          : motion * mix * mix * (3 - 2 * mix);
    const zoom = 1 + 1.74 * close + motion * (0.015 - 0.015 * Math.cos(t * 0.38));
    const focus = 0.5 - 0.093 * close;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(size, 0, 0, size, w / 2, (h - size) * 0.34);
    ctx.translate(0, focus);
    ctx.scale(zoom, zoom);
    ctx.translate(0, -focus);
    if (h > size) {
      pool(-0.3, 0, 0.4, 0.42, "#25348199");
      pool(0.3, 0, 0.4, 0.42, "#a01d5299");
    }
    ctx.drawImage(room, -0.89, 0, 1.78, 1);
    if (h > size) {
      // Continue the boards into the pit on tall phones, tapering into house shadows.
      const floor = Math.floor(room.height * 0.75);
      ctx.drawImage(room, 0, floor, room.width, room.height - floor, -0.89, 0.75, 1.78, 0.64);
      const shade = ctx.createLinearGradient(0, 0.77, 0, 1.36);
      shade.addColorStop(0, "transparent");
      shade.addColorStop(1, "#080719");
      ctx.fillStyle = shade;
      ctx.fillRect(-0.89, 0.77, 1.78, 1);
    }
    // Move the ensemble inward on portrait screens; never crop a performer out.
    const wing = Math.min(0.36, width * 0.328);
    const small = Math.min(1, width / 0.99);
    for (const side of [-1, 1]) {
      const tint = side === -1 ? "96,103,255" : "255,77,140";
      const x = side * wing;
      const light = ctx.createLinearGradient(0, 0.1, 0, 0.76);
      light.addColorStop(0, "rgba(" + tint + ",.02)");
      light.addColorStop(1, "rgba(" + tint + "," + (0.1 + energy * 0.15) + ")");
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(side * 0.45, 0.1);
      ctx.lineTo(x + 0.14 + 0.04 * sway, 0.725);
      ctx.lineTo(x - 0.14 + 0.04 * sway, 0.725);
      ctx.closePath();
      ctx.fill();
      pool(x, 0.719, 0.23, 0.056, "rgba(" + tint + ",.45)");
      pool(x, 0.725, 0.155, 0.025, "#050419ee");
    }
    sprite(band, Math.floor(beat) % 2, -wing, 0.739, 0.374 * small, 0.011 * sway);
    sprite(band, 2 + (Math.floor(beat + 0.42) % 2), wing, 0.742, 0.455 * small, -0.018 * sway);
    pool(0, 0.805, 0.31, 0.079, excited ? "#f97192d0" : "#ff99667a");
    pool(0, 0.805, 0.16, 0.026, "#09041bfa");
    // Keep the stand and shoes planted. Only the handheld set leans laterally.
    sprite(
      tiny,
      pose,
      set ? 0.012 : 0,
      0.812,
      0.55 + motion * 0.004 * Math.sin(beat * 2 * Math.PI),
      set ? 0 : sway * 0.016,
      { shape },
    );
    const edge = Math.min(width, 1.72);
    const bottom = 1 + 0.66 * (h / size - 1);
    // Leave headroom above the controls on short windows, while keeping
    // the middle aisle clear for Tiny's feet in portrait.
    const deck = bottom - ((1 - controlsTop) * h) / size;
    const fanScale = Math.min(0.9, width * 0.72);
    for (const { seat, start, height, cell, regular } of audience) {
      // The audio clock is authoritative even after skipping, pausing or replaying.
      const elapsed = t - start;
      if (elapsed < 0) continue;
      const remaining = motion * Math.max(0, 1 - elapsed / 1.85);
      const walk = remaining * remaining * (3 - 2 * remaining);
      const stride = Math.sin(elapsed * 6.5) * Math.min(1, remaining * 6);
      const x = edge * (seat + Math.sign(seat) * 0.045 * walk + 0.009 * stride);
      const row = Math.abs(seat) < 0.1 ? 0.81 : regular ? 0.745 : 0.683;
      const top = Math.min(row, Math.max(0.655, deck - height * fanScale * 0.255));
      const tall = height * fanScale * (1 + 0.17 * walk);
      const feet = top + (bottom - top) * walk + tall;
      const wave = beat - seat * 1.4;
      const up =
        remaining === 0 &&
        (excited || (motion && active && (high || (Math.floor(wave / 3) + cell) % 5 === 0)));
      const bob = motion * Math.sin(wave * 2 * Math.PI) * (up ? 0.027 : 0.009);
      const lean = motion * 0.028 * Math.sin(wave * Math.PI);
      if (h > size) pool(x, feet - tall * 0.02, tall * 0.24, 0.023, "#030013f0");
      sprite(
        regular ? (up ? raised : crowd) : neighbors,
        cell,
        x,
        feet,
        tall * (1 + bob + 0.017 * Math.abs(stride)),
        lean,
        { stride: feet - tall * 0.4 < deck ? stride : 0 },
      );
    }
    if (excited) {
      ctx.textAlign = "center";
      ctx.save();
      ctx.translate(0, focus);
      ctx.scale(0.001 / zoom, 0.001 / zoom);
      ctx.translate(0, -focus * 1000);
      ctx.font = "bold 52px sans-serif";
      ctx.globalAlpha = Math.min(1, (1 - reaction) * 2);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = ["#ff5f88", "#ffc077", "#67e5ff"][i % 3];
        ctx.fillText(
          "♥",
          (i % 2 ? -1 : 1) *
            edge *
            (0.2 + 0.072 * Math.floor(i / 2) + motion * 0.02 * Math.sin(reaction * 8 + i)) *
            1000,
          775 - (i % 3) * 48 - reaction * motion * 340,
        );
      }
      ctx.restore();
    }
  }
  Promise.all(images.map((img) => img.decode()))
    .then(() => {
      if (disposed) return;
      ready(true);
      frame = requestAnimationFrame(draw);
    })
    .catch(() => {
      if (!disposed) ready(false);
    });
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
  };
}
