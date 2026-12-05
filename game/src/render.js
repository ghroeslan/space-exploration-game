import { MISSION, PALETTE, VIEW, WORLD } from './config.js';
import { clamp, formatClock } from './random.js';

export const OVERLAY_BUTTON = { x: 430, y: 492, width: 260, height: 54 };

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, width, height, radius = 18, fill = PALETTE.panel) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundedRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function setFont(ctx, size, weight = 600, family = 'Inter, Arial, sans-serif') {
  ctx.font = `${weight} ${size}px ${family}`;
}

function text(ctx, value, x, y, options = {}) {
  ctx.save();
  setFont(ctx, options.size || 14, options.weight || 600);
  ctx.fillStyle = options.color || PALETTE.ink;
  ctx.textAlign = options.align || 'left';
  ctx.textBaseline = options.baseline || 'alphabetic';
  if (options.shadow !== false) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = options.shadowBlur ?? 5;
    ctx.shadowOffsetY = 1;
  }
  ctx.fillText(value, x, y);
  ctx.restore();
}

function wrapLines(ctx, value, maxWidth, maxLines = 3) {
  const words = String(value).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const visible = lines.slice(0, maxLines);
  let last = visible[maxLines - 1];
  while (last.includes(' ') && ctx.measureText(`${last}…`).width > maxWidth) {
    last = last.slice(0, last.lastIndexOf(' '));
  }
  visible[maxLines - 1] = `${last}…`;
  return visible;
}

function wrappedText(ctx, value, x, y, maxWidth, options = {}) {
  ctx.save();
  setFont(ctx, options.size || 13, options.weight || 500);
  const lines = wrapLines(ctx, value, maxWidth, options.maxLines || 3);
  ctx.restore();
  lines.forEach((line, index) => {
    text(ctx, line, x, y + index * (options.lineHeight || 17), options);
  });
  return lines.length;
}

function worldToScreen(state, point) {
  return {
    x: (point.x - state.camera.x) * VIEW.zoom,
    y: (point.y - state.camera.y) * VIEW.zoom,
  };
}

function isVisible(screen, margin = 190) {
  return screen.x > -margin && screen.x < VIEW.width + margin && screen.y > -margin && screen.y < VIEW.height + margin;
}

