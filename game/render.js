// render.js — everything the player sees: starfield, nebulae, planets,
// derelicts, stations, the ship with its engine flame, the HUD (fuel, hull,
// credits, clock, minimap) and the discovery log, plus title and end screens.
// One clear job: draw the current state. No game logic lives here.

import { WORLD_W, WORLD_H, HOME, rarityColor } from './world.js';
import { SHIP } from './ship.js';
import { formatClock } from './log.js';

const VW = 1280, VH = 800;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { ctx, canvas };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
  roundRect(ctx, x, y, w, h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.45)';
  ctx.lineWidth = 1; ctx.stroke();
  const fw = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (fw > 2) {
    ctx.fillStyle = fill;
    roundRect(ctx, x + 2, y + 2, fw, h - 4, 3); ctx.fill();
  }
  ctx.fillStyle = '#dff0ff';
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(2, 6, 14, 0.9)'; ctx.lineWidth = 3;
  ctx.strokeText(label, x + 8, y + h / 2 + 0.5);
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.strokeText(text, x + w - 8, y + h / 2 + 0.5);
  ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
}

function drawBackground(r, cam, time) {
  const { ctx } = r;
  const grad = ctx.createLinearGradient(0, 0, 0, VH);
  grad.addColorStop(0, '#070b1d'); grad.addColorStop(0.55, '#04060f'); grad.addColorStop(1, '#0a0618');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VW, VH);

  // Nebulae (parallax 0.25) — soft coloured clouds.
  for (const n of r.world.nebulae) {
    const sx = (n.x - cam.x * 0.25) % WORLD_W;
    const sy = (n.y - cam.y * 0.25) % WORLD_H;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `rgba(${n.color}, 0.16)`);
    g.addColorStop(1, `rgba(${n.color}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, n.r, 0, Math.PI * 2); ctx.fill();
  }

  // Stars, three parallax layers, gently twinkling.
  for (const s of r.world.stars) {
    const p = 1 - s.layer * 0.25;
    let sx = (s.x - cam.x * p) % WORLD_W; if (sx < 0) sx += WORLD_W;
    let sy = (s.y - cam.y * p) % WORLD_H; if (sy < 0) sy += WORLD_H;
    // Wrap the starfield into the viewport.
    sx = ((sx % VW) + VW) % VW; sy = ((sy % VH) + VH) % VH;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = tw * (1 - s.layer * 0.25);
    ctx.fillStyle = s.layer === 0 ? '#ffffff' : '#bcd8ff';
    ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(r, p, cam) {
  const { ctx } = r;
  const sx = p.x - cam.x, sy = p.y - cam.y;
  if (sx < -p.r - 40 || sx > VW + p.r + 40 || sy < -p.r - 40 || sy > VH + p.r + 40) return;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, p.r * 0.8, sx, sy, p.r * 1.45);
  glow.addColorStop(0, p.color + '44'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, p.r * 1.45, 0, Math.PI * 2); ctx.fill();

  // Body with day/night shading.
  const body = ctx.createRadialGradient(sx - p.r * 0.35, sy - p.r * 0.4, p.r * 0.1, sx, sy, p.r);
  body.addColorStop(0, p.accent); body.addColorStop(0.45, p.color); body.addColorStop(1, p.dark);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.fill();

  // Surface bands.
  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.clip();
  for (const b of p.bands) {
    ctx.fillStyle = `rgba(255,255,255,${b.a})`;
    ctx.fillRect(sx - p.r, sy + b.y - b.h / 2, p.r * 2, b.h);
  }
  for (const c of p.craters) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.arc(sx + c.dx, sy + c.dy, c.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.arc(sx + c.dx - c.r * 0.25, sy + c.dy - c.r * 0.25, c.r * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  // Night side.
  const night = ctx.createLinearGradient(sx - p.r, sy - p.r, sx + p.r, sy + p.r);
  night.addColorStop(0, 'rgba(0,0,0,0)'); night.addColorStop(1, 'rgba(0,0,10,0.45)');
  ctx.fillStyle = night; ctx.fillRect(sx - p.r, sy - p.r, p.r * 2, p.r * 2);
  ctx.restore();

  // Ring for the ringed world.
  if (p.ring) {
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.55)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.55, p.r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.28)'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.8, p.r * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  drawBodyLabel(r, p, sx, sy);
}

function drawSite(r, s, cam, time) {
  const { ctx } = r;
  const sx = s.x - cam.x, sy = s.y - cam.y;
  if (sx < -120 || sx > VW + 120 || sy < -120 || sy > VH + 120) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2 + s.spin);
  ctx.save();
  ctx.translate(sx, sy); ctx.rotate(s.spin + time * 0.05);
  if (s.kind === 'derelict') {
    // Broken ship hull: two hull plates and a spar.
    ctx.fillStyle = '#8b98a8';
    ctx.beginPath(); ctx.moveTo(-34, -8); ctx.lineTo(10, -14); ctx.lineTo(26, 0); ctx.lineTo(10, 12); ctx.lineTo(-34, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d6b7d';
    ctx.fillRect(-46, -4, 22, 8);
    ctx.strokeStyle = '#d8c27a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(34, -18); ctx.stroke();
    ctx.fillStyle = `rgba(255, 120, 90, ${0.5 * pulse})`;
    ctx.beginPath(); ctx.arc(30, 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === 'anomaly') {
    // Spinning glyph ring.
    ctx.strokeStyle = s.color; ctx.lineWidth = 2;
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.stroke();
    }
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    // Nebula bloom: soft coloured cloud with bright core.
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
    g.addColorStop(0, 'rgba(255,122,217,0.75)');
    g.addColorStop(0.5, 'rgba(200,80,220,0.28)');
    g.addColorStop(1, 'rgba(200,80,220,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd7f2';
    ctx.beginPath(); ctx.arc(0, 0, 4 + 2 * pulse, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  drawBodyLabel(r, s, sx, sy);
}

function drawBodyLabel(r, body, sx, sy) {
  const { ctx } = r;
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillStyle = body.scanned ? '#8fb8d8' : '#e8f2ff';
  const labelY = sy - body.r - 26;
  ctx.fillText(body.name.toUpperCase(), sx, labelY);
  if (body.scanned) {
    ctx.fillStyle = '#7ee2a0';
    ctx.font = '11px "Courier New", monospace';
    ctx.fillText('✓ ' + body.find.toUpperCase(), sx, labelY + 16);
  } else if (body.scanProgress > 0) {
    ctx.fillStyle = '#ffd75e';
    ctx.font = '11px "Courier New", monospace';
    ctx.fillText('SCANNING ' + Math.round(body.scanProgress * 100) + '%', sx, labelY + 16);
  } else {
    ctx.fillStyle = '#7fa8d0';
    ctx.font = '11px "Courier New", monospace';
    ctx.fillText('— UNSCANNED —', sx, labelY + 16);
  }
  // Scan ring while scanning.
  if (body.scanProgress > 0 && !body.scanned) {
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, body.r + 14, -Math.PI / 2, -Math.PI / 2 + body.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,215,94,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx, sy, body.r + 14, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawStation(r, st, cam, time) {
  const { ctx } = r;
  const sx = st.x - cam.x, sy = st.y - cam.y;
  ctx.save(); ctx.translate(sx, sy);
  // Spinning ring station.
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#7fc4ff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#2a4a6b';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.rotate(-time * 0.25);
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d3a5f';
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#9fd0ff';
  ctx.fillText(st.name.toUpperCase(), sx, sy - 48);
  ctx.fillStyle = '#7ee2a0';
  ctx.font = '11px "Courier New", monospace';
  ctx.fillText('⛽ FUEL + REPAIR — FLY SLOW & CLOSE', sx, sy - 32);
}

function drawHome(r, cam, time) {
  const { ctx } = r;
  const sx = HOME.x - cam.x, sy = HOME.y - cam.y;
  const pulse = 0.7 + 0.3 * Math.sin(time * 1.8);
  ctx.save(); ctx.translate(sx, sy);
  ctx.strokeStyle = `rgba(126, 226, 160, ${0.5 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(126, 226, 160, 0.35)';
  ctx.beginPath(); ctx.arc(0, 0, 120, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Base: dome + mast + lights.
  ctx.fillStyle = '#3a5a7a';
  ctx.beginPath(); ctx.arc(0, 8, 42, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#22384f';
  ctx.fillRect(-42, 8, 84, 14);
  ctx.fillStyle = '#7ee2a0';
  ctx.fillRect(-3, -26, 6, 34);
  ctx.beginPath(); ctx.arc(0, -28, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd75e';
  for (let i = -2; i <= 2; i++) { ctx.fillRect(i * 14 - 2, 12, 4, 4); }
  ctx.restore();
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#a8e8c0';
  ctx.fillText('HOME BASE — PORT MERIDIAN', sx, sy - 130);
  ctx.fillStyle = '#7fa8d0';
  ctx.font = '11px "Courier New", monospace';
  ctx.fillText('DOCK HERE TO REFUEL · RETURN TO BANK YOUR SURVEY BONUS', sx, sy - 112);
}

function drawAsteroids(r, cam, time) {
  const { ctx } = r;
  for (const rock of r.world.asteroids) {
    const sx = rock.x - cam.x, sy = rock.y - cam.y;
    if (sx < -60 || sx > VW + 60 || sy < -60 || sy > VH + 60) continue;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(rock.spin + time * 0.1);
    ctx.fillStyle = '#6b5a48';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = rock.r * (0.8 + 0.25 * Math.sin(i * 2.7));
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.arc(-rock.r * 0.25, -rock.r * 0.2, rock.r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawShip(r, ship, time) {
  const { ctx } = r;
  const sx = ship.x - r.cam.x, sy = ship.y - r.cam.y;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame.
  if (ship.thrusting && ship.fuel > 0) {
    const len = 26 + ship.flame * 22 + Math.sin(time * 40) * 5;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + len);
    flame.addColorStop(0, '#fff6c8'); flame.addColorStop(0.4, '#ffb347'); flame.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.moveTo(-7, 10); ctx.lineTo(0, 10 + len); ctx.lineTo(7, 10); ctx.closePath(); ctx.fill();
  }
  // Hull: a survey dart — swept wings, long nose, cockpit.
  ctx.fillStyle = '#c8d6e8';
  ctx.beginPath();
  ctx.moveTo(0, -22); ctx.lineTo(6, -4); ctx.lineTo(16, 10); ctx.lineTo(7, 8);
  ctx.lineTo(4, 14); ctx.lineTo(-4, 14); ctx.lineTo(-7, 8); ctx.lineTo(-16, 10);
  ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a7ba6'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#2ee6ff';
  ctx.beginPath(); ctx.ellipse(0, -8, 3.4, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff5a4e';
  ctx.fillRect(-7, 12, 4, 3); ctx.fillRect(3, 12, 4, 3);
  ctx.restore();
  // Soft ship glow + scan ping when scanning.
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#7fc4ff';
  ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMinimap(r, ship) {
  const { ctx } = r;
  const mw = 210, mh = 148, mx = VW - mw - 14, my = VH - mh - 14;
  ctx.fillStyle = 'rgba(4, 10, 22, 0.90)';
  roundRect(ctx, mx, my, mw, mh, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.5)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#9fd0ff';
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('STAR CHART', mx + 8, my + 6);
  const sx = (x) => mx + 8 + (x / WORLD_W) * (mw - 16);
  const sy = (y) => my + 20 + (y / WORLD_H) * (mh - 28);
  ctx.fillStyle = '#7ee2a0';
  ctx.beginPath(); ctx.arc(sx(HOME.x), sy(HOME.y), 3.5, 0, Math.PI * 2); ctx.fill();
  for (const st of r.world.stations) {
    ctx.fillStyle = '#9fd0ff';
    ctx.fillRect(sx(st.x) - 2, sy(st.y) - 2, 4, 4);
  }
  for (const b of r.world.bodies) {
    ctx.fillStyle = b.scanned ? '#7ee2a0' : (b.kind === 'planet' ? b.color : '#c98cff');
    ctx.beginPath(); ctx.arc(sx(b.x), sy(b.y), b.kind === 'planet' ? 4 : 3, 0, Math.PI * 2); ctx.fill();
  }
  // Viewport box + ship.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(sx(r.cam.x), sy(r.cam.y), VW / WORLD_W * (mw - 16), VH / WORLD_H * (mh - 28));
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx(ship.x), sy(ship.y), 3, 0, Math.PI * 2); ctx.fill();
}

function drawHUD(r, state) {
  const { ctx } = r;
  const { ship, log, clock, world } = state;
  // Top bar.
  ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
  ctx.fillRect(0, 0, VW, 54);
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.35)';
  ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(VW, 54); ctx.stroke();

  bar(ctx, 14, 12, 240, 30, ship.fuel / SHIP.MAX_FUEL,
    ship.fuel < 25 ? '#ff5a4e' : '#2ee6a8', 'FUEL', Math.round(ship.fuel) + '%');
  bar(ctx, 266, 12, 240, 30, ship.hull / SHIP.MAX_HULL,
    ship.hull < 30 ? '#ff5a4e' : '#7fc4ff', 'HULL', Math.round(ship.hull) + '%');

  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('◈ ' + log.credits + ' CR', 530, 27);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.fillText('FINDS ' + log.finds + '/' + world.totalFinds, 700, 27);

  const clockText = formatClock(clock);
  ctx.fillStyle = clock < 60 ? '#ff5a4e' : '#dff0ff';
  ctx.font = 'bold 22px "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('⏱ ' + clockText, VW - 14, 27);
  ctx.textAlign = 'left';

  // Docked / flare / low-fuel notices.
  let noticeY = 66;
  if (ship.docked) {
    ctx.fillStyle = '#7ee2a0';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText('▸ DOCKED — ' + ship.dockName.toUpperCase() + ' · REFUELLING + REPAIRING', 14, noticeY);
    noticeY += 20;
  }
  if (state.flare.active) {
    ctx.fillStyle = '#ff9a5e';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText('☀ SOLAR FLARE — FUEL DRAINING · FLY CLEAR OR DOCK', 14, noticeY);
    noticeY += 20;
  }
  if (ship.fuel < 25 && !ship.docked) {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText('⚠ FUEL LOW — HEAD FOR A WAYSTATION OR HOME BASE', 14, noticeY);
  }

  // Scan prompt near the ship's target.
  if (state.scanTarget && !state.scanTarget.scanned) {
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HOLD  E  TO SCAN  ' + state.scanTarget.name.toUpperCase() +
      '  ·  ' + Math.ceil(state.scanSecondsLeft) + 's', VW / 2, VH - 204);
    ctx.textAlign = 'left';
  }

  // Discovery banner.
  if (state.banner && state.bannerT > 0) {
    const a = Math.min(1, state.bannerT);
    ctx.save(); ctx.globalAlpha = a;
    const bw = 560, bx = (VW - bw) / 2, by = 84;
    ctx.fillStyle = 'rgba(4, 14, 26, 0.92)';
    roundRect(ctx, bx, by, bw, 74, 8); ctx.fill();
    ctx.strokeStyle = rarityColor(state.banner.rarity); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = rarityColor(state.banner.rarity);
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✦ DISCOVERY — ' + state.banner.rarity.toUpperCase() + ' ✦', VW / 2, by + 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px "Courier New", monospace';
    ctx.fillText(state.banner.find + '  ·  +' + state.banner.reward + ' CR', VW / 2, by + 48);
    ctx.fillStyle = '#bcd8ff';
    ctx.font = '12px "Courier New", monospace';
    ctx.fillText(state.banner.name + ' — ' + state.banner.blurb, VW / 2, by + 66);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  drawLogPanel(r, state);
  drawMinimap(r, ship);
}

function drawLogPanel(r, state) {
  const { ctx } = r;
  const { log, world } = state;
  const pw = 300, px = VW - pw - 14, py = 66, ph = 300;
  ctx.fillStyle = 'rgba(4, 10, 22, 0.90)';
  roundRect(ctx, px, py, pw, ph, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.5)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#9fd0ff';
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('📡 SURVEY LOG — ' + log.finds + '/' + world.totalFinds + ' FOUND', px + 10, py + 9);
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.3)';
  ctx.beginPath(); ctx.moveTo(px + 10, py + 30); ctx.lineTo(px + pw - 10, py + 30); ctx.stroke();

  if (log.entries.length === 0) {
    ctx.fillStyle = '#7fa8d0';
    ctx.font = '12px "Courier New", monospace';
    ctx.fillText('No discoveries yet.', px + 10, py + 44);
    ctx.fillText('Fly to a planet or site,', px + 10, py + 62);
    ctx.fillText('hold E to scan it.', px + 10, py + 80);
    ctx.fillText('Rarer finds lie further', px + 10, py + 98);
    ctx.fillText('from Home Base.', px + 10, py + 116);
  } else {
    let y = py + 40;
    for (const e of log.entries) {
      ctx.fillStyle = rarityColor(e.rarity);
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.fillText('◆ ' + e.find.toUpperCase(), px + 10, y);
      ctx.fillStyle = '#ffd75e';
      ctx.textAlign = 'right';
      ctx.fillText('+' + e.reward + ' CR', px + pw - 10, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#bcd8ff';
      ctx.font = '11px "Courier New", monospace';
      ctx.fillText(e.name + '  ·  ' + e.rarity, px + 10, y + 15);
      y += 34;
      if (y > py + ph - 12) break;
    }
  }
}

function drawTitle(r, state) {
  const { ctx } = r;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.80)';
  ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7ee2a0';
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.fillText('— A SURVEY EXPEDITION —', VW / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px "Courier New", monospace';
  ctx.fillText('STARLIGHT', VW / 2, 228);
  ctx.fillStyle = '#2ee6ff';
  ctx.fillText('CARTOGRAPHER', VW / 2, 292);
  ctx.fillStyle = '#bcd8ff';
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('Chart thirteen unknown worlds. Scan what they hide. Come home rich.', VW / 2, 340);
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.fillText('13 SITES TO SURVEY  ·  8 MINUTES  ·  FUEL IS LIFE', VW / 2, 372);

  const lines = [
    'WASD / ARROWS — thrust (feel the drift)      S — brake',
    'HOLD E — scan a planet or site in range',
    'CLICK — thrust toward the cursor',
    'DOCK at Home Base or a Waystation to refuel + repair',
    'ASTEROIDS damage your hull  ·  SOLAR FLARES drain fuel',
    'Return home before the clock runs out to bank your bonus',
  ];
  ctx.fillStyle = '#dff0ff';
  ctx.font = '15px "Courier New", monospace';
  lines.forEach((line, i) => ctx.fillText(line, VW / 2, 430 + i * 26));

  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#2ee6a8';
  ctx.font = 'bold 24px "Courier New", monospace';
  ctx.fillText('▶  CLICK TO LAUNCH  ◀', VW / 2, 620);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#7fa8d0';
  ctx.font = '13px "Courier New", monospace';
  ctx.fillText('or press ENTER', VW / 2, 652);
  ctx.textAlign = 'left';
}

function drawEnd(r, state) {
  const { ctx } = r;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.78)';
  ctx.fillRect(0, 0, VW, VH);
  const s = state.summary;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = s.returnedHome ? '#7ee2a0' : '#ffd75e';
  ctx.font = 'bold 40px "Courier New", monospace';
  ctx.fillText(s.returnedHome ? 'SURVEY COMPLETE' : 'MISSION OVER', VW / 2, 170);
  ctx.fillStyle = '#bcd8ff';
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText(s.headline, VW / 2, 212);

  const rows = [
    ['Discoveries charted', s.finds + ' / ' + s.totalFinds],
    ['Survey credits', s.credits + ' CR'],
    ['Hull bonus', '+' + s.hull],
    ['Home-return bonus', s.returnedHome ? '+' + s.bonus + ' CR' : '— (did not return)'],
    ['Time to spare', formatClock(s.clockLeft)],
  ];
  ctx.font = '17px "Courier New", monospace';
  rows.forEach((row, i) => {
    const y = 280 + i * 34;
    ctx.fillStyle = '#dff0ff'; ctx.textAlign = 'right';
    ctx.fillText(row[0], VW / 2 - 20, y);
    ctx.fillStyle = '#ffd75e'; ctx.textAlign = 'left';
    ctx.fillText(row[1], VW / 2 + 20, y);
  });
  ctx.strokeStyle = 'rgba(140, 190, 255, 0.4)';
  ctx.beginPath(); ctx.moveTo(VW / 2 - 260, 470); ctx.lineTo(VW / 2 + 260, 470); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FINAL SCORE  ' + s.score, VW / 2, 510);

  const best = state.log.entries.slice(0, 3);
  ctx.fillStyle = '#9fd0ff';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText('BEST FINDS', VW / 2, 560);
  ctx.fillStyle = '#dff0ff';
  ctx.font = '14px "Courier New", monospace';
  if (best.length === 0) ctx.fillText('No discoveries this run — the stars are still waiting.', VW / 2, 590);
  best.forEach((e, i) => {
    ctx.fillStyle = rarityColor(e.rarity);
    ctx.fillText('◆ ' + e.find + ' — ' + e.name + '  (+' + e.reward + ' CR)', VW / 2, 590 + i * 24);
  });

  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#2ee6a8';
  ctx.font = 'bold 22px "Courier New", monospace';
  ctx.fillText('PRESS  R  TO FLY AGAIN', VW / 2, 700);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawPaused(r) {
  const { ctx } = r;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
  ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px "Courier New", monospace';
  ctx.fillText('❚❚  PAUSED', VW / 2, VH / 2 - 10);
  ctx.fillStyle = '#bcd8ff';
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('Press P to resume', VW / 2, VH / 2 + 34);
  ctx.textAlign = 'left';
}

// Main entry: draw the whole frame for the given state.
export function renderFrame(r, state) {
  const { ctx } = r;
  r.world = state.world;
  r.cam = state.cam;
  drawBackground(r, state.cam, state.time);
  if (state.screen === 'title') {
    // Title shows the map behind it: draw a slice of the world.
    for (const p of state.world.planets) drawPlanet(r, p, state.cam);
    for (const s of state.world.sites) drawSite(r, s, state.cam, state.time);
    for (const st of state.world.stations) drawStation(r, st, state.cam, state.time);
    drawHome(r, state.cam, state.time);
    drawTitle(r, state);
    return;
  }
  for (const p of state.world.planets) drawPlanet(r, p, state.cam);
  for (const s of state.world.sites) drawSite(r, s, state.cam, state.time);
  for (const st of state.world.stations) drawStation(r, st, state.cam, state.time);
  drawHome(r, state.cam, state.time);
  drawAsteroids(r, state.cam, state.time);
  drawShip(r, state.ship, state.time);
  drawHUD(r, state);
  if (state.screen === 'end') drawEnd(r, state);
  if (state.paused) drawPaused(r);
}
