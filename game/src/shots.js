// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by a simple
// autopilot (the controlled Blue chases the ball and shoots in range), so the
// frame is what a real game looks like and the same seed always gives the
// same frame. The end scene plays to full time.
import { PITCH, STEP } from './config.js';
import { EVENT_FULL_TIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 38;

// The autopilot that steers the controlled Blue: exported so the title
// screen can run a live demo match behind its overlay.
export function autopilot(world) {
  const s = world.state;
  const active = s.home[s.activeHome];
  const ball = s.ball;
  const dx = ball.x - active.x;
  const dy = ball.y - active.y;
  const d = Math.hypot(dx, dy) || 1;
  const control = { x: dx / d, y: dy / d, sprint: d > 220, shoot: false, pass: false, aimX: PITCH.width, aimY: PITCH.height / 2 };
  if (ball.owner === active) {
    // A demo driver, deliberately imperfect: it only shoots from close
    // range and aims near the keeper, so a demo match stays close instead
    // of the perfect-aim blowout a sharper pilot would produce.
    if (active.x > PITCH.width * 0.72 || (active.pressTime > 0.3 && active.x > PITCH.width * 0.62)) {
      control.x = 0;
      control.y = 0;
      control.shoot = true;
      control.aimY = PITCH.height / 2 + (active.number % 2 === 0 ? -24 : 24);
    } else if (active.pressTime > 0.35) {
      control.pass = true;
      control.aimX = PITCH.width;
      control.aimY = active.y < PITCH.height / 2 ? PITCH.height - 160 : 160;
    }
  }
  if (ball.owner && ball.owner.home && ball.owner !== active) {
    control.x = 0;
    control.y = 0;
  }
  return control;
}

/**
 * Set `world` to the named scene (start, play or end; anything else is start)
 * and return the screen to draw over it.
 */
export function applyShot(world, name, seed) {
  if (name === 'play' || name === 'end') {
    world.reset('home');
    const target = name === 'play' ? PLAY_SECONDS : 100000;
    let elapsed = 0;
    let guard = 0;
    while (elapsed < target && guard < 60 * 400) {
      const events = world.step(STEP, autopilot(world));
      elapsed += STEP;
      guard += 1;
      if (events & EVENT_FULL_TIME) break;
      // The play scene reads best with a goal already on the board; keep
      // playing a little after the first goal so the scoreboard shows it.
      if (name === 'play' && (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) && elapsed > PLAY_SECONDS - 12) break;
    }
    // End the play scene in open play, never frozen on a goal celebration:
    // step past any celebration and kick-off into live play.
    if (name === 'play') {
      let extra = 0;
      while (world.state.phase !== 'play' && extra < 6) {
        world.step(STEP, autopilot(world));
        extra += STEP;
      }
    }
    void seed;
    return world.state.phase === 'fulltime' ? SCREEN_OVER : SCREEN_PLAY;
  }
  world.reset('home');
  // Let the title backdrop settle for a few seconds so the pitch is alive.
  for (let i = 0; i < START_SECONDS * 60; i += 1) world.step(STEP, autopilot(world));
  world.reset('home');
  return SCREEN_TITLE;
}
