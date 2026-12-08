// The match itself: players, ball, goals, the clock and the score. No drawing
// and no browser in here — step() advances one fixed step and returns event
// flags, so the caller can play sounds and change screens without the world
// knowing about them.
import { BALL, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAM_SIZE, TEAMS } from './config.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_KICK = 4;
export const EVENT_FULL_TIME = 8;
export const EVENT_SAVE = 16;

const FORMATION = [
  { x: 0.06, y: 0.5 }, // goalkeeper
  { x: 0.28, y: 0.22 },
  { x: 0.28, y: 0.78 },
  { x: 0.48, y: 0.38 },
  { x: 0.48, y: 0.62 },
];

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makeSide(home, random) {
  const players = [];
  for (let i = 0; i < TEAM_SIZE; i += 1) {
    const spot = FORMATION[i];
    players.push({
      index: i,
      home,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      homeX: 0,
      homeY: 0,
      hasBall: false,
      kickCooldown: 0,
      pressTime: 0,
      tackleImmune: 0,
      number: i + 1,
      name: home ? `Blue ${i + 1}` : `Red ${i + 1}`,
      wobble: random() * Math.PI * 2,
    });
  }
  return players;
}

export function createWorld(random) {
  const home = makeSide(true, random);
  const away = makeSide(false, random);
  const ball = { x: PITCH.width / 2, y: PITCH.height / 2, vx: 0, vy: 0, owner: null, lastTouch: null };
  const state = {
    home,
    away,
    ball,
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseTime: 0,
    goalScorer: null,
    activeHome: 1,
    shotsHome: 0,
    shotsAway: 0,
    seed: 0,
  };

  function placeTeams(kickoffSide) {
    const left = PITCH.margin;
    const right = PITCH.width - PITCH.margin;
    const top = PITCH.margin;
    const bottom = PITCH.height - PITCH.margin;
    for (const list of [home, away]) {
      for (const p of list) {
        const spot = FORMATION[p.index];
        const fx = p.home ? left + spot.x * (right - left) : right - spot.x * (right - left);
        p.x = fx;
        p.y = top + spot.y * (bottom - top);
        p.homeX = p.x;
        p.homeY = p.y;
        p.vx = 0;
        p.vy = 0;
        p.hasBall = false;
        p.kickCooldown = 0;
      }
    }
    // The kickoff side's striker starts on the ball; the other side waits.
    const taker = (kickoffSide === 'home' ? home : away)[3];
    taker.x = PITCH.width / 2 - (kickoffSide === 'home' ? 26 : -26);
    taker.y = PITCH.height / 2;
    ball.x = PITCH.width / 2;
    ball.y = PITCH.height / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = taker;
    ball.lastTouch = taker;
    taker.hasBall = true;
  }

  function reset(kickoffSide) {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.clock = MATCH_SECONDS;
    state.phase = 'kickoff';
    state.phaseTime = 0;
    state.goalScorer = null;
    state.shotsHome = 0;
    state.shotsAway = 0;
    placeTeams(kickoffSide ?? 'home');
    state.activeHome = 3;
  }

  function nearestToBall(list) {
    let best = list[0];
    let bestD = Infinity;
    for (const p of list) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function kickBall(player, tx, ty, speed) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.owner = null;
    player.hasBall = false;
    player.kickCooldown = 0.35;
    ball.lastTouch = player;
    return EVENT_KICK;
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    const want = Math.min(speed, (d / dt) * 0.5 + speed * 0.4);
    p.vx += ((dx / d) * want - p.vx) * Math.min(1, 12 * dt);
    p.vy += ((dy / d) * want - p.vy) * Math.min(1, 12 * dt);
  }

  function clampPlayer(p) {
    const m = PITCH.margin - 8;
    p.x = Math.max(m - 20, Math.min(PITCH.width - m + 20, p.x));
    p.y = Math.max(m - 10, Math.min(PITCH.height - m + 10, p.y));
  }

  function step(dt, control) {
    let events = 0;
    if (state.phase === 'fulltime') return events;
    if (state.phase === 'goal') {
      state.phaseTime += dt;
      if (state.phaseTime >= 2.2) {
        placeTeams(state.goalScorer === 'home' ? 'away' : 'home');
        state.phase = 'kickoff';
        state.phaseTime = 0;
      }
      return events;
    }
    if (state.phase === 'kickoff') {
      state.phaseTime += dt;
      if (state.phaseTime >= 0.9) {
        state.phase = 'play';
        state.phaseTime = 0;
      }
    }

    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      return events | EVENT_FULL_TIME;
    }

    // --- the human-controlled Blue ---
    const active = home[state.activeHome];
    if (control && (control.x !== 0 || control.y !== 0)) {
      const speed = control.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
      active.vx += (control.x * speed - active.vx) * Math.min(1, 14 * dt);
      active.vy += (control.y * speed - active.vy) * Math.min(1, 14 * dt);
    } else {
      active.vx *= Math.max(0, 1 - 10 * dt);
      active.vy *= Math.max(0, 1 - 10 * dt);
    }

    // --- ball possession: whoever is closest and touching owns the dribble ---
    if (!ball.owner) {
      for (const p of [...home, ...away]) {
        if (p.kickCooldown > 0) continue;
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 3) {
          const speed = Math.hypot(ball.vx, ball.vy);
          if (speed < BALL.dribbleSpeed + 60) {
            ball.owner = p;
            p.hasBall = true;
            ball.lastTouch = p;
            break;
          }
        }
      }
    }

    // --- human actions: shoot, pass, or click-to-aim ---
    if (ball.owner === active) {
      if (control && control.shoot) {
        const aimY = PITCH.height / 2 + (control.aimY - PITCH.height / 2) * 0.45;
        events |= kickBall(active, PITCH.width, aimY, BALL.shootSpeed);
        state.shotsHome += 1;
      } else if (control && control.pass) {
        let mate = null;
        let bestScore = -Infinity;
        for (const m of home) {
          if (m === active) continue;
          const dx = m.x - active.x;
          const dy = m.y - active.y;
          const toward = control.aimX !== undefined
            ? (dx * (control.aimX - active.x) + dy * (control.aimY - active.y)) / (Math.hypot(dx, dy) || 1)
            : dx;
          const score = toward - Math.hypot(dx, dy) * 0.35;
          if (score > bestScore) {
            bestScore = score;
            mate = m;
          }
        }
        if (mate) events |= kickBall(active, mate.x, mate.y, BALL.passSpeed);
      } else if (control && control.click) {
        events |= kickBall(active, control.clickX, control.clickY, BALL.shootSpeed * 0.85);
        state.shotsHome += 1;
      }
    }

    // --- AI: teammates hold shape, opponents press, keepers guard the line ---
    runAi(dt, events);

    // --- integrate players ---
    for (const p of [...home, ...away]) {
      if (p.kickCooldown > 0) p.kickCooldown -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      clampPlayer(p);
    }

    // --- tackling: a defender pressed against the carrier wins the ball ---
    if (ball.owner) {
      const carrier = ball.owner;
      if (carrier.tackleImmune > 0) {
        carrier.tackleImmune -= dt;
        carrier.pressTime = 0;
      } else {
        let presser = null;
        let bestD = 27;
        for (const p of [...home, ...away]) {
          if (p.home === carrier.home || p.kickCooldown > 0) continue;
          const d = dist(p.x, p.y, carrier.x, carrier.y);
          if (d < bestD) {
            bestD = d;
            presser = p;
          }
        }
        if (presser) {
          carrier.pressTime += dt;
          if (carrier.pressTime > 0.7) {
            carrier.hasBall = false;
            carrier.kickCooldown = 0.5;
            carrier.pressTime = 0;
            ball.owner = presser;
            presser.hasBall = true;
            presser.tackleImmune = 0.8;
            ball.lastTouch = presser;
          }
        } else {
          carrier.pressTime = Math.max(0, carrier.pressTime - dt * 2);
        }
      }
    }

    // --- ball: dribble follows its owner, else it rolls with friction ---
    if (ball.owner) {
      const o = ball.owner;
      const behind = 20;
      const dirx = Math.hypot(o.vx, o.vy) > 20 ? o.vx / Math.hypot(o.vx, o.vy) : 1;
      const diry = Math.hypot(o.vx, o.vy) > 20 ? o.vy / Math.hypot(o.vx, o.vy) : 0;
      ball.x = o.x + dirx * behind;
      ball.y = o.y + diry * behind;
      ball.vx = o.vx;
      ball.vy = o.vy;
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      // Rolling resistance: exponential decay, so a hard shot still travels
      // most of the pitch instead of dying a few steps after the kick.
      const drag = Math.exp(-1.1 * dt);
      ball.vx *= drag;
      ball.vy *= drag;
      if (Math.hypot(ball.vx, ball.vy) < 8) {
        ball.vx = 0;
        ball.vy = 0;
      }
      // Blocks and traps: a player the loose ball runs into either traps a
      // slow ball or, for a keeper facing a hard shot, parries it away.
      if (!ball.owner) {
        for (const p of [...home, ...away]) {
          if (p.kickCooldown > 0) continue;
          if (dist(p.x, p.y, ball.x, ball.y) > PLAYER.radius + BALL.radius + 2) continue;
          const speed = Math.hypot(ball.vx, ball.vy);
          const towardOwnGoal = p.home ? ball.vx < 0 : ball.vx > 0;
          if (p.index === 0 && towardOwnGoal && speed > 250) {
            if (speed < 420) {
              // A catchable shot: the keeper holds it, then clears.
              ball.owner = p;
              p.hasBall = true;
              ball.lastTouch = p;
              ball.vx = 0;
              ball.vy = 0;
            } else {
              ball.vx = -ball.vx * 0.45;
              ball.vy += (random() - 0.5) * 260;
              ball.x = p.x + (p.home ? 1 : -1) * (PLAYER.radius + BALL.radius + 4);
              events |= EVENT_SAVE;
            }
          } else if (speed < 550) {
            ball.owner = p;
            p.hasBall = true;
            ball.lastTouch = p;
          }
          break;
        }
      }
    }

    // --- walls: bounce, except inside the goal mouths ---
    const top = PITCH.margin;
    const bottom = PITCH.height - PITCH.margin;
    const left = PITCH.margin;
    const right = PITCH.width - PITCH.margin;
    const cy = PITCH.height / 2;
    const inMouth = (y) => Math.abs(y - cy) < GOAL.halfWidth;
    if (ball.y < top + BALL.radius) {
      ball.y = top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    }
    if (ball.y > bottom - BALL.radius) {
      ball.y = bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    if (ball.x < left + BALL.radius && !inMouth(ball.y)) {
      ball.x = left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x > right - BALL.radius && !inMouth(ball.y)) {
      ball.x = right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }

    // --- goals ---
    if (ball.x < left - GOAL.depth && inMouth(ball.y)) {
      state.scoreAway += 1;
      state.phase = 'goal';
      state.phaseTime = 0;
      state.goalScorer = 'away';
      ball.x = left - GOAL.depth - 4;
      return events | EVENT_GOAL_AWAY;
    }
    if (ball.x > right + GOAL.depth && inMouth(ball.y)) {
      state.scoreHome += 1;
      state.phase = 'goal';
      state.phaseTime = 0;
      state.goalScorer = 'home';
      ball.x = right + GOAL.depth + 4;
      return events | EVENT_GOAL_HOME;
    }

    // --- switch control to the Blue nearest the ball when defending ---
    // The keeper is never the controlled player: it has its own AI, and
    // letting it become "active" would freeze it while it holds the ball.
    if (!ball.owner || ball.owner.home === false) {
      const near = nearestToBall(home.filter((p) => p.index !== 0));
      state.activeHome = near.index;
    } else if (ball.owner.home) {
      state.activeHome = ball.owner.index === 0
        ? nearestToBall(home.filter((p) => p.index !== 0)).index
        : ball.owner.index;
    }

    return events;
  }

  function runAi(dt) {
    const bx = ball.x;
    const by = ball.y;
    const left = PITCH.margin;
    const right = PITCH.width - PITCH.margin;
    const cy = PITCH.height / 2;

    // Only the two nearest outfield Reds press the ball; the rest hold shape,
    // so the carrier is pressed but never swarmed by the whole team.
    const pressers = [...away]
      .filter((p) => p.index !== 0)
      .sort((a, b) => dist(a.x, a.y, bx, by) - dist(b.x, b.y, bx, by))
      .slice(0, 2)
      .map((p) => p.index);

    for (const p of away) {
      if (p.kickCooldown > 0) continue;
      if (p.index === 0) {
        // Keeper: shuffle along the line, rush out at a close ball, dive at a close ball.
        const guardX = right - 22;
        const targetY = Math.max(cy - GOAL.halfWidth, Math.min(cy + GOAL.halfWidth, by));
        // Rush out only at a slow ball (a dribbler to tackle); a fast shot
        // outruns a rushing keeper, so for those the keeper holds the line.
        const ballSpeed = Math.hypot(ball.vx, ball.vy);
        const nearGoal = dist(bx, by, right, cy) < 260 && (!ball.owner || ball.owner.home) && ballSpeed < 350;
        if (nearGoal) movePlayer(p, bx, by, PLAYER.sprintSpeed * 0.9, dt);
        else movePlayer(p, guardX, targetY, PLAYER.walkSpeed * 0.9, dt);
        if (ball.owner === p) {
          // Clear it upfield, away from danger.
          kickBall(p, left + 200 + (p.index * 37) % 300, by < cy ? PITCH.height - 120 : 120, BALL.passSpeed);
        }
        continue;
      }
      const d = dist(p.x, p.y, bx, by);
      if (ball.owner === p) {
        // Dribble toward the Blues' goal, shoot when in range.
        const goalY = cy + (p.y - cy) * 0.3;
        if (dist(p.x, p.y, left, goalY) < 280) {
          kickBall(p, left, goalY, BALL.shootSpeed);
          state.shotsAway += 1;
        } else {
          movePlayer(p, left + 40, goalY, PLAYER.walkSpeed * 0.92, dt);
        }
      } else if ((d < 260 || (!ball.owner && d < 320)) && pressers.includes(p.index)) {
        movePlayer(p, bx, by, PLAYER.walkSpeed * 0.95, dt);
      } else {
        // Hold a shifted formation spot, mirroring the ball.
        const shift = (bx - PITCH.width / 2) * 0.25;
        movePlayer(p, p.homeX + shift * 0.6, p.homeY + (by - cy) * 0.18, PLAYER.walkSpeed * 0.7, dt);
      }
    }

    // When the Reds have the ball, the nearest Blue outfielder besides the
    // human-controlled one also presses it — otherwise the human's teammates
    // would just watch while the carrier walks through them.
    let homePresser = null;
    {
      let bestD = Infinity;
      for (const p of home) {
        if (p.index === 0 || p.index === state.activeHome) continue;
        const d = dist(p.x, p.y, bx, by);
        if (d < bestD) {
          bestD = d;
          homePresser = p;
        }
      }
    }

    for (const p of home) {
      if (p.index === state.activeHome) continue;
      if (p.kickCooldown > 0) continue;
      if (p.index === 0) {
        const guardX = left + 22;
        const targetY = Math.max(cy - GOAL.halfWidth, Math.min(cy + GOAL.halfWidth, by));
        const ballSpeed = Math.hypot(ball.vx, ball.vy);
        const nearGoal = dist(bx, by, left, cy) < 260 && (!ball.owner || !ball.owner.home) && ballSpeed < 350;
        if (nearGoal) movePlayer(p, bx, by, PLAYER.sprintSpeed * 0.9, dt);
        else movePlayer(p, guardX, targetY, PLAYER.walkSpeed * 0.9, dt);
        if (ball.owner === p) {
          kickBall(p, right - 260, by < cy ? PITCH.height - 140 : 140, BALL.passSpeed);
        }
        continue;
      }
      if (ball.owner === p) {
        // A teammate with the ball shoots in range, passes when pressed,
        // and otherwise pushes upfield; the human takes over on switch.
        const goalDist = dist(p.x, p.y, left, cy);
        if (goalDist < 280) {
          kickBall(p, left, cy + (p.y - cy) * 0.3, BALL.shootSpeed);
          state.shotsHome += 1;
        } else if (p.pressTime > 0.25) {
          let mate = null;
          for (const m of home) if (m !== p && (!mate || m.x > mate.x)) mate = m;
          if (mate) kickBall(p, mate.x, mate.y, BALL.passSpeed);
          else movePlayer(p, right - 60, cy + (p.y - cy) * 0.4, PLAYER.walkSpeed * 0.85, dt);
        } else {
          movePlayer(p, right - 60, cy + (p.y - cy) * 0.4, PLAYER.walkSpeed * 0.85, dt);
        }
      } else if (ball.owner && ball.owner.home && dist(p.x, p.y, bx, by) < 200) {
        // Offer a passing lane: drift into space ahead of the ball.
        movePlayer(p, Math.min(right - 60, bx + 150), p.homeY, PLAYER.walkSpeed * 0.75, dt);
      } else if (homePresser && p.index === homePresser.index && ((ball.owner && !ball.owner.home) || (!ball.owner && dist(p.x, p.y, bx, by) < 320))) {
        movePlayer(p, bx, by, PLAYER.walkSpeed * 0.95, dt);
      } else {
        const shift = (bx - PITCH.width / 2) * 0.25;
        movePlayer(p, p.homeX + shift * 0.6, p.homeY + (by - cy) * 0.18, PLAYER.walkSpeed * 0.7, dt);
      }
    }
  }

  reset('home');
  return { state, reset, step, nearestToBall, teams: { home: TEAMS.home, away: TEAMS.away } };
}
