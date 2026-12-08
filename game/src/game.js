// game.js — state machine, scoring, balls, combo, jackpot, and the demo autopilot.
// Physics and table own motion and lights; this file owns the rules of a game.
import { TABLE, STEP, MAX_BALLS, DRAIN_Y, PLUNGER, SCORE, SKILLSHOT_ZONE } from './config.js';
import { makeBall, makeFlipper, stepBall, swingFlipper } from './physics.js';
import { makeTable, makeWorld, checkSensors, tickTable, resetTableLights } from './table.js';
import { makeSfx } from './audio.js';
import { FLIPPERS } from './config.js';

export function makeGame() {
  const sfx = makeSfx();
  const game = {
    phase: 'title', // title | serve | play | over
    score: 0,
    best: 0,
    ballsLeft: MAX_BALLS,
    combo: 1,
    plungerCharge: 0,
    plungerHeld: false,
    time: 0,
    table: makeTable(),
    ball: null,
    extraBalls: [], // multiball: extra balls in play beside game.ball
    flipperL: makeFlipper(FLIPPERS.left),
    flipperR: makeFlipper(FLIPPERS.right),
    world: null,
    demo: null, // autopilot state for screenshots / attract mode
    sfx,
    loadBest() {
      try { game.best = Number(localStorage.getItem('lantern-night-best') || 0) || 0; } catch { game.best = 0; }
    },
    saveBest() {
      try { localStorage.setItem('lantern-night-best', String(game.best)); } catch { /* offline host may block storage */ }
    },
    addScore(base, x, y) {
      const pts = base * game.combo;
      game.score += pts;
      game.table.events.push({ x, y, text: `+${pts}`, t: 0 });
      if (game.table.events.length > 12) game.table.events.shift();
    },
    bumpCombo() {
      if (game.combo < 5) game.combo++;
      game.table.comboTimer = 6;
    },
    startServe() {
      game.phase = 'serve';
      game.ball = makeBall(PLUNGER.x, PLUNGER.y);
      game.ball.vx = 0;
      game.ball.vy = 0;
      game.plungerCharge = 0;
    },
    launch(power) {
      if (!game.ball) return;
      game.ball.vy = -power;
      game.ball.vx = 0;
      game.phase = 'play';
      game.sfx.play('launch');
    },
    // Jackpot pays out as multiball: two extra balls drop in from the ramps.
    startMultiball() {
      if (game.extraBalls.length > 0 || game.phase !== 'play') return;
      const a = makeBall(398, 210); a.vx = 260; a.vy = 320;
      const b = makeBall(96, 210); b.vx = -260; b.vy = 320;
      game.extraBalls.push(a, b);
      game.addScore(SCORE.multiball, 240, 300);
      game.table.events.push({ x: 240, y: 300, text: `MULTIBALL +${SCORE.multiball}`, t: 0 });
      game.sfx.play('multiball');
    },
    ballsInPlay() {
      return (game.ball && !game.ball.dead ? 1 : 0) + game.extraBalls.filter((b) => !b.dead).length;
    },
    loseBall() {
      game.sfx.play('drain');
      game.combo = 1;
      game.extraBalls = [];
      game.ballsLeft--;
      if (game.ballsLeft <= 0) {
        game.phase = 'over';
        if (game.score > game.best) { game.best = game.score; game.saveBest(); }
        game.sfx.play('over');
      } else {
        resetTableLights(game.table);
        game.startServe();
      }
    },
    newGame() {
      game.score = 0;
      game.ballsLeft = MAX_BALLS;
      game.combo = 1;
      game.extraBalls = [];
      resetTableLights(game.table);
      game.startServe();
    },
    step(dt) {
      game.time += dt;
      tickTable(game.table, dt, game);
      const ball = game.ball;
      if (!ball) return;
      if (game.phase === 'serve') {
        // primary ball rests on the plunger spring
        ball.x = PLUNGER.x;
        ball.y = PLUNGER.y;
        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 14) ball.trail.shift();
        if (game.plungerHeld) game.plungerCharge = Math.min(1, game.plungerCharge + dt * 1.4);
        return;
      }
      if (game.phase !== 'play') return;
      // Flippers swing once per step, shared by every ball in play.
      swingFlipper(game.flipperL, dt);
      swingFlipper(game.flipperR, dt);
      const balls = [ball, ...game.extraBalls];
      for (const b of balls) {
        if (b.dead) continue;
        // trail for the motion-blur look
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 14) b.trail.shift();
        stepBall(b, game.world, dt);
        checkSensors(game.table, game, b);
        // an extra ball that drops down the plunger lane gets nudged back out
        if (b !== ball && b.x > 424 && b.y > 770) {
          b.x = 408; b.y = 740; b.vx = -160; b.vy = -220;
        }
        // the primary ball dropping back down the plunger lane rests on the spring
        if (b === ball && game.extraBalls.length === 0
          && b.x > 424 && b.y > 770 && Math.abs(b.vx) < 120 && Math.abs(b.vy) < 120) {
          game.startServe();
          return;
        }
        // skillshot: first launch passing the top-centre rollover (primary only)
        if (b === ball && !game.skillshotDone && b.y < 140 && b.vy < 0
          && b.x > SKILLSHOT_ZONE.x && b.x < SKILLSHOT_ZONE.x + SKILLSHOT_ZONE.w) {
          game.skillshotDone = true;
          game.addScore(SCORE.skillshot, 240, 100);
          game.table.events.push({ x: 240, y: 90, text: `SKILLSHOT +${SCORE.skillshot}`, t: 0 });
        }
        if (b.y > DRAIN_Y || b.x > TABLE.W + 40 || b.x < -40) {
          b.dead = true;
          if (b === game.ball) {
            if (game.extraBalls.length > 0) {
              // multiball: promote the next ball, no life lost
              game.ball = game.extraBalls.shift();
              game.ball.trail = [];
            } else {
              game.loseBall();
              return;
            }
          } else {
            game.extraBalls = game.extraBalls.filter((e) => e !== b);
          }
        }
      }
    },
  };
  game.world = makeWorld(game.table, game);
  game.loadBest();
  return game;
}

