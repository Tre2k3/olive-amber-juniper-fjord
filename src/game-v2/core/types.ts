export type Facing = "front" | "back" | "left" | "right";

export type Place = "street" | "home" | "hq" | "court" | "haunt";

/** Beale Street's LIVE storefront and its minimap pin share a sidewalk anchor. */
export const TINY_VENUE = { x: 74, z: -60 } as const;

export type Solid = {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Optional vertical limits for gallery guards and upstairs furnishings. */
  minY?: number;
  maxY?: number;
  cameraBlock?: boolean;
};

import type { FishHud } from "../play/fishing";
import type { FrameBox } from "../play/city";

export type HudState = {
  /** The HQ counter shop panel is open. */
  shopOpen?: boolean;
  /** A controller is connected (HUD shows controller hints). */
  gamepad?: boolean;
  place: Place;
  dollars: number;
  respect: number;
  mission: string;
  prompt: string;
  charge: number;
  night: boolean;
  golden: boolean;
  minute: number;
  localPortrait?: string;
  made: number;
  taken: number;
  activity?: "race" | "bowl" | "fish";
  fishing?: FishHud | null;
  paused?: boolean;
  muted?: boolean;
  tiny?: { open: boolean; near: boolean; volume: number };
  bowl?: { frames: FrameBox[]; score: number; best: number; standing: number } | null;
  veli?: { near: boolean; open: boolean; serving: number; order: string; price: number };
  foodCourt?: { open: "brothers" | "catch901" | null; serving: "brothers" | "catch901" | null; left: number; order: string; near: boolean; activeBrother: number; nextBrother: number };
  veliTv?: { near: boolean; playing: boolean; muted: boolean; ready: boolean; error: string };
  basketball?: { mode: "half" | "full"; score: number[]; clock: number; feedback: string; phase: string };
  basketballCamera?: "behind" | "sideline" | "baseline";
  teamJerseys?: boolean;
  basketballKit?: string;
  dialogue: string;
  carrying: boolean;
  x: number;
  z: number;
  fit: string;
  bait: number;
  boost: boolean;
  log: boolean;
  marks: { fish: boolean; bowl: boolean; food: boolean; race: boolean; court: boolean; haunt: boolean };
  bestBowl: number;
  bestRace: number;
};

export type V2Public = {
  hauntStage?: { room: string | null; fired: number; lightScale: number; blackout: number; heartbeat: number };
  fishing?: { phase: string; cooler: number; worms: number; shad: number; tension: number };
  x: number;
  y: number;
  z: number;
  facing: Facing;
  place: Place;
  cars: { x: number; z: number; yaw: number; speed: number }[];
  dollars: number;
  respect: number;
  mission: string;
  carrying: boolean;
  dialogue: string;
  /** Standing view, or `${facing}-walk` while a stride sheet is showing. */
  pose: string;
};
