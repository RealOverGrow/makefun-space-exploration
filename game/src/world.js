// Starlight Survey — the world: ship physics, planets, stations, anomalies,
// the asteroid belt, and every rule that turns flying into a survey.
//
// The world is simulated in fixed 1/60 s steps. `step(dt, input, autopilot)`
// returns a bitmask of events the main loop turns into sounds and messages.

import {
  ANOMALIES, BELT, BEST_KEY, DAMAGE, ECONOMY, LOG_KEEP, PLANETS, RANGE,
  SHIP, STATIONS, SUN, SURVEY_RING, TOTAL_OBJECTIVES,
} from './config.js';
import { int, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_SURVEYED = 1 << 0;
export const EVENT_MINED = 1 << 1;
export const EVENT_DOCKED = 1 << 2;
export const EVENT_FOUND = 1 << 3;
export const EVENT_HIT = 1 << 4;
export const EVENT_WIN = 1 << 5;
export const EVENT_OVER = 1 << 6;
export const EVENT_LOW_FUEL = 1 << 7;
export const EVENT_RESCUED = 1 << 8;

/** Build a fresh world from a seeded generator. */
export function createWorld(rand) {
  const world = {
    rand,
    time: 0,
    // Staging only: screenshot scenes set this so a long autopilot flight
    // does not run out of fuel or take hull damage mid-scene.
    noCosts: false,
    ship: {
      x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax,
    },
    credits: 0,
    ore: 0,
    surveyed: new Set(),
    found: new Set(),
    log: [],
    survey: null, // { planetId, progress } while a scan is running
    waypoint: null, // { x, y } set by clicking the map
    autopilot: false,
    asteroids: [],
    stars: [],
    won: false,
    over: false,
    overReason: '',
    lowFuelWarned: false,
    stats: { mined: 0, hits: 0, distance: 0 },
  };
  resetWorld(world);
  return world;
}

/** Where a body on a circular orbit is at the world's current time. */
export function orbitPosition(body, time) {
  const angle = body.phase + body.speed * time;
  return { x: Math.cos(angle) * body.orbit, y: Math.sin(angle) * body.orbit };
}

/** Planet positions right now (they move). */
export function planetPositions(world) {
  return PLANETS.map((p) => ({ ...p, ...orbitPosition(p, world.time) }));
}

/** Station positions right now. */
export function stationPositions(world) {
  return STATIONS.map((s) => ({ ...s, ...orbitPosition(s, world.time) }));
}

function makeStars(rand) {
  const stars = [];
  for (let i = 0; i < 340; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 200 + rand() * 2600;
    stars.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      size: rand() < 0.85 ? 1 : 2,
      twinkle: rand() * Math.PI * 2,
      // 0.25 = far (barely moves), 1 = near (moves with the camera).
      depth: 0.25 + rand() * 0.75,
    });
  }
  return stars;
}

function makeBelt(rand) {
  const rocks = [];
  for (let i = 0; i < BELT.count; i += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = range(rand, BELT.inner, BELT.outer);
    rocks.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      vx: range(rand, -6, 6),
      vy: range(rand, -6, 6),
      radius: range(rand, 9, 22),
      spin: range(rand, -0.6, 0.6),
      rot: rand() * Math.PI * 2,
      ore: int(rand, 1, 3),
      shade: range(rand, 0.45, 0.8),
    });
  }
  return rocks;
}

/** Reset the world to the start of a new survey run. */
export function resetWorld(world) {
  world.time = 0;
  world.ship = {
    x: 560, y: -320, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax,
  };
  world.credits = 20; // enough for one refuel, not enough to be careless
  world.ore = 0;
  world.surveyed = new Set();
  world.found = new Set();
  world.log = [];
  world.survey = null;
  world.waypoint = null;
  world.autopilot = false;
  world.asteroids = makeBelt(world.rand);
  world.stars = makeStars(world.rand);
  world.won = false;
  world.over = false;
  world.overReason = '';
  world.lowFuelWarned = false;
  world.stats = { mined: 0, hits: 0, distance: 0 };
  addLog(world, 'Survey launched. Chart all 6 planets and find 3 anomalies.');
  addLog(world, 'Haven Station sells fuel and repairs. Ore sells for 8 credits.');
}

