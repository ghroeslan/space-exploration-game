import { SoundBank } from './audio.js';
import { MISSION, VIEW, WORLD } from './config.js';
import { angleTo, clamp, distance, formatClock, makeRng, wrapAngle } from './random.js';
import { drawGame, OVERLAY_BUTTON } from './render.js';
import { createWorld, nearestSite, siteById } from './world.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = params.get('seed') || 'hollow-verge-1';
const shot = params.get('shot') || '';
const sound = new SoundBank();
const keys = new Set();

let state = createState(seed);
applyShotSetup(state, shot);
updateCamera(state, true);
updateObjective(state);
updatePrompt(state);
drawGame(ctx, state);

function createState(worldSeed) {
  const world = createWorld(worldSeed);
  const home = siteById(world, MISSION.homeSiteId);
  const created = {
    world,
    seed: worldSeed,
    shot,
    mode: 'start',
    time: 0,
    elapsed: 0,
    camera: { x: 0, y: 0 },
    cameraOffsetX: 260,
    ship: {
      x: home.x + 210,
      y: home.y - 72,
      vx: 0,
      vy: 0,
      angle: -0.32,
      radius: 24,
      thrusting: false,
      boosting: false,
      invulnerable: 0,
    },
    fuel: 100,
    maxFuel: 100,
    hull: 100,
    maxHull: 100,
    data: 12,
    samples: 0,
    discoveries: 0,
    distanceTravelled: 0,
    objective: '',
    prompt: '',
    targetId: 'mirelle',
    waypoint: null,
    scan: null,
    banner: null,
    log: [],
    particles: [],
    floaters: [],
    upgrades: { tank: 0, engine: 0, scanner: 0 },
    rng: makeRng(`${worldSeed}-flight`),
    trailAccumulator: 0,
    hazardLogAt: -99,
    lowFuelLogged: false,
    dockCooldown: 0,
  };
  addLog(created, 'Departure logged', 'Wayfarer leaves Hearthlight Anchorage with an empty sample hold.', 'info', 0);
  addLog(created, 'Mission received', 'Recover six star samples, then return the chart home.', 'info', 0);
  return created;
}

function addLog(targetState, title, text, tone = 'info', at = targetState.elapsed) {
  targetState.log.push({ title, text, tone, time: at });
  if (targetState.log.length > 36) targetState.log.splice(0, targetState.log.length - 36);
}

function markScanned(targetState, site) {
  site.discovered = true;
  site.scanned = true;
  site.sampleTaken = site.kind !== 'station';
}

function presetParticles(targetState, centerX, centerY, count, color, spread = 120) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const radius = 24 + (i % 7) * (spread / 7);
    targetState.particles.push({
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius * 0.62,
      vx: Math.cos(angle) * 18,
      vy: Math.sin(angle) * 12,
      life: 1.4,
      maxLife: 1.8,
      size: 2.4 + (i % 4),
      color,
    });
  }
}

