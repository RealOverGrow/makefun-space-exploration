// Starlight Survey — renderer: everything is drawn with the canvas 2D API,
// no image files. A parallax starfield, a glowing sun, banded planets with
// rings, drifting asteroids, stations with blinking beacons, and a full HUD
// with fuel, hull, credits, ore, objectives and the discovery log.

import { LOG_KEEP, PLANETS, RANGE, SHIP, SUN, SURVEY_RING, VIEW } from './config.js';
import { planetPositions, stationPositions } from './world.js';
import { ANOMALIES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);

  let camera = { x: 0, y: 0 };

  function clear() {
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawStars(world, cam) {
    for (const s of world.stars) {
      const x = (s.x - cam.x * s.depth) % 2400;
      const y = (s.y - cam.y * s.depth) % 2400;
      const px = ((x + 2400) % 2400) - 720;
      const py = ((y + 2400) % 2400) - 720;
      if (px < -4 || px > VIEW.width + 4 || py < -4 || py > VIEW.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(world.time * 1.5 + s.twinkle);
      ctx.globalAlpha = tw * (s.depth * 0.7 + 0.3);
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(px, py, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(cam) {
    const x = SUN.x - cam.x;
    const y = SUN.y - cam.y;
    const glow = ctx.createRadialGradient(x, y, 10, x, y, SUN.radius * 2.6);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, SUN.radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 18, y - 18, 8, x, y, SUN.radius);
    body.addColorStop(0, '#fff3c8');
    body.addColorStop(0.55, '#ffc85e');
    body.addColorStop(1, '#ff8c2e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, SUN.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawOrbitRings(cam) {
    ctx.strokeStyle = 'rgba(140, 170, 255, 0.14)';
    ctx.lineWidth = 1;
    for (const p of PLANETS) {
      ctx.beginPath();
      ctx.arc(SUN.x - cam.x, SUN.y - cam.y, p.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(140, 170, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(SUN.x - cam.x, SUN.y - cam.y, 950, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawPlanet(world, planet, cam) {
    const x = planet.x - cam.x;
    const y = planet.y - cam.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    const surveyed = world.surveyed.has(planet.id);
    // Atmosphere halo.
    const halo = ctx.createRadialGradient(x, y, planet.radius * 0.8, x, y, planet.radius * 1.7);
    halo.addColorStop(0, planet.ring + '55');
    halo.addColorStop(1, planet.ring + '00');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius * 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Body with a light-side gradient.
    const body = ctx.createRadialGradient(x - planet.radius * 0.35, y - planet.radius * 0.35, 4, x, y, planet.radius);
    body.addColorStop(0, planet.ring);
    body.addColorStop(0.6, planet.color);
    body.addColorStop(1, '#1a1226');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface bands, seeded by the planet's own phase so they never move.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffffff';
    const bands = 3 + Math.floor(planet.phase * 2) % 3;
    for (let i = 0; i < bands; i += 1) {
      const by = y - planet.radius + ((i + 0.5) / bands) * planet.radius * 2;
      ctx.fillRect(x - planet.radius, by, planet.radius * 2, planet.radius * 0.16);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Survey ring while the player is inside it.
    const shipD = Math.hypot(world.ship.x - planet.x, world.ship.y - planet.y);
    if (shipD < SURVEY_RING(planet) + 40) {
      ctx.strokeStyle = surveyed ? 'rgba(120, 255, 170, 0.5)' : 'rgba(255, 220, 120, 0.55)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, SURVEY_RING(planet), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Name label and a check mark once surveyed.
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = surveyed ? '#8dffb0' : '#dfe8ff';
    ctx.fillText(surveyed ? `✓ ${planet.name}` : planet.name, x, y - planet.radius - 10);
  }

  function drawStations(world, cam) {
    for (const s of stationPositions(world)) {
      const x = s.x - cam.x;
      const y = s.y - cam.y;
      if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(world.time * 0.25);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -7, 32, 14);
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(-16, 0);
      ctx.moveTo(16, 0);
      ctx.lineTo(24, 0);
      ctx.stroke();
      ctx.restore();
      const blink = 0.5 + 0.5 * Math.sin(world.time * 3);
      ctx.fillStyle = `rgba(255, 220, 120, ${0.4 + blink * 0.6})`;
      ctx.beginPath();
      ctx.arc(x, y - 12, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#bfe8ff';
      ctx.fillText(s.name, x, y + 32);
    }
  }

  function drawAnomalies(world, cam) {
    for (const a of ANOMALIES) {
      if (world.found.has(a.id)) continue;
      const x = a.x - cam.x;
      const y = a.y - cam.y;
      if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) continue;
      const pulse = 0.5 + 0.5 * Math.sin(world.time * 2 + a.x);
      ctx.strokeStyle = `rgba(190, 170, 255, ${0.35 + pulse * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, a.radius + 6 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      // The label stays off the HUD: the survey checklist covers the
      // top-right corner, so a signal hiding behind it gets no text.
      if (x < VIEW.width - 240 || y > 290) {
        ctx.font = '12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#d8ccff';
        ctx.fillText('?  Unknown signal', x, y - a.radius - 12);
      }
    }
  }

  function drawAsteroids(world, cam) {
    for (const rock of world.asteroids) {
      const x = rock.x - cam.x;
      const y = rock.y - cam.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = `rgb(${Math.round(120 * rock.shade)}, ${Math.round(110 * rock.shade)}, ${Math.round(105 * rock.shade)})`;
      ctx.beginPath();
      const points = 8;
      for (let i = 0; i < points; i += 1) {
        const ang = (i / points) * Math.PI * 2;
        const rr = rock.radius * (0.78 + 0.22 * Math.sin(ang * 3 + rock.radius));
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 210, 200, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      if (rock.ore > 0) {
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.arc(x - rock.radius * 0.3, y - rock.radius * 0.3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawShip(world, cam, thrusting) {
    const ship = world.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (thrusting) {
      const flick = 14 + Math.random() * 10;
      const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
      flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a small dart with a cockpit window and wing accents.
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#58c8e8';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff5a4e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-14, -13);
    ctx.moveTo(-10, 10);
    ctx.lineTo(-14, 13);
    ctx.stroke();
    ctx.restore();
    // Survey progress ring around the ship while scanning.
    if (world.survey) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + world.survey.progress * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawWaypoint(world, cam) {
    if (!world.waypoint) return;
    const x = world.waypoint.x - cam.x;
    const y = world.waypoint.y - cam.y;
    ctx.strokeStyle = world.autopilot ? '#8dffb0' : '#ffd76a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 14, y);
    ctx.lineTo(x - 5, y);
    ctx.moveTo(x + 5, y);
    ctx.lineTo(x + 14, y);
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x, y - 5);
    ctx.moveTo(x, y + 5);
    ctx.lineTo(x, y + 14);
    ctx.stroke();
    const dist = Math.hypot(world.waypoint.x - world.ship.x, world.waypoint.y - world.ship.y);
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`${Math.round(dist)}m`, x, y - 18);
  }

  function bar(x, y, w, h, frac, color, bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function drawHud(world, interaction) {
    const ship = world.ship;
    // Top-left panel: vitals.
    ctx.fillStyle = 'rgba(5, 10, 22, 0.72)';
    ctx.fillRect(10, 10, 250, 108);
    ctx.strokeStyle = 'rgba(140, 170, 255, 0.35)';
    ctx.strokeRect(10.5, 10.5, 250, 108);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#dfe8ff';
    ctx.fillText('USS STARLIGHT', 20, 30);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('FUEL', 20, 52);
    bar(70, 42, 170, 10, ship.fuel / SHIP.fuelMax, ship.fuel < 20 ? '#ff5a4e' : '#58c8e8', '#14263a');
    ctx.fillText('HULL', 20, 72);
    bar(70, 62, 170, 10, ship.hull / SHIP.hullMax, ship.hull < 30 ? '#ff5a4e' : '#7fe0a8', '#14263a');
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`⛏ ${world.ore} ore    ◆ ${world.credits} credits`, 20, 94);
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText(`Survey: ${world.surveyed.size}/6 planets · ${world.found.size}/3 anomalies`, 20, 110);

    // Top-right: objectives checklist.
    ctx.fillStyle = 'rgba(5, 10, 22, 0.72)';
    ctx.fillRect(VIEW.width - 220, 10, 210, 20 + 26 * 9);
    ctx.strokeStyle = 'rgba(140, 170, 255, 0.35)';
    ctx.strokeRect(VIEW.width - 219.5, 10.5, 210, 20 + 26 * 9);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = '#dfe8ff';
    ctx.fillText('SURVEY CHECKLIST', VIEW.width - 208, 28);
    ctx.font = '12px system-ui, sans-serif';
    let row = 0;
    for (const p of PLANETS) {
      const done = world.surveyed.has(p.id);
      ctx.fillStyle = done ? '#8dffb0' : '#9fb4d8';
      ctx.fillText(`${done ? '✓' : '○'} ${p.name}`, VIEW.width - 208, 50 + row * 18);
      row += 1;
    }
    for (const a of ANOMALIES) {
      const done = world.found.has(a.id);
      ctx.fillStyle = done ? '#8dffb0' : '#9fb4d8';
      ctx.fillText(`${done ? '✓' : '?'} ${a.name}`, VIEW.width - 208, 50 + row * 18);
      row += 1;
    }

    // Bottom-left: discovery log.
    const recent = world.log.slice(-6);
    ctx.fillStyle = 'rgba(5, 10, 22, 0.66)';
    const logH = 24 + recent.length * 16;
    ctx.fillRect(10, VIEW.height - 10 - logH, 460, logH);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('DISCOVERY LOG', 20, VIEW.height - logH + 2);
    ctx.font = '12px system-ui, sans-serif';
    recent.forEach((entry, i) => {
      ctx.fillStyle = i === recent.length - 1 ? '#ffffff' : '#b8c8e4';
      ctx.fillText(entry.text, 20, VIEW.height - logH + 20 + i * 16);
    });

    // Bottom-centre: interaction prompt.
    if (interaction && interaction.kind !== 'planet-done') {
      ctx.font = 'bold 14px system-ui, sans-serif';
      const text = interaction.label + (world.autopilot ? '   ·   autopilot on [T]' : '');
      const w = ctx.measureText(text).width + 28;
      ctx.fillStyle = 'rgba(5, 10, 22, 0.8)';
      ctx.fillRect((VIEW.width - w) / 2, VIEW.height - 46, w, 30);
      ctx.strokeStyle = '#ffd76a';
      ctx.strokeRect((VIEW.width - w) / 2 + 0.5, VIEW.height - 45.5, w, 30);
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(text, VIEW.width / 2, VIEW.height - 26);
      ctx.textAlign = 'left';
    }
    if (ship.fuel <= 0) {
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillStyle = '#ff8a7a';
      ctx.textAlign = 'center';
      ctx.fillText('OUT OF FUEL — press R to call a rescue tug (25 credits)', VIEW.width / 2, VIEW.height - 60);
      ctx.textAlign = 'left';
    }
  }

  function drawMinimap(world) {
    const size = 110;
    const x0 = VIEW.width - size - 12;
    const y0 = VIEW.height - size - 12;
    const scale = size / 4200;
    ctx.fillStyle = 'rgba(5, 10, 22, 0.72)';
    ctx.fillRect(x0, y0, size, size);
    ctx.strokeStyle = 'rgba(140, 170, 255, 0.35)';
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, size, size);
    const px = (wx) => x0 + size / 2 + wx * scale;
    const py = (wy) => y0 + size / 2 + wy * scale;
    ctx.fillStyle = '#ffc85e';
    ctx.beginPath();
    ctx.arc(px(0), py(0), 4, 0, Math.PI * 2);
    ctx.fill();
    for (const p of planetPositions(world)) {
      ctx.fillStyle = world.surveyed.has(p.id) ? '#8dffb0' : p.color;
      ctx.beginPath();
      ctx.arc(px(p.x), py(p.y), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of stationPositions(world)) {
      ctx.fillStyle = '#58c8e8';
      ctx.fillRect(px(s.x) - 2, py(s.y) - 2, 4, 4);
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px(world.ship.x), py(world.ship.y), 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(px(world.ship.x), py(world.ship.y), 5.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  function panel(title, lines, accent) {
    const w = 560;
    const h = 110 + lines.length * 24;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    ctx.fillStyle = 'rgba(5, 10, 22, 0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, y + 52);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#dfe8ff';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 92 + i * 24));
    ctx.textAlign = 'left';
    return { x, y, w, h };
  }

  function drawTitle(world, best) {
    panel('STARLIGHT SURVEY', [
      'Chart the Kestrel system: survey all 6 planets, find 3 anomalies.',
      'Mine asteroids for ore, resupply at stations, mind your fuel.',
      '',
      'W / ↑ thrust · A D / ← → steer · S brake · E interact · click: waypoint',
      'T autopilot · P pause · H help · M sound · R rescue tug',
      '',
      best > 0 ? `Best survey score: ${best}` : 'Your first survey awaits, Captain.',
      '',
      'Press Enter to launch',
    ], '#58c8e8');
  }

  function drawPaused() {
    panel('PAUSED', ['', 'The stars wait for no one — except right now.', '', 'P resume · H help · Enter restart'], '#ffd76a');
  }

  function drawHelp() {
    panel('HOW TO PLAY', [
      'Fly with W / ↑ to thrust, A / D to steer, S to brake.',
      'Click the starfield to set a waypoint; T flies there on autopilot.',
      'Hold E inside a planet’s ring to survey it (2.5 s).',
      'Tap E near a rock to mine ore, near a “?” signal to investigate it.',
      'At a station, E resupplies: sells ore, refuels (15 cr), repairs (10 cr).',
      'Asteroids hurt at speed. The sun is worse. Fuel at 0 strands you —',
      'press R for a rescue tug (25 cr) or the survey ends.',
      'Win by surveying all 6 planets and finding all 3 anomalies.',
      '',
      'Esc / H close this help',
    ], '#8dffb0');
  }

  function drawWin(world, score, best) {
    const mins = Math.floor(world.time / 60);
    const secs = Math.floor(world.time % 60);
    panel('SURVEY COMPLETE', [
      `The Kestrel system is fully charted in ${mins}:${String(secs).padStart(2, '0')}.`,
      `Score ${score}  ·  Best ${Math.max(score, best)}  ·  Ore mined ${world.stats.mined}  ·  Hull hits ${world.stats.hits}`,
      '',
      'The survey office salutes you, Captain. The stars are mapped.',
      '',
      'Press Enter to fly again',
    ], '#8dffb0');
  }

  function drawOver(world, score, best) {
    panel('SURVEY LOST', [
      world.overReason || 'The ship is gone.',
      `Score ${score}  ·  Best ${best}`,
      '',
      'The Kestrel system keeps its secrets — for now.',
      '',
      'Press Enter to try again',
    ], '#ff5a4e');
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants. */
  function draw(world, screen, best, score, interaction, thrusting) {
    camera.x = world.ship.x - VIEW.width / 2;
    camera.y = world.ship.y - VIEW.height / 2;
    clear();
    drawStars(world, camera);
    drawOrbitRings(camera);
    drawSun(camera);
    const planets = planetPositions(world);
    for (const p of planets) drawPlanet(world, p, camera);
    drawAsteroids(world, camera);
    drawAnomalies(world, camera);
    drawStations(world, camera);
    drawWaypoint(world, camera);
    drawShip(world, camera, thrusting);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_HELP) {
      drawHud(world, interaction);
      drawMinimap(world);
    }
    if (screen === SCREEN_TITLE) drawTitle(world, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_HELP) drawHelp();
    if (screen === SCREEN_WIN) drawWin(world, score, best);
    if (screen === SCREEN_OVER) drawOver(world, score, best);
  }

  return { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_HELP, SCREEN_WIN, SCREEN_OVER };
}