/** Append a line to the discovery log, keeping only the recent ones. */
export function addLog(world, text) {
  world.log.push({ time: world.time, text });
  if (world.log.length > LOG_KEEP * 2) world.log.splice(0, world.log.length - LOG_KEEP * 2);
}

/** How many objectives are complete, out of the total. */
export function objectivesDone(world) {
  return world.surveyed.size + world.found.size;
}

/** The nearest thing the ship can interact with right now, if any. */
export function nearestInteraction(world) {
  const ship = world.ship;
  const planets = planetPositions(world);
  for (const p of planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < SURVEY_RING(p) + 30) {
      return world.surveyed.has(p.id)
        ? { kind: 'planet-done', label: `${p.name} — surveyed`, target: p }
        : { kind: 'planet', label: `Survey ${p.name}  [E]`, target: p };
    }
  }
  for (const s of stationPositions(world)) {
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < RANGE.station) return { kind: 'station', label: `Resupply at ${s.name}  [E]`, target: s };
  }
  for (const a of ANOMALIES) {
    if (world.found.has(a.id)) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < RANGE.anomaly) return { kind: 'anomaly', label: `Investigate ${a.name}  [E]`, target: a };
  }
  for (const rock of world.asteroids) {
    if (rock.ore <= 0) continue;
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < RANGE.asteroid) return { kind: 'asteroid', label: `Mine asteroid  [E]`, target: rock };
  }
  return null;
}

// ---- actions the player (or the autopilot) can take ----

/** Start or keep a survey running; called every step while E is held near a planet. */
function runSurvey(world, planet, dt) {
  if (!world.survey || world.survey.planetId !== planet.id) {
    world.survey = { planetId: planet.id, progress: 0 };
    addLog(world, `Scanning ${planet.name}… hold position inside the ring.`);
  }
  world.survey.progress += dt / ECONOMY.surveySeconds;
  if (world.survey.progress >= 1) {
    world.survey = null;
    world.surveyed.add(planet.id);
    world.credits += ECONOMY.surveyReward;
    addLog(world, `${planet.name} surveyed (+${ECONOMY.surveyReward} cr). ${planet.blurb}`);
    return EVENT_SURVEYED;
  }
  return EVENT_NONE;
}

/** Mine one unit of ore from a rock. */
function mineRock(world, rock) {
  rock.ore -= 1;
  world.ore += ECONOMY.mineYield;
  world.stats.mined += 1;
  addLog(world, `Mined ore from an asteroid (${world.ore} in hold).`);
  if (rock.ore <= 0) addLog(world, 'That asteroid is worked out.');
  return EVENT_MINED;
}

/** Investigate an anomaly. */
function investigate(world, anomaly) {
  world.found.add(anomaly.id);
  world.credits += ECONOMY.anomalyReward;
  addLog(world, `Anomaly found: ${anomaly.name} (+${ECONOMY.anomalyReward} cr). ${anomaly.blurb}`);
  return EVENT_FOUND;
}

/** Resupply at a station: refuel, repair, sell ore — each charged or paid. */
function resupply(world, station) {
  const ship = world.ship;
  const parts = [];
  let spent = 0;
  let earned = 0;
  if (world.ore > 0) {
    earned = world.ore * ECONOMY.orePrice;
    parts.push(`sold ${world.ore} ore (+${earned} cr)`);
    world.credits += earned;
    world.ore = 0;
  }
  const fuelNeeded = SHIP.fuelMax - ship.fuel;
  if (fuelNeeded > 1 && world.credits >= ECONOMY.refuelCost) {
    world.credits -= ECONOMY.refuelCost;
    spent += ECONOMY.refuelCost;
    ship.fuel = SHIP.fuelMax;
    parts.push('tank refilled');
  } else if (fuelNeeded > 1) {
    parts.push('not enough credits to refuel');
  }
  const hullMissing = SHIP.hullMax - ship.hull;
  if (hullMissing >= 25 && world.credits >= ECONOMY.repairCost) {
    const repairs = Math.min(Math.floor(hullMissing / 25), Math.floor(world.credits / ECONOMY.repairCost));
    if (repairs > 0) {
      ship.hull = Math.min(SHIP.hullMax, ship.hull + repairs * 25);
      world.credits -= repairs * ECONOMY.repairCost;
      spent += repairs * ECONOMY.repairCost;
      parts.push(`hull patched +${repairs * 25}`);
    }
  }
  if (parts.length === 0) parts.push('nothing to do — tank full, hull sound, hold empty');
  addLog(world, `${station.name}: ${parts.join(', ')}${spent > 0 ? ` (−${spent} cr)` : ''}.`);
  return EVENT_DOCKED;
}

