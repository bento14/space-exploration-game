// The screenshot scenes behind ?shot=start|cover|survey|end. Each one plays
// the real rules forward from a fresh run for a fixed number of steps, steered
// by a simple autopilot (turn toward the target world, thrust when lined up,
// hold the scanner in range, dodge the nearest rock), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STAR, STEP } from './config.js';
import { resetMission, stepMission } from './mission.js';
import { nearestWorld } from './survey.js';
import { shipSpeed } from './ship.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 30;
/** How far ahead the pilot watches for rocks, and how close the sun may get. */
const ROCK_LOOKAHEAD = 300;
const SUN_CLEARANCE = 620;

/** Turn `angle` into the shortest signed turn from `heading`. */
function angleDiff(angle, heading) {
  let diff = angle - heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** True when a rock sits ahead of the ship, inside the pilot's watch cone. */
function rockAhead(mission, range) {
  const ship = mission.ship;
  for (const rock of mission.universe.asteroids) {
    const dx = rock.x - ship.x;
    const dy = rock.y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance < range && Math.abs(angleDiff(Math.atan2(dy, dx), ship.angle)) < 0.8) return rock;
  }
  return null;
}

/** Steer toward `target` and thrust when the nose is close to the bearing. */
function steerToward(mission, target) {
  const ship = mission.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const wanted = Math.atan2(dy, dx);
  const diff = angleDiff(wanted, ship.angle);
  const distance = Math.hypot(dx, dy);
  const control = { turn: 0, thrust: false, boost: false, scan: false };
  // Aurelin is a wall of fire: curve around it instead of through it.
  const sunDx = ship.x - STAR.x;
  const sunDy = ship.y - STAR.y;
  const sunDistance = Math.hypot(sunDx, sunDy);
  if (sunDistance < SUN_CLEARANCE) {
    const away = Math.atan2(sunDy, sunDx);
    const awayDiff = angleDiff(away, ship.angle);
    control.turn = awayDiff > 0 ? 1 : -1;
    control.thrust = Math.abs(awayDiff) < 1.2;
    return control;
  }
  if (diff > 0.12) control.turn = 1;
  else if (diff < -0.12) control.turn = -1;
  if (Math.abs(diff) < 0.6 && distance > 60) {
    control.thrust = true;
    control.boost = distance > 900 && Math.abs(diff) < 0.2 && rockAhead(mission, ROCK_LOOKAHEAD) === null;
  }
  // The nearest rock ahead is a reason to swerve early, not to brake late:
  // turn away, and cut the burn when it is close so the ship pivots instead
  // of ploughing on into it.
  const rock = rockAhead(mission, ROCK_LOOKAHEAD);
  if (rock !== null) {
    const rockDistance = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    const rockDiff = angleDiff(Math.atan2(rock.y - ship.y, rock.x - ship.x), ship.angle);
    control.turn = rockDiff > 0 ? -1 : 1;
    control.thrust = rockDistance > 150;
  }
  return control;
}

/** Turn to face against the velocity and burn: how a ship slows down. */
function brakeControl(mission) {
  const ship = mission.ship;
  const retro = Math.atan2(-ship.vy, -ship.vx);
  const diff = angleDiff(retro, ship.angle);
  const control = { turn: 0, thrust: false, boost: false, scan: false };
  if (diff > 0.12) control.turn = 1;
  else if (diff < -0.12) control.turn = -1;
  control.thrust = Math.abs(diff) < 0.6;
  return control;
}

/**
 * Fly at `target` but arrive slow: full speed far away, braking inside
 * `brakeRange`, gentle thrust only when nearly still. Without this the ship
 * overshoots stations and ploughs into the worlds it means to scan.
 */
function approachControl(mission, target, brakeRange, arriveSpeed) {
  const ship = mission.ship;
  const distance = Math.hypot(target.x - ship.x, target.y - ship.y);
  const speed = shipSpeed(ship);
  if (distance < brakeRange && speed > arriveSpeed) return brakeControl(mission);
  const control = steerToward(mission, target);
  if (distance < brakeRange) {
    control.boost = false;
    control.thrust = control.thrust && speed < arriveSpeed * 1.6;
  }
  return control;
}