function drawBackground(ctx, state) {
  const gradient = ctx.createRadialGradient(520, 330, 80, 640, 380, 900);
  gradient.addColorStop(0, '#10233f');
  gradient.addColorStop(0.42, '#071426');
  gradient.addColorStop(1, '#02040a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  for (const nebula of state.world.nebulae) {
    const p = worldToScreen(state, nebula);
    if (!isVisible(p, 700)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(nebula.rotation);
    ctx.scale(1, nebula.ry / nebula.rx);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, nebula.rx * VIEW.zoom);
    glow.addColorStop(0, nebula.color);
    glow.addColorStop(0.55, nebula.color.replace(/0\.\d+\)/, '0.07)'));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, nebula.rx * VIEW.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.055)';
  ctx.lineWidth = 1;
  const step = 300;
  const startX = Math.floor(state.camera.x / step) * step;
  const startY = Math.floor(state.camera.y / step) * step;
  for (let x = startX; x < state.camera.x + VIEW.width / VIEW.zoom + step; x += step) {
    const sx = (x - state.camera.x) * VIEW.zoom;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, VIEW.height);
    ctx.stroke();
  }
  for (let y = startY; y < state.camera.y + VIEW.height / VIEW.zoom + step; y += step) {
    const sy = (y - state.camera.y) * VIEW.zoom;
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(VIEW.width, sy);
    ctx.stroke();
  }
  ctx.restore();

  for (const star of state.world.stars) {
    const p = worldToScreen(state, star);
    if (!isVisible(p, 8)) continue;
    const twinkle = 0.72 + Math.sin(state.time * 1.7 + star.phase) * 0.28;
    ctx.save();
    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = star.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, star.r, 0, Math.PI * 2);
    ctx.fill();
    if (star.r > 1.75) {
      ctx.globalAlpha *= 0.45;
      ctx.strokeStyle = star.color;
      ctx.beginPath();
      ctx.moveTo(p.x - 6, p.y);
      ctx.lineTo(p.x + 6, p.y);
      ctx.moveTo(p.x, p.y - 6);
      ctx.lineTo(p.x, p.y + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const current of state.world.currents) {
    const p = worldToScreen(state, current);
    if (!isVisible(p, 620)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(current.angle);
    ctx.scale(1, current.ry / current.rx);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, current.rx * VIEW.zoom);
    glow.addColorStop(0, current.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, current.rx * VIEW.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(current.angle);
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.34)';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      const offset = ((state.time * 24 + i * 86) % 430) - 215;
      ctx.beginPath();
      ctx.moveTo(offset - 18, -12);
      ctx.lineTo(offset + 8, 0);
      ctx.lineTo(offset - 18, 12);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPlanet(ctx, state, site, p) {
  const r = site.radius * VIEW.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);

  const atmosphere = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r * 1.42);
  atmosphere.addColorStop(0, site.colors[1] + '55');
  atmosphere.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = atmosphere;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
  ctx.fill();

  if (site.ring) {
    ctx.save();
    ctx.rotate(-0.27);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
    ctx.lineWidth = Math.max(5, r * 0.11);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 0.36, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
    ctx.lineWidth = Math.max(2, r * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.66, r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const body = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.08, 0, 0, r * 1.08);
  body.addColorStop(0, site.colors[0]);
  body.addColorStop(0.48, site.colors[1]);
  body.addColorStop(1, site.colors[2]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  for (const band of site.bands) {
    ctx.fillStyle = `rgba(255,255,255,${band.alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, band.y * r, r * 1.04, band.width * r, -0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const crater of site.craters) {
    ctx.fillStyle = `rgba(2, 6, 23, ${crater.shade})`;
    ctx.beginPath();
    ctx.arc(crater.x * r, crater.y * r, crater.r * r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.stroke();
  }
  const shadow = ctx.createLinearGradient(-r, 0, r, 0);
  shadow.addColorStop(0, 'rgba(255,255,255,0.10)');
  shadow.addColorStop(0.55, 'rgba(0,0,0,0)');
  shadow.addColorStop(1, 'rgba(0,0,0,0.48)');
  ctx.fillStyle = shadow;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  if (site.ring) {
    ctx.save();
    ctx.rotate(-0.27);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.lineWidth = Math.max(5, r * 0.11);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.48, r * 0.36, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawStation(ctx, state, site, p) {
  const r = site.radius * VIEW.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.9);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(state.time * 0.045 + site.pulse);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.82)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r * 0.24, Math.sin(angle) * r * 0.24);
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    ctx.stroke();
    ctx.save();
    ctx.translate(Math.cos(angle) * r * 0.78, Math.sin(angle) * r * 0.78);
    ctx.rotate(angle);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-15, -6, 30, 12);
    ctx.strokeStyle = 'rgba(191, 219, 254, 0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-15, -6, 30, 12);
    ctx.restore();
  }
  const hub = ctx.createRadialGradient(-8, -9, 2, 0, 0, r * 0.42);
  hub.addColorStop(0, '#fff7ed');
  hub.addColorStop(0.45, site.colors[1]);
  hub.addColorStop(1, site.colors[2]);
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.stroke();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(0, 0, 5 + Math.sin(state.time * 3) * 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRuin(ctx, state, site, p) {
  const r = site.radius * VIEW.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.8);
  glow.addColorStop(0, site.colors[1] + '44');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
  ctx.fill();
  const shards = [
    [-0.62, 0.48, -0.18, -0.92, 0.08, 0.42],
    [-0.12, 0.58, 0.28, -1.08, 0.58, 0.46],
    [0.38, 0.52, 0.82, -0.58, 0.9, 0.48],
    [-0.86, 0.5, -0.72, -0.38, -0.34, 0.52],
  ];
  shards.forEach((points, index) => {
    const gradient = ctx.createLinearGradient(0, -r, 0, r);
    gradient.addColorStop(0, site.colors[0]);
    gradient.addColorStop(0.55, site.colors[1]);
    gradient.addColorStop(1, site.colors[2]);
    ctx.fillStyle = gradient;
    ctx.globalAlpha = 0.82 - index * 0.07;
    ctx.beginPath();
    ctx.moveTo(points[0] * r, points[1] * r);
    ctx.lineTo(points[2] * r, points[3] * r);
    ctx.lineTo(points[4] * r, points[5] * r);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(207, 250, 254, 0.5)';
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  ctx.ellipse(0, r * 0.56, r * 1.05, r * 0.25, -0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawRelay(ctx, state, site, p) {
  const r = site.radius * VIEW.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.82);
  ctx.lineTo(0, -r * 0.25);
  ctx.moveTo(-r * 0.62, r * 0.82);
  ctx.lineTo(0, r * 0.1);
  ctx.lineTo(r * 0.62, r * 0.82);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -r * 0.42);
  ctx.rotate(-0.52 + Math.sin(state.time * 0.45) * 0.08);
  ctx.fillStyle = '#ddd6fe';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.82, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7c3aed';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.58, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = `rgba(167, 139, 250, ${0.48 - i * 0.12})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r * 0.38, -r * 0.62, r * (0.42 + i * 0.28) + Math.sin(state.time * 2 + i) * 2, -0.9, 0.45);
    ctx.stroke();
  }
  ctx.fillStyle = '#f5d0fe';
  ctx.beginPath();
  ctx.arc(0, r * 0.88, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCache(ctx, state, site, p) {
  const r = site.radius * VIEW.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(state.time * 0.7 + site.pulse) * 0.08);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.7);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.28)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  [-0.48, 0, 0.48].forEach((offset, index) => {
    const x = offset * r;
    const y = index === 1 ? -r * 0.18 : r * 0.12;
    const gradient = ctx.createLinearGradient(x - 13, y, x + 13, y);
    gradient.addColorStop(0, '#92400e');
    gradient.addColorStop(0.45, '#fbbf24');
    gradient.addColorStop(1, '#78350f');
    ctx.fillStyle = gradient;
    roundedRect(ctx, x - 13, y - 25, 26, 50, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.82)';
    ctx.stroke();
    ctx.fillStyle = '#451a03';
    ctx.fillRect(x - 8, y - 4, 16, 7);
  });
  ctx.restore();
}