/** Call the rescue tug when out of fuel. Costs credits; without them the run ends. */
export function rescue(world) {
  const ship = world.ship;
  if (ship.fuel > 0 || world.over || world.won) return EVENT_NONE;
  if (world.credits < ECONOMY.rescueCost) {
    world.over = true;
    world.overReason = 'Stranded with an empty tank and no credits for a rescue tug.';
    return EVENT_OVER;
  }
  world.credits -= ECONOMY.rescueCost;
  const haven = stationPositions(world)[0];
  ship.x = haven.x + 60;
  ship.y = haven.y + 60;
  ship.vx = 0;
  ship.vy = 0;
  ship.fuel = SHIP.fuelMax / 2;
  addLog(world, `Rescue tug towed you to Haven Station (−${ECONOMY.rescueCost} cr).`);
  return EVENT_RESCUED;
}

/** Press E: do whatever the nearest interaction offers. */
export function interact(world) {
  if (world.over || world.won) return EVENT_NONE;
  const near = nearestInteraction(world);
  if (!near) return EVENT_NONE;
  if (near.kind === 'planet') return runSurvey(world, near.target, 0);
  if (near.kind === 'asteroid') return mineRock(world, near.target);
  if (near.kind === 'anomaly') return investigate(world, near.target);
  if (near.kind === 'station') return resupply(world, near.target);
  return EVENT_NONE;
}

// ---- the simulation step ----

/** Steer the ship toward a target point; returns { turn, thrust, brake }.
 * The pilot matches a desired velocity (straight at the target, slower the
 * closer it is) instead of only aiming the nose: aiming alone leaves the
 * ship orbiting its target, and with no drag in space a ship that coasts too
 * fast never slows down on its own. */