/** The nearest station, for a thirsty ship. */
function nearestStation(mission) {
  const ship = mission.ship;
  let best = mission.universe.stations[0];
  let bestDistance = Infinity;
  for (const station of mission.universe.stations) {
    const distance = Math.hypot(station.x - ship.x, station.y - ship.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = station;
    }
  }
  return { station: best, distance: bestDistance };
}

/** The autopilot's brain: refuel when thirsty, scan when in range, else fly on. */
function autopilot(mission) {
  const found = nearestWorld(mission);
  // Thirsty and not already docked: go and drink, arriving slow enough to dock.
  if (mission.fuel < 30 && mission.docked === null) {
    const { station, distance } = nearestStation(mission);
    if (distance > 160) return approachControl(mission, station, 420, 70);
  }
  // Docked and still drinking: sit still until the tank is nearly full.
  if (mission.docked !== null && mission.fuel < 85) {
    return { turn: 0, thrust: false, boost: false, scan: false };
  }
  if (found.planet !== null && !found.planet.surveyed && found.distance < 300) {
    const control = approachControl(mission, found.planet, 420, 60);
    control.scan = true;
    return control;
  }
  let target = null;
  for (const planet of mission.universe.planets) {
    if (!planet.surveyed) { target = planet; break; }
  }
  if (target === null) target = mission.universe.stations[0];
  // Detour for a close crystal on the way.
  for (const ore of mission.universe.ores) {
    if (ore.taken) continue;
    const distance = Math.hypot(ore.x - mission.ship.x, ore.y - mission.ship.y);
    if (distance < 240) return steerToward(mission, ore);
  }
  return steerToward(mission, target);
}

/** Run the mission forward for `seconds` under the autopilot. */
function flyFor(mission, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let index = 0; index < steps; index += 1) {
    if (mission.over) break;
    stepMission(mission, autopilot(mission), SAMPLE, null);
  }
}

/**
 * Set `mission` to the named scene and return the screen to draw over it
 * and the best score to show. Unknown names stage the title.
 */
export function stageShot(name, mission) {
  if (name === 'cover') {
    // A busy mid-flight frame: worlds surveyed, ore in the hold, the ship
    // closing on the next world with the log full. If the first run dies, a
    // fresh launch flies a shorter leg instead of showing a wreck.
    flyFor(mission, 50);
    if (mission.over || mission.discoveries < 1) {
      resetMission(mission);
      flyFor(mission, 30);
    }
    if (!mission.over && mission.discoveries < 2) flyFor(mission, 35);
    return { screen: mission.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  if (name === 'survey') {
    // The moment a scan lands: fly to Mirell, hold the scanner, stop on the
    // frame the banner appears.
    let guard = 0;
    while (guard < 4000 && !mission.over) {
      const before = mission.discoveries;
      stepMission(mission, autopilot(mission), SAMPLE, null);
      guard += 1;
      if (mission.discoveries > before) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // A full run, flown well, until the window closes on a good score. If a
    // run ends early on hull damage, try once more from a fresh launch.
    flyFor(mission, 340);
    if (mission.over && mission.clock > 5) {
      resetMission(mission);
      flyFor(mission, 340);
    }
    if (!mission.over) {
      mission.clock = 1.2;
      let guard = 0;
      while (!mission.over && guard < 600) {
        stepMission(mission, { turn: 0, thrust: false, boost: false, scan: false }, SAMPLE, null);
        guard += 1;
      }
    }
    return { screen: SCREEN_OVER, best: mission.score + Math.round(mission.fuel) };
  }
  // start: the title over a slowly panning Reach.
  for (let index = 0; index < 4 / STEP; index += 1) {
    mission.elapsed += STEP;
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
