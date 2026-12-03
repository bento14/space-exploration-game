// Surveying: the scan that answers, the discoveries it lands, and the ship's
// log of what was found. Nothing here moves the ship; it only watches where
// the ship is and what the scanner is doing.
import { SCAN } from './config.js';

/** How many log lines the panel keeps. */
export const LOG_KEEP = 8;

/** A clock reading like T+2:41 for the log. */
export function missionClock(elapsed) {
  const total = Math.floor(elapsed);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `T+${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Add one line to the ship's log, newest last, oldest dropped. */
export function addLog(mission, text) {
  mission.log.push(`${missionClock(mission.elapsed)} — ${text}`);
  while (mission.log.length > LOG_KEEP) mission.log.shift();
}

/** The nearest world the scanner can reach, surveyed or not. */
export function nearestWorld(mission) {
  const ship = mission.ship;
  let best = null;
  let bestDistance = Infinity;
  for (const planet of mission.universe.planets) {
    const distance = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = planet;
    }
  }
  return { planet: best, distance: bestDistance };
}

/** How many worlds have been surveyed so far. */
export function surveyedCount(mission) {
  let count = 0;
  for (const planet of mission.universe.planets) if (planet.surveyed) count += 1;
  return count;
}

/**
 * One fixed step of scanning. `scanning` is true while the pilot holds E.
 * When a scan finishes, the world is surveyed: score, log, banner and a
 * burst of particles, and the event is returned for sound.
 */
export function updateScan(mission, dt, scanning) {
  const scan = mission.scan;
  const found = nearestWorld(mission);
  const target = found.planet !== null && !found.planet.surveyed && found.distance <= SCAN.range
    ? found.planet
    : null;
  if (target === null) {
    scan.planet = null;
    scan.progress = Math.max(0, scan.progress - SCAN.decay * dt);
    return null;
  }
  scan.planet = target;
  if (!scanning) {
    scan.progress = Math.max(0, scan.progress - SCAN.decay * dt);
    return null;
  }
  scan.progress += dt / SCAN.seconds;
  if (scan.progress < 1) return null;
  scan.progress = 0;
  scan.planet = null;
  target.surveyed = true;
  mission.score += target.value;
  mission.discoveries += 1;
  addLog(mission, `Surveyed ${target.name}: ${target.blurb}. +${target.value}`);
  mission.banner = {
    title: `DISCOVERED — ${target.name.toUpperCase()}`,
    sub: `${target.resource} · survey +${target.value}`,
    timer: 3.2,
  };
  mission.flash = 0.5;
  for (let index = 0; index < 26; index += 1) {
    const angle = (index / 26) * Math.PI * 2;
    mission.particles.push({
      x: target.x + Math.cos(angle) * target.radius,
      y: target.y + Math.sin(angle) * target.radius,
      vx: Math.cos(angle) * 90,
      vy: Math.sin(angle) * 90,
      life: 0.9,
      maxLife: 0.9,
      color: '#f2c94c',
      size: 3,
    });
  }
  return target;
}
