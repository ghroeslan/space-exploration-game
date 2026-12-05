import { SITE_BLUEPRINTS, WORLD } from './config.js';
import { makeRng, pick, range } from './random.js';

const NEBULA_COLORS = [
  'rgba(56, 189, 248, 0.20)',
  'rgba(167, 139, 250, 0.18)',
  'rgba(45, 212, 191, 0.16)',
  'rgba(251, 113, 133, 0.13)',
  'rgba(251, 191, 36, 0.11)',
];

function farFromSites(x, y, sites, padding) {
  return sites.every((site) => Math.hypot(site.x - x, site.y - y) > site.radius + padding);
}

function makeAsteroid(rng, sites) {
  let x = range(rng, 140, WORLD.width - 140);
  let y = range(rng, 140, WORLD.height - 140);
  for (let attempt = 0; attempt < 24 && !farFromSites(x, y, sites, 105); attempt += 1) {
    x = range(rng, 140, WORLD.width - 140);
    y = range(rng, 140, WORLD.height - 140);
  }
  const radius = range(rng, 13, 38);
  const points = [];
  const count = 9 + Math.floor(rng() * 5);
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const wobble = range(rng, 0.68, 1.12);
    points.push({ x: Math.cos(angle) * radius * wobble, y: Math.sin(angle) * radius * wobble });
  }
  const craters = Array.from({ length: 3 }, () => ({
    x: range(rng, -radius * 0.45, radius * 0.45),
    y: range(rng, -radius * 0.45, radius * 0.45),
    r: range(rng, 2.5, Math.max(3, radius * 0.22)),
  }));
  const drift = range(rng, 5, 24);
  const heading = range(rng, 0, Math.PI * 2);
  return {
    x,
    y,
    vx: Math.cos(heading) * drift,
    vy: Math.sin(heading) * drift,
    radius,
    angle: range(rng, 0, Math.PI * 2),
    spin: range(rng, -0.22, 0.22),
    points,
    craters,
    tone: pick(rng, ['#8b7d72', '#776f7d', '#97826f', '#6f7b85']),
  };
}

function makeShard(rng, sites, index) {
  let x = range(rng, 180, WORLD.width - 180);
  let y = range(rng, 180, WORLD.height - 180);
  for (let attempt = 0; attempt < 20 && !farFromSites(x, y, sites, 76); attempt += 1) {
    x = range(rng, 180, WORLD.width - 180);
    y = range(rng, 180, WORLD.height - 180);
  }
  return {
    id: `shard-${index}`,
    x,
    y,
    radius: 13,
    phase: range(rng, 0, Math.PI * 2),
    value: 6 + Math.floor(rng() * 9),
    taken: false,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const sites = SITE_BLUEPRINTS.map((site, index) => ({
    ...site,
    index,
    discovered: site.id === 'hearthlight',
    scanned: false,
    sampleTaken: false,
    pulse: range(rng, 0, Math.PI * 2),
    craters: Array.from({ length: 9 }, () => ({
      x: range(rng, -0.68, 0.68),
      y: range(rng, -0.62, 0.62),
      r: range(rng, 0.035, 0.13),
      shade: range(rng, 0.08, 0.24),
    })),
    bands: Array.from({ length: 5 }, (_, band) => ({
      y: -0.62 + band * 0.31 + range(rng, -0.05, 0.05),
      width: range(rng, 0.08, 0.2),
      alpha: range(rng, 0.1, 0.28),
    })),
  }));

  const stars = Array.from({ length: 760 }, () => ({
    x: range(rng, 0, WORLD.width),
    y: range(rng, 0, WORLD.height),
    r: range(rng, 0.55, 2.15),
    alpha: range(rng, 0.28, 1),
    phase: range(rng, 0, Math.PI * 2),
    layer: pick(rng, [0.22, 0.42, 0.68, 1]),
    color: pick(rng, ['#ffffff', '#bae6fd', '#fef3c7', '#ddd6fe']),
  }));

  const nebulae = Array.from({ length: 18 }, () => ({
    x: range(rng, 80, WORLD.width - 80),
    y: range(rng, 80, WORLD.height - 80),
    rx: range(rng, 260, 620),
    ry: range(rng, 130, 330),
    rotation: range(rng, 0, Math.PI),
    color: pick(rng, NEBULA_COLORS),
  }));

  const currents = [
    { x: 1320, y: 930, rx: 430, ry: 150, angle: -0.32, strength: 34, color: 'rgba(103, 232, 249, 0.16)' },
    { x: 2380, y: 1320, rx: 520, ry: 170, angle: 0.24, strength: 38, color: 'rgba(167, 139, 250, 0.15)' },
    { x: 2860, y: 430, rx: 430, ry: 150, angle: 0.55, strength: 30, color: 'rgba(45, 212, 191, 0.14)' },
  ];

  return {
    seed,
    sites,
    stars,
    nebulae,
    currents,
    asteroids: Array.from({ length: 92 }, () => makeAsteroid(rng, sites)),
    shards: Array.from({ length: 30 }, (_, index) => makeShard(rng, sites, index)),
  };
}

export function siteById(world, id) {
  return world.sites.find((site) => site.id === id);
}

export function nearestSite(world, point, predicate = () => true) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of world.sites) {
    if (!predicate(site)) continue;
    const d = Math.hypot(site.x - point.x, site.y - point.y);
    if (d < bestDistance) {
      best = site;
      bestDistance = d;
    }
  }
  return best ? { site: best, distance: bestDistance } : null;
}
