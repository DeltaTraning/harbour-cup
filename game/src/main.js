// Harbour Cup — the game loop. A fixed 60 Hz simulation, a canvas renderer,
// and three screens: title, play, full time. The match is 2 minutes, 5v5,
// and you control the ringed Harbour Blue nearest the ball.
import { PITCH, STEP } from './config.js';
import { makeRandom } from './random.js';
import { createInput } from './input.js';
import { EVENT_FULL_TIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_KICK, createWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, drawGame } from './render.js';
import { applyShot, autopilot } from './shots.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');

const random = makeRandom(seed);
const world = createWorld(random);
const input = createInput(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;
let paused = false;
let time = 0;
let accumulator = 0;
let last = performance.now();
let best = 0;
let wasPause = false;
let wasRestart = false;
try {
  best = Number(localStorage.getItem('harbour-cup.best') ?? 0) || 0;
} catch {
  best = 0;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  input.setView(canvas.width, canvas.height, PITCH.width, PITCH.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scale = Math.min(window.innerWidth / PITCH.width, window.innerHeight / PITCH.height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (window.innerWidth - PITCH.width * scale) / 2, dpr * (window.innerHeight - PITCH.height * scale) / 2);
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  status.textContent = text;
}

function startMatch() {
  world.reset('home');
  screen = SCREEN_PLAY;
  paused = false;
  audio.unlock();
  audio.whistle();
  announce('Kick off. Harbour Blues versus Ember Reds.');
}

function handleEvents(events) {
  if (events & EVENT_KICK) audio.kick();
  if (events & EVENT_GOAL_HOME) {
    audio.goal();
    announce(`Goal for Harbour Blues. ${world.state.scoreHome} to ${world.state.scoreAway}.`);
  }
  if (events & EVENT_GOAL_AWAY) {
    audio.goal();
    announce(`Goal for Ember Reds. ${world.state.scoreHome} to ${world.state.scoreAway}.`);
  }
  if (events & EVENT_FULL_TIME) {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const diff = world.state.scoreHome - world.state.scoreAway;
    if (diff > 0 && diff > best) {
      best = diff;
      try {
        localStorage.setItem('harbour-cup.best', String(best));
      } catch {
        // Best margin is a nicety; a browser that blocks storage still plays.
      }
    }
    announce(`Full time. Harbour Blues ${world.state.scoreHome}, Ember Reds ${world.state.scoreAway}. Press R to play again.`);
  }
}

if (shot) {
  screen = applyShot(world, shot, seed);
} else {
  world.reset('home');
}

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += elapsed;

  // Edge-triggered keys: holding P or R must not toggle/restart every frame.
  const pausePressed = input.pause && !wasPause;
  const restartPressed = input.restart && !wasRestart;
  wasPause = input.pause;
  wasRestart = input.restart;

  if (restartPressed && screen !== SCREEN_TITLE) {
    startMatch();
  } else if (screen === SCREEN_TITLE && (input.start || input.consumeClick())) {
    startMatch();
  } else if (screen === SCREEN_OVER && input.start) {
    startMatch();
  } else if (screen === SCREEN_PLAY && pausePressed) {
    paused = !paused;
  }

  if (!paused && screen === SCREEN_PLAY) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const dir = input.direction();
      const click = input.consumeClick();
      const control = {
        x: dir.x,
        y: dir.y,
        sprint: input.sprint,
        shoot: input.shoot,
        pass: input.pass,
        aimX: input.mouse.inside ? input.mouse.x : PITCH.width,
        aimY: input.mouse.inside ? input.mouse.y : PITCH.height / 2,
        click,
        clickX: input.mouse.clickX,
        clickY: input.mouse.clickY,
      };
      handleEvents(world.step(STEP, control));
    }
  }

  // In the shot scenes the world already advanced; the title backdrop plays
  // a live demo match via the autopilot, so the title never sits over a
  // frozen or one-sided kickabout.
  if (screen === SCREEN_TITLE && !shot) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      world.step(STEP, autopilot(world));
      if (world.state.phase === 'fulltime') world.reset('home');
    }
  }

  drawGame(ctx, world.state, screen, time);
  if (paused && screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(6,18,30,0.6)';
    ctx.fillRect(0, 0, PITCH.width, PITCH.height);
    ctx.fillStyle = '#f4f7fa';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', PITCH.width / 2, PITCH.height / 2);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
