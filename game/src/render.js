// render.js — draws the whole table on one canvas: cabinet, lanes, lights, ball.
// Art is drawn in code (gradients, lanterns, neon) — no image assets.
import { TABLE, FLIPPERS, LETTERS, PLUNGER } from './config.js';
import { flipperTip } from './physics.js';

const PAL = {
  bg: '#0d0a1f', felt: '#171233', felt2: '#1e1845',
  rail: '#3a2f6e', neonPink: '#ff5d8f', neonCyan: '#37e0ff',
  gold: '#ffd23f', cream: '#fff3d6', red: '#ff4757', dim: '#5b548a',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawTable(ctx, game, table, ball, time) {
  const W = TABLE.W, H = TABLE.H;
  // cabinet background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#241b4d');
  bg.addColorStop(0.5, PAL.bg);
  bg.addColorStop(1, '#080614');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // playfield
  ctx.save();
  roundRect(ctx, 18, 30, W - 36, H - 48, 26);
  const felt = ctx.createLinearGradient(0, 30, 0, H);
  felt.addColorStop(0, '#241c55');
  felt.addColorStop(0.55, PAL.felt);
  felt.addColorStop(1, '#120e2c');
  ctx.fillStyle = felt;
  ctx.fill();
  ctx.strokeStyle = PAL.rail;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();

  drawLanterns(ctx, time);
  drawRamps(ctx, game, table, time);
  drawRollovers(ctx, table, time);
  drawBumpers(ctx, table);
  drawSpinner(ctx, table, time);
  drawTargets(ctx, table);
  drawSlings(ctx, table);
  drawWalls(ctx, table);
  drawLetters(ctx, table, time);
  drawPlunger(ctx, game, time);
  drawFlashes(ctx, table);
  const balls = [ball, ...(game.extraBalls || [])].filter((b) => b && !b.dead);
  for (const b of balls) drawBall(ctx, b, time);
  drawPopups(ctx, table);
  drawFlippers(ctx, game, time);
  ctx.restore();

  drawHUD(ctx, game, table, time);
  drawOverlays(ctx, game, time);
}

function drawLanterns(ctx, time) {
  // paper lanterns strung across the top, swaying gently
  const sway = Math.sin(time * 0.7) * 3;
  const spots = [[70, 60, 16, '#ff5d8f'], [150, 48, 12, '#ffd23f'], [240, 44, 18, '#ff8c42'], [330, 48, 12, '#37e0ff'], [410, 60, 16, '#ff5d8f']];
  ctx.strokeStyle = 'rgba(255,210,63,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(30, 46);
  ctx.quadraticCurveTo(240, 66 + sway, 450, 46);
  ctx.stroke();
  for (const [x, y, r, c] of spots) {
    const yy = y + Math.sin(time * 0.7 + x) * 2;
    ctx.fillStyle = c;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.ellipse(x + sway * 0.4, yy + 14, r, r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(x + sway * 0.4 - r * 0.3, yy + 14 - r * 0.4, r * 0.35, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, x + sway * 0.4, yy + 14, r * 2.6, c, 0.25);
  }
}

function drawRamps(ctx, game, table, time) {
  // Layered 3D rails: a dropped shadow band, a dark track bed, twin side rails
  // and a bright top edge, so the arc reads as a raised track, not a flat line.
  const pulse = 0.5 + Math.sin(time * 2.2) * 0.18;
  const rampOn = new Set();
  const balls = [game.ball, ...(game.extraBalls || [])].filter(Boolean);
  for (const b of balls) if (b.ramp) rampOn.add(b.ramp.side);
  const defs = [
    { side: 'left', path: [[76, 200], [110, 130], [170, 88], [240, 72], [310, 88], [370, 130], [398, 200]], color: PAL.neonCyan, gate: [77, 223] },
    { side: 'right', path: [[404, 200], [380, 140], [320, 100], [240, 88], [170, 105], [120, 150], [96, 210]], color: PAL.neonPink, gate: [403, 223] },
  ];
  for (const { side, path, color, gate } of defs) {
    const active = rampOn.has(side);
    const trace = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(path[0][0] + dx, path[0][1] + dy);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0] + dx, path[i][1] + dy);
    };
    // support posts under the track
    ctx.strokeStyle = 'rgba(143,134,201,0.5)';
    ctx.lineWidth = 3;
    for (let i = 1; i < path.length - 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(path[i][0], path[i][1] + 5);
      ctx.lineTo(path[i][0], path[i][1] + 18);
      ctx.stroke();
    }
    // dropped shadow, then a lower deck step, then the track bed — the offset
    // layers stack so the arc reads as a raised two-level track.
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 14;
    trace(5, 7);
    ctx.stroke();
    ctx.strokeStyle = '#1a1440';
    ctx.lineWidth = 10;
    trace(11, 13);
    ctx.stroke();
    ctx.strokeStyle = '#241d4e';
    ctx.lineWidth = 13;
    trace(0, 0);
    ctx.stroke();
    // twin side rails
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35 + pulse * 0.2 + (active ? 0.25 : 0);
    ctx.lineWidth = 2;
    trace(-5, -2);
    ctx.stroke();
    trace(5, 2);
    ctx.stroke();
    // bright centre line + top edge highlight
    ctx.globalAlpha = 0.55 + pulse * 0.3 + (active ? 0.2 : 0);
    ctx.lineWidth = 5;
    trace(0, 0);
    ctx.stroke();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    trace(-2, -3);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // entry glow at the gate so the player can see where to shoot
    glow(ctx, gate[0], gate[1], 26, color, 0.3 + pulse * 0.15);
    // gate portal: a glowing arch + posts over the ramp mouth, so the
    // entrance reads as a doorway, not just a line on the felt.
    ctx.globalAlpha = 0.55 + pulse * 0.25;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gate[0], gate[1], 17, Math.PI, 2 * Math.PI);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gate[0] - 17, gate[1]);
    ctx.lineTo(gate[0] - 17, gate[1] + 10);
    ctx.moveTo(gate[0] + 17, gate[1]);
    ctx.lineTo(gate[0] + 17, gate[1] + 10);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RAMP', 240, 168);
  }
  // Ramp entry flash: an expanding ring at the gate just ridden, fading fast.
  const rf = table.rampFlash;
  if (rf && rf.side) {
    const g = rf.side === 'left' ? [77, 223] : [403, 223];
    const c = rf.side === 'left' ? PAL.neonCyan : PAL.neonPink;
    const k = rf.t / 0.7;
    ctx.globalAlpha = Math.max(0, 0.8 * (1 - k));
    ctx.strokeStyle = c;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(g[0], g[1], 18 + k * 55, 0, Math.PI * 2);
    ctx.stroke();
    glow(ctx, g[0], g[1], 40 + k * 30, c, 0.5 * (1 - k));
    ctx.globalAlpha = 1;
  }
  if (table.jackpotLit) {
    const blink = Math.sin(time * 9) > 0;
    ctx.fillStyle = blink ? PAL.gold : '#fff3d6';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ JACKPOT ★', 240, 345);
    glow(ctx, 240, 337, 90, PAL.gold, blink ? 0.35 : 0.15);
  }
}