function applyShotSetup(targetState, shotName) {
  if (!shotName) return;
  const byId = (id) => siteById(targetState.world, id);

  if (shotName === 'cover') {
    targetState.mode = 'playing';
    targetState.cameraOffsetX = 0;
    targetState.time = 18.4;
    targetState.elapsed = 214;
    Object.assign(targetState.ship, { x: 1160, y: 940, vx: 128, vy: -58, angle: -0.38, thrusting: true });
    targetState.fuel = 72;
    targetState.hull = 88;
    targetState.data = 46;
    targetState.samples = 3;
    targetState.discoveries = 3;
    ['nacre', 'mirelle', 'cindervale'].forEach((id) => markScanned(targetState, byId(id)));
    byId('glass-reef').discovered = true;
    byId('thalorine').discovered = true;
    targetState.targetId = 'glass-reef';
    targetState.waypoint = { x: byId('glass-reef').x, y: byId('glass-reef').y };
    targetState.log = [];
    addLog(targetState, 'Nacre Moon charted', 'Pearl dunes sing under a thin violet sky. Sample secured.', 'good', 72);
    addLog(targetState, 'Mirelle charted', 'Warm seas braid through luminous reed continents.', 'good', 139);
    addLog(targetState, 'Cindervale charted', 'Basalt plains glow where slow rivers of glass cool.', 'good', 198);
    addLog(targetState, 'New signal', 'Crystal harmonics detected at The Glass Reef.', 'info', 211);
    targetState.banner = null;
    presetParticles(targetState, 1098, 974, 34, '#67e8f9', 105);
  } else if (shotName === 'start') {
    targetState.mode = 'start';
    targetState.time = 4.2;
    Object.assign(targetState.ship, { x: 760, y: 1128, vx: 42, vy: -18, angle: -0.28, thrusting: true });
    targetState.waypoint = { x: byId('mirelle').x, y: byId('mirelle').y };
    presetParticles(targetState, 705, 1150, 22, '#fbbf24', 82);
  } else if (shotName === 'discovery') {
    targetState.mode = 'playing';
    targetState.cameraOffsetX = 0;
    targetState.time = 31.6;
    targetState.elapsed = 342;
    Object.assign(targetState.ship, { x: 1512, y: 704, vx: 36, vy: -12, angle: -0.2, thrusting: true });
    targetState.fuel = 64;
    targetState.hull = 91;
    targetState.data = 82;
    targetState.samples = 4;
    targetState.discoveries = 4;
    ['nacre', 'mirelle', 'cindervale', 'thalorine'].forEach((id) => markScanned(targetState, byId(id)));
    byId('glass-reef').discovered = true;
    targetState.targetId = 'glass-reef';
    targetState.scan = { siteId: 'glass-reef', progress: 0.72, duration: 1.6 };
    targetState.log = [];
    addLog(targetState, 'Thalorine charted', 'A ringed ocean world with storms like blue lanterns.', 'good', 286);
    addLog(targetState, 'Signal resolved', 'Crystal arches preserve the wake of a vanished fleet.', 'info', 331);
    addLog(targetState, 'Scanning The Glass Reef', 'Sample signature rising through the crystal harmonics.', 'info', 342);
    targetState.banner = { title: 'SCANNING THE GLASS REEF', text: 'Hold position • sample signature 72%', until: 99 };
    presetParticles(targetState, 1780, 620, 42, '#67e8f9', 150);
  } else if (shotName === 'end') {
    targetState.mode = 'won';
    targetState.cameraOffsetX = 320;
    targetState.time = 44.8;
    targetState.elapsed = 612;
    Object.assign(targetState.ship, { x: 672, y: 1158, vx: -18, vy: 8, angle: 2.88, thrusting: true });
    targetState.fuel = 38;
    targetState.hull = 76;
    targetState.data = 126;
    targetState.samples = 6;
    targetState.discoveries = 8;
    ['nacre', 'mirelle', 'cindervale', 'glass-reef', 'thalorine', 'vesper-relay', 'aureline', 'umbral-garden']
      .forEach((id) => markScanned(targetState, byId(id)));
    targetState.targetId = 'hearthlight';
    targetState.log = [];
    addLog(targetState, 'Umbral Garden charted', 'Night forests bloom only where the nebula is darkest.', 'good', 526);
    addLog(targetState, 'Sample hold full', 'Six star samples secured. Course set for Hearthlight.', 'good', 548);
    addLog(targetState, 'Returned home', 'The Hollow Verge has a new chart, drawn by hand and engine light.', 'good', 612);
    presetParticles(targetState, 570, 1160, 54, '#fbbf24', 180);
    presetParticles(targetState, 760, 1080, 34, '#2dd4bf', 130);
  }
}

function updateCamera(targetState, snap = false) {
  const viewWorldWidth = VIEW.width / VIEW.zoom;
  const viewWorldHeight = VIEW.height / VIEW.zoom;
  const desiredX = clamp(
    targetState.ship.x - VIEW.shipScreenX / VIEW.zoom + targetState.cameraOffsetX,
    0,
    WORLD.width - viewWorldWidth,
  );
  const desiredY = clamp(targetState.ship.y - VIEW.shipScreenY / VIEW.zoom, 0, WORLD.height - viewWorldHeight);
  if (snap) {
    targetState.camera.x = desiredX;
    targetState.camera.y = desiredY;
  } else {
    targetState.camera.x += (desiredX - targetState.camera.x) * 0.09;
    targetState.camera.y += (desiredY - targetState.camera.y) * 0.09;
  }
}

