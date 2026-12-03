// The mission: one survey run, from launch to debrief. It owns the mutable
// state — ship, fuel, hull, clock, score and log — and advances it one fixed
// step at a time, calling the ship, the scanner and the encounters in turn.
import { MISSION_SECONDS, SHIP, STATIONS } from './config.js';
import { createRandom } from './random.js';
import { createUniverse } from './universe.js';
import { createShip, stepShip } from './ship.js';
import { addLog, updateScan } from './survey.js';
import { EVENT_OVER, updateEncounters } from './encounters.js';

/** A fresh run in a fresh Reach, seeded so the same seed plays the same run. */
export function createMission(seed) {
  const random = createRandom(seed);
  const universe = createUniverse(random);
  const mission = {
    universe,
    seed,
    ship: createShip(STATIONS[0].x + 110, STATIONS[0].y + 40),
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    clock: MISSION_SECONDS,
    elapsed: 0,
    score: 0,
    ore: 0,
    salvage: 0,
    discoveries: 0,
    log: [],
    banner: null,
    flash: 0,
    shake: 0,
    scan: { planet: null, progress: 0 },
    particles: [],
    waypoint: null,
    docked: null,
    over: false,
    endReason: '',
    outOfFuel: 0,
  };
  addLog(mission, 'Launched from Harbor Station. Survey the seven worlds.');
  addLog(mission, 'Hold E near a world to scan it. Ore glints in the belts.');
  return mission;
}

/** Start the same Reach over: ship, tank, clock and log back to launch. */
export function resetMission(mission) {
  const universe = mission.universe;
  mission.ship = createShip(STATIONS[0].x + 110, STATIONS[0].y + 40);
  mission.fuel = SHIP.fuelMax;
  mission.hull = SHIP.hullMax;
  mission.clock = MISSION_SECONDS;
  mission.elapsed = 0;
  mission.score = 0;
  mission.ore = 0;
  mission.salvage = 0;
  mission.discoveries = 0;
  mission.log = [];
  mission.banner = null;
  mission.flash = 0;
  mission.shake = 0;
  mission.scan = { planet: null, progress: 0 };
  mission.particles = [];
  mission.waypoint = null;
  mission.docked = null;
  mission.over = false;
  mission.endReason = '';
  mission.outOfFuel = 0;
  for (const planet of universe.planets) planet.surveyed = false;
  for (const ore of universe.ores) ore.taken = false;
  for (const wreck of universe.wrecks) wreck.salvaged = false;
  addLog(mission, 'Launched from Harbor Station. Survey the seven worlds.');
  addLog(mission, 'Hold E near a world to scan it. Ore glints in the belts.');
}

/** The score at debrief: survey, ore and salvage, plus fuel still in the tank. */
export function finalScore(mission) {
  return mission.score + Math.round(mission.fuel);
}

/**
 * One fixed step of the whole run. `control` is { turn, thrust, boost, scan }.
 * `audio` may be null (screenshots run silent). Returns the encounter events.
 */
export function stepMission(mission, control, dt, audio) {
  if (mission.over) return 0;
  mission.elapsed += dt;
  mission.clock = Math.max(0, mission.clock - dt);
  const burned = stepShip(mission.ship, control, dt, mission.fuel);
  mission.fuel = Math.max(0, mission.fuel - burned);
  if (mission.fuel <= 0) {
    mission.outOfFuel += dt;
    if (mission.outOfFuel > 12) {
      mission.over = true;
      mission.endReason = 'Out of fuel — drifting, waiting for a tug.';
      addLog(mission, 'Fuel exhausted. The Kestrel drifts.');
      return EVENT_OVER;
    }
  } else {
    mission.outOfFuel = 0;
  }

  const found = updateScan(mission, dt, control.scan);
  if (found !== null && audio !== null) audio.chime();

  const events = updateEncounters(mission, dt);
  if (audio !== null) {
    if (events & 1) audio.blip();
    if (events & 2) audio.salvage();
    if (events & 4) audio.thud();
  }

  // Exhaust and sparks drift and fade.
  const ship = mission.ship;
  if (ship.thrusting) {
    mission.particles.push({
      x: ship.x - Math.cos(ship.angle) * 18,
      y: ship.y - Math.sin(ship.angle) * 18,
      vx: -Math.cos(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      life: 0.35,
      maxLife: 0.35,
      color: ship.boosting ? '#ff9a4d' : '#5fd4e8',
      size: 2.5,
    });
  }
  for (let index = mission.particles.length - 1; index >= 0; index -= 1) {
    const particle = mission.particles[index];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
    if (particle.life <= 0) mission.particles.splice(index, 1);
  }
  if (mission.banner !== null) {
    mission.banner.timer -= dt;
    if (mission.banner.timer <= 0) mission.banner = null;
  }
  if (mission.flash > 0) mission.flash = Math.max(0, mission.flash - dt);
  if (mission.shake > 0) mission.shake = Math.max(0, mission.shake - dt);
  for (const rock of mission.universe.asteroids) {
    rock.heading += rock.spin * dt;
    rock.x += Math.cos(rock.driftAngle) * rock.drift * dt;
    rock.y += Math.sin(rock.driftAngle) * rock.drift * dt;
  }
  return events;
}
