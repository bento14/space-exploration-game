// Drawing only: the mission's state and the current screen in, pixels out.
// The camera follows the ship across the Reach; the HUD, the ship's log and
// the minimap are drawn in screen space on top.
import { FONT, PALETTE, SHIP, STAR, VIEW, WORLD } from './config.js';
import { surveyedCount } from './survey.js';
import { shipSpeed } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const LOG_PANEL = { x: 968, y: 66, width: 296, height: 252 };
const MAP_BOX = { x: 1024, y: 534, width: 240, height: 170 };
const BAR_HEIGHT = 54;

/** Clamp `v` between `low` and `high`. */
function clamp(v, low, high) {
  return Math.min(high, Math.max(low, v));
}

/** Wrap `v` into [0, size): for the parallax starfield. */
function wrap(v, size) {
  return ((v % size) + size) % size;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };
  const fonts = new Map();
  let titleAngle = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Where the camera should sit for this screen; eased toward each frame. */
  function updateCamera(mission, screen, dt) {
    let targetX = camera.x;
    let targetY = camera.y;
    if (screen === SCREEN_TITLE) {
      titleAngle += dt * 0.05;
      targetX = STAR.x + Math.cos(titleAngle) * 900;
      targetY = STAR.y + Math.sin(titleAngle) * 620;
    } else {
      targetX = mission.ship.x;
      targetY = mission.ship.y;
    }
    const ease = 1 - Math.pow(0.001, dt);
    camera.x += (targetX - camera.x) * ease;
    camera.y += (targetY - camera.y) * ease;
  }

  function drawStars(mission) {
    const layers = mission.universe.starLayers;
    const pars = [0.12, 0.25, 0.45];
    const alphas = [0.5, 0.7, 1];
    for (let layer = 0; layer < 3; layer += 1) {
      context.fillStyle = '#ffffff';
      for (const star of layers[layer]) {
        const sx = wrap(star.x - camera.x * pars[layer], VIEW.width);
        const sy = wrap(star.y - camera.y * pars[layer], VIEW.height);
        context.globalAlpha = alphas[layer] * (0.75 + 0.25 * Math.sin(star.twinkle + mission.elapsed * 2));
        context.fillRect(sx, sy, star.r, star.r);
      }
    }
    context.globalAlpha = 1;
  }

  function drawNebulae(mission) {
    for (const nebula of mission.universe.nebulae) {
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.fillStyle = gradient;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
  }

  function drawSun() {
    const glow = context.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 140, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
    context.fillStyle = glow;
    context.fillRect(STAR.x - STAR.radius * 3.2, STAR.y - STAR.radius * 3.2, STAR.radius * 6.4, STAR.radius * 6.4);
    const core = context.createRadialGradient(STAR.x - 30, STAR.y - 30, 10, STAR.x, STAR.y, STAR.radius);
    core.addColorStop(0, '#fff6d8');
    core.addColorStop(0.6, '#ffb84d');
    core.addColorStop(1, '#e86a2a');
    context.fillStyle = core;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    context.fill();
    text(STAR.name, STAR.x, STAR.y + STAR.radius + 26, 15, PALETTE.muted, 'center');
  }

  function drawPlanet(planet) {
    const sunDx = STAR.x - planet.x;
    const sunDy = STAR.y - planet.y;
    const sunDistance = Math.hypot(sunDx, sunDy) || 1;
    const lightX = planet.x + (sunDx / sunDistance) * planet.radius * 0.35;
    const lightY = planet.y + (sunDy / sunDistance) * planet.radius * 0.35;
    const body = context.createRadialGradient(lightX, lightY, planet.radius * 0.1, planet.x, planet.y, planet.radius);
    body.addColorStop(0, planet.color);
    body.addColorStop(1, planet.dark);
    context.fillStyle = body;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = planet.dark;
    for (const blotch of planet.blotches) {
      context.globalAlpha = 0.55;
      context.beginPath();
      context.arc(planet.x + blotch.x, planet.y + blotch.y, blotch.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (planet.ring) {
      context.save();
      context.translate(planet.x, planet.y);
      context.rotate(-0.42);
      context.strokeStyle = 'rgba(220, 200, 255, 0.75)';
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(220, 200, 255, 0.35)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(0, 0, planet.radius * 1.95, planet.radius * 0.52, 0, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
    context.strokeStyle = planet.atmo;
    context.globalAlpha = 0.7;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius + 2, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
    text(planet.name, planet.x, planet.y - planet.radius - 12, 15, planet.surveyed ? PALETTE.green : PALETTE.text, 'center');
    if (planet.surveyed) text('✓ surveyed', planet.x, planet.y + planet.radius + 24, 13, PALETTE.green, 'center');
  }

  function drawStation(station, elapsed) {
    context.save();
    context.translate(station.x, station.y);
    context.strokeStyle = '#8fa8d8';
    context.lineWidth = 5;
    context.beginPath();
    context.arc(0, 0, 34, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = '#5d6c8c';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-34, 0);
    context.lineTo(34, 0);
    context.moveTo(0, -34);
    context.lineTo(0, 34);
    context.stroke();
    context.fillStyle = '#dfe9f5';
    context.beginPath();
    context.arc(0, 0, 9, 0, Math.PI * 2);
    context.fill();
    const blink = Math.sin(elapsed * 3 + station.blink) > 0;
    context.fillStyle = blink ? '#ff6a5a' : '#5d2a24';
    context.beginPath();
    context.arc(26, -26, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    text(station.name, station.x, station.y + 52, 14, PALETTE.muted, 'center');
  }

  function drawWreck(wreck) {
    if (wreck.salvaged) return;
    context.save();
    context.translate(wreck.x, wreck.y);
    context.rotate(0.6);
    context.strokeStyle = '#9aa8c0';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-16, 0);
    context.lineTo(16, 0);
    context.moveTo(-8, -8);
    context.lineTo(-8, 8);
    context.moveTo(8, -6);
    context.lineTo(8, 6);
    context.stroke();
    context.restore();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(wreck.x, wreck.y - 26, 3, 0, Math.PI * 2);
    context.fill();
    text(wreck.name, wreck.x, wreck.y + 34, 13, PALETTE.muted, 'center');
  }

  function drawOre(ore, elapsed) {
    if (ore.taken) return;
    const pulse = 1 + 0.18 * Math.sin(elapsed * 3 + ore.phase);
    const color = ore.kind === 'gold' ? '#f2c94c' : '#5fd4e8';
    context.save();
    context.translate(ore.x, ore.y);
    context.rotate(elapsed * 0.8 + ore.phase);
    context.scale(pulse, pulse);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, -9);
    context.lineTo(6, 0);
    context.lineTo(0, 9);
    context.lineTo(-6, 0);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawRock(rock) {
    context.save();
    context.translate(rock.x, rock.y);
    context.rotate(rock.heading);
    context.fillStyle = '#6a6258';
    context.beginPath();
    const sides = rock.corners.length;
    for (let index = 0; index < sides; index += 1) {
      const angle = (index / sides) * Math.PI * 2;
      const radius = rock.radius * rock.corners[index];
      if (index === 0) context.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      else context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    context.closePath();
    context.fill();
    context.fillStyle = 'rgba(0, 0, 0, 0.3)';
    context.beginPath();
    context.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.35, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawShip(ship) {
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flameLength = 16 + ship.flame * 16;
      const flame = context.createLinearGradient(-12, 0, -12 - flameLength, 0);
      flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      flame.addColorStop(0.5, ship.boosting ? 'rgba(255, 140, 60, 0.8)' : 'rgba(95, 212, 232, 0.8)');
      flame.addColorStop(1, 'rgba(95, 212, 232, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-12, -5);
      context.lineTo(-12 - flameLength, 0);
      context.lineTo(-12, 5);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(20, 0);
    context.lineTo(-12, 11);
    context.lineTo(-6, 0);
    context.lineTo(-12, -11);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipAccent;
    context.beginPath();
    context.moveTo(8, 0);
    context.lineTo(-6, 5);
    context.lineTo(-6, -5);
    context.closePath();
    context.fill();
    context.fillStyle = '#0a0e22';
    context.beginPath();
    context.arc(8, 0, 3.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawParticles(mission) {
    for (const particle of mission.particles) {
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    context.globalAlpha = 1;
  }

  function drawScan(mission) {
    const scan = mission.scan;
    if (scan.planet === null) return;
    const planet = scan.planet;
    context.save();
    context.setLineDash([8, 8]);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius + 20, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = '#f2c94c';
    context.lineWidth = 5;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius + 20, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
    context.stroke();
    context.restore();
    const percent = Math.floor(scan.progress * 100);
    text(`SCANNING ${planet.name.toUpperCase()} — ${percent}%`, planet.x, planet.y - planet.radius - 34, 16, PALETTE.gold, 'center');
  }

  function drawWaypoint(mission) {
    if (mission.waypoint === null) return;
    const ship = mission.ship;
    const target = mission.waypoint;
    context.save();
    context.setLineDash([6, 10]);
    context.strokeStyle = 'rgba(95, 212, 232, 0.6)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(ship.x, ship.y);
    context.lineTo(target.x, target.y);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = PALETTE.cyan;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(target.x, target.y, 10, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(target.x - 16, target.y);
    context.lineTo(target.x + 16, target.y);
    context.moveTo(target.x, target.y - 16);
    context.lineTo(target.x, target.y + 16);
    context.stroke();
    context.restore();
    const distance = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
    text(`${distance} km`, target.x, target.y - 22, 13, PALETTE.cyan, 'center');
  }

  /** A pulsing edge arrow toward the nearest unsurveyed world, when off-screen. */
  function drawObjectiveArrow(mission) {
    let target = null;
    for (const planet of mission.universe.planets) {
      if (!planet.surveyed) { target = planet; break; }
    }
    if (target === null) return;
    const sx = target.x - (camera.x - VIEW.width / 2);
    const sy = target.y - (camera.y - VIEW.height / 2);
    if (sx > 60 && sx < VIEW.width - 60 && sy > 100 && sy < VIEW.height - 60) return;
    const cx = clamp(sx, 70, VIEW.width - 70);
    const cy = clamp(sy, 110, VIEW.height - 70);
    const angle = Math.atan2(sy - cy, sx - cx);
    const pulse = 0.7 + 0.3 * Math.sin(mission.elapsed * 4);
    context.save();
    context.translate(cx, cy);
    context.rotate(angle);
    context.globalAlpha = pulse;
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.moveTo(14, 0);
    context.lineTo(-8, 9);
    context.lineTo(-8, -9);
    context.closePath();
    context.fill();
    context.restore();
    context.globalAlpha = 1;
    text(target.name, cx, cy + 26, 13, PALETTE.gold, 'center');
  }

  function bar(x, y, width, height, fraction, color, label) {
    context.fillStyle = 'rgba(0, 0, 0, 0.45)';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * clamp(fraction, 0, 1), height);
    text(label, x, y - 4, 12, PALETTE.muted, 'left');
  }

  function clockText(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${minutes}:${String(rest).padStart(2, '0')}`;
  }

  function drawHud(mission) {
    context.fillStyle = 'rgba(5, 8, 18, 0.72)';
    context.fillRect(0, 0, VIEW.width, BAR_HEIGHT);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, BAR_HEIGHT, VIEW.width, 1);
    const lowFuel = mission.fuel < 20;
    bar(16, 30, 170, 11, mission.fuel / SHIP.fuelMax, lowFuel && Math.floor(mission.elapsed * 3) % 2 === 0 ? PALETTE.red : PALETTE.fuel, lowFuel ? 'FUEL — LOW' : 'FUEL');
    bar(200, 30, 130, 11, mission.hull / SHIP.hullMax, PALETTE.hull, 'HULL');
    text(`SCORE ${mission.score}`, 380, 34, 22, PALETTE.text, 'left');
    text(`ORE ${mission.ore}`, 560, 34, 18, PALETTE.cyan, 'left');
    const clockColor = mission.clock < 60 ? PALETTE.red : PALETTE.text;
    text(clockText(mission.clock), VIEW.width / 2 + 130, 34, 22, clockColor, 'left');
    text(`SURVEY ${surveyedCount(mission)}/7`, VIEW.width - 16, 34, 18, PALETTE.gold, 'right');

    // The ship's log, right side.
    context.fillStyle = PALETTE.panel;
    context.fillRect(LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.width, LOG_PANEL.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(LOG_PANEL.x, LOG_PANEL.y, LOG_PANEL.width, LOG_PANEL.height);
    text("SHIP'S LOG", LOG_PANEL.x + 12, LOG_PANEL.y + 24, 14, PALETTE.gold, 'left');
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(LOG_PANEL.x + 12, LOG_PANEL.y + 32, LOG_PANEL.width - 24, 1);
    const lines = mission.log.slice(-6);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const wrapped = wrapLog(line, 40);
      for (let part = 0; part < wrapped.length; part += 1) {
        text(wrapped[part], LOG_PANEL.x + 12, LOG_PANEL.y + 56 + (index * 2 + part) * 15, 12.5, part === 0 ? PALETTE.text : PALETTE.muted, 'left');
      }
    }

    // Minimap, bottom right.
    const scale = Math.min(MAP_BOX.width / WORLD.width, MAP_BOX.height / WORLD.height);
    const mapX = (worldX) => MAP_BOX.x + worldX * scale;
    const mapY = (worldY) => MAP_BOX.y + worldY * scale;
    context.fillStyle = PALETTE.panel;
    context.fillRect(MAP_BOX.x, MAP_BOX.y, MAP_BOX.width, MAP_BOX.height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(MAP_BOX.x, MAP_BOX.y, MAP_BOX.width, MAP_BOX.height);
    context.fillStyle = '#ffb84d';
    context.beginPath();
    context.arc(mapX(STAR.x), mapY(STAR.y), 4, 0, Math.PI * 2);
    context.fill();
    for (const planet of mission.universe.planets) {
      context.fillStyle = planet.surveyed ? PALETTE.green : planet.color;
      context.beginPath();
      context.arc(mapX(planet.x), mapY(planet.y), planet.surveyed ? 4 : 3, 0, Math.PI * 2);
      context.fill();
    }
    for (const station of mission.universe.stations) {
      context.fillStyle = '#8fa8d8';
      context.fillRect(mapX(station.x) - 3, mapY(station.y) - 3, 6, 6);
    }
    for (const wreck of mission.universe.wrecks) {
      if (wreck.salvaged) continue;
      context.fillStyle = PALETTE.gold;
      context.fillRect(mapX(wreck.x) - 2, mapY(wreck.y) - 2, 4, 4);
    }
    const ship = mission.ship;
    context.save();
    context.translate(mapX(ship.x), mapY(ship.y));
    context.rotate(ship.angle);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.moveTo(6, 0);
    context.lineTo(-4, 4);
    context.lineTo(-4, -4);
    context.closePath();
    context.fill();
    context.restore();
    context.strokeStyle = 'rgba(232, 238, 252, 0.5)';
    context.lineWidth = 1;
    context.strokeRect(
      mapX(camera.x - VIEW.width / 2),
      mapY(camera.y - VIEW.height / 2),
      VIEW.width * scale,
      VIEW.height * scale,
    );
    text('KESTREL REACH', MAP_BOX.x + 6, MAP_BOX.y - 8, 12, PALETTE.muted, 'left');

    // Hints, bottom left.
    text('WASD / arrows thrust · Shift boost · E scan · Click plots a course · P pause', 16, VIEW.height - 16, 14, PALETTE.muted, 'left');

    // Docking and low-fuel notices.
    if (mission.docked !== null) {
      text(`DOCKED AT ${mission.docked.name.toUpperCase()} — REFUELLING`, VIEW.width / 2, VIEW.height - 52, 16, PALETTE.cyan, 'center');
    } else if (lowFuel) {
      text('LOW FUEL — reach a station (blue square on the map)', VIEW.width / 2, VIEW.height - 52, 16, PALETTE.red, 'center');
    }

    // Discovery banner.
    if (mission.banner !== null) {
      const alpha = clamp(mission.banner.timer / 0.6, 0, 1);
      context.globalAlpha = alpha;
      context.fillStyle = 'rgba(5, 8, 18, 0.8)';
      const bannerWidth = 520;
      context.fillRect((VIEW.width - bannerWidth) / 2, 74, bannerWidth, 64);
      context.strokeStyle = PALETTE.gold;
      context.strokeRect((VIEW.width - bannerWidth) / 2, 74, bannerWidth, 64);
      text(mission.banner.title, VIEW.width / 2, 102, 24, PALETTE.gold, 'center');
      text(mission.banner.sub, VIEW.width / 2, 126, 15, PALETTE.text, 'center');
      context.globalAlpha = 1;
    }
  }

  /** Split a log line into two short lines at a word boundary, if it is long. */
  function wrapLog(line, maxLength) {
    if (line.length <= maxLength) return [line];
    const words = line.split(' ');
    const first = [];
    let length = 0;
    while (words.length > 0 && length + words[0].length + 1 <= maxLength) {
      const word = words.shift();
      first.push(word);
      length += word.length + 1;
    }
    return [first.join(' '), words.join(' ')];
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 660;
    const height = 150 + lines.length * 30;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(5, 8, 18, 0.88)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, VIEW.width / 2, y + 72, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW.width / 2, y + 118 + index * 30, 18, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 30, 20, PALETTE.gold, 'center');
  }

  function drawTitle(mission, best) {
    const lines = [
      'Survey the seven worlds of the Kestrel Reach before the window closes.',
      'Thrust with WASD or arrows — the ship drifts, so fly like it matters.',
      'Hold E beside a world to scan it. Gather ore, salvage wrecks, watch your fuel.',
      'Click anywhere to plot a course. Dock at a station to refuel.',
      best > 0 ? `Best survey score: ${best}` : 'First flight: no survey on record yet.',
    ];
    drawPanel('VELA DRIFT', lines, 'Press Enter or click to launch', PALETTE.cyan);
    text('A survey run in the Kestrel Reach · one ship, six minutes, seven worlds', VIEW.width / 2, VIEW.height - 120, 15, PALETTE.dim, 'center');
  }

  function drawDebrief(mission, best) {
    const score = mission.score + Math.round(mission.fuel);
    const title = mission.endReason.startsWith('Mission window') ? 'MISSION COMPLETE' : 'MISSION ENDED';
    const lines = [
      mission.endReason,
      `Worlds surveyed: ${surveyedCount(mission)} of 7 · Ore: ${mission.ore} · Salvage: ${mission.salvage}`,
      `Survey score ${mission.score} + fuel bonus ${Math.round(mission.fuel)} = ${score}`,
      `Best survey score: ${Math.max(best, score)}`,
    ];
    drawPanel(title, lines, 'Press Space to fly again', PALETTE.gold);
  }

  /** Paint one frame: the Reach, then the HUD or a panel for the screen. */
  function draw(mission, screen, best, dt) {
    updateCamera(mission, screen, dt);
    const shakeX = mission.shake > 0 ? (Math.random() - 0.5) * mission.shake * 24 : 0;
    const shakeY = mission.shake > 0 ? (Math.random() - 0.5) * mission.shake * 24 : 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.save();
    context.translate(VIEW.width / 2 - camera.x + shakeX, VIEW.height / 2 - camera.y + shakeY);
    drawNebulae(mission);
    context.restore();
    // Stars are screen-space with parallax; everything else is world-space.
    drawStars(mission);
    context.save();
    context.translate(VIEW.width / 2 - camera.x + shakeX, VIEW.height / 2 - camera.y + shakeY);
    drawSun();
    for (const planet of mission.universe.planets) drawPlanet(planet);
    for (const station of mission.universe.stations) drawStation(station, mission.elapsed);
    for (const wreck of mission.universe.wrecks) drawWreck(wreck);
    for (const ore of mission.universe.ores) drawOre(ore, mission.elapsed);
    for (const rock of mission.universe.asteroids) drawRock(rock);
    drawWaypoint(mission);
    drawParticles(mission);
    drawShip(mission.ship);
    drawScan(mission);
    context.restore();
    if (mission.flash > 0) {
      context.fillStyle = `rgba(242, 201, 76, ${mission.flash * 0.35})`;
      context.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (screen === SCREEN_TITLE) {
      drawTitle(mission, best);
      return;
    }
    drawHud(mission);
    drawObjectiveArrow(mission);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The Reach will wait for you.'], 'Press P to resume', PALETTE.cyan);
    } else if (screen === SCREEN_OVER) {
      drawDebrief(mission, best);
    }
  }

  /** Convert a click in client pixels to a point in the Reach. */
  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const logicalX = ((clientX - rect.left) * ratio - view.x) / view.scale;
    const logicalY = ((clientY - rect.top) * ratio - view.y) / view.scale;
    return {
      x: camera.x - VIEW.width / 2 + logicalX,
      y: camera.y - VIEW.height / 2 + logicalY,
    };
  }

  /** Put the camera on the ship at once: staged shots paint only twice, and
   * the eased camera would still be travelling from the middle of the Reach. */
  function snapCamera(mission) {
    camera.x = mission.ship.x;
    camera.y = mission.ship.y;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, screenToWorld, snapCamera };
}