function updateObjective(targetState) {
  if (targetState.mode === 'won') {
    targetState.objective = 'Chart delivered to Hearthlight Anchorage';
  } else if (targetState.mode === 'lost') {
    targetState.objective = 'Recover the Wayfarer discovery log';
  } else if (targetState.samples >= MISSION.samplesNeeded) {
    targetState.objective = 'Return to Hearthlight Anchorage and press E to dock';
  } else if (targetState.samples === 0) {
    targetState.objective = 'Scan planets and sites to recover 6 star samples';
  } else {
    const remaining = MISSION.samplesNeeded - targetState.samples;
    targetState.objective = `Recover ${remaining} more star sample${remaining === 1 ? '' : 's'} from the Hollow Verge`;
  }
}

function interactionRange(targetState, site) {
  return site.radius + 112 + targetState.upgrades.scanner * 28;
}

function closestInteractable(targetState) {
  let best = null;
  let bestGap = Infinity;
  for (const site of targetState.world.sites) {
    const d = distance(targetState.ship, site);
    const gap = d - site.radius;
    if (d <= interactionRange(targetState, site) && gap < bestGap) {
      best = site;
      bestGap = gap;
    }
  }
  return best;
}

function targetSite(targetState) {
  return siteById(targetState.world, targetState.targetId) || nearestSite(targetState.world, targetState.ship)?.site;
}

function chooseNextTarget(targetState) {
  if (targetState.samples >= MISSION.samplesNeeded) {
    targetState.targetId = MISSION.homeSiteId;
    return;
  }
  const current = targetSite(targetState);
  if (current && !current.scanned && current.kind !== 'station') return;
  const next = nearestSite(targetState.world, targetState.ship, (site) => !site.scanned && site.kind !== 'station');
  if (next) targetState.targetId = next.site.id;
}

function updatePrompt(targetState) {
  updateObjective(targetState);
  if (targetState.mode === 'start') {
    targetState.prompt = 'Press Enter or Begin the Survey to launch from Hearthlight Anchorage.';
    return;
  }
  if (targetState.mode === 'paused') {
    targetState.prompt = 'Paused — press P, Esc, or Resume to continue.';
    return;
  }
  if (targetState.mode === 'won' || targetState.mode === 'lost') {
    targetState.prompt = 'Press Enter or Fly Again to chart the Hollow Verge once more.';
    return;
  }
  if (targetState.scan) {
    const site = siteById(targetState.world, targetState.scan.siteId);
    targetState.prompt = `Scanning ${site.name} — ${Math.round(targetState.scan.progress * 100)}% • stay within range`;
    return;
  }

  const near = closestInteractable(targetState);
  if (near?.kind === 'station') {
    const tankCost = 35 + targetState.upgrades.tank * 20;
    const engineCost = 35 + targetState.upgrades.engine * 20;
    const scannerCost = 30 + targetState.upgrades.scanner * 20;
    targetState.prompt = near.id === MISSION.homeSiteId && targetState.samples >= MISSION.samplesNeeded
      ? 'Press E to dock and deliver the completed chart.'
      : `E dock at ${near.name} • 1 tank ${tankCost} data • 2 engine ${engineCost} • 3 scanner ${scannerCost}`;
    return;
  }
  if (near && !near.scanned) {
    targetState.prompt = `Press E to scan ${near.name} and recover its star sample.`;
    return;
  }
  if (near?.scanned) {
    targetState.prompt = `${near.name} is charted. Its sample is already in the hold.`;
    return;
  }

  const target = targetSite(targetState);
  if (target) {
    const d = Math.round(distance(targetState.ship, target));
    const name = target.discovered || target.kind === 'station' ? target.name : 'Unknown signal';
    targetState.prompt = `Nearest objective: ${name} • ${d} km • Tab cycles target • click sets course`;
  }
}

function burst(targetState, x, y, count, color, speed = 95) {
  for (let i = 0; i < count; i += 1) {
    const angle = targetState.rng() * Math.PI * 2;
    const velocity = speed * (0.25 + targetState.rng() * 0.95);
    const life = 0.55 + targetState.rng() * 0.95;
    targetState.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life,
      maxLife: life,
      size: 1.8 + targetState.rng() * 3.4,
      color,
    });
  }
}

function floater(targetState, x, y, text, color = '#a5f3fc') {
  targetState.floaters.push({ x, y, text, color, life: 1.7, maxLife: 1.7 });
}