function drawRollovers(ctx, table) {
  for (const r of table.rollovers) {
    const lit = r.lit;
    ctx.fillStyle = lit ? PAL.gold : 'rgba(91,84,138,0.5)';
    ctx.beginPath();
    ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    if (lit) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 26, PAL.gold, 0.5);
    ctx.fillStyle = lit ? '#241505' : '#cfc8f5';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.letter, r.x + r.w / 2, r.y + r.h / 2 + 1);
  }
  ctx.textBaseline = 'alphabetic';
}

function drawBumpers(ctx, table) {
  for (const b of table.bumpers) {
    glow(ctx, b.x, b.y, b.r + 22, PAL.neonPink, 0.25 + b.flash * 0.5);
    const g = ctx.createRadialGradient(b.x - 6, b.y - 8, 2, b.x, b.y, b.r);
    g.addColorStop(0, b.flash > 0.4 ? '#ffffff' : '#ffd7e4');
    g.addColorStop(0.6, '#ff5d8f');
    g.addColorStop(1, '#a3123d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd7e4';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(b.x - 7, b.y - 8, 5, 0, Math.PI * 2);
    ctx.fill();
    // Chain progress: a gold ring around every bumper already hit in its
    // group's chain — top chain and mid chain ring independently.
    const inChain = b.group === 'mid'
      ? table.midChain.includes(b.idx)
      : table.chain.includes(b.idx);
    if (inChain) {
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2);
      ctx.stroke();
      glow(ctx, b.x, b.y, b.r + 12, PAL.gold, 0.3);
    }
  }
}

function drawSpinner(ctx, table, time) {
  const sp = table.spinner;
  // gate ring + hub
  ctx.strokeStyle = 'rgba(143,134,201,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 28, 0, Math.PI * 2);
  ctx.stroke();
  if (sp.flash > 0.2) glow(ctx, sp.x, sp.y, 44, PAL.neonCyan, sp.flash * 0.5);
  // the vane itself, rotating with the spin
  const hx = Math.cos(sp.angle) * sp.len / 2;
  const hy = Math.sin(sp.angle) * sp.len / 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1c1640';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(sp.x - hx, sp.y - hy);
  ctx.lineTo(sp.x + hx, sp.y + hy);
  ctx.stroke();
  ctx.strokeStyle = sp.flash > 0.3 ? '#ffffff' : PAL.neonCyan;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sp.x - hx, sp.y - hy);
  ctx.lineTo(sp.x + hx, sp.y + hy);
  ctx.stroke();
  ctx.fillStyle = PAL.gold;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5b00';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#8f86c9';
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sp.spins > 0 ? `SPINNER ×${sp.spins}` : 'SPINNER', sp.x, sp.y + 42);
  void time;
}