function drawComet(ctx, state, site, p) {
  const r = site.radius * VIEW.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  const tail = ctx.createLinearGradient(0, 0, -r * 3.4, r * 1.25);
  tail.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
  tail.addColorStop(0.42, 'rgba(125, 211, 252, 0.3)');
  tail.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(-r * 0.25, -r * 0.42);
  ctx.lineTo(-r * 3.5, r * 1.28);
  ctx.lineTo(-r * 0.1, r * 0.48);
  ctx.closePath();
  ctx.fill();
  const body = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 2, 0, 0, r);
  body.addColorStop(0, '#f8fafc');
  body.addColorStop(0.45, site.colors[1]);
  body.addColorStop(1, site.colors[2]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.62)';
  ctx.stroke();
  ctx.restore();
}

function drawSiteLabel(ctx, state, site, p) {
  const shipDistance = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
  const known = site.discovered || site.scanned;
  if (!known && shipDistance > 820) return;
  const label = known ? site.name : 'Unknown signal';
  const detail = site.scanned
    ? 'Sample secured'
    : site.kind === 'station'
      ? 'Dock • refuel • repair'
      : `${Math.round(shipDistance)} km • ${site.kind}`;
  const y = p.y + site.radius * VIEW.zoom + 24;
  ctx.save();
  setFont(ctx, 14, 750);
  const width = Math.max(ctx.measureText(label).width, 112) + 22;
  roundedRect(ctx, p.x - width / 2, y - 17, width, 42, 11);
  ctx.fillStyle = 'rgba(3, 12, 25, 0.72)';
  ctx.fill();
  ctx.strokeStyle = site.id === state.targetId ? 'rgba(251, 191, 36, 0.72)' : 'rgba(125, 211, 252, 0.28)';
  ctx.stroke();
  ctx.restore();
  text(ctx, label, p.x, y, { size: 14, weight: 800, align: 'center' });
  text(ctx, detail, p.x, y + 17, { size: 11, weight: 650, color: PALETTE.muted, align: 'center' });
}

function drawSites(ctx, state) {
  for (const site of state.world.sites) {
    const p = worldToScreen(state, site);
    if (!isVisible(p, 260)) continue;
    if (site.kind === 'planet') drawPlanet(ctx, state, site, p);
    else if (site.kind === 'station') drawStation(ctx, state, site, p);
    else if (site.kind === 'ruin') drawRuin(ctx, state, site, p);
    else if (site.kind === 'relay') drawRelay(ctx, state, site, p);
    else if (site.kind === 'cache') drawCache(ctx, state, site, p);
    else if (site.kind === 'comet') drawComet(ctx, state, site, p);

    if (site.id === state.targetId) {
      const r = site.radius * VIEW.zoom + 18 + Math.sin(state.time * 3.2) * 3;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.88)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawSiteLabel(ctx, state, site, p);
  }
}