function steerToward(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const ux = dx / (dist || 1);
  const uy = dy / (dist || 1);
  const wantSpeed = Math.min(SHIP.maxSpeed, dist * 0.9);
  const dvx = ux * wantSpeed - ship.vx;
  const dvy = uy * wantSpeed - ship.vy;
  const dv = Math.hypot(dvx, dvy);
  if (dv < 12) return { turn: 0, thrust: false, brake: false };
  const want = Math.atan2(dvy, dvx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const movingAway = ship.vx * ux + ship.vy * uy < -20;
  return {
    turn: Math.max(-1, Math.min(1, diff * 2.2)),
    thrust: Math.abs(diff) < 0.6,
    brake: (movingAway && speed > 60) || speed > wantSpeed + 10,
  };
}

/** One fixed step. `input` is { left, right, thrust, brake, interact } booleans. */
export function step(world, dt, input) {
  if (world.over || world.won) return EVENT_NONE;
  let events = EVENT_NONE;
  const ship = world.ship;
  world.time += dt;

  // Autopilot: steer toward the waypoint, or toward the current objective.
  let drive = input;
  if (world.autopilot && world.waypoint) {
    const steer = steerToward(ship, world.waypoint.x, world.waypoint.y);
    drive = {
      left: steer.turn < -0.08, right: steer.turn > 0.08,
      thrust: steer.thrust, brake: steer.brake, interact: false,
    };
    if (Math.hypot(world.waypoint.x - ship.x, world.waypoint.y - ship.y) < 40) {
      world.waypoint = null;
      world.autopilot = false;
    }
  }

  // Turning and thrust.
  if (drive.left) ship.angle -= SHIP.turnSpeed * dt;
  if (drive.right) ship.angle += SHIP.turnSpeed * dt;
  const burning = drive.thrust && ship.fuel > 0;
  if (burning) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    if (!world.noCosts) ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
  }
  if (drive.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
    }
  }

  // The sun's gravity: gentle far away, a real pull up close.
  const sunDx = SUN.x - ship.x;
  const sunDy = SUN.y - ship.y;
  const sunDist = Math.max(160, Math.hypot(sunDx, sunDy));
  const pull = SUN.gravity / (sunDist * sunDist);
  ship.vx += (sunDx / sunDist) * pull * dt;
  ship.vy += (sunDy / sunDist) * pull * dt;

  // Cap speed and move.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  const prevX = ship.x;
  const prevY = ship.y;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  world.stats.distance += Math.hypot(ship.x - prevX, ship.y - prevY);

  // Asteroids drift.
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
  }

  // Sun: flying into it ends the run.
  if (Math.hypot(ship.x - SUN.x, ship.y - SUN.y) < SUN.killRadius) {
    if (!world.noCosts) {
      ship.hull = 0;
      world.over = true;
      world.overReason = 'The ship fell into the sun.';
      return events | EVENT_OVER;
    }
  }

  // Asteroid impacts: damage scales with impact speed, then a short bounce.
  for (const rock of world.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.radius + SHIP.radius) {
      const impact = Math.hypot(ship.vx - rock.vx, ship.vy - rock.vy);
      if (impact > 60) {
        if (!world.noCosts) {
          const hurt = Math.min(DAMAGE.asteroid, Math.round(impact / 12));
          ship.hull = Math.max(0, ship.hull - hurt);
          world.stats.hits += 1;
          addLog(world, `Asteroid strike! Hull −${hurt}.`);
          events |= EVENT_HIT;
        }
        // Bounce away regardless, so the ship does not grind along the rock.
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * Math.max(120, impact * 0.6);
        ship.vy = ny * Math.max(120, impact * 0.6);
        ship.x = rock.x + nx * (rock.radius + SHIP.radius + 2);
        ship.y = rock.y + ny * (rock.radius + SHIP.radius + 2);
        if (ship.hull <= 0) {
          world.over = true;
          world.overReason = 'The hull gave out after one asteroid too many.';
          return events | EVENT_OVER;
        }
      } else {
        // A gentle touch just nudges the ship aside.
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.x = rock.x + nx * (rock.radius + SHIP.radius + 2);
        ship.y = rock.y + ny * (rock.radius + SHIP.radius + 2);
      }
    }
  }

  // Survey: holding E near an unsurveyed planet keeps the scanner running;
  // drifting out of the ring cancels it.
  const near = nearestInteraction(world);
  if (drive.interact && near && near.kind === 'planet') {
    events |= runSurvey(world, near.target, dt);
  } else if (world.survey) {
    world.survey = null;
  }

  // Low fuel warning, once per run until refuelled.
  if (!world.lowFuelWarned && ship.fuel < 20 && ship.fuel > 0) {
    world.lowFuelWarned = true;
    addLog(world, 'Warning: fuel low. Head for a station or call a rescue (R).');
    events |= EVENT_LOW_FUEL;
  }
  if (ship.fuel > 40) world.lowFuelWarned = false;

  // Out of fuel and adrift: the player must call the rescue tug (R).
  if (ship.fuel <= 0 && !near) {
    // Nothing automatic: the main loop shows the rescue prompt.
  }

  // Win: every planet surveyed and every anomaly found.
  if (objectivesDone(world) >= TOTAL_OBJECTIVES) {
    world.won = true;
    const mins = Math.floor(world.time / 60);
    const secs = Math.floor(world.time % 60);
    addLog(world, `Survey complete in ${mins}:${String(secs).padStart(2, '0')} — the Kestrel system is charted.`);
    return events | EVENT_WIN;
  }
  return events;
}

/** The score shown on the win and game-over screens. */
export function finalScore(world) {
  const timeBonus = world.won ? Math.max(0, 600 - Math.floor(world.time)) : 0;
  return world.credits + world.ore * ECONOMY.orePrice + timeBonus;
}
