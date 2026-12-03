// Boot and the one loop: input is read every frame, the mission advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and mission debrief.
//
// ?seed=N fixes the Reach. ?shot=start|cover|survey|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createMission, finalScore, resetMission, stepMission } from './mission.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const mission = createMission(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, mission);
  if (scene.screen !== SCREEN_TITLE) renderer.snapCamera(mission);
  let painted = 0;
  function paint() {
    renderer.draw(mission, scene.screen, scene.best, STEP);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetMission(mission);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Flying. Survey the seven worlds before the window closes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = finalScore(mission);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    audio.thrust(0);
    announce(`Mission over. Score ${score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(0);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    }
    const click = input.takeClick();
    if (click !== null) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
      } else if (screen === SCREEN_PLAY) {
        const world = renderer.screenToWorld(click.x, click.y);
        // A click on a world plots a course to the world itself.
        let snapped = null;
        for (const planet of mission.universe.planets) {
          if (Math.hypot(planet.x - world.x, planet.y - world.y) < planet.radius + 24) {
            snapped = { x: planet.x, y: planet.y };
            break;
          }
        }
        mission.waypoint = snapped ?? world;
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      mission.elapsed += accumulator;
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const control = input.control();
        stepMission(mission, control, STEP, audio);
        audio.thrust(mission.ship.thrusting ? (mission.ship.boosting ? 1 : 0.6) : 0);
        accumulator -= STEP;
        if (mission.over) {
          endGame();
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(mission, screen, best, Math.min((now - last) / 1000 || STEP, MAX_FRAME));
  }

  // Leaving the tab pauses a running game rather than letting the clock run.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(0);
      announce('Paused.');
    }
  });

  announce('Vela Drift. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
