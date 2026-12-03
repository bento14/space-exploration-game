// The survey ship: how it turns, thrusts, drifts and burns fuel. Pure motion
// and fuel — collisions live in encounters.js, scoring in survey.js.
import { SHIP, WORLD } from './config.js';

/** A fresh ship beside Harbor Station, nose pointing at the star. */
export function createShip(x, y) {
  return {
    x,
    y,
    angle: -Math.PI / 2,
    vx: 0,
    vy: 0,
    thrusting: false,
    boosting: false,
    invulnerable: 0,
    flame: 0,
  };
}

/** How fast the ship is moving, whatever the direction. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * One fixed step. `control` is { turn: -1 | 0 | 1, thrust, boost }.
 * Returns the fuel burned this step, so the caller can watch the tank.
 */
export function stepShip(ship, control, dt, fuel) {
  ship.angle += control.turn * SHIP.turn * dt;
  ship.thrusting = false;
  ship.boosting = false;
  let burned = 0;
  if (control.thrust && fuel > 0) {
    const power = SHIP.thrust * (control.boost ? SHIP.boost : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.thrusting = true;
    ship.boosting = control.boost;
    ship.flame = 0.6 + Math.random() * 0.4;
    burned = (control.boost ? SHIP.boostDrain : SHIP.thrustDrain) * dt;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 4);
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = shipSpeed(ship);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: the ship slides along it instead of leaving.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - SHIP.radius) { ship.x = WORLD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - SHIP.radius) { ship.y = WORLD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
  if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  return burned;
}

/** Bounce the ship off a round body and mark it briefly untouchable. */
export function bounceShip(ship, cx, cy, radius) {
  const dx = ship.x - cx;
  const dy = ship.y - cy;
  const distance = Math.hypot(dx, dy) || 1;
  const nx = dx / distance;
  const ny = dy / distance;
  ship.x = cx + nx * (radius + SHIP.radius + 2);
  ship.y = cy + ny * (radius + SHIP.radius + 2);
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.7 * into * nx;
    ship.vy -= 1.7 * into * ny;
  }
  ship.invulnerable = SHIP.invulnerable;
}
