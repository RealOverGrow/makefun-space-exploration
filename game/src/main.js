// Starlight Survey — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps (several in a slow frame, none in a
// fast one), and the renderer paints what is there. The game moves between
// six screens: title, play, paused, help, win and game over.
//
// ?seed=N fixes the star system. ?shot=start|play|survey|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_DOCKED, EVENT_FOUND, EVENT_HIT, EVENT_LOW_FUEL, EVENT_MINED,
  EVENT_OVER, EVENT_RESCUED, EVENT_SURVEYED, EVENT_WIN,
  createWorld, finalScore, interact, nearestInteraction, rescue,
  resetWorld, step,
} from './world.js';
import {
  ACTION_AUTOPILOT, ACTION_CONFIRM, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE,
  ACTION_RESCUE, createInput,
} from './input.js';
import { createAudio, resumeAudioOnGesture } from './audio.js';
import {
  SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  SCREEN_WIN, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
resumeAudioOnGesture(audio);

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, readBest(), finalScore(world), nearestInteraction(world), false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  // The camera needs world coordinates for clicks: the ship sits centred.
  const input = createInput(canvas, (sx, sy) => ({
    x: world.ship.x - 480 + sx,
    y: world.ship.y - 320 + sy,
  }));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let muted = false;
  let eWasHeld = false; // E taps fire on the key edge, not the hold

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    // A fresh run reuses the same star system but resets every run's state:
    // ship, fuel, credits, log, surveys and the belt.
    world.noCosts = false;
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all 6 planets and find 3 anomalies.');
  }

  function endRun(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    const score = finalScore(world);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    if (won) {
      audio.win();
      announce(`Survey complete. Score ${score}. Best ${best}.`);
    } else {
      audio.lose();
      announce(`Survey lost. Score ${score}. Best ${best}.`);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_SURVEYED) audio.chime();
    if (events & EVENT_MINED) audio.chime();
    if (events & EVENT_FOUND) { audio.chime(); audio.ping(); }
    if (events & EVENT_DOCKED) audio.dock();
    if (events & EVENT_HIT) audio.thud();
    if (events & EVENT_LOW_FUEL) audio.ping();
    if (events & EVENT_RESCUED) audio.dock();
    if (events & EVENT_WIN) endRun(true);
    else if (events & EVENT_OVER) endRun(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    // Edge-triggered actions first.
    let action = input.takeAction();
    while (action) {
      if (action === ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_OVER) startGame();
        else if (screen === SCREEN_HELP) screen = SCREEN_PAUSED;
      } else if (action === ACTION_PAUSE) {
        if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
        else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
        else if (screen === SCREEN_HELP) screen = SCREEN_PAUSED;
      } else if (action === ACTION_HELP) {
        if (screen === SCREEN_PLAY) screen = SCREEN_HELP;
        else if (screen === SCREEN_HELP) screen = SCREEN_PLAY;
        else if (screen === SCREEN_PAUSED) screen = SCREEN_HELP;
      } else if (action === ACTION_MUTE) {
        muted = !muted;
        audio.setMuted(muted);
        announce(muted ? 'Sound off.' : 'Sound on.');
      } else if (action === ACTION_RESCUE) {
        if (screen === SCREEN_PLAY) handleEvents(rescue(world));
      } else if (action === ACTION_AUTOPILOT) {
        if (screen === SCREEN_PLAY) {
          world.autopilot = !world.autopilot;
          if (!world.autopilot) world.waypoint = null;
          announce(world.autopilot ? 'Autopilot on — flying to waypoint.' : 'Autopilot off.');
        }
      }
      action = input.takeAction();
    }

    // A click sets a waypoint on the starfield.
    const click = input.takeWaypoint();
    if (click && screen === SCREEN_PLAY) {
      world.waypoint = click;
      world.autopilot = false;
      announce('Waypoint set. Press T for autopilot.');
    }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      let guard = 0;
      while (accumulator >= STEP && guard < 8) {
        const drive = input.read();
        const events = step(world, STEP, drive);
        handleEvents(events);
        accumulator -= STEP;
        guard += 1;
        if (world.won || world.over) break;
      }
      if (guard >= 8) accumulator = 0;
      // E taps (mine / investigate / resupply) fire on the key edge, not the
      // hold — the survey channel already uses the hold inside step().
      const eHeld = input.interactHeld();
      if (eHeld && !eWasHeld) {
        const near = nearestInteraction(world);
        if (near && (near.kind === 'asteroid' || near.kind === 'anomaly' || near.kind === 'station')) {
          handleEvents(interact(world));
        }
      }
      eWasHeld = eHeld;
      audio.setThrust(input.read().thrust && world.ship.fuel > 0);
    } else {
      audio.setThrust(false);
    }

    renderer.draw(
      world, screen, best, finalScore(world),
      screen === SCREEN_PLAY ? nearestInteraction(world) : null,
      screen === SCREEN_PLAY && input.read().thrust,
    );
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
