/**
 * Runtime character registry for the production rebuild.
 * Every path is a transparent cutout under public/game-v2/characters/.
 * Named cast and pedestrians use the user-approved illustrated Claude atlases.
 * Never substitute photo-human or generic legacy character art.

 *
 * Foot padding and visible bounds come from scripts/analyze-character-alpha.py.
 * They are not guessed.
 *
 * Direction contract, stable camera, keyboard and arrows identical:
 * A / Left moves screen-left and shows left.
 * D / Right moves screen-right and shows right.
 * W / Up moves away from the camera and shows back.
 * S / Down moves toward the camera and shows front.
 *
 * Walk art is PARTIAL. Only pedestrians have an approved front stride.
 * Benji and named cast have standing turnarounds only. Those views
 * translate. They do not bob, hop, or scale.
 * Pose geometry retains one pixels-to-world scale and a measured sole anchor.
 */
import { characterBounds, type AlphaBounds } from "./character-bounds";

export type Facing = "front" | "back" | "left" | "right";

export type Cutout = AlphaBounds & {
  src: string;
  /** Measured transparent rows under the sole. */
  footPad: number;
};

export type CharacterAsset = {
  id: string;
  height: number;
  views: { front: Cutout; walk?: Cutout } & Partial<Record<Facing, Cutout>>;
  portrait?: string;
  /** Production-pack file this runtime art was cut from, when one exists. */
  bible?: string;
};

const cut = (src: string): Cutout => {
  const bounds = characterBounds[src];
  if (!bounds) throw new Error(`No alpha bounds for ${src}`);
  return { src: `${src}?v=12`, footPad: bounds.bottomPadding, ...bounds };
};

/** Approved art is PNG (byte-protected); newer generated cast ships as WebP. */
const turnaround = (folder: string, ext: "png" | "webp" = "png") => ({
  front: cut(`/game-v2/characters/${folder}/front.${ext}`),
  back: cut(`/game-v2/characters/${folder}/back.${ext}`),
  left: cut(`/game-v2/characters/${folder}/left.${ext}`),
  right: cut(`/game-v2/characters/${folder}/right.${ext}`),
});

