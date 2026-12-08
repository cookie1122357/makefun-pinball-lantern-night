// config.js — Lantern Night Pinball: table geometry, tuning and scoring.
// One job: every number the table, physics and HUD agree on lives here.
export const TABLE = { W: 480, H: 860 };
export const BALL_R = 9;
export const GRAVITY = 1500; // px/s^2, table units
export const STEP = 1 / 120; // fixed physics step
export const MAX_BALLS = 3;

// Scoring
export const SCORE = {
  bumper: 100,
  sling: 50,
  rollover: 250,
  target: 150,
  targetBank: 1000, // all three bank targets down
  ramp: 1000,
  orbit: 750,
  jackpot: 5000,
  skillshot: 2000,
  spin: 100, // each half-turn of the spinner
  chain: 1500, // all three bumpers hit in a row (lantern chain)
  midChain: 750, // all three mid-table bumpers hit (mid lantern chain)
  multiball: 1000, // jackpot pays out as multiball
};
export const LETTERS = ['L', 'A', 'N', 'T', 'E', 'R', 'N'];

// Wall segments {x1,y1,x2,y2} — outer shell, lanes and guides. y grows downward.
// Playfield x: 24..456. Right plunger lane x: 420..456.
export const WALLS = [
  // top arc (approximated by short chords)
  { x1: 60, y1: 150, x2: 90, y2: 92 }, { x1: 90, y1: 92, x2: 140, y2: 58 },
  { x1: 140, y1: 58, x2: 210, y2: 42 }, { x1: 210, y1: 42, x2: 290, y2: 42 },
  { x1: 290, y1: 42, x2: 360, y2: 58 }, { x1: 360, y1: 58, x2: 408, y2: 92 },
  { x1: 408, y1: 92, x2: 440, y2: 110 }, { x1: 440, y1: 110, x2: 452, y2: 150 },
  // left outer wall down to outlane
  { x1: 60, y1: 150, x2: 40, y2: 300 }, { x1: 40, y1: 300, x2: 30, y2: 520 },
  { x1: 30, y1: 520, x2: 30, y2: 640 },
  // left outlane divider + inlane guide
  { x1: 30, y1: 640, x2: 96, y2: 700 }, // outlane outer lip
  { x1: 96, y1: 640, x2: 96, y2: 700 }, // outlane divider
  { x1: 96, y1: 700, x2: 150, y2: 742 }, // inlane guide to left flipper
  // plunger lane outer wall: dead vertical so the launch never grazes it
  { x1: 452, y1: 150, x2: 452, y2: 700 },
  // right outlane: between the plunger divider (x=420) and its own divider
  { x1: 420, y1: 640, x2: 384, y2: 700 }, // right outlane outer lip
  { x1: 384, y1: 640, x2: 384, y2: 700 }, // right outlane divider
  { x1: 384, y1: 700, x2: 330, y2: 742 }, // inlane guide to right flipper
  // plunger lane divider (ball launches up the right lane)
  { x1: 420, y1: 150, x2: 420, y2: 660 },
  // plunger lane floor (a weak launch drops back onto the spring)
  { x1: 420, y1: 815, x2: 456, y2: 815 },
  // mid guides: bumper triangle returns
  { x1: 96, y1: 330, x2: 150, y2: 380 }, { x1: 384, y1: 330, x2: 330, y2: 380 },
  // target bank backstops (both banks)
  { x1: 120, y1: 470, x2: 120, y2: 540 },
  { x1: 360, y1: 470, x2: 360, y2: 540 },
];

// Pop bumpers: {x, y, r}
export const BUMPERS = [
  { x: 190, y: 210, r: 24 },
  { x: 290, y: 210, r: 24 },
  { x: 240, y: 300, r: 24 },
];

// Mid-table bumper trio ("mid lanterns"): the second aim point the table
// was missing — a level row across the middle, between the top bumpers and
// the letter row, so the middle of the table always has something to shoot at.
// Geometry: 28px clear of the top bumper above (the ball fits through, so
// it can never wedge between the rows), 30px gaps between the trio, bottom
// edge 392 vs the letter row at 420.
export const BUMPERS_MID = [
  { x: 170, y: 372, r: 20 },
  { x: 240, y: 372, r: 20 },
  { x: 310, y: 372, r: 20 },
];

// Slingshots: triangular kickers above the flippers {cx, cy, angle}
// Represented as a short segment the ball bounces off with a kick.
export const SLINGS = [
  { x1: 108, y1: 660, x2: 168, y2: 700 }, // left
  { x1: 372, y1: 660, x2: 312, y2: 700 }, // right
];

// Rollover lanes across the top: sensor rects {x, y, w, h, letter}
export const ROLLOVERS = [
  { x: 130, y: 96, w: 34, h: 26, letter: 'L' },
  { x: 178, y: 78, w: 34, h: 26, letter: 'A' },
  { x: 226, y: 72, w: 34, h: 26, letter: 'N' },
  { x: 274, y: 78, w: 34, h: 26, letter: 'T' },
  { x: 322, y: 96, w: 34, h: 26, letter: 'E' },
];

// Standup target bank (left-mid): circles {x, y, r, bank}
export const TARGETS = [
  { x: 148, y: 500, r: 13, bank: 'left' },
  { x: 148, y: 540, r: 13, bank: 'left' },
  { x: 148, y: 580, r: 13, bank: 'left' },
];

// Mirror bank (right-mid): same three targets, its own bank bonus.
export const TARGETS_RIGHT = [
  { x: 332, y: 500, r: 13, bank: 'right' },
  { x: 332, y: 540, r: 13, bank: 'right' },
  { x: 332, y: 580, r: 13, bank: 'right' },
];

// Spinner gate in the middle of the table: a free-spinning vane the ball
// whips around. {x, y} hub, len = vane tip-to-tip length.
export const SPINNER = { x: 240, y: 480, len: 38 };

// Ramp gates: crossing the gate fast enough sends the ball around the ramp arc.
// left ramp: enter at top-left moving up; right ramp: enter at top-right.
export const RAMPS = {
  left: {
    gate: { x: 62, y: 210, w: 30, h: 26 },
    // arc path the ball follows while on the ramp (points along the top)
    path: [
      [76, 200], [110, 130], [170, 88], [240, 72], [310, 88], [370, 130], [398, 200],
    ],
    exit: { x: 398, y: 210, vx: 260, vy: 320 },
  },
  right: {
    gate: { x: 388, y: 210, w: 30, h: 26 },
    path: [
      [404, 200], [380, 140], [320, 100], [240, 88], [170, 105], [120, 150], [96, 210],
    ],
    exit: { x: 96, y: 210, vx: -260, vy: 320 },
  },
};

// Flippers: pivots and swing. Left rest +0.55 rad (tip down-right), active -0.45.
export const FLIPPERS = {
  left: { px: 158, py: 760, len: 66, rest: 0.55, active: -0.5, dir: 1 },
  right: { px: 322, py: 760, len: 66, rest: Math.PI - 0.55, active: Math.PI + 0.5, dir: -1 },
};

export const DRAIN_Y = 852; // ball centre past this = drained
export const PLUNGER = { x: 438, y: 800, topY: 120, power: 1650 };
export const SKILLSHOT_ZONE = { x: 226, y: 72, w: 34, h: 26 }; // top-centre rollover on launch
