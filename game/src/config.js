// Harbour Cup — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const PITCH = { width: 1280, height: 720, margin: 46 };
export const GOAL = { halfWidth: 78, depth: 26 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const TEAM_SIZE = 5;

export const PLAYER = {
  radius: 15,
  walkSpeed: 265,
  sprintSpeed: 345,
  accel: 2400,
  tackleRadius: 26,
};

export const BALL = {
  radius: 9,
  friction: 0.92,
  maxSpeed: 980,
  dribbleSpeed: 300,
  shootSpeed: 760,
  passSpeed: 520,
};

export const TEAMS = {
  home: { name: 'Harbour Blues', short: 'HAR', colour: '#2f7fe0', dark: '#1d5cb0', trim: '#ffffff' },
  away: { name: 'Ember Reds', short: 'EMB', colour: '#e0402f', dark: '#a92a1e', trim: '#ffd23f' },
};

export const PALETTE = {
  grassA: '#3d9b4f',
  grassB: '#359047',
  line: 'rgba(255,255,255,0.85)',
  board: '#12233a',
  panel: 'rgba(10,24,40,0.88)',
  text: '#f4f7fa',
  muted: '#b9c6d4',
  gold: '#ffd23f',
  ball: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'harbour-cup.best';
