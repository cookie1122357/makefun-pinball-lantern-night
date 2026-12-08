// game.js — state machine, scoring, balls, combo, jackpot, and the demo autopilot.
// Physics and table own motion and lights; this file owns the rules of a game.
import { TABLE, STEP, MAX_BALLS, DRAIN_Y, PLUNGER, SCORE, SKILLSHOT_ZONE } from './config.js';
import { makeBall, makeFlipper, stepBall } from './physics.js';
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
    loseBall() {
      game.sfx.play('drain');
      game.combo = 1;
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
      resetTableLights(game.table);
      game.startServe();
    },
    step(dt) {
      game.time += dt;
      tickTable(game.table, dt);
      const ball = game.ball;
      if (!ball) return;
      // trail for the motion-blur look
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 14) ball.trail.shift();
      if (game.phase === 'serve') {
        // ball rests on the plunger spring
        ball.x = PLUNGER.x;
        ball.y = PLUNGER.y;
        if (game.plungerHeld) game.plungerCharge = Math.min(1, game.plungerCharge + dt * 1.4);
        return;
      }
      if (game.phase !== 'play') return;
      stepBall(ball, game.world, dt);
      checkSensors(game.table, game, ball);
      // a ball that drops back down the plunger lane rests on the spring again
      if (ball.x > 424 && ball.y > 770 && Math.abs(ball.vx) < 120 && Math.abs(ball.vy) < 120) {
        game.startServe();
        return;
      }
      // skillshot: first launch passing the top-centre rollover
      if (!game.skillshotDone && ball.y < 140 && ball.vy < 0
        && ball.x > SKILLSHOT_ZONE.x && ball.x < SKILLSHOT_ZONE.x + SKILLSHOT_ZONE.w) {
        game.skillshotDone = true;
        game.addScore(SCORE.skillshot, 240, 100);
        game.table.events.push({ x: 240, y: 90, text: `SKILLSHOT +${SCORE.skillshot}`, t: 0 });
      }
      if (ball.y > DRAIN_Y || ball.x > TABLE.W + 40 || ball.x < -40) {
        ball.dead = true;
        game.loseBall();
      }
    },
  };
  game.world = makeWorld(game.table, game);
  game.loadBest();
  return game;
}

// ---- demo autopilot: plays the table by itself (attract mode + screenshots) ----
export function makeDemo(game, kind) {
  const demo = {
    kind, // 'start' | 'play' | 'jackpot' | 'end'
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
        if (game.plungerCharge > 0.82) {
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
        if (demo.kind === 'end' && game.phase === 'over') {
          game.score = Math.max(game.score, 86400);
        }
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