function drawTargets(ctx, table) {
  for (const t of table.targets) {
    ctx.fillStyle = t.down ? 'rgba(91,84,138,0.6)' : (t.flash > 0.3 ? '#ffffff' : PAL.gold);
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5b00';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (!t.down) glow(ctx, t.x, t.y, t.r + 14, PAL.gold, 0.2 + t.flash * 0.4);
  }
  // one BANK label above each bank's top target
  ctx.fillStyle = '#cfc8f5';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  for (const bank of ['left', 'right']) {
    const top = table.targets.filter((t) => t.bank === bank)
      .sort((a, b) => a.y - b.y)[0];
    if (top) ctx.fillText('BANK', top.x, top.y - 22);
  }
}

function drawSlings(ctx, table) {
  for (const s of table.slings) {
    ctx.strokeStyle = s.flash > 0.3 ? '#ffffff' : PAL.neonCyan;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    glow(ctx, (s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, 22, PAL.neonCyan, 0.15 + s.flash * 0.4);
  }
}

function drawWalls(ctx, table) {
  ctx.strokeStyle = '#8f86c9';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const w of table.walls) {
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
  }
  ctx.stroke();
  // drain warning chevrons
  ctx.fillStyle = 'rgba(255,71,87,0.8)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▼ DRAIN ▼', 240, 838);
}

function drawLetters(ctx, table, time) {
  const cx = 240, cy = 420;
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  const litAll = table.letters.every((l) => l.lit);
  table.letters.forEach((slot, i) => {
    const l = slot.ch;
    const x = cx + (i - 3) * 30;
    const lit = slot.lit;
    const blink = litAll && Math.sin(time * 8) > 0;
    ctx.fillStyle = lit ? (blink ? '#ffffff' : PAL.gold) : 'rgba(91,84,138,0.7)';
    ctx.fillText(l, x, cy);
    if (lit) glow(ctx, x, cy - 7, 20, PAL.gold, 0.35);
  });
  ctx.fillStyle = '#8f86c9';
  ctx.font = '11px sans-serif';
  ctx.fillText('LIGHT ALL 7 LETTERS FOR JACKPOT', cx, cy + 22);
}

function drawPlunger(ctx, game, time) {
  const x = PLUNGER.x, top = 150, bottom = 812;
  ctx.fillStyle = 'rgba(20,14,44,0.9)';
  roundRect(ctx, x - 12, top, 24, bottom - top, 8);
  ctx.fill();
  ctx.strokeStyle = PAL.rail;
  ctx.lineWidth = 2;
  ctx.stroke();
  const charge = game.plungerCharge;
  const y = bottom - 26 - charge * 90;
  const g = ctx.createLinearGradient(x, y - 14, x, y + 14);
  g.addColorStop(0, '#ffd23f');
  g.addColorStop(1, '#ff5d3f');
  ctx.fillStyle = g;
  roundRect(ctx, x - 9, y - 14, 18, 28, 6);
  ctx.fill();
  if (charge > 0.05) glow(ctx, x, y, 26 + charge * 20, PAL.gold, 0.3 + charge * 0.4);
  ctx.fillStyle = '#8f86c9';
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('HOLD SPACE', x + 20, bottom + 14);
  void time;
}

function drawFlashes(ctx, table) {
  for (const f of table.flashes) {
    glow(ctx, f.x, f.y, f.r, f.color, Math.max(0, 0.6 - f.t));
  }
}