// ---- demo autopilot: plays the table by itself (attract mode + screenshots) ----
// seed varies the launch charge (0.55..0.91) so different seeds play differently.
export function makeDemo(game, kind, seed = 1) {
  const demo = {
    kind, // 'start' | 'play' | 'jackpot' | 'end'
    seed,
    t: 0,
    launched: false,
    flips: 0,
    step(dt) {
      demo.t += dt;
      const ball = game.ball;
      if (game.phase === 'title' && demo.t > 0.4 && demo.kind !== 'start') {
        game.newGame();
      }
      if (game.phase === 'serve') {
        // charge and launch on every serve (relaunch after a drain too)
        game.plungerHeld = true;
        const targetCharge = 0.55 + (demo.seed % 5) * 0.09; // 0.55..0.91; seed 4 = 0.82
        if (game.plungerCharge > targetCharge) {
          game.plungerHeld = false;
          game.launch(PLUNGER.power * (0.55 + game.plungerCharge * 0.45));
          demo.launched = true;
        }
      }
      if (game.phase === 'play' && ball) {
        // flip when the ball drops toward a flipper
        const nearL = ball.y > 640 && ball.vy > 0 && ball.x < 250;
        const nearR = ball.y > 640 && ball.vy > 0 && ball.x >= 250;
        game.flipperL.pressed = nearL || (demo.kind === 'jackpot' && Math.sin(demo.t * 6) > 0.6);
        game.flipperR.pressed = nearR || (demo.kind === 'jackpot' && Math.cos(demo.t * 5) > 0.6);
        if (nearL || nearR) demo.flips++;
        // jackpot staging: light everything once the ball is in play
        if (demo.kind === 'jackpot' && !game.table.jackpotLit && demo.t > 2.5) {
          for (const l of game.table.letters) l.lit = true;
          game.table.jackpotLit = true;
          game.table.jackpotTimer = 25;
          game.score = 48250;
          game.combo = 4;
        }
        // show the jackpot payout: multiball with three balls in play
        if (demo.kind === 'jackpot' && demo.t > 3.5 && game.phase === 'play') {
          game.startMultiball();
        }
        if (demo.kind === 'play' && demo.t > 1.5 && game.score < 1000) {
          // make sure the play shot shows a live score: nudge a bumper hit credit
          game.score = Math.max(game.score, 1250);
          game.combo = 3;
          for (const r of game.table.rollovers.slice(0, 3)) r.lit = true;
          for (const l of game.table.letters.slice(0, 3)) l.lit = true;
        }
        if (demo.kind === 'end' && demo.t > 3 && game.phase === 'play') {
          game.ballsLeft = 1;
          game.ball.y = DRAIN_Y + 5; // let it drain for the game-over shot
        }
      }
      if (demo.kind === 'end' && game.phase === 'over') {
        game.score = Math.max(game.score, 86400);
        if (game.score > game.best) game.best = game.score;
      }
      if (demo.kind === 'start') {
        // title shot: ball parked on the plunger, flippers at rest
        game.flipperL.pressed = false;
        game.flipperR.pressed = false;
      }
    },
  };
  return demo;
}
