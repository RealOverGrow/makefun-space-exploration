// Starlight Survey — configuration and the Kestrel star system.
// Every number below is tuned for a desktop browser canvas of 960 x 640 logical
// pixels; the world itself is much larger and the camera follows the ship.

export const VIEW = { width: 960, height: 640 };

// Fixed-step simulation: the world advances in 1/60 s slices.
export const STEP = 1 / 60;

// Ship handling. Thrust is gentle on purpose: space flight should feel like
// steering a real craft, not an arcade dart.
export const SHIP = {
  radius: 14,
  turnSpeed: 3.4, // radians per second
  thrust: 260, // px per second squared
  brake: 200, // px per second squared, applied against velocity
  maxSpeed: 430,
  fuelMax: 100,
  fuelBurn: 5, // per second of thrust
  hullMax: 100,
};

// The sun sits at the world origin and pulls everything toward it.
export const SUN = { x: 0, y: 0, radius: 110, gravity: 52000, killRadius: 118 };

// Planets orbit the sun. `orbit` is the radius of the circular path, `speed`
// the angular speed, `phase` the starting angle. Surveying a planet means
// holding position inside its survey ring while the scanner runs.
export const PLANETS = [
  { id: 'ember', name: 'Ember', orbit: 340, speed: 0.055, phase: 0.4, radius: 34, color: '#e0653a', ring: '#f2a35e', blurb: 'A scorched iron world, its canyons glowing with old lava.' },
  { id: 'verdant', name: 'Verdant', orbit: 560, speed: 0.038, phase: 2.1, radius: 46, color: '#3fae6a', ring: '#7fe0a8', blurb: 'Blue oceans and green continents — the jewel of the system.' },
  { id: 'rustfall', name: 'Rustfall', orbit: 800, speed: 0.028, phase: 4.4, radius: 40, color: '#c98a4b', ring: '#e8b878', blurb: 'A rust-red desert rich in exposed ore veins.' },
  { id: 'glaciem', name: 'Glaciem', orbit: 1080, speed: 0.02, phase: 1.2, radius: 42, color: '#bcd8ea', ring: '#e8f4ff', blurb: 'An ice world veiled in methane frost and slow auroras.' },
  { id: 'zephyr', name: 'Zephyr', orbit: 1420, speed: 0.014, phase: 5.5, radius: 62, color: '#d8b25e', ring: '#f2d894', blurb: 'A banded gas giant, its storms wider than whole moons.' },
  { id: 'umbra', name: 'Umbra', orbit: 1780, speed: 0.01, phase: 3.0, radius: 36, color: '#7a6fb0', ring: '#b3a6e0', blurb: 'A twilight world at the edge of the sun’s reach.' },
];

// Stations sell fuel and repairs and buy ore. Docking is free; resupply costs credits.
export const STATIONS = [
  { id: 'haven', name: 'Haven Station', orbit: 560, speed: 0.038, phase: 2.1 + 0.55, radius: 26, color: '#58c8e8' },
  { id: 'outpost', name: 'Outpost K-9', orbit: 1780, speed: 0.01, phase: 3.0 - 0.5, radius: 24, color: '#e8a858' },
];

// The three anomalies are hidden wonders. Finding one is worth credits and a
// log entry; finding all three is part of winning the survey.
export const ANOMALIES = [
  { id: 'derelict', name: 'Derelict Freighter', x: -620, y: 940, radius: 26, color: '#c8c8d8', blurb: 'A silent freighter, crew gone, cargo hold still sealed.' },
  { id: 'monolith', name: 'The Monolith', x: 1240, y: -620, radius: 30, color: '#9a8cff', blurb: 'A black slab older than the system, humming faintly.' },
  { id: 'comet', name: 'Comet Vessa', x: -1500, y: -1050, radius: 24, color: '#a8e8ff', blurb: 'A comet trailing ice crystals that glitter like glass.' },
];

// The asteroid belt sits between Rustfall and Glaciem. Rocks drift slowly and
// can be mined for ore; hitting one at speed hurts the hull.
export const BELT = { inner: 900, outer: 1000, count: 46 };

// Economy. Surveying pays, ore sells, and running dry is expensive.
export const ECONOMY = {
  surveyReward: 50,
  anomalyReward: 30,
  orePrice: 8,
  refuelCost: 15, // full tank
  repairCost: 10, // per 25 hull
  rescueCost: 25,
  surveySeconds: 2.5,
  mineYield: 1,
};

// Collision damage scales with impact speed.
export const DAMAGE = { asteroid: 26, sun: 60 };

// Interaction ranges, in pixels from the object's centre.
export const RANGE = { planet: 130, station: 120, anomaly: 110, asteroid: 80 };

// localStorage key for the best survey score.
export const BEST_KEY = 'starlight-survey-best';

// How long the discovery log keeps entries on screen.
export const LOG_KEEP = 8;

// Derived helpers the world and renderer share, kept here so the numbers stay
// in one place. A planet's survey ring is its radius plus a margin; the win
// condition is every planet surveyed and every anomaly found.
export const SURVEY_RING = (planet) => planet.radius + 64;
export const WIN_PLANETS = PLANETS.length;
export const WIN_ANOMALIES = ANOMALIES.length;
export const TOTAL_OBJECTIVES = WIN_PLANETS + WIN_ANOMALIES;