function drawBall(ctx, ball, time) {
  if (!ball || ball.dead) return;
  // a ball riding a ramp sits on a raised track: drop its shadow below it
  if (ball.ramp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 5, ball.y + 9, ball.r, ball.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // on-track feedback: a bright halo + a white speed streak behind the ball
    glow(ctx, ball.x, ball.y, ball.r + 24, '#ffffff', 0.35);
    const prev = ball.trail[ball.trail.length - 2];
    if (prev) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(ball.x, ball.y);
      ctx.stroke();
    }
  }
  // motion trail — the last positions, fading
  const n = ball.trail.length;
  for (let i = 0; i < n; i++) {
    const p = ball.trail[i];
    const a = (i / n) * 0.35;
    ctx.fillStyle = `rgba(255,210,63,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ball.r * (0.4 + 0.6 * (i / n)), 0, Math.PI * 2);
    ctx.fill();
  }
  glow(ctx, ball.x, ball.y, ball.r + 14, '#ffd23f', 0.4);
  const g = ctx.createRadialGradient(ball.x - 3, ball.y - 4, 1, ball.x, ball.y, ball.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#ffe98a');
  g.addColorStop(1, '#e8960c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,0,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  void time;
}

function drawPopups(ctx, table) {
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const e of table.events) {
    const a = e.t < 0.8 ? 1 : Math.max(0, 1 - (e.t - 0.8) / 0.3);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(e.text, e.x, e.y - e.t * 34);
  }
  ctx.globalAlpha = 1;
}

function drawFlippers(ctx, game, time) {
  for (const f of [game.flipperL, game.flipperR]) {
    const tip = flipperTip(f);
    const moving = Math.abs(f.angVel) > 2;
    ctx.lineCap = 'round';
    // motion glow while swinging, then the bright core on top
    if (moving) {
      ctx.strokeStyle = 'rgba(255,210,63,0.35)';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(f.px, f.py);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
    }
    ctx.strokeStyle = moving ? '#ffffff' : '#ffd23f';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(f.px, f.py);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.arc(f.px, f.py, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a3c00';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  void time;
}

function drawHUD(ctx, game, table, time) {
  const W = TABLE.W;
  ctx.fillStyle = 'rgba(8,6,20,0.85)';
  roundRect(ctx, 8, 4, W - 16, 26, 8);
  ctx.fill();
  ctx.fillStyle = PAL.cream;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE ${game.score.toLocaleString('en-US')}`, 16, 22);
  ctx.textAlign = 'center';
  if (table.jackpotLit) {
    ctx.fillStyle = Math.sin(time * 8) > 0 ? PAL.gold : '#fff3d6';
    ctx.fillText(`★ JACKPOT ${Math.ceil(table.jackpotTimer)}s ★`, W / 2, 22);
  } else if (game.extraBalls.length > 0) {
    ctx.fillStyle = PAL.gold;
    ctx.fillText(`MULTIBALL ×${1 + game.extraBalls.length}`, W / 2, 22);
  } else {
    ctx.fillStyle = game.combo > 1 ? PAL.gold : '#8f86c9';
    ctx.fillText(game.combo > 1 ? `COMBO ×${game.combo}` : 'LANTERN NIGHT', W / 2, 22);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = PAL.cream;
  ctx.fillText(`BALL ${game.ballsLeft}  BEST ${game.best.toLocaleString('en-US')}`, W - 16, 22);
  // Live ball speed, so the weight of a shot is visible, not just felt.
  const live = [game.ball, ...(game.extraBalls || [])].filter((b) => b && !b.dead);
  if (game.phase === 'play' && live.length > 0) {
    const spd = Math.max(...live.map((b) => Math.hypot(b.vx, b.vy)));
    ctx.fillStyle = 'rgba(207,200,245,0.85)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`BALL SPEED ${Math.round(spd)} px/s`, W / 2, 824);
  }
}

function drawOverlays(ctx, game, time) {
  const W = TABLE.W, H = TABLE.H;
  ctx.textAlign = 'center';
  if (game.phase === 'title') {
    ctx.fillStyle = 'rgba(8,6,20,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PAL.gold;
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('LANTERN', W / 2, 300);
    ctx.fillText('NIGHT', W / 2, 350);
    ctx.fillStyle = PAL.neonPink;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('— PINBALL —', W / 2, 384);
    ctx.fillStyle = PAL.cream;
    ctx.font = '16px sans-serif';
    ctx.fillText('Light all 7 letters. Ride the ramps.', W / 2, 430);
    ctx.fillText('Hit the jackpot. Keep the ball alive.', W / 2, 456);
    const blink = Math.sin(time * 4) > -0.2;
    ctx.fillStyle = blink ? '#ffffff' : '#8f86c9';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('SPACE to launch', W / 2, 512);
    ctx.fillText('Z / ← left flipper  •  / / → right flipper', W / 2, 540);
    ctx.fillStyle = '#8f86c9';
    ctx.font = '13px sans-serif';
    ctx.fillText('or click the flippers with your mouse', W / 2, 566);
  } else if (game.phase === 'over') {
    ctx.fillStyle = 'rgba(8,6,20,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PAL.gold;
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('GAME OVER', W / 2, 330);
    ctx.fillStyle = PAL.cream;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`SCORE ${game.score.toLocaleString('en-US')}`, W / 2, 390);
    ctx.font = '16px sans-serif';
    ctx.fillText(game.score >= game.best && game.score > 0 ? '★ NEW BEST ★' : `BEST ${game.best.toLocaleString('en-US')}`, W / 2, 424);
    ctx.fillStyle = '#8f86c9';
    ctx.fillText('Press R to play again', W / 2, 470);
  } else if (game.phase === 'serve') {
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('HOLD SPACE — RELEASE TO LAUNCH', W / 2, 640);
  }
}