function startGame() {
  sound.unlock();
  if (state.mode === 'start') {
    state.mode = 'playing';
    state.cameraOffsetX = 0;
    sound.course();
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    sound.click();
  } else if (state.mode === 'won' || state.mode === 'lost') {
    const muted = sound.muted;
    state = createState(seed);
    state.mode = 'playing';
    state.cameraOffsetX = 0;
    sound.muted = muted;
    updateCamera(state, true);
    sound.course();
  }
  updatePrompt(state);
}

function togglePause() {
  if (state.mode === 'playing') state.mode = 'paused';
  else if (state.mode === 'paused') state.mode = 'playing';
  updatePrompt(state);
}

function completeScan(site) {
  site.discovered = true;
  site.scanned = true;
  state.scan = null;
  state.discoveries += 1;
  const gainedSample = site.kind !== 'station' && !site.sampleTaken;
  if (gainedSample) {
    site.sampleTaken = true;
    state.samples += 1;
  }
  state.data += site.reward.data;
  state.fuel = clamp(state.fuel + site.reward.fuel, 0, state.maxFuel);
  addLog(state, `${site.name} charted`, `${site.blurb} ${gainedSample ? 'Sample secured.' : ''}`, 'good');
  state.banner = {
    title: `${site.name.toUpperCase()} CHARTED`,
    text: `+${site.reward.data} data • +${site.reward.fuel} fuel • samples ${state.samples}/${MISSION.samplesNeeded}`,
    until: state.time + 4.2,
  };
  burst(state, site.x, site.y, 52, '#67e8f9', 135);
  floater(state, site.x, site.y - site.radius - 28, gainedSample ? '+1 STAR SAMPLE' : 'CHARTED', '#ccfbf1');
  sound.discovery();
  chooseNextTarget(state);
  updatePrompt(state);
}

function dockAtStation(site) {
  if (site.id === MISSION.homeSiteId && state.samples >= MISSION.samplesNeeded) {
    state.mode = 'won';
    state.cameraOffsetX = 260;
    state.waypoint = null;
    state.scan = null;
    addLog(state, 'Returned home', 'The Hollow Verge has a new chart, drawn by hand and engine light.', 'good');
    burst(state, site.x, site.y, 80, '#fbbf24', 170);
    sound.victory();
    updatePrompt(state);
    return;
  }
  if (state.dockCooldown > 0) return;
  const fuelMissing = Math.max(0, state.maxFuel - state.fuel);
  const repair = Math.min(42, Math.max(0, state.maxHull - state.hull));
  const cost = Math.ceil(fuelMissing * 0.22 + repair * 0.34);
  if (fuelMissing < 1 && repair < 1) {
    addLog(state, `Docked at ${site.name}`, 'Fuel and hull already read full. The dock crew waves you onward.', 'info');
    sound.dock();
  } else if (state.data >= cost) {
    state.data -= cost;
    state.fuel = state.maxFuel;
    state.hull = clamp(state.hull + repair, 0, state.maxHull);
    addLog(state, `Docked at ${site.name}`, `Refuelled and repaired for ${cost} data.`, 'good');
    floater(state, state.ship.x, state.ship.y - 54, 'REFUELLED + REPAIRED', '#fde68a');
    sound.dock();
  } else {
    state.data = 0;
    state.fuel = Math.max(state.fuel, 42);
    state.hull = clamp(state.hull + 16, 0, state.maxHull);
    addLog(state, `Emergency dock at ${site.name}`, 'The crew grants reserve fuel and patches the worst hull seams.', 'warn');
    floater(state, state.ship.x, state.ship.y - 54, 'EMERGENCY SERVICE', '#fda4af');
    sound.dock();
  }
  state.dockCooldown = 1.2;
  burst(state, state.ship.x, state.ship.y, 28, '#fbbf24', 80);
  updatePrompt(state);
}

function interact() {
  if (state.mode !== 'playing') return;
  const near = closestInteractable(state);
  if (!near) {
    const target = targetSite(state);
    if (target) {
      state.waypoint = { x: target.x, y: target.y };
      addLog(state, 'Course plotted', `Autopilot points toward ${target.discovered ? target.name : 'the unknown signal'}.`, 'info');
      sound.course();
    }
    return;
  }
  if (near.kind === 'station') {
    dockAtStation(near);
    return;
  }
  if (near.scanned) {
    addLog(state, `${near.name} already charted`, near.blurb, 'info');
    sound.click();
    return;
  }
  if (state.scan?.siteId === near.id) return;
  const duration = Math.max(0.85, 1.65 - state.upgrades.scanner * 0.22);
  state.scan = { siteId: near.id, progress: 0, duration };
  state.targetId = near.id;
  addLog(state, `Scanning ${near.name}`, 'The survey array listens for a clean sample signature.', 'info');
  sound.scan();
  updatePrompt(state);
}

