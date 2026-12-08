// physics.js — the ball, walls, bumpers and flippers. No scoring here, only motion.
import { BALL_R, GRAVITY, STEP, FLIPPERS } from './config.js';

export function makeBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: BALL_R, trail: [], ramp: null, rampT: 0, dead: false };
}

export function makeFlipper(cfg) {
  return {
    px: cfg.px, py: cfg.py, len: cfg.len,
    rest: cfg.rest, active: cfg.active, dir: cfg.dir,
    angle: cfg.rest, angVel: 0, pressed: false,
  };
}

// Closest point on segment ab to point p.
function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + t * dx, y: ay + t * dy };
}

// Push the ball out of a segment and reflect its velocity. Returns impact speed.
export function collideSegment(ball, ax, ay, bx, by, rest = 0.35, extraVx = 0, extraVy = 0) {
  const c = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  const dx = ball.x - c.x, dy = ball.y - c.y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= ball.r * ball.r || d2 === 0) return 0;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  ball.x = c.x + nx * ball.r;
  ball.y = c.y + ny * ball.r;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const impact = -vn;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
    ball.vx += extraVx;
    ball.vy += extraVy;
    return impact;
  }
  return 0;
}

// Push the ball out of a circle; returns impact speed (0 when no hit).
export function collideCircle(ball, cx, cy, r, rest = 0.9) {
  const dx = ball.x - cx, dy = ball.y - cy;
  const minD = ball.r + r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minD * minD || d2 === 0) return 0;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  ball.x = cx + nx * minD;
  ball.y = cy + ny * minD;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const impact = -vn;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
    return impact;
  }
  return 0;
}

export function flipperTip(f) {
  return { x: f.px + Math.cos(f.angle) * f.len, y: f.py + Math.sin(f.angle) * f.len };
}

// One flipper: swing toward its target angle, then act as a moving segment.
// Returns the impact speed when the ball is struck, else 0.
// Split in two on purpose: swingFlipper runs ONCE per game step (shared by all
// balls in multiball); collideFlipper runs once per ball.
export function swingFlipper(f, dt) {
  const target = f.pressed ? f.active : f.rest;
  const speed = 22; // rad/s snap
  const diff = target - f.angle;
  const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
  f.angle += step;
  f.angVel = dt > 0 ? step / dt : 0;
}

export function collideFlipper(f, ball) {
  const tip = flipperTip(f);
  // Surface velocity at the contact point comes from the angular swing.
  const surfVx = -Math.sin(f.angle) * f.angVel * f.len * 0.5;
  const surfVy = Math.cos(f.angle) * f.angVel * f.len * 0.5;
  return collideSegment(ball, f.px, f.py, tip.x, tip.y, 0.25, surfVx * 0.9, surfVy * 0.9);
}

export function stepFlipper(f, dt, ball) {
  swingFlipper(f, dt);
  return collideFlipper(f, ball);
}

// Advance one fixed step. `world` supplies walls, bumpers, slings, targets and
// callbacks; this file only moves the ball and reports what it touched.
export function stepBall(ball, world, dt = STEP) {
  if (ball.dead) return;
  if (ball.ramp) {
    stepRamp(ball, dt);
    return;
  }
  ball.vy += GRAVITY * dt;
  // mild air drag so the ball never accelerates forever
  ball.vx *= 0.9995;
  ball.vy *= 0.9998;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  for (const w of world.walls) collideSegment(ball, w.x1, w.y1, w.x2, w.y2, 0.35);
  for (const b of world.bumpers) {
    const hit = collideCircle(ball, b.x, b.y, b.r, 0.9);
    if (hit > 0) {
      // Pop bumpers kick the ball sideways off their own vertical axis, so
      // a ball can never rattle in place between two stacked bumpers.
      ball.vx += ball.x >= b.x ? 70 : -70;
      world.onBumper?.(b, hit);
    }
  }
  for (const s of world.slings) {
    const hit = collideSegment(ball, s.x1, s.y1, s.x2, s.y2, 0.4);
    if (hit > 60) world.onSling?.(s, hit);
  }
  for (const t of world.targets) {
    if (t.down) continue;
    const hit = collideCircle(ball, t.x, t.y, t.r, 0.7);
    if (hit > 0) world.onTarget?.(t, hit);
  }
  // Spinner vane: a rotating segment. The ball spins it up; the vane's own
  // surface speed is handed back to the ball so a fast spinner can fling it.
  for (const sp of world.spinners || []) {
    const hx = Math.cos(sp.angle) * sp.len / 2;
    const hy = Math.sin(sp.angle) * sp.len / 2;
    const c = closestOnSegment(ball.x, ball.y, sp.x - hx, sp.y - hy, sp.x + hx, sp.y + hy);
    const rx = c.x - sp.x, ry = c.y - sp.y;
    const svx = -sp.angVel * ry, svy = sp.angVel * rx;
    const hit = collideSegment(ball, sp.x - hx, sp.y - hy, sp.x + hx, sp.y + hy, 0.6, svx * 0.8, svy * 0.8);
    if (hit > 0) world.onSpinner?.(sp, hit, rx, ry, ball);
  }
  const lf = collideFlipper(world.flipperL, ball);
  const rf = collideFlipper(world.flipperR, ball);
  if (lf > 0 || rf > 0) world.onFlipperHit?.(Math.max(lf, rf));
}

// A ball on a ramp follows the ramp's arc kinematically, then exits with speed.
function stepRamp(ball, dt) {
  const ramp = ball.ramp;
  ball.rampT += dt / ramp.duration;
  const pts = ramp.path;
  const t = Math.min(1, ball.rampT);
  const segF = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(segF));
  const f = segF - i;
  const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
  ball.x = x1 + (x2 - x1) * f;
  ball.y = y1 + (y2 - y1) * f;
  ball.vx = (x2 - x1) * 4;
  ball.vy = (y2 - y1) * 4;
  if (ball.rampT >= 1) {
    ball.ramp = null;
    ball.vx = ramp.exit.vx;
    ball.vy = ramp.exit.vy;
  }
}

export function startRamp(ball, ramp) {
  ball.ramp = ramp;
  ball.rampT = 0;
  ball.vx = 0;
  ball.vy = 0;
}
