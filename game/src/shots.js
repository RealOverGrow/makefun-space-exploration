// The screenshot scenes behind ?shot=start|play|survey|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a small autopilot that flies the ship the way a careful player would:
// turn toward the target, thrust when lined up, brake when close, and hold
// still inside a planet's survey ring while the scanner runs. The same seed
// always gives the same frame.

import { ANOMALIES, STEP } from './config.js';
import { SURVEY_RING } from './config.js';
import {
  interact, nearestInteraction, planetPositions, resetWorld, step,
} from './world.js';
import { emptyInput } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const SURVEY_LIMIT_SECONDS = 90;
const END_LIMIT_SECONDS = 1200;

/** Steer the ship toward (tx, ty): turn, thrust when lined up, brake when close.
 * `holdDist` is the distance to stop at instead of flying into the target:
 * once inside it the pilot only brakes to a hover, so a survey can run.
 * The pilot matches a desired velocity (straight at the target, slower the
 * closer it is) instead of only aiming the nose: aiming alone leaves the
 * ship orbiting its target forever, and with no drag in space a ship that
 * coasts too fast never slows down on its own. */
function pilotDrive(ship, tx, ty, wantInteract, holdDist) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (holdDist && dist < holdDist) {
    // Hover: kill velocity, keep the scanner running.
    return { left: false, right: false, thrust: false, brake: speed > 15, interact: wantInteract };
  }
  const ux = dx / (dist || 1);
  const uy = dy / (dist || 1);
  const wantSpeed = Math.min(360, Math.max(0, (dist - (holdDist || 0)) * 0.6));
  // Desired velocity minus current velocity: the correction to make.
  const dvx = ux * wantSpeed - ship.vx;
  const dvy = uy * wantSpeed - ship.vy;
  const dv = Math.hypot(dvx, dvy);
  if (dv < 12) return { left: false, right: false, thrust: false, brake: false, interact: wantInteract };
  const want = Math.atan2(dvy, dvx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const movingAway = ship.vx * ux + ship.vy * uy < -20;
  return {
    left: diff < -0.07,
    right: diff > 0.07,
    thrust: Math.abs(diff) < 0.6,
    brake: (movingAway && speed > 60) || speed > wantSpeed + 10,
    interact: wantInteract,
  };
}

/** The nearest objective the autopilot should chase: unsurveyed planet first, then anomaly. */
function nextObjective(world) {
  const ship = world.ship;
  let best = null;
  let bestD = Infinity;
  for (const p of planetPositions(world)) {
    if (world.surveyed.has(p.id)) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestD) { bestD = d; best = { kind: 'planet', x: p.x, y: p.y, target: p }; }
  }
  if (best && bestD < 1400) return best;
  for (const a of ANOMALIES) {
    if (world.found.has(a.id)) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < bestD) { bestD = d; best = { kind: 'anomaly', x: a.x, y: a.y, target: a }; }
  }
  return best;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title, like `start` does.
 */
export function stageShot(name, world) {
  world.noCosts = true;
  resetWorld(world);
  world.noCosts = true;

  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) step(world, STEP, emptyInput());
    return { screen: SCREEN_TITLE };
  }

  if (name === 'play') {
    // Fly to Verdant and start surveying it: a busy mid-game frame.
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const verdant = planetPositions(world).find((p) => p.id === 'verdant');
      const d = Math.hypot(verdant.x - world.ship.x, verdant.y - world.ship.y);
      const near = d < SURVEY_RING(verdant);
      step(world, STEP, pilotDrive(world.ship, verdant.x, verdant.y, near, SURVEY_RING(verdant) * 0.7));
      if (world.survey && world.survey.progress > 0.4) break;
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'survey') {
    // Fly to Verdant and finish the survey, then drift on: the frame shows
    // the completed survey — a check mark, +50 credits, and the log entry —
    // the payoff shot, distinct from the mid-scan play shot.
    for (let i = 0; i < SURVEY_LIMIT_SECONDS / STEP; i += 1) {
      const v = planetPositions(world).find((p) => p.id === 'verdant');
      const d = Math.hypot(v.x - world.ship.x, v.y - world.ship.y);
      step(world, STEP, pilotDrive(world.ship, v.x, v.y, d < SURVEY_RING(v) + 20, SURVEY_RING(v) * 0.7));
      if (world.surveyed.has('verdant')) {
        for (let j = 0; j < 3 / STEP; j += 1) step(world, STEP, pilotDrive(world.ship, v.x, v.y, false, SURVEY_RING(v) * 0.7));
        break;
      }
    }
    return { screen: SCREEN_PLAY };
  }

  // end: survey everything, then the win screen.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    if (world.won || world.over) break;
    const near = nearestInteraction(world);
    if (near && near.kind === 'anomaly') interact(world);
    if (near && near.kind === 'asteroid' && world.ore < 4) interact(world);
    const obj = nextObjective(world);
    if (!obj) {
      // Nothing left to chase: one more step lets the win check run.
      step(world, STEP, emptyInput());
      break;
    }
    const d = Math.hypot(obj.x - world.ship.x, obj.y - world.ship.y);
    const hold = obj.kind === 'planet' ? SURVEY_RING(obj.target) * 0.7 : 50;
    const wantInteract = obj.kind === 'planet' && d < SURVEY_RING(obj.target) + 20;
    step(world, STEP, pilotDrive(world.ship, obj.x, obj.y, wantInteract, hold));
  }
  return { screen: world.won ? SCREEN_WIN : SCREEN_OVER };
}