export const characters = {
  benji: {
    id: "benji",
    height: 1.68,
    views: {
      ...turnaround("benji"),
    },
    bible: "01_Benji/00_Canonical_Identity/",
  },
  kBlanco: {
    id: "k-blanco",
    height: 1.94,
    views: turnaround("k-blanco"),
    portrait: "/game-v2/characters/k-blanco/front.png",
    bible: "02_Core_NPCs/01_K_Blanco_CANONICAL/k_blanco_CANONICAL_reference.png",
  },
  courtOg: {
    id: "court-og",
    height: 2.04,
    views: turnaround("court-og"),
    bible: "02_Core_NPCs/02_Court_OG/court_og_reference_sheet.png",
  },
  mamaDee: {
    id: "mama-dee",
    height: 1.84,
    views: turnaround("mama-dee"),
    bible: "02_Core_NPCs/03_Mama_Dee/mama_dee_reference_sheet.png",
  },
  uncJ: {
    id: "unc-j",
    height: 1.9,
    views: turnaround("unc-j"),
    bible: "02_Core_NPCs/04_Unc_J/unc_j_reference_sheet.png",
  },
  nitro: {
    id: "nitro",
    height: 1.86,
    views: turnaround("nitro"),
    bible: "02_Core_NPCs/05_Nitro/nitro_reference_sheet.png",
  },
  strike: {
    id: "strike",
    height: 1.8,
    views: turnaround("strike"),
    bible: "02_Core_NPCs/06_Strike/strike_reference_sheet.png",
  },
  pedestrian: {
    male01: { id: "ped-green-jacket-man", height: 1.78, views: { ...turnaround("pedestrians/green_jacket_man"), walk: cut("/game-v2/characters/pedestrians/green_jacket_man/walk.png") } },
    female01: { id: "ped-orange-woman", height: 1.72, views: { ...turnaround("pedestrians/orange_woman"), walk: cut("/game-v2/characters/pedestrians/orange_woman/walk.png") } },
    male02: { id: "ped-blue-hoodie-boy", height: 1.62, views: { ...turnaround("pedestrians/blue_hoodie_boy"), walk: cut("/game-v2/characters/pedestrians/blue_hoodie_boy/walk.png") } },
    female02: { id: "ped-denim-girl", height: 1.68, views: { ...turnaround("pedestrians/denim_girl"), walk: cut("/game-v2/characters/pedestrians/denim_girl/walk.png") } },
    male03: { id: "ped-black-hoodie-man", height: 1.79, views: { ...turnaround("pedestrians/black_hoodie_man"), walk: cut("/game-v2/characters/pedestrians/black_hoodie_man/walk.png") } },
    female03: { id: "ped-pink-jacket-girl", height: 1.64, views: { ...turnaround("pedestrians/pink_jacket_girl"), walk: cut("/game-v2/characters/pedestrians/pink_jacket_girl/walk.png") } },
    male04: { id: "ped-bucket-hat-oldman", height: 1.71, views: { ...turnaround("pedestrians/bucket_hat_oldman"), walk: cut("/game-v2/characters/pedestrians/bucket_hat_oldman/walk.png") } },
    female04: { id: "ped-purple-tracksuit-kid", height: 1.55, views: { ...turnaround("pedestrians/purple_tracksuit_kid"), walk: cut("/game-v2/characters/pedestrians/purple_tracksuit_kid/walk.png") } },
    male05: { id: "ped-red-shirt-uncle", height: 1.8, views: { ...turnaround("pedestrians/red_shirt_uncle", "webp"), walk: cut("/game-v2/characters/pedestrians/red_shirt_uncle/walk.webp") } },
    female05: { id: "ped-church-hat-lady", height: 1.66, views: { ...turnaround("pedestrians/church_hat_lady", "webp"), walk: cut("/game-v2/characters/pedestrians/church_hat_lady/walk.webp") } },
    male06: { id: "ped-puffer-vest-man", height: 1.79, views: { ...turnaround("pedestrians/puffer_vest_man", "webp"), walk: cut("/game-v2/characters/pedestrians/puffer_vest_man/walk.webp") } },
    female06: { id: "ped-braids-teen-girl", height: 1.63, views: { ...turnaround("pedestrians/braids_teen_girl", "webp"), walk: cut("/game-v2/characters/pedestrians/braids_teen_girl/walk.webp") } },
    male07: { id: "ped-flatcap-grandpa", height: 1.74, views: { ...turnaround("pedestrians/flatcap_grandpa", "webp"), walk: cut("/game-v2/characters/pedestrians/flatcap_grandpa/walk.webp") } },
    female07: { id: "ped-scrubs-nurse", height: 1.7, views: { ...turnaround("pedestrians/scrubs_nurse", "webp"), walk: cut("/game-v2/characters/pedestrians/scrubs_nurse/walk.webp") } },
    male08: { id: "ped-cornrows-tank-man", height: 1.8, views: { ...turnaround("pedestrians/cornrows_tank_man", "webp"), walk: cut("/game-v2/characters/pedestrians/cornrows_tank_man/walk.webp") } },
    female08: { id: "ped-orange-sundress-woman", height: 1.68, views: { ...turnaround("pedestrians/orange_sundress_woman", "webp"), walk: cut("/game-v2/characters/pedestrians/orange_sundress_woman/walk.webp") } },
    male09: { id: "ped-jersey-teen-boy", height: 1.85, views: { ...turnaround("pedestrians/jersey_teen_boy", "webp"), walk: cut("/game-v2/characters/pedestrians/jersey_teen_boy/walk.webp") } },
    female09: { id: "ped-floral-grandma", height: 1.58, views: { ...turnaround("pedestrians/floral_grandma", "webp"), walk: cut("/game-v2/characters/pedestrians/floral_grandma/walk.webp") } },
    male10: { id: "ped-suit-briefcase-man", height: 1.82, views: { ...turnaround("pedestrians/suit_briefcase_man", "webp"), walk: cut("/game-v2/characters/pedestrians/suit_briefcase_man/walk.webp") } },
    female10: { id: "ped-locs-leather-woman", height: 1.7, views: { ...turnaround("pedestrians/locs_leather_woman", "webp"), walk: cut("/game-v2/characters/pedestrians/locs_leather_woman/walk.webp") } },
    male11: { id: "ped-mechanic-coverall-man", height: 1.78, views: { ...turnaround("pedestrians/mechanic_coverall_man", "webp"), walk: cut("/game-v2/characters/pedestrians/mechanic_coverall_man/walk.webp") } },
    female11: { id: "ped-headwrap-grocery-woman", height: 1.67, views: { ...turnaround("pedestrians/headwrap_grocery_woman", "webp"), walk: cut("/game-v2/characters/pedestrians/headwrap_grocery_woman/walk.webp") } },
    male12: { id: "ped-camo-hoodie-man", height: 1.76, views: { ...turnaround("pedestrians/camo_hoodie_man", "webp"), walk: cut("/game-v2/characters/pedestrians/camo_hoodie_man/walk.webp") } },
    male13: { id: "ped-sunday-suit-elder", height: 1.73, views: { ...turnaround("pedestrians/sunday_suit_elder", "webp"), walk: cut("/game-v2/characters/pedestrians/sunday_suit_elder/walk.webp") } },
    female12: { id: "ped-silver-locs-reader", height: 1.66, views: { ...turnaround("pedestrians/silver_locs_reader", "webp"), walk: cut("/game-v2/characters/pedestrians/silver_locs_reader/walk.webp") } },
    male14: { id: "ped-glasses-backpack-student", height: 1.76, views: { ...turnaround("pedestrians/glasses_backpack_student", "webp"), walk: cut("/game-v2/characters/pedestrians/glasses_backpack_student/walk.webp") } },
    female13: { id: "ped-puffs-little-girl", height: 1.32, views: { ...turnaround("pedestrians/puffs_little_girl", "webp"), walk: cut("/game-v2/characters/pedestrians/puffs_little_girl/walk.webp") } },
    male15: { id: "ped-bald-beard-runner", height: 1.88, views: { ...turnaround("pedestrians/bald_beard_runner", "webp"), walk: cut("/game-v2/characters/pedestrians/bald_beard_runner/walk.webp") } },
    female14: { id: "ped-lavender-tracksuit-woman", height: 1.68, views: { ...turnaround("pedestrians/lavender_tracksuit_woman", "webp"), walk: cut("/game-v2/characters/pedestrians/lavender_tracksuit_woman/walk.webp") } },
    male16: { id: "ped-guayabera-elder", height: 1.72, views: { ...turnaround("pedestrians/guayabera_elder", "webp"), walk: cut("/game-v2/characters/pedestrians/guayabera_elder/walk.webp") } },
    male17: { id: "ped-headphones-teen", height: 1.74, views: { ...turnaround("pedestrians/headphones_teen", "webp"), walk: cut("/game-v2/characters/pedestrians/headphones_teen/walk.webp") } },
    female15: { id: "ped-green-wrap-dress-woman", height: 1.67, views: { ...turnaround("pedestrians/green_wrap_dress_woman", "webp"), walk: cut("/game-v2/characters/pedestrians/green_wrap_dress_woman/walk.webp") } },
    male18: { id: "ped-dreads-flannel-man", height: 1.8, views: { ...turnaround("pedestrians/dreads_flannel_man", "webp"), walk: cut("/game-v2/characters/pedestrians/dreads_flannel_man/walk.webp") } },
    female16: { id: "ped-pixie-blonde-woman", height: 1.69, views: { ...turnaround("pedestrians/pixie_blonde_woman", "webp"), walk: cut("/game-v2/characters/pedestrians/pixie_blonde_woman/walk.webp") } },
    male19: { id: "ped-red-windbreaker-man", height: 1.79, views: { ...turnaround("pedestrians/red_windbreaker_man", "webp"), walk: cut("/game-v2/characters/pedestrians/red_windbreaker_man/walk.webp") } },
    female17: { id: "ped-pink-church-grandma", height: 1.57, views: { ...turnaround("pedestrians/pink_church_grandma", "webp"), walk: cut("/game-v2/characters/pedestrians/pink_church_grandma/walk.webp") } },
    female18: { id: "ped-turquoise-bomber-woman", height: 1.72, views: { ...turnaround("pedestrians/turquoise_bomber_woman", "webp"), walk: cut("/game-v2/characters/pedestrians/turquoise_bomber_woman/walk.webp") } },
    male20: { id: "ped-guitar-patch-man", height: 1.82, views: { ...turnaround("pedestrians/guitar_patch_man", "webp"), walk: cut("/game-v2/characters/pedestrians/guitar_patch_man/walk.webp") } },
    male21: { id: "ped-sunset-skater", height: 1.77, views: { ...turnaround("pedestrians/sunset_skater", "webp"), walk: cut("/game-v2/characters/pedestrians/sunset_skater/walk.webp") } },
    female19: { id: "ped-river-jogger", height: 1.7, views: { ...turnaround("pedestrians/river_jogger", "webp"), walk: cut("/game-v2/characters/pedestrians/river_jogger/walk.webp") } },
    male22: { id: "ped-denim-photographer", height: 1.81, views: { ...turnaround("pedestrians/denim_photographer", "webp"), walk: cut("/game-v2/characters/pedestrians/denim_photographer/walk.webp") } },
    female20: { id: "ped-olive-shopper", height: 1.68, views: { ...turnaround("pedestrians/olive_shopper", "webp"), walk: cut("/game-v2/characters/pedestrians/olive_shopper/walk.webp") } },
    male23: { id: "ped-lavender-fan", height: 1.8, views: { ...turnaround("pedestrians/lavender_fan", "webp"), walk: cut("/game-v2/characters/pedestrians/lavender_fan/walk.webp") } },
    female21: { id: "ped-yellow-fan", height: 1.74, views: { ...turnaround("pedestrians/yellow_fan", "webp"), walk: cut("/game-v2/characters/pedestrians/yellow_fan/walk.webp") } },
  },
} as const satisfies Record<string, CharacterAsset | Record<string, CharacterAsset>>;

export type Spawnable = CharacterAsset;

export type FittedFrame = {
  w: number;
  h: number;
  src: string;
  footPad: number;
  pxH: number;
  pxW: number;
  centerPx: number;
};

/** One scale per identity. Approved frames share a canvas and sole baseline.
 * Never shrink a wide stride/side pose to fit the front silhouette.
 */
export function frameSize(
  asset: { height: number; views: { front: Cutout; walk?: Cutout } & Partial<Record<Facing, Cutout>> },
  facing: Facing | "walk" = "front",
): FittedFrame {
  const front = asset.views.front;
  const view = (facing === "walk" ? asset.views.walk : asset.views[facing]) ?? front;
  const frontH = front.visibleBottom - front.visibleTop + 1;
  const metersPerPixel = asset.height / frontH;
  const centerPx = (view.visibleLeft + view.visibleRight) / 2 - (view.pxWidth - 1) / 2;
  return {
    w: view.pxWidth * metersPerPixel,
    h: view.pxHeight * metersPerPixel,
    src: view.src,
    footPad: view.footPad,
    pxH: view.pxHeight,
    pxW: view.pxWidth,
    centerPx,
  };
}
