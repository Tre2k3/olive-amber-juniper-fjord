import type { Group } from "three";

type Period = "morning" | "day" | "golden" | "night";
type Point = { x: number; z: number };
export type SidewalkRoute = {
  pts: Point[];
  i: number;
  dir: number;
  speed: number;
  phase: number;
  wait?: number;
  gait?: number;
  stopSeconds?: number;
};

// One destination means stay there until the next outing. Two mean make a
// round trip with a break at each end. Keep lanes on the same side of traffic.
type Outing = { pts: Point[]; speed: number; rest: number; line: string; look: Point };
const at = (x: number, z: number) => ({ x, z });
function lane(offset: number, look: Point, vertical = false) {
  const point = (v: number) => (vertical ? at(offset, v) : at(v, offset));
  return (from: number, to: number, speed: number, rest: number, line: string): Outing => ({
    pts: from === to ? [point(from)] : [point(from), point(to)],
    speed,
    rest,
    line,
    look,
  });
}

const porch = lane(6.22, at(-20.5, 7.72));
const school = lane(6.87, at(-9, 9));
const corner = lane(5.63, at(2.4, 6.55));
const church = lane(5.52, at(-25.4, 8.45));
const jog = lane(-65.38, at(-8, -85));
const stroll = lane(-63.45, at(-16, -70));
const docks = lane(-63.55, at(11, -65.35));
const windows = lane(-7.35, at(19.1, -11));
const line = lane(-6.35, at(29, -8.17));
const music = lane(-59.48, at(74, -62));
const lens = lane(-48.25, at(74, -62));
const skate = lane(78.45, at(66, -23), true);

type Routine = { name: string } & Record<Period, Outing>;
const plans: Record<string, Routine> = {
  "ped-black-hoodie-man": {
    name: "Trey",
    morning: porch(-19.8, -15, 1.3, 3, "Mama Dee already got coffee going."),
    day: porch(-4, -20, 1.15, 2, "Just checking in on Mama Dee."),
    golden: porch(-19.8, -19.8, 1.3, 0, "Best seat on this block is right up there."),
    night: porch(-13, -8, 0.83, 8, "Waiting on my ride. You see a gray car?"),
  },
  "ped-purple-tracksuit-kid": {
    name: "Zee",
    morning: school(-15, -12, 1.5, 4, "Bus always comes when I start walking."),
    day: school(1.1, -16, 1.42, 1, "Race you to that driveway!"),
    golden: school(-10, -6, 1.05, 4, "One more game before the streetlights come on."),
    night: school(-9, -9, 1.25, 0, "I can hear my name from the porch. Gotta go!"),
  },
  "ped-red-shirt-uncle": {
    name: "Reggie",
    morning: corner(-6, 1, 1.22, 2, "Getting my steps in before it gets hot."),
    day: corner(-10, 2, 1.1, 3, "Folks on that corner know everybody."),
    golden: corner(2.2, -2.6, 1.1, 6, "We’re settling who had next at the court."),
    night: corner(-6, -2, 0.9, 6, "Walking the block one last time."),
  },
  "ped-pink-church-grandma": {
    name: "Miss Pearl",
    morning: church(-27, -21, 0.8, 6, "Taking the long way to choir practice."),
    day: church(-24, -26.8, 0.72, 4, "I promised those two I’d stop by the bench."),
    golden: church(-25.4, -25.4, 0.88, 0, "They told me Tiny’s singing tonight."),
    night: church(-28, -28, 0.9, 0, "That’s my porch light. Good night, baby."),
  },
  "ped-river-jogger": {
    name: "Nia",
    morning: jog(-12, 9, 2.7, 1.2, "Three miles before breakfast. You coming?"),
    day: jog(8.5, -11, 2.25, 0.65, "Last sprint. Time me to the rail."),
    golden: jog(-10, -5.5, 1.65, 5, "I always cool down here for the sunset."),
    night: jog(-3, 5, 1.02, 5, "Just walking tonight. My legs are done."),
  },
  "ped-pixie-blonde-woman": {
    name: "Liv",
    morning: stroll(-36, -26, 1.16, 2, "Looking for a quiet bench to read on."),
    day: stroll(-18, -38, 0.95, 5, "See anybody catching fish off the pier?"),
    golden: stroll(-16.9, -16.9, 1.14, 0, "Look how far that gold goes across the water."),
    night: stroll(-27, -36, 1.05, 6, "You can see the bridge lights from here."),
  },
  "ped-red-windbreaker-man": {
    name: "Mack",
    morning: docks(7, -9, 1.24, 3, "Checking the river before I buy bait."),
    day: docks(-11, 20, 0.9, 3, "My buddies down there say the catfish are biting."),
    golden: docks(10.6, 10.6, 1.45, 0, "We’re comparing catches. He’s adding inches."),
    night: docks(19, 14.8, 0.78, 5, "Got a line out by the last lamp."),
  },
  "ped-olive-shopper": {
    name: "Elle",
    morning: windows(19.9, 19.9, 0.97, 0, "Checking the window before the doors open."),
    day: windows(22.1, 19.65, 0.8, 1.85, "I’m still deciding on that jacket."),
    golden: {
      ...windows(21.2, 21.2, 0.96, 0, "My girl’s meeting me here before the show."),
      look: at(22.55, -6.35),
    },
    night: windows(26.8, 25.6, 0.88, 6, "Had to come back for one last look."),
  },
  "ped-turquoise-bomber-woman": {
    name: "Shay",
    morning: line(28.7, 26, 1.12, 5, "I thought I was early. Look at that line."),
    day: line(30.5, 17, 0.92, 2, "Trying to catch a friend outside HQ."),
    golden: {
      ...line(22.55, 22.55, 1.2, 0, "Elle picked the jacket. I picked the show."),
      look: at(21.2, -7.35),
    },
    night: line(17.6, 19, 0.94, 5, "Hoping they saved us a spot up front."),
  },
  "ped-guitar-patch-man": {
    name: "Dre",
    morning: music(60, 63, 1.1, 5, "They’re loading the amps in early."),
    day: music(67, 59.2, 0.8, 2, "I’m listening for the sound check."),
    golden: music(70.8, 70.8, 1.2, 0, "You hear keys? Tiny’s band is warming up."),
    night: music(71.7, 71.7, 1.15, 0, "Go up to the Tiny sign. You can catch both sets."),
  },
  "ped-denim-photographer": {
    name: "Cam",
    morning: lens(56.4, 62.3, 1.08, 4, "Getting a clean shot before Beale fills up."),
    day: lens(69.8, 65.2, 0.86, 3.6, "Wait till they light up that marquee."),
    golden: lens(73.4, 73.4, 1.14, 0, "Right here. Last of the sun, first of the neon."),
    night: lens(70, 76, 0.74, 7, "I’m framing the crowd under Tiny’s name."),
  },
  "ped-sunset-skater": {
    name: "Jax",
    morning: skate(-27, -23, 1.8, 1, "This stretch is smooth before the games start."),
    day: skate(-19.5, -28, 1.35, 2.4, "Who’s got next at 901?"),
    golden: skate(-22.6, -19.5, 1.26, 6.5, "Best view of the rim is right here."),
    night: skate(-19.3, -21.5, 0.92, 7, "Sticking around for the last run."),
  },
};

