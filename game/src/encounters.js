// Encounters: everything the ship runs into — ore to gather, wrecks to
// salvage, rocks and worlds to bounce off, and stations to refuel at.
// Returns what happened as event flags, so the caller can react.
import { DOCK_RANGE, DOCK_SPEED, ORE_VALUE, REFUEL_RATE, SALVAGE_VALUE, SHIP, STAR } from './config.js';
import { addLog } from './survey.js';
import { bounceShip, shipSpeed } from './ship.js';

export const EVENT_ORE = 1;
export const EVENT_SALVAGE = 2;
export const EVENT_HIT = 4;
export const EVENT_REFUEL = 8;
export const EVENT_OVER = 16;

const ORE_PICKUP = 46;
const WRECK_PICKUP = 80;

/** A short burst of sparks at a point, for pickups and hits. */
function burst(mission, x, y, color, count, speed) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const power = speed * (0.4 + Math.random() * 0.6);
    mission.particles.push({
      x, y,
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power,
      life: 0.6,
      maxLife: 0.6,
      color,
      size: 2.5,
    });
  }
}

/**
 * One fixed step of encounters. Checks pickups, salvage, collisions and
 * refuelling, and ends the mission when the hull or the clock gives out.
 */
export function updateEncounters(mission, dt) {
  const ship = mission.ship;
  const universe = mission.universe;
  let events = 0;

  for (const ore of universe.ores) {
    if (ore.taken) continue;
    if (Math.hypot(ore.x - ship.x, ore.y - ship.y) < ORE_PICKUP) {
      ore.taken = true;
      mission.ore += 1;
      mission.score += ORE_VALUE;
      addLog(mission, `Ore crystal secured. +${ORE_VALUE}`);
      burst(mission, ore.x, ore.y, ore.kind === 'gold' ? '#f2c94c' : '#5fd4e8', 10, 70);
      events |= EVENT_ORE;
    }
  }

  for (const wreck of universe.wrecks) {
    if (wreck.salvaged) continue;
    if (Math.hypot(wreck.x - ship.x, wreck.y - ship.y) < WRECK_PICKUP) {
      wreck.salvaged = true;
      mission.salvage += 1;
      mission.score += SALVAGE_VALUE;
      addLog(mission, `Salvaged ${wreck.name}. +${SALVAGE_VALUE}`);
      burst(mission, wreck.x, wreck.y, '#e8eefc', 14, 80);
      events |= EVENT_SALVAGE;
    }
  }

  if (ship.invulnerable === 0) {
    for (const rock of universe.asteroids) {
      const distance = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (distance < rock.radius + SHIP.radius) {
        mission.hull -= 6;
        bounceShip(ship, rock.x, rock.y, rock.radius);
        mission.shake = 0.45;
        addLog(mission, `Hull struck by rock — 6 damage. Hull ${Math.max(0, mission.hull)}.`);
        burst(mission, ship.x, ship.y, '#ff6a5a', 12, 110);
        events |= EVENT_HIT;
        break;
      }
    }
    if (!(events & EVENT_HIT)) {
      const sunDistance = Math.hypot(STAR.x - ship.x, STAR.y - ship.y);
      if (sunDistance < STAR.radius + SHIP.radius) {
        mission.hull -= 8;
        bounceShip(ship, STAR.x, STAR.y, STAR.radius);
        mission.shake = 0.45;
        addLog(mission, 'Too close to Aurelin — heat damage. Hull ' + Math.max(0, mission.hull) + '.');
        burst(mission, ship.x, ship.y, '#ff9a4d', 12, 110);
        events |= EVENT_HIT;
      }
    }
    if (!(events & EVENT_HIT)) {
      for (const planet of universe.planets) {
        const distance = Math.hypot(planet.x - ship.x, planet.y - ship.y);
        if (distance < planet.radius + SHIP.radius) {
          mission.hull -= 8;
          bounceShip(ship, planet.x, planet.y, planet.radius);
          mission.shake = 0.4;
          addLog(mission, `Grazed ${planet.name} — 8 damage. Hull ${Math.max(0, mission.hull)}.`);
          burst(mission, ship.x, ship.y, '#ff9a4d', 10, 100);
          events |= EVENT_HIT;
          break;
        }
      }
    }
  }

  // Docking: slow and close to a station refuels the tank.
  let docked = null;
  for (const station of universe.stations) {
    if (Math.hypot(station.x - ship.x, station.y - ship.y) < DOCK_RANGE && shipSpeed(ship) < DOCK_SPEED) {
      docked = station;
      break;
    }
  }
  mission.docked = docked;
  if (docked !== null && mission.fuel < SHIP.fuelMax) {
    mission.fuel = Math.min(SHIP.fuelMax, mission.fuel + REFUEL_RATE * dt);
    events |= EVENT_REFUEL;
  }

  // The clock and the hull decide when a run ends.
  if (mission.hull <= 0) {
    mission.hull = 0;
    mission.over = true;
    mission.endReason = 'Hull breached — the Kestrel is coming home on a tug.';
  } else if (mission.clock <= 0) {
    mission.clock = 0;
    mission.over = true;
    mission.endReason = 'Mission window closed — the Reach keeps its secrets for now.';
  }
  if (mission.over) events |= EVENT_OVER;
  return events;
}
