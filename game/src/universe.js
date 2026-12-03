// The Kestrel Reach itself: where everything sits, built once per run from a
// seed. Nothing here moves or scores; it only describes the system the ship
// flies through — planets, belts, stations, ore, wrecks, stars and nebulae.
import { PLANETS, STAR, STATIONS, WORLD, WRECK_SPOTS } from './config.js';
import { range } from './random.js';

/** How many rocks ride each belt, and how many ore crystals the Reach holds. */
const BELT_ROCKS = 36;
const SCATTERED_ROCKS = 12;
const ORE_COUNT = 46;
const BELTS = [
  { orbit: 1210, width: 240 },
  { orbit: 1900, width: 260 },
];
/** Nothing hazardous spawns this close to a station or the launch point. */
const SAFE_RADIUS = 380;

/** One blotch on a planet's face, for surface texture. */
function makeBlotches(random, count, radius) {
  const blotches = [];
  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const distance = random() * radius * 0.62;
    blotches.push({
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      r: range(random, radius * 0.1, radius * 0.3),
    });
  }
  return blotches;
}

/** One asteroid: a lumpy polygon that tumbles as it drifts. */
function makeRock(random, orbit, width) {
  const angle = random() * Math.PI * 2;
  const distance = orbit + range(random, -width / 2, width / 2);
  const corners = [];
  const sides = 7 + Math.floor(random() * 4);
  for (let index = 0; index < sides; index += 1) {
    corners.push(range(random, 0.7, 1.25));
  }
  return {
    x: STAR.x + Math.cos(angle) * distance,
    y: STAR.y + Math.sin(angle) * distance,
    radius: range(random, 11, 26),
    corners,
    spin: range(random, -0.5, 0.5),
    heading: random() * Math.PI * 2,
    drift: range(random, 4, 14),
    driftAngle: random() * Math.PI * 2,
  };
}

/** Build the whole system from `random`. */
export function createUniverse(random) {
  const planets = PLANETS.map((planet) => ({
    ...planet,
    x: STAR.x + Math.cos(planet.angle) * planet.orbit,
    y: STAR.y + Math.sin(planet.angle) * planet.orbit,
    surveyed: false,
    blotches: makeBlotches(random, 9, planet.radius),
  }));

  const asteroids = [];
  for (const belt of BELTS) {
    for (let index = 0; index < BELT_ROCKS; index += 1) asteroids.push(makeRock(random, belt.orbit, belt.width));
  }
  for (let index = 0; index < SCATTERED_ROCKS; index += 1) {
    asteroids.push(makeRock(random, range(random, 500, 2400), range(random, 200, 900)));
  }
  // Shove any rock out of the safe water around a station, so a launch is
  // never met by a rock drifting through the dock.
  for (const rock of asteroids) {
    for (const station of STATIONS) {
      const dx = rock.x - station.x;
      const dy = rock.y - station.y;
      const distance = Math.hypot(dx, dy);
      if (distance < SAFE_RADIUS) {
        const push = SAFE_RADIUS / (distance || 1);
        rock.x = station.x + dx * push;
        rock.y = station.y + dy * push;
      }
    }
  }

  // Ore crystals cluster in the belts and near the worlds, never on top of one.
  const ores = [];
  for (let index = 0; index < ORE_COUNT; index += 1) {
    let x = 0;
    let y = 0;
    let clear = false;
    while (!clear) {
      const belt = BELTS[index % BELTS.length];
      const angle = random() * Math.PI * 2;
      const distance = belt.orbit + range(random, -belt.width / 2, belt.width / 2);
      x = STAR.x + Math.cos(angle) * distance;
      y = STAR.y + Math.sin(angle) * distance;
      if (index % 5 === 4) {
        const planet = planets[index % planets.length];
        x = planet.x + range(random, -220, 220);
        y = planet.y + range(random, -220, 220);
      }
      clear = planets.every((planet) => Math.hypot(planet.x - x, planet.y - y) > planet.radius + 60)
        && Math.hypot(STAR.x - x, STAR.y - y) > STAR.radius + 120
        && STATIONS.every((station) => Math.hypot(station.x - x, station.y - y) > SAFE_RADIUS);
    }
    ores.push({ x, y, taken: false, phase: random() * Math.PI * 2, kind: index % 3 === 0 ? 'gold' : 'crystal' });
  }

  const wrecks = WRECK_SPOTS.map((spot) => ({ ...spot, salvaged: false }));

  const stations = STATIONS.map((station) => ({ ...station, blink: random() * Math.PI * 2 }));

  // Three layers of background stars; the renderer parallaxes them.
  const starLayers = [[], [], []];
  const counts = [170, 110, 60];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let index = 0; index < counts[layer]; index += 1) {
      starLayers[layer].push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        r: range(random, 0.6, 1.4 + layer * 0.5),
        twinkle: random() * Math.PI * 2,
      });
    }
  }

  const nebulae = [
    { x: 900, y: 700, r: 700, color: 'rgba(80, 60, 160, 0.20)' },
    { x: 4300, y: 800, r: 800, color: 'rgba(30, 110, 140, 0.18)' },
    { x: 4600, y: 3200, r: 650, color: 'rgba(160, 70, 110, 0.16)' },
    { x: 700, y: 3100, r: 750, color: 'rgba(40, 90, 120, 0.18)' },
    { x: 2600, y: 1900, r: 900, color: 'rgba(200, 120, 40, 0.10)' },
  ];

  return { planets, asteroids, ores, wrecks, stations, starLayers, nebulae };
}