const starts = { morning: 495, day: 855, golden: 1122, night: 1355 };
const following: Record<Period, Period> = {
  day: "golden",
  golden: "night",
  night: "morning",
  morning: "day",
};

function periodAt(minute: number): Period {
  if (minute < 360 || minute >= 1200) return "night";
  if (minute < 720) return "morning";
  if (minute < 1080) return "day";
  return "golden";
}

export function streetDay(pedestrians: Group[]) {
  // Keep concert guests, stationary groups, mission NPCs and the court roster separate.
  const locals = pedestrians.flatMap((ped) => {
    const id: string = ped.userData.asset?.id;
    const plan = plans[id];
    if (!plan || ped.userData.idle || ped.userData.route) return [];
    const route: SidewalkRoute = {
      pts: plan.day.pts,
      i: 0,
      dir: 1,
      speed: plan.day.speed,
      phase: ped.position.x,
    };
    ped.userData.route = route;
    return [{ id, ped, plan, route }];
  });
  let minutes = starts.day;
  let period: Period = "day";
  let speaker: Group | undefined;

  function assign(next: Period, initial = false) {
    period = next;
    locals.forEach(({ ped, plan, route }, index) => {
      const trip = plan[period];
      // Change targets, never positions. A short stagger avoids a citywide about-face.
      route.pts = trip.pts;
      route.i = 0;
      route.dir = 1;
      route.speed = trip.speed;
      route.stopSeconds = trip.pts.length === 1 ? Infinity : trip.rest;
      route.wait = initial ? 0 : (index * 0.37) % 1.7;
      ped.userData.look = trip.look;
    });
  }
  assign(period, true);

  function nearest(player: Point) {
    let best;
    let distance = 1.7;
    for (const resident of locals) {
      const { x, z } = resident.ped.position;
      const d = Math.hypot(player.x - x, player.z - z);
      if (d < distance) {
        best = resident;
        distance = d;
      }
    }
    return best;
  }

  return {
    get minute() {
      return Math.floor(minutes);
    },
    get period() {
      return period;
    },
    get lighting() {
      return period === "morning" ? "day" : period;
    },
    skip(to: Period = following[period]) {
      minutes = starts[to];
      if (period !== to) assign(to);
    },
    advance(dt: number) {
      // Three game minutes per second; let the quiet overnight hours pass faster.
      minutes = (minutes + dt * (period === "night" ? 6 : 3)) % 1440;
      const next = periodAt(minutes);
      if (next !== period) assign(next);
    },
    nearest,
    talk(player: Point) {
      const resident = nearest(player);
      if (!resident) return;
      const { plan, ped } = resident;
      speaker = ped;
      if (period === "golden" && resident.route.wait === Infinity) {
        const friend =
          resident.id === "ped-olive-shopper"
            ? "Shay"
            : resident.id === "ped-turquoise-bomber-woman"
              ? "Elle"
              : null;
        if (
          friend &&
          !locals.some((other) => other.plan.name === friend && other.route.wait === Infinity)
        )
          return plan.name + " — Waiting on " + friend + ". We’re catching Tiny on Beale.";
        if (friend === "Shay") return "Elle — There she is! Now we can head to Beale.";
      }
      return plan.name + " — " + plan[period].line;
    },
    portrait(dialogue: string): string | undefined {
      if (speaker && dialogue.startsWith(plans[speaker.userData.asset.id].name + " — "))
        return speaker.userData.asset.views.front.src;
    },
    speaking(ped: Group, player: Point, dialogue: string) {
      if (ped !== speaker) return false;
      const name = plans[ped.userData.asset.id].name;
      if (
        !dialogue.startsWith(name + " — ") ||
        Math.hypot(player.x - ped.position.x, player.z - ped.position.z) > 3
      ) {
        speaker = undefined;
        return false;
      }
      return true;
    },
    snapshot() {
      return {
        minute: Math.floor(minutes),
        period,
        people: locals.map(({ id, plan, route, ped }) => ({
          id,
          name: plan.name,
          x: ped.position.x,
          z: ped.position.z,
          destination: { ...route.pts[route.i] },
          settled: route.wait === Infinity,
          talking: speaker === ped,
        })),
      };
    },
  };
}
