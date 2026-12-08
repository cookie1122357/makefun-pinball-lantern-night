// table.js — the table's live state: lights, letters, targets, ramps, combo.
// Physics moves the ball; this file decides what a touch means.
import { BUMPERS, BUMPERS_MID, ROLLOVERS, TARGETS, TARGETS_RIGHT, SPINNER, SLINGS, WALLS, RAMPS, SCORE, LETTERS } from './config.js';
import { startRamp } from './physics.js';

export function makeTable() {
  return {
    walls: WALLS,
    bumpers: [
      ...BUMPERS.map((b, i) => ({ ...b, idx: i, group: 'top', flash: 0 })),
      ...BUMPERS_MID.map((b, i) => ({ ...b, idx: BUMPERS.length + i, group: 'mid', flash: 0 })),
    ],
    slings: SLINGS.map((s) => ({ ...s, flash: 0 })),
    targets: [...TARGETS, ...TARGETS_RIGHT].map((t) => ({ ...t, down: false, flash: 0 })),
    spinner: { ...SPINNER, angle: 0.6, angVel: 0, acc: 0, spins: 0, flash: 0 },
    chain: [], // top bumper indices hit since the last chain bonus
    midChain: [], // mid bumper indices hit since the last mid-chain bonus
    rampFlash: { side: null, t: 0 }, // expanding ring at the ramp just entered
    rollovers: ROLLOVERS.map((r) => ({ ...r, lit: false, flash: 0 })),
    letters: LETTERS.map((ch) => ({ ch, lit: false })),
    combo: 1,
    comboTimer: 0,
    jackpotLit: false,
    jackpotTimer: 0,
    bankHits: { left: 0, right: 0 },
    events: [], // {kind, x, y, text, t} floating score popups
    flashes: [], // transient light bursts {x, y, r, t, color}
  };
}

export function resetTableLights(table) {
  for (const r of table.rollovers) r.lit = false;
  for (const t of table.targets) t.down = false;
  for (const l of table.letters) l.lit = false;
  table.chain = [];
  table.midChain = [];
  table.rampFlash = { side: null, t: 0 };
  table.combo = 1;
  table.jackpotLit = false;
  table.jackpotTimer = 0;
  table.bankHits = { left: 0, right: 0 };
}

function popup(table, x, y, text) {
  table.events.push({ x, y, text, t: 0 });
  if (table.events.length > 12) table.events.shift();
}

function burst(table, x, y, color) {
  table.flashes.push({ x, y, r: 6, t: 0, color });
}

