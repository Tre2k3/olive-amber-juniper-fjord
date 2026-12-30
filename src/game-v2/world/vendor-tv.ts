import * as THREE from "three";

/** The supplied clip starts only from a real keyboard/pointer interaction. */
export function createVendorTv(parent: THREE.Group) {
  const group = new THREE.Group(); group.name = "veli-music-tv";
  group.position.set(1.9, 2.65, -2.95); parent.add(group);
  const shell = new THREE.MeshStandardMaterial({ color: 0x171b1d, roughness: .45 });
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.64, .984, .14), shell); group.add(bezel);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, .08, .12), shell);
  arm.position.set(-.8, -.2, .2); group.add(arm);
  const video = document.createElement("video");
  video.src = "/game-v2/vendors/veli/yung-veli.mp4";
  video.preload = "none"; video.loop = true; video.playsInline = true;
  video.setAttribute("playsinline", ""); video.volume = .55;
  const texture = new THREE.VideoTexture(video); texture.colorSpace = THREE.SRGBColorSpace;
  // Show a channel card until the player actually starts the supplied clip.
  const card = document.createElement("canvas");
  card.width = 512; card.height = 288;
  const ctx = card.getContext("2d")!;
  ctx.fillStyle = "#201321"; ctx.fillRect(0, 0, 512, 288);
  ctx.strokeStyle = "#e8a541"; ctx.lineWidth = 6; ctx.strokeRect(13,13,486,262);
  ctx.fillStyle = "#ffae4a"; ctx.textAlign = "center"; ctx.font = "bold 32px sans-serif";
  ctx.fillText("◆   M E M P H I S   ◆", 256, 70);
  ctx.fillStyle = "#fff5da"; ctx.font = "italic 900 84px sans-serif"; ctx.fillText("VELI TV", 250, 166);
  ctx.fillStyle = "#ffae4a"; ctx.font = "bold 31px sans-serif"; ctx.fillText("▶   PLAY MUSIC", 256, 233);
  const standby = new THREE.CanvasTexture(card);
  standby.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: standby, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .844), material);
  screen.name = "veli-tv-picture"; screen.rotation.y = Math.PI; screen.position.z = -.08; group.add(screen);
  let failure = "";
  const loaded = () => { material.map = texture; material.color.set(0xffffff); material.needsUpdate = true; };
  const failed = () => { failure = "Video unavailable. Try again."; };
  video.addEventListener("loadeddata", loaded); video.addEventListener("error", failed);
  const play = () => {
    failure = "";
    // Called synchronously inside keydown/pointer handlers to retain activation.
    void video.play().catch(() => { failure = "Tap Play to start the music."; });
  };
  const pause = () => video.pause();
  return {
    group, video, play, pause,
    toggle: () => video.paused ? play() : pause(),
    mute: () => { video.muted = !video.muted; },
    state: () => ({ playing: !video.paused, muted: video.muted, ready: video.readyState >= 2,
      time: video.currentTime, error: failure, mapped: material.map === texture }),
    dispose: () => {
      pause(); video.removeEventListener("loadeddata", loaded); video.removeEventListener("error", failed);
      video.removeAttribute("src"); video.load(); texture.dispose(); standby.dispose(); material.dispose(); shell.dispose();
      group.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.dispose(); });
    },
  };
}