function buyUpgrade(kind) {
  if (state.mode !== 'playing') return;
  const near = closestInteractable(state);
  if (!near || near.kind !== 'station') return;
  const level = state.upgrades[kind];
  const base = kind === 'scanner' ? 30 : 35;
  const cost = base + level * 20;
  if (state.data < cost) {
    addLog(state, 'Upgrade declined', `The dock needs ${cost} data for that refit.`, 'warn');
    sound.alarm();
    return;
  }
  state.data -= cost;
  state.upgrades[kind] += 1;
  if (kind === 'tank') {
    state.maxFuel += 25;
    state.fuel += 25;
    addLog(state, 'Tank refit complete', `Fuel capacity is now ${state.maxFuel}.`, 'good');
  } else if (kind === 'engine') {
    addLog(state, 'Engine refit complete', 'The Wayfarer answers the helm more eagerly.', 'good');
  } else {
    addLog(state, 'Scanner refit complete', 'Longer range, faster sample locks.', 'good');
  }
  sound.pickup();
  updatePrompt(state);
}

function cycleTarget() {
  if (state.mode !== 'playing') return;
  const candidates = state.world.sites
    .filter((site) => !site.scanned && site.kind !== 'station')
    .sort((a, b) => distance(state.ship, a) - distance(state.ship, b));
  if (!candidates.length) {
    state.targetId = MISSION.homeSiteId;
    return;
  }
  const index = candidates.findIndex((site) => site.id === state.targetId);
  const next = candidates[(index + 1) % candidates.length];
  state.targetId = next.id;
  state.waypoint = { x: next.x, y: next.y };
  sound.course();
  updatePrompt(state);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  const point = canvasPoint(event);
  const button = OVERLAY_BUTTON;
  if (state.mode !== 'playing') {
    if (point.x >= button.x && point.x <= button.x + button.width && point.y >= button.y && point.y <= button.y + button.height) {
      startGame();
    }
    return;
  }
  const overHud = (point.x < 286 && point.y < 286) || point.x > 968 || point.y > 618 || (point.y < 92 && point.x > 278);
  if (overHud) return;
  state.waypoint = {
    x: clamp(state.camera.x + point.x / VIEW.zoom, WORLD.margin, WORLD.width - WORLD.margin),
    y: clamp(state.camera.y + point.y / VIEW.zoom, WORLD.margin, WORLD.height - WORLD.margin),
  };
  sound.course();
  updatePrompt(state);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(key)) event.preventDefault();
  sound.unlock();
  keys.add(key);
  if (event.repeat) return;
  if (key === 'enter') startGame();
  else if (key === 'p' || key === 'escape') togglePause();
  else if (key === 'e') interact();
  else if (key === 'tab') cycleTarget();
  else if (key === '1') buyUpgrade('tank');
  else if (key === '2') buyUpgrade('engine');
  else if (key === '3') buyUpgrade('scanner');
  else if (key === 'm') {
    const muted = sound.toggleMute();
    addLog(state, muted ? 'Sound muted' : 'Sound on', muted ? 'The bridge falls quiet.' : 'Ambient bridge tones return.', 'info');
  } else if (key === 'r' && (state.mode === 'won' || state.mode === 'lost')) startGame();
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

function inputVector() {
  let x = 0;
  let y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  const length = Math.hypot(x, y);
  return length ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}