function drawShards(ctx, state) {
  for (const shard of state.world.shards) {
    if (shard.taken) continue;
    const p = worldToScreen(state, shard);
    if (!isVisible(p, 50)) continue;
    const bob = Math.sin(state.time * 2.4 + shard.phase) * 4;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.rotate(state.time * 0.8 + shard.phase);
    ctx.shadowColor = '#67e8f9';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0891b2';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawAsteroids(ctx, state) {
  for (const asteroid of state.world.asteroids) {
    const p = worldToScreen(state, asteroid);
    if (!isVisible(p, 90)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(asteroid.angle);
    ctx.scale(VIEW.zoom, VIEW.zoom);
    const gradient = ctx.createRadialGradient(-asteroid.radius * 0.35, -asteroid.radius * 0.4, 2, 0, 0, asteroid.radius * 1.15);
    gradient.addColorStop(0, '#d6c7b8');
    gradient.addColorStop(0.48, asteroid.tone);
    gradient.addColorStop(1, '#292524');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    asteroid.points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(231, 229, 228, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(28, 25, 23, 0.42)';
    for (const crater of asteroid.craters) {
      ctx.beginPath();
      ctx.arc(crater.x, crater.y, crater.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawWaypointAndScan(ctx, state) {
  const ship = worldToScreen(state, state.ship);
  if (state.waypoint) {
    const target = worldToScreen(state, state.waypoint);
    ctx.save();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.58)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 9]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(target.x, target.y);
    ctx.rotate(state.time * 1.4);
    ctx.strokeStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const angle = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 19, Math.sin(angle) * 19);
      ctx.lineTo(Math.cos(angle) * 27, Math.sin(angle) * 27);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (state.scan) {
    const site = state.world.sites.find((item) => item.id === state.scan.siteId);
    if (site) {
      const p = worldToScreen(state, site);
      const progress = clamp(state.scan.progress, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.28)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(p.x, p.y, site.radius * VIEW.zoom + 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.cyan;
      ctx.beginPath();
      ctx.arc(p.x, p.y, site.radius * VIEW.zoom + 24, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const p = worldToScreen(state, particle);
    if (!isVisible(p, 30)) continue;
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.size * (0.55 + alpha * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const floater of state.floaters) {
    const p = worldToScreen(state, floater);
    ctx.save();
    ctx.globalAlpha = clamp(floater.life / floater.maxLife, 0, 1);
    text(ctx, floater.text, p.x, p.y, { size: 15, weight: 850, color: floater.color, align: 'center' });
    ctx.restore();
  }
}

function drawShip(ctx, state) {
  const p = worldToScreen(state, state.ship);
  const ship = state.ship;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);

  if (ship.thrusting || state.shot) {
    const flame = ship.boosting ? 48 : 34;
    const flicker = Math.sin(state.time * 28) * 5;
    const gradient = ctx.createLinearGradient(-24, 0, -24 - flame - flicker, 0);
    gradient.addColorStop(0, 'rgba(254, 249, 195, 0.96)');
    gradient.addColorStop(0.35, 'rgba(251, 146, 60, 0.88)');
    gradient.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-23, -8);
    ctx.lineTo(-24 - flame - flicker, 0);
    ctx.lineTo(-23, 8);
    ctx.closePath();
    ctx.fill();
  }

  ctx.shadowColor = 'rgba(103, 232, 249, 0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#164e63';
  ctx.beginPath();
  ctx.moveTo(-8, -7);
  ctx.lineTo(-31, -27);
  ctx.lineTo(-38, -12);
  ctx.lineTo(-22, 0);
  ctx.lineTo(-38, 12);
  ctx.lineTo(-31, 27);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  const hull = ctx.createLinearGradient(-28, -18, 38, 18);
  hull.addColorStop(0, '#e2e8f0');
  hull.addColorStop(0.42, '#94a3b8');
  hull.addColorStop(0.72, '#0e7490');
  hull.addColorStop(1, '#164e63');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(16, -15);
  ctx.lineTo(-24, -13);
  ctx.lineTo(-34, 0);
  ctx.lineTo(-24, 13);
  ctx.lineTo(16, 15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(8, -13);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-8, 11);
  ctx.lineTo(8, 13);
  ctx.lineTo(18, 0);
  ctx.closePath();
  ctx.fill();

  const cockpit = ctx.createRadialGradient(17, -4, 1, 16, 0, 15);
  cockpit.addColorStop(0, '#ecfeff');
  cockpit.addColorStop(0.45, '#22d3ee');
  cockpit.addColorStop(1, '#155e75');
  ctx.fillStyle = cockpit;
  ctx.beginPath();
  ctx.ellipse(16, 0, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(-27, -16, 3.2, 0, Math.PI * 2);
  ctx.arc(-27, 16, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (ship.invulnerable > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.62)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 48 + Math.sin(state.time * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function resourceBar(ctx, x, y, width, label, value, max, color, suffix = '') {
  text(ctx, label, x, y, { size: 12, weight: 800, color: PALETTE.muted });
  text(ctx, `${Math.ceil(value)} / ${Math.round(max)}${suffix}`, x + width, y, {
    size: 13,
    weight: 850,
    align: 'right',
  });
  roundedRect(ctx, x, y + 8, width, 11, 6);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  const ratio = clamp(value / max, 0, 1);
  if (ratio > 0) {
    const gradient = ctx.createLinearGradient(x, y, x + width, y);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, '#fef3c7');
    roundedRect(ctx, x, y + 8, Math.max(11, width * ratio), 11, 6);
    ctx.fillStyle = gradient;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  roundedRect(ctx, x, y + 8, width, 11, 6);
  ctx.stroke();
}

function drawLeftHud(ctx, state) {
  panel(ctx, 18, 18, 254, 252, 20);
  text(ctx, 'LUMEN DRIFT', 38, 48, { size: 21, weight: 900, color: '#f8fafc' });
  text(ctx, 'Survey ship • Hollow Verge', 38, 69, { size: 12, weight: 650, color: PALETTE.muted });
  resourceBar(ctx, 38, 94, 214, 'FUEL', state.fuel, state.maxFuel, state.fuel < 24 ? PALETTE.rose : PALETTE.amber);
  resourceBar(ctx, 38, 137, 214, 'HULL', state.hull, state.maxHull, state.hull < 30 ? PALETTE.rose : PALETTE.teal);

  text(ctx, 'STAR SAMPLES', 38, 190, { size: 12, weight: 800, color: PALETTE.muted });
  for (let i = 0; i < MISSION.samplesNeeded; i += 1) {
    const x = 48 + i * 25;
    const y = 211;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i < state.samples ? PALETTE.cyan : 'rgba(100, 116, 139, 0.42)';
    ctx.shadowColor = i < state.samples ? PALETTE.cyan : 'transparent';
    ctx.shadowBlur = i < state.samples ? 10 : 0;
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  }
  text(ctx, `${state.samples} / ${MISSION.samplesNeeded}`, 252, 217, { size: 15, weight: 900, align: 'right' });

  text(ctx, `DATA  ${Math.floor(state.data)}`, 38, 247, { size: 14, weight: 850, color: '#bae6fd' });
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  text(ctx, `VEL ${Math.round(speed)}`, 252, 247, { size: 12, weight: 750, color: PALETTE.muted, align: 'right' });
}

function drawMission(ctx, state) {
  panel(ctx, 292, 18, 670, 58, 18, 'rgba(5, 18, 34, 0.76)');
  text(ctx, 'MISSION', 316, 43, { size: 11, weight: 900, color: PALETTE.amber });
  text(ctx, state.objective, 316, 64, { size: 17, weight: 850 });
  text(ctx, formatClock(state.elapsed), 938, 53, { size: 18, weight: 900, color: '#bae6fd', align: 'right' });
}

function drawLogAndMap(ctx, state) {
  panel(ctx, 982, 18, 280, 522, 20);
  text(ctx, 'DISCOVERY LOG', 1004, 48, { size: 16, weight: 900 });
  text(ctx, `${state.discoveries} charted`, 1240, 48, { size: 12, weight: 750, color: PALETTE.muted, align: 'right' });
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
  ctx.beginPath();
  ctx.moveTo(1004, 60);
  ctx.lineTo(1240, 60);
  ctx.stroke();

  const entries = state.log.slice(-4).reverse();
  let y = 84;
  for (const entry of entries) {
    const color = entry.tone === 'good' ? PALETTE.teal : entry.tone === 'warn' ? PALETTE.amber : PALETTE.cyan;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(1010, y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, entry.title, 1024, y, { size: 13, weight: 850 });
    text(ctx, formatClock(entry.time), 1240, y, { size: 11, weight: 700, color: PALETTE.faint, align: 'right' });
    const lines = wrappedText(ctx, entry.text, 1024, y + 18, 216, {
      size: 12,
      weight: 550,
      color: PALETTE.muted,
      lineHeight: 15,
      maxLines: 2,
    });
    y += 42 + lines * 15;
  }

  const mapX = 1004;
  const mapY = 402;
  const mapW = 236;
  const mapH = 104;
  text(ctx, 'HOLLOW VERGE CHART', mapX, mapY - 12, { size: 11, weight: 900, color: PALETTE.muted });
  roundedRect(ctx, mapX, mapY, mapW, mapH, 12);
  ctx.fillStyle = 'rgba(2, 8, 20, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
  ctx.stroke();
  const scale = Math.min(mapW / WORLD.width, mapH / WORLD.height);
  const offsetX = mapX + (mapW - WORLD.width * scale) / 2;
  const offsetY = mapY + (mapH - WORLD.height * scale) / 2;
  for (const site of state.world.sites) {
    const x = offsetX + site.x * scale;
    const y = offsetY + site.y * scale;
    ctx.fillStyle = site.scanned ? PALETTE.teal : site.discovered ? PALETTE.amber : 'rgba(148, 163, 184, 0.72)';
    ctx.beginPath();
    ctx.arc(x, y, site.kind === 'station' ? 3.6 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const shipX = offsetX + state.ship.x * scale;
  const shipY = offsetY + state.ship.y * scale;
  ctx.save();
  ctx.translate(shipX, shipY);
  ctx.rotate(state.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = PALETTE.cyan;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, '◆ sample secured   ● charted', mapX, mapY + mapH + 19, { size: 11, weight: 650, color: PALETTE.faint });
}

function drawBottomHud(ctx, state) {
  panel(ctx, 18, 632, 330, 70, 16, 'rgba(5, 18, 34, 0.72)');
  text(ctx, 'WASD / Arrows  thrust      Click  set course', 36, 657, { size: 12, weight: 750, color: '#dbeafe' });
  text(ctx, 'E  scan / dock      Shift  boost      Space  brake', 36, 679, { size: 12, weight: 750, color: PALETTE.muted });

  if (state.prompt) {
    panel(ctx, 370, 632, 590, 70, 16, 'rgba(4, 20, 34, 0.84)');
    wrappedText(ctx, state.prompt, 665, 658, 540, {
      size: 16,
      weight: 850,
      align: 'center',
      lineHeight: 20,
      maxLines: 2,
    });
  }

  if (state.fuel < 24 || state.hull < 30) {
    const warning = state.hull < 30 ? 'HULL CRITICAL — FIND A STATION' : 'LOW FUEL — SOLAR SAILS CHARGE WHEN SLOW';
    text(ctx, warning, 665, 616, { size: 13, weight: 900, color: PALETTE.rose, align: 'center' });
  }
}

function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.banner.until) return;
  panel(ctx, 350, 92, 580, 74, 18, 'rgba(4, 24, 38, 0.88)');
  text(ctx, state.banner.title, 640, 122, { size: 20, weight: 900, color: '#ccfbf1', align: 'center' });
  text(ctx, state.banner.text, 640, 146, { size: 13, weight: 700, color: PALETTE.muted, align: 'center' });
}

function drawOverlay(ctx, state) {
  if (state.mode === 'playing') return;
  ctx.save();
  ctx.fillStyle = 'rgba(1, 5, 14, 0.34)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
  panel(ctx, 250, 126, 620, 452, 26, PALETTE.panelStrong);

  if (state.mode === 'start') {
    text(ctx, 'LUMEN DRIFT', 560, 202, { size: 54, weight: 950, align: 'center', color: '#f8fafc' });
    text(ctx, 'Cartographer of the Hollow Verge', 560, 234, { size: 19, weight: 750, align: 'center', color: PALETTE.cyan });
    wrappedText(
      ctx,
      'Pilot the survey ship Wayfarer across a hand-charted star map. Scan planets, ruins, relays and comets; recover six star samples; then bring the chart home.',
      560,
      276,
      500,
      { size: 16, weight: 600, color: '#dbeafe', align: 'center', lineHeight: 23, maxLines: 3 },
    );
    const features = [
      ['EXPLORE', '14 named sites'],
      ['SURVIVE', 'fuel • hull • asteroids'],
      ['DISCOVER', 'a living log'],
    ];
    features.forEach((feature, index) => {
      const x = 330 + index * 160;
      panel(ctx, x, 356, 140, 66, 14, 'rgba(14, 42, 67, 0.82)');
      text(ctx, feature[0], x + 70, 382, { size: 12, weight: 900, color: PALETTE.amber, align: 'center' });
      text(ctx, feature[1], x + 70, 404, { size: 12, weight: 700, color: PALETTE.muted, align: 'center' });
    });
    text(ctx, 'WASD thrust • Click course • E scan • Shift boost', 560, 462, {
      size: 14,
      weight: 800,
      color: '#bae6fd',
      align: 'center',
    });
  } else if (state.mode === 'paused') {
    text(ctx, 'PAUSED', 560, 238, { size: 46, weight: 950, align: 'center' });
    text(ctx, 'The Hollow Verge waits in silence.', 560, 276, { size: 17, weight: 700, color: PALETTE.muted, align: 'center' });
    text(ctx, 'Press P or Esc to resume', 560, 438, { size: 15, weight: 800, color: PALETTE.cyan, align: 'center' });
  } else {
    const won = state.mode === 'won';
    text(ctx, won ? 'CHART COMPLETE' : 'SIGNAL LOST', 560, 202, {
      size: 46,
      weight: 950,
      align: 'center',
      color: won ? '#ccfbf1' : '#fecdd3',
    });
    wrappedText(
      ctx,
      won
        ? 'Six samples glow in the hold and Hearthlight has a new map of the Hollow Verge.'
        : 'The Wayfarer drifts beyond the chart, but its discovery log still tells the story.',
      560,
      242,
      500,
      { size: 16, weight: 650, color: '#dbeafe', align: 'center', lineHeight: 23, maxLines: 2 },
    );
    const stats = [
      ['SAMPLES', `${state.samples} / ${MISSION.samplesNeeded}`],
      ['DISCOVERIES', String(state.discoveries)],
      ['DATA', String(Math.floor(state.data))],
      ['TIME', formatClock(state.elapsed)],
    ];
    stats.forEach((stat, index) => {
      const x = 315 + (index % 2) * 250;
      const y = 316 + Math.floor(index / 2) * 76;
      panel(ctx, x, y, 220, 58, 14, 'rgba(14, 42, 67, 0.82)');
      text(ctx, stat[0], x + 18, y + 24, { size: 11, weight: 900, color: PALETTE.muted });
      text(ctx, stat[1], x + 202, y + 40, { size: 22, weight: 900, align: 'right' });
    });
  }

  const button = OVERLAY_BUTTON;
  const gradient = ctx.createLinearGradient(button.x, button.y, button.x + button.width, button.y);
  gradient.addColorStop(0, '#0891b2');
  gradient.addColorStop(1, '#0d9488');
  roundedRect(ctx, button.x, button.y, button.width, button.height, 16);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = 'rgba(207, 250, 254, 0.72)';
  ctx.stroke();
  const label = state.mode === 'start' ? 'BEGIN THE SURVEY' : state.mode === 'paused' ? 'RESUME' : 'FLY AGAIN';
  text(ctx, label, button.x + button.width / 2, button.y + 35, {
    size: 16,
    weight: 950,
    align: 'center',
    color: '#ffffff',
  });
}

export function drawGame(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawBackground(ctx, state);
  drawWaypointAndScan(ctx, state);
  drawSites(ctx, state);
  drawShards(ctx, state);
  drawAsteroids(ctx, state);
  drawParticles(ctx, state);
  drawShip(ctx, state);

  const vignette = ctx.createRadialGradient(640, 360, 330, 640, 360, 850);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  drawLeftHud(ctx, state);
  drawMission(ctx, state);
  drawLogAndMap(ctx, state);
  drawBottomHud(ctx, state);
  drawBanner(ctx, state);
  drawOverlay(ctx, state);
}
