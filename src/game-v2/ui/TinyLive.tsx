import { useEffect, useRef, useState } from "react";
import {
  Video,
  Heart,
  Pause,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  RotateCcw,
} from "lucide-react";
import { runStage, type StageView } from "./tiny-stage";
import { readPad } from "../core/gamepad";
import "./tiny-live.css";

const localAsset = (name: string) => "/game-v2/tiny/" + name;
const clock = (n: number) => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");

type Props = {
  muted: boolean;
  volume: number;
  onMute: () => void;
  onExit: () => void;
  asset?: (name: string) => string;
};
export function TinyLive({ muted, volume, onMute, onExit, asset = localAsset }: Props) {
  const player = useRef<HTMLAudioElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cheers = useRef(-Infinity);
  const camera = useRef<StageView>("Auto");
  const [view, setView] = useState<StageView>("Auto");
  function changeView() {
    camera.current =
      camera.current === "Auto" ? "Close" : camera.current === "Close" ? "Stage" : "Auto";
    setView(camera.current);
  }
  const previous = useRef<boolean[] | null>(null);
  const [count, setCount] = useState(0);
  const [set, setSet] = useState(0);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const a = player.current!;
    a.volume = volume;
    a.muted = muted;
  }, [muted, volume]);

  useEffect(() => {
    const a = player.current!;
    const hide = () => {
      if (document.hidden) a.pause();
    };
    document.addEventListener("visibilitychange", hide);
    const cleanup = runStage(canvas.current!, a, set, asset, cheers, camera, (ok) =>
      setStatus(ok ? "ready" : "error"),
    );
    return () => {
      cleanup();
      document.removeEventListener("visibilitychange", hide);
      a.pause();
      a.removeAttribute("src");
      a.load();
    };
  }, [asset, set, attempt]);
  function play(a: HTMLAudioElement) {
    setBlocked(false);
    a.play().catch((err) => {
      if (err.name === "NotAllowedError") setBlocked(true);
      else if (err.name !== "AbortError") setFailed(true);
    });
  }
  useEffect(() => {
    const a = player.current!;
    a.src = asset("set-" + (set + 1) + ".mp3");
    if (!document.hidden) play(a);
  }, [asset, set, attempt]);
  function switchTo(next: number) {
    player.current?.pause();
    setPlaying(false);
    setTime(0);
    setLength(0);
    setStatus("loading");
    setFailed(false);
    cheers.current = -Infinity;
    if (set === next) retry((n) => n + 1);
    else setSet(next);
  }
  function toggle() {
    const a = player.current!;
    if (a.paused) play(a);
    else a.pause();
  }
  function exit() {
    player.current!.pause();
    onExit();
  }
  function cheer() {
    const now = performance.now();
    if (now - cheers.current < 400) return;
    cheers.current = now;
    setCount((n) => n + 1);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const command = {
        Escape: exit,
        KeyC: changeView,
        KeyX: onMute,
        Space: toggle,
        KeyE: cheer,
        KeyN: () => switchTo(1 - set),
      }[e.code];
      if (!command) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) command();
    };
    // The street simulation (including its controller polling) sleeps during a set.
    let timer = 0;
    const pad = () => {
      timer = requestAnimationFrame(pad);
      const now = readPad()?.pressed ?? [];
      const before = previous.current;
      previous.current = now;
      if (!before || document.hidden) return;
      const pressed = (button: number) => now[button] && !before[button];
      if (pressed(1) || pressed(9)) exit();
      else if (pressed(0)) cheer();
      else if (pressed(2)) toggle();
      else if (pressed(3)) switchTo(1 - set);
      else if (pressed(5)) changeView();
    };
    timer = requestAnimationFrame(pad);
    window.addEventListener("keydown", key, true);
    return () => {
      cancelAnimationFrame(timer);
      window.removeEventListener("keydown", key, true);
    };
  });

  const problem = failed || status === "error";
  return (
    <section
      className="tiny-live"
      role="dialog"
      aria-modal="true"
      aria-label="Tiny live on Beale Street"
      data-testid="tiny-live"
    >
      <audio
        ref={player}
        playsInline
        preload="auto"
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setFailed(true)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onDurationChange={(e) =>
          setLength(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
        }
      />
      <canvas
        ref={canvas}
        aria-label="Tiny sings with a keyboardist and bassist in front of four fans"
      />
      <header>
        <div className="tiny-location">
          <span /> BEALE STREET
        </div>
        <button
          type="button"
          className="tiny-camera"
          data-testid="tiny-camera"
          onClick={changeView}
          aria-label={"Camera: " + view + ". Change view"}
          title="Change camera (C)"
        >
          <Video size={17} /> {view}
        </button>
        <button
          type="button"
          aria-label="Leave performance"
          title="Leave (Esc)"
          data-testid="tiny-exit"
          onClick={exit}
        >
          <X />
        </button>
      </header>
      {problem ? (
        <div className="tiny-center" role="alert">
          <span>{failed ? "Recording unavailable" : "Stage artwork unavailable"}</span>
          <button type="button" onClick={() => switchTo(set)}>
            <RotateCcw size={18} /> Retry
          </button>
        </div>
      ) : status === "loading" ? (
        <div className="tiny-center" role="status">
          Setting the stage…
        </div>
      ) : blocked ? (
        <div className="tiny-center">
          <button type="button" onClick={toggle}>
            <Play size={18} fill="currentColor" /> Start show
          </button>
        </div>
      ) : null}
      <div className="tiny-deck">
        <button
          type="button"
          className="tiny-transport"
          onClick={toggle}
          title="Play / pause (Space)"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <div className="tiny-track">
          <div className="tiny-line">
            <strong>
              Tiny <span>/</span> Set 0{set + 1}
            </strong>
            <small>
              {clock(time)} / {clock(length)}
            </small>
          </div>
          <input
            type="range"
            aria-label="Seek recording"
            min={0}
            max={length || 1}
            step={0.1}
            value={time}
            disabled={!length}
            style={{ backgroundSize: (length ? (time / length) * 100 : 0) + "% 3px" }}
            onChange={(e) => {
              player.current!.currentTime = e.target.valueAsNumber;
              setTime(e.target.valueAsNumber);
            }}
          />
        </div>
        <button
          type="button"
          onClick={() => switchTo(1 - set)}
          aria-label={set ? "First set" : "Next set"}
          title="Change set (N)"
          data-testid="tiny-switch"
        >
          <SkipForward fill="currentColor" size={20} />
          <span>Set 0{2 - set}</span>
        </button>
        <button
          type="button"
          aria-label={muted ? "Unmute" : "Mute"}
          title="Sound (X)"
          onClick={onMute}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <button type="button" data-testid="tiny-cheer" title="Cheer (E)" onClick={cheer}>
          <Heart fill="currentColor" size={19} /> Cheer {count > 0 && <b>{count}</b>}
        </button>
      </div>
    </section>
  );
}