function updateShip(dt) {
  const ship = state.ship;
  const manual = inputVector();
  const braking = keys.has(' ');
  const boosting = keys.has('shift') && state.fuel > 0;
  let thrust = { x: 0, y: 0 };
  let usingAutopilot = false;

  if (manual.x || manual.y) {
    thrust = manual;
    state.waypoint = null;
  } else if (state.waypoint) {
    const dx = state.waypoint.x - ship.x;
    const dy = state.waypoint.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 42) {
      state.waypoint = null;
    } else {
      const desiredSpeed = clamp(d * 0.72, 72, boosting ? 430 : 300);
      const desiredVx = (dx / d) * desiredSpeed;
      const desiredVy = (dy / d) * desiredSpeed;
      thrust = { x: (desiredVx - ship.vx) / 190, y: (desiredVy - ship.vy) / 190 };
      const length = Math.hypot(thrust.x, thrust.y);
      if (length > 1) thrust = { x: thrust.x / length, y: thrust.y / length };
      usingAutopilot = true;
    }
  }

  const hasThrust = Math.hypot(thrust.x, thrust.y) > 0.04 && state.fuel > 0;
  ship.thrusting = hasThrust;
  ship.boosting = hasThrust && boosting;
  if (hasThrust) {
    const enginePower = (boosting ? 390 : 238) * (1 + state.upgrades.engine * 0.16);
    ship.vx += thrust.x * enginePower * dt;
    ship.vy += thrust.y * enginePower * dt;
    state.fuel = Math.max(0, state.fuel - (boosting ? 5.4 : 2.15) * dt);
    const desiredAngle = Math.atan2(thrust.y, thrust.x);
    ship.angle += wrapAngle(desiredAngle - ship.angle) * Math.min(1, dt * 7.5);
    state.trailAccumulator += dt * (boosting ? 52 : 34);
    while (state.trailAccumulator >= 1) {
      state.trailAccumulator -= 1;
      const back = ship.angle + Math.PI + (state.rng() - 0.5) * 0.42;
      state.particles.push({
        x: ship.x + Math.cos(back) * 34,
        y: ship.y + Math.sin(back) * 34,
        vx: ship.vx * 0.28 + Math.cos(back) * (55 + state.rng() * 45),
        vy: ship.vy * 0.28 + Math.sin(back) * (55 + state.rng() * 45),
        life: 0.55 + state.rng() * 0.5,
        maxLife: 1.05,
        size: 2 + state.rng() * 3,
        color: boosting ? '#67e8f9' : '#fb923c',
      });
    }
  } else if (Math.hypot(ship.vx, ship.vy) > 18) {
    const desiredAngle = Math.atan2(ship.vy, ship.vx);
    ship.angle += wrapAngle(desiredAngle - ship.angle) * Math.min(1, dt * 2.4);
  }

  for (const current of state.world.currents) {
    const dx = ship.x - current.x;
    const dy = ship.y - current.y;
    const cos = Math.cos(-current.angle);
    const sin = Math.sin(-current.angle);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;
    const inside = (localX * localX) / (current.rx * current.rx) + (localY * localY) / (current.ry * current.ry) < 1;
    if (inside) {
      ship.vx += Math.cos(current.angle) * current.strength * dt;
      ship.vy += Math.sin(current.angle) * current.strength * dt;
    }
  }

  const damping = braking ? Math.exp(-2.7 * dt) : Math.exp(-0.34 * dt);
  ship.vx *= damping;
  ship.vy *= damping;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = boosting ? 470 : 350;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }

  const oldX = ship.x;
  const oldY = ship.y;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  state.distanceTravelled += Math.hypot(ship.x - oldX, ship.y - oldY);

  if (ship.x < WORLD.margin || ship.x > WORLD.width - WORLD.margin) {
    ship.x = clamp(ship.x, WORLD.margin, WORLD.width - WORLD.margin);
    ship.vx *= -0.42;
  }
  if (ship.y < WORLD.margin || ship.y > WORLD.height - WORLD.margin) {
    ship.y = clamp(ship.y, WORLD.margin, WORLD.height - WORLD.margin);
    ship.vy *= -0.42;
  }

  if (state.fuel <= 0 && speed < 42) {
    state.fuel = clamp(state.fuel + 2.4 * dt, 0, state.maxFuel);
    if (!state.lowFuelLogged) {
      addLog(state, 'Solar sails open', 'Reserve charge trickles in while the ship drifts slowly.', 'warn');
      state.lowFuelLogged = true;
    }
  }
  if (state.fuel > 18) state.lowFuelLogged = false;
  if (usingAutopilot && state.fuel <= 0) state.waypoint = null;
}

