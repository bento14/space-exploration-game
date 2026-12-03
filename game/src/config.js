// VELA DRIFT — every tuning number, world fact and colour in one place.
// The playfield is a fixed 1280x720 logical view; the camera pans across a
// much larger star system, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5200, height: 3800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One survey run lasts six minutes of mission clock. */
export const MISSION_SECONDS = 360;

/** The star everything orbits. */
export const STAR = { x: 2600, y: 1900, radius: 150, name: 'Aurelin' };

export const SHIP = {
  radius: 14,
  turn: 3.6,
  thrust: 300,
  boost: 1.85,
  drag: 0.14,
  maxSpeed: 430,
  fuelMax: 100,
  thrustDrain: 0.8,
  boostDrain: 2.0,
  hullMax: 100,
  invulnerable: 2.0,
};

/** Scanning: hold E inside range of an unsurveyed world for this long. */
export const SCAN = { range: 330, seconds: 2.4, decay: 1.6 };

export const ORE_VALUE = 10;
export const SALVAGE_VALUE = 40;
export const REFUEL_RATE = 26;
export const DOCK_RANGE = 150;
export const DOCK_SPEED = 90;

/**
 * The seven worlds of the Kestrel Reach, in orbit order. `orbit` is the distance
 * from Aurelin, `angle` the starting bearing; the value is the survey payout.
 * The far world pays the most, so the map rewards going further.
 */
export const PLANETS = [
  { name: 'Cindral', orbit: 480, angle: 0.7, radius: 44, color: '#d97b4f', dark: '#7e4526', atmo: '#eda06e', ring: false, value: 120, resource: 'Ferric sands', blurb: 'rust-red dunes, old riverbeds, no water left' },
  { name: 'Mirell', orbit: 760, angle: 2.4, radius: 58, color: '#3fae9e', dark: '#1d6a60', atmo: '#7fd8c8', ring: false, value: 180, resource: 'Shallow seas', blurb: 'algae seas under thin cloud, kelp forests below' },
  { name: 'Thesson', orbit: 1040, angle: 4.4, radius: 50, color: '#d9b36a', dark: '#8a6a30', atmo: '#ecd096', ring: false, value: 150, resource: 'Glass desert', blurb: 'a desert fused to glass by an old impact' },
  { name: 'Veyra', orbit: 1380, angle: 1.5, radius: 92, color: '#9a7fd0', dark: '#5a4485', atmo: '#c3aef0', ring: true, value: 260, resource: 'Ring ice', blurb: 'a banded giant, its rings bright with water ice' },
  { name: 'Ossian', orbit: 1740, angle: 3.3, radius: 62, color: '#a8c8e8', dark: '#5d7fa8', atmo: '#d4e6f8', ring: false, value: 200, resource: 'Glacier fields', blurb: 'ice plains cracked into blue canyons' },
  { name: 'Karth', orbit: 2060, angle: 5.5, radius: 54, color: '#e05a4a', dark: '#8a2a1e', atmo: '#f08a6a', ring: false, value: 220, resource: 'Lava vents', blurb: 'a young world, still cooling, vents glowing' },
  { name: 'Nym', orbit: 2360, angle: 0.15, radius: 38, color: '#8ac07a', dark: '#4a7038', atmo: '#b5dd9a', ring: false, value: 300, resource: 'Spore meadows', blurb: 'the far green dwarf, meadows that glow at dusk' },
];

/** The two places a ship can refuel. */
export const STATIONS = [
  { name: 'Harbor Station', x: 2050, y: 1420 },
  { name: 'Farlight Depot', x: 4400, y: 3050 },
];

/** The derelict hulks worth salvage, placed by hand so each run has them. */
export const WRECK_SPOTS = [
  { x: 3150, y: 900, name: 'Wreck of the Lantern' },
  { x: 1500, y: 2900, name: 'Wreck of the Gull' },
  { x: 4300, y: 1500, name: 'Wreck of the Meridian' },
];

export const PALETTE = {
  backdrop: '#05070f',
  deep: '#0a0e22',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2a3a5e',
  text: '#e8eefc',
  muted: '#93a3c4',
  dim: '#5d6c8c',
  gold: '#f2c94c',
  cyan: '#5fd4e8',
  green: '#7ddc8a',
  red: '#ff6a5a',
  orange: '#ff9a4d',
  ship: '#dfe9f5',
  shipAccent: '#5fd4e8',
  fuel: '#5fd4e8',
  hull: '#7ddc8a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey score is kept between visits (this browser only). */
export const BEST_KEY = 'vela-drift.best';
