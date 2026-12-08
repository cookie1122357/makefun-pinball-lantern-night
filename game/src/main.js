// main.js — bootstrap, keyboard/mouse input, the fixed-step loop, and shot mode.
// Shot mode (?shot=start|play|jackpot|end) stages a deterministic scene for
// screenshots: the game itself plays (demo autopilot) and renders in a real browser.
import { TABLE, STEP } from './config.js';
import { makeGame, makeDemo } from './game.js';
import { drawTable } from './render.js';

const canvas = document.getElementById('table');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);

const game = makeGame();

// Deterministic-ish play for screenshots: fixed launch power from the seed.
if (shot) {
  game.demo = makeDemo(game, shot);
  // Pre-simulate: run the demo forward so the screenshot catches mid-action
  // (ball in flight, flippers swinging, lights lit) instead of the title frame.
  const preSeconds = shot === 'start' ? 0.5 : shot === 'jackpot' ? 6.5 : shot === 'end' ? 7.5 : 5.5;
  const steps = Math.floor(preSeconds / STEP);
  for (let i = 0; i < steps; i++) {
    game.demo.step(STEP);
    game.step(STEP);
  }
  // keep the demo running live after the pre-roll so flippers keep moving
  game.demo.t = 0;
} else {
  game.phase = 'title';
}

// ---- input: keyboard + mouse/touch on the flippers ----
function pressLeft(on) { game.flipperL.pressed = on; if (on) game.sfx.unlock(); }
function pressRight(on) { game.flipperR.pressed = on; if (on) game.sfx.unlock(); }

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  game.sfx.unlock();
  const k = e.key.toLowerCase();
  if (k === 'z' || k === 'arrowleft') pressLeft(true);
  if (k === '/' || k === 'arrowright') pressRight(true);
  if (k === ' ') {
    e.preventDefault();
    if (game.phase === 'title') game.newGame();
    else if (game.phase === 'serve') game.plungerHeld = true;
  }
  if (k === 'r' && game.phase === 'over') game.newGame();
  if (k === 'enter' && game.phase === 'title') game.newGame();
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'z' || k === 'arrowleft') pressLeft(false);
  if (k === '/' || k === 'arrowright') pressRight(false);
  if (k === ' ' && game.phase === 'serve' && game.plungerHeld) {
    game.plungerHeld = false;
    game.launch(1050 + game.plungerCharge * 750);
    game.plungerCharge = 0;
  }
});

function pointerSide(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * TABLE.W;
  return x < TABLE.W / 2 ? 'left' : 'right';
}
canvas.addEventListener('pointerdown', (e) => {
  game.sfx.unlock();
  if (game.phase === 'title') { game.newGame(); return; }
  if (game.phase === 'over') { game.newGame(); return; }
  if (game.phase === 'serve') { game.plungerHeld = true; return; }
  if (pointerSide(e) === 'left') pressLeft(true); else pressRight(true);
});
addEventListener('pointerup', (e) => {
  pressLeft(false);
  pressRight(false);
  if (game.phase === 'serve' && game.plungerHeld) {
    game.plungerHeld = false;
    game.launch(1050 + game.plungerCharge * 750);
    game.plungerCharge = 0;
  }
});

// ---- fixed-step loop ----
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    if (game.demo) game.demo.step(STEP);
    game.step(STEP);
    acc -= STEP;
  }
  drawTable(ctx, game, game.table, game.ball, game.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// expose a tiny hook for headless verification: window.__game
window.__game = game;
void seed;