function updateWorld(dt) {
  for (const asteroid of state.world.asteroids) {
    asteroid.x += asteroid.vx * dt;
    asteroid.y += asteroid.vy * dt;
    asteroid.angle += asteroid.spin * dt;
    if (asteroid.x < 70 || asteroid.x > WORLD.width - 70) asteroid.vx *= -1;
    if (asteroid.y < 70 || asteroid.y > WORLD.height - 70) asteroid.vy *= -1;
    asteroid.x = clamp(asteroid.x, 60, WORLD.width - 60);
    asteroid.y = clamp(asteroid.y, 60, WORLD.height - 60);

    const d = distance(state.ship, asteroid);
    if (d < asteroid.radius + state.ship.radius && state.ship.invulnerable <= 0) {
      const impact = Math.hypot(state.ship.vx - asteroid.vx, state.ship.vy - asteroid.vy);
      const damage = clamp(5 + impact * 0.045 + asteroid.radius * 0.12, 6, 24);
      state.hull = Math.max(0, state.hull - damage);
      state.ship.invulnerable = 1.15;
      const angle = angleTo(asteroid, state.ship);
      state.ship.vx = Math.cos(angle) * Math.max(130, impact * 0.62);
      state.ship.vy = Math.sin(angle) * Math.max(130, impact * 0.62);
      burst(state, state.ship.x, state.ship.y, 30, '#fb923c', 125);
      floater(state, state.ship.x, state.ship.y - 52, `HULL -${Math.round(damage)}`, '#fda4af');
      addLog(state, 'Asteroid impact', `Hull integrity falls to ${Math.ceil(state.hull)}.`, 'warn');
      sound.alarm();
    }
  }

  for (const shard of state.world.shards) {
    if (shard.taken) continue;
    if (distance(state.ship, shard) < 46) {
      shard.taken = true;
      state.data += shard.value;
      state.fuel = clamp(state.fuel + 3, 0, state.maxFuel);
      floater(state, shard.x, shard.y - 24, `+${shard.value} DATA`, '#a5f3fc');
      burst(state, shard.x, shard.y, 18, '#67e8f9', 82);
      sound.pickup();
    }
  }

  for (const site of state.world.sites) {
    const d = distance(state.ship, site);
    if (!site.discovered && d < 560) {
      site.discovered = true;
      addLog(state, `Signal identified: ${site.name}`, site.blurb, 'info');
    }
    if (site.hazard && d < site.radius + 86) {
      state.hull = Math.max(0, state.hull - 1.7 * dt);
      if (state.elapsed - state.hazardLogAt > 14) {
        addLog(state, `Hazard near ${site.name}`, site.hazard, 'warn');
        state.hazardLogAt = state.elapsed;
        sound.alarm();
      }
    }
  }

  if (state.scan) {
    const site = siteById(state.world, state.scan.siteId);
    if (!site || distance(state.ship, site) > interactionRange(state, site) + 36) {
      addLog(state, 'Scan interrupted', 'The sample signature faded beyond scanner range.', 'warn');
      state.scan = null;
    } else {
      state.scan.progress += dt / state.scan.duration;
      if (state.rng() < dt * 18) {
        burst(state, site.x + (state.rng() - 0.5) * site.radius, site.y + (state.rng() - 0.5) * site.radius, 2, '#67e8f9', 42);
      }
      if (state.scan.progress >= 1) completeScan(site);
    }
  }

  state.particles = state.particles.filter((particle) => {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.exp(-1.1 * dt);
    particle.vy *= Math.exp(-1.1 * dt);
    return particle.life > 0;
  });
  state.floaters = state.floaters.filter((floaterItem) => {
    floaterItem.life -= dt;
    floaterItem.y -= 24 * dt;
    return floaterItem.life > 0;
  });

  if (state.hull <= 0 && state.mode === 'playing') {
    state.mode = 'lost';
    state.cameraOffsetX = 260;
    state.scan = null;
    state.waypoint = null;
    addLog(state, 'Signal lost', `The log survives ${formatClock(state.elapsed)} of exploration.`, 'warn');
    burst(state, state.ship.x, state.ship.y, 90, '#fb7185', 190);
    sound.alarm();
  }
}

function update(dt) {
  state.time += dt;
  if (state.mode === 'playing') {
    state.elapsed += dt;
    state.ship.invulnerable = Math.max(0, state.ship.invulnerable - dt);
    state.dockCooldown = Math.max(0, state.dockCooldown - dt);
    updateShip(dt);
    updateWorld(dt);
    chooseNextTarget(state);
  }
  updateCamera(state);
  updatePrompt(state);
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = clamp((timestamp - lastTimestamp) / 1000, 0, 0.033);
  lastTimestamp = timestamp;
  if (!shot) update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