// Build the world object physics needs, wired to scoring callbacks.
// `game` carries score/balls and the addScore hook.
export function makeWorld(table, game) {
  return {
    walls: table.walls,
    bumpers: table.bumpers,
    slings: table.slings,
    targets: table.targets,
    spinners: [table.spinner],
    flipperL: game.flipperL,
    flipperR: game.flipperR,
    onBumper(b, impact) {
      b.flash = 1;
      burst(table, b.x, b.y, '#ff5d8f');
      game.addScore(SCORE.bumper, b.x, b.y);
      game.bumpCombo();
      game.sfx.play('bumper', Math.min(1, impact / 900));
      if (b.group === 'mid') {
        // Mid lantern chain: all three mid bumpers pays its own bonus,
        // independent of the top chain.
        if (!table.midChain.includes(b.idx)) table.midChain.push(b.idx);
        if (table.midChain.length >= 3) {
          table.midChain = [];
          game.addScore(SCORE.midChain, 240, 336);
          popup(table, 240, 336, `MID CHAIN +${SCORE.midChain}`);
          burst(table, 240, 340, '#ffd23f');
          game.sfx.play('bank');
        }
        return;
      }
      // Lantern chain: hit all three top bumpers and the chain pays out.
      if (!table.chain.includes(b.idx)) table.chain.push(b.idx);
      if (table.chain.length >= table.bumpers.filter((bb) => bb.group === 'top').length) {
        table.chain = [];
        game.addScore(SCORE.chain, 240, 250);
        popup(table, 240, 250, `LANTERN CHAIN +${SCORE.chain}`);
        burst(table, 240, 250, '#ffd23f');
        game.sfx.play('bank');
      }
    },
    onSling(s) {
      s.flash = 1;
      game.addScore(SCORE.sling, (s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2);
      game.sfx.play('sling');
    },
    onTarget(t) {
      t.down = true;
      t.flash = 1;
      table.bankHits[t.bank]++;
      burst(table, t.x, t.y, '#ffd23f');
      game.addScore(SCORE.target, t.x, t.y);
      game.bumpCombo();
      game.sfx.play('target');
      // light the next unlit letter
      const next = table.letters.find((l) => !l.lit);
      if (next) next.lit = true;
      const bankTargets = table.targets.filter((tt) => tt.bank === t.bank);
      if (table.bankHits[t.bank] >= bankTargets.length) {
        table.bankHits[t.bank] = 0;
        for (const tt of bankTargets) tt.down = false;
        game.addScore(SCORE.targetBank, t.x, t.y - 30);
        popup(table, t.x, t.y - 40, `BANK +${SCORE.targetBank}`);
        game.sfx.play('bank');
      }
      if (table.letters.every((l) => l.lit) && !table.jackpotLit) {
        table.jackpotLit = true;
        table.jackpotTimer = 30;
        popup(table, 240, 380, 'JACKPOT LIT!');
        game.sfx.play('jackpot-lit');
      }
    },
    onSpinner(sp, impact, rx, ry, ball) {
      sp.flash = 1;
      // Torque from the hit: the sign comes from which side of the vane the
      // ball strikes (cross product of the hit offset and the ball velocity).
      const cross = rx * ball.vy - ry * ball.vx;
      sp.angVel += Math.sign(cross || 1) * Math.min(impact, 600) * 0.02;
      sp.angVel = Math.max(-25, Math.min(25, sp.angVel));
      game.sfx.play('spinner');
    },
    onFlipperHit() {
      game.sfx.play('flipper');
    },
  };
}

// Sensors checked once per step: rollovers, ramp gates, drain handled by game.js.
export function checkSensors(table, game, ball) {
  // Rollover lanes
  for (const r of table.rollovers) {
    if (r.lit) continue;
    if (ball.x > r.x && ball.x < r.x + r.w && ball.y > r.y && ball.y < r.y + r.h) {
      r.lit = true;
      r.flash = 1;
      game.addScore(SCORE.rollover, r.x + r.w / 2, r.y);
      game.bumpCombo();
      const slot = table.letters.find((l) => l.ch === r.letter && !l.lit);
      if (slot) slot.lit = true;
      game.sfx.play('rollover');
      popup(table, r.x + r.w / 2, r.y + 30, `+${SCORE.rollover}`);
      if (table.letters.every((l) => l.lit) && !table.jackpotLit) {
        table.jackpotLit = true;
        table.jackpotTimer = 30;
        popup(table, 240, 380, 'JACKPOT LIT!');
        game.sfx.play('jackpot-lit');
      }
    }
  }
  // Ramp gates: only when the ball is moving fast upward into the gate.
  if (!ball.ramp) {
    const lg = RAMPS.left.gate;
    if (ball.x > lg.x && ball.x < lg.x + lg.w && ball.y > lg.y && ball.y < lg.y + lg.h
      && ball.vy < -420 && ball.vx < 120) {
      enterRamp(table, game, ball, 'left');
    }
    const rg = RAMPS.right.gate;
    if (ball.x > rg.x && ball.x < rg.x + rg.w && ball.y > rg.y && ball.y < rg.y + rg.h
      && ball.vy < -420 && ball.vx > -120) {
      enterRamp(table, game, ball, 'right');
    }
  }
}

function enterRamp(table, game, ball, side) {
  const ramp = {
    path: RAMPS[side].path,
    exit: RAMPS[side].exit,
    duration: 0.85,
    side,
  };
  startRamp(ball, ramp);
  table.rampFlash = { side, t: 0 };
  const jackpot = table.jackpotLit;
  const pts = jackpot ? SCORE.jackpot : SCORE.ramp;
  game.addScore(pts, 240, 160);
  popup(table, 240, 150, jackpot ? `JACKPOT +${pts}` : `RAMP +${pts}`);
  burst(table, 240, 120, jackpot ? '#ffd23f' : '#37e0ff');
  if (jackpot) {
    table.jackpotLit = false;
    table.jackpotTimer = 0;
    for (const l of table.letters) l.lit = false;
    game.sfx.play('jackpot');
    game.startMultiball();
  } else {
    game.sfx.play('ramp');
  }
  game.bumpCombo();
}

// Per-frame decay of flashes, popups and timers. Runs once per game step.
export function tickTable(table, dt, game) {
  for (const b of table.bumpers) b.flash = Math.max(0, b.flash - dt * 4);
  // Ramp entry flash: expanding ring at the gate, gone after 0.7s.
  if (table.rampFlash.side) {
    table.rampFlash.t += dt;
    if (table.rampFlash.t > 0.7) table.rampFlash.side = null;
  }
  for (const s of table.slings) s.flash = Math.max(0, s.flash - dt * 4);
  for (const t of table.targets) t.flash = Math.max(0, t.flash - dt * 4);
  for (const r of table.rollovers) r.flash = Math.max(0, r.flash - dt * 3);
  // Spinner: free spin with friction; each half-turn of accumulated spin pays.
  const sp = table.spinner;
  sp.flash = Math.max(0, sp.flash - dt * 4);
  sp.angle += sp.angVel * dt;
  sp.angVel *= Math.max(0, 1 - 0.9 * dt);
  if (Math.abs(sp.angVel) < 0.05) sp.angVel = 0;
  sp.acc += Math.abs(sp.angVel) * dt;
  if (sp.acc >= Math.PI && game) {
    sp.acc -= Math.PI;
    sp.spins++;
    game.addScore(SCORE.spin, sp.x, sp.y - 30);
    popup(table, sp.x, sp.y - 34, `SPIN +${SCORE.spin}`);
  }
  for (const e of table.events) e.t += dt;
  table.events = table.events.filter((e) => e.t < 1.1);
  for (const f of table.flashes) { f.t += dt; f.r += dt * 90; }
  table.flashes = table.flashes.filter((f) => f.t < 0.5);
  if (table.jackpotTimer > 0) {
    table.jackpotTimer -= dt;
    if (table.jackpotTimer <= 0) table.jackpotLit = false;
  }
  if (table.comboTimer > 0) {
    table.comboTimer -= dt;
    if (table.comboTimer <= 0) table.combo = 1;
  }
}
