// Everything the eye sees: the striped pitch, goals, players, ball, the
// scoreboard and clock, and the title, goal and full-time screens. All of it
// is drawn on one canvas, so a screenshot always shows the whole game.
import { BALL, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_OVER = 2;

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  const left = PITCH.margin;
  const top = PITCH.margin;
  const right = PITCH.width - PITCH.margin;
  const bottom = PITCH.height - PITCH.margin;
  const cy = PITCH.height / 2;
  const cx = PITCH.width / 2;

  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(left + (i * (right - left)) / stripes, top, (right - left) / stripes + 1, bottom - top);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, right - left, bottom - top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs.
  for (const [x, flip] of [[left, 1], [right, -1]]) {
    ctx.strokeRect(flip === 1 ? left : right - 168, cy - 132, 168, 264);
    ctx.strokeRect(flip === 1 ? left : right - 62, cy - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(flip === 1 ? left + 168 : right - 168, cy, 62, flip === 1 ? -Math.PI / 3 : Math.PI - Math.PI / 3, flip === 1 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [x, y, a0] of [[left, top, 0], [right, top, Math.PI / 2], [right, bottom, Math.PI], [left, bottom, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(x, y, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.height / 2;
  const top = PITCH.margin;
  const bottom = PITCH.height - PITCH.margin;
  ctx.lineWidth = 5;
  for (const [x, dir] of [[PITCH.margin, -1], [PITCH.width - PITCH.margin, 1]]) {
    // Net: white frame with a light mesh.
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(dir === -1 ? x - GOAL.depth : x, cy - GOAL.halfWidth, GOAL.depth, GOAL.halfWidth * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      const gx = dir === -1 ? x - (GOAL.depth * i) / 4 : x + (GOAL.depth * i) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL.halfWidth);
      ctx.lineTo(gx, cy + GOAL.halfWidth);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      const gy = cy - GOAL.halfWidth + (GOAL.halfWidth * 2 * i) / 6;
      ctx.beginPath();
      ctx.moveTo(dir === -1 ? x - GOAL.depth : x, gy);
      ctx.lineTo(dir === -1 ? x : x + GOAL.depth, gy);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
  }
  void top;
  void bottom;
}

function drawPlayer(ctx, p, team, active, time) {
  const bob = Math.sin(time * 6 + p.wobble) * 1.5;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.radius - 2, PLAYER.radius, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt.
  ctx.fillStyle = team.colour;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.4, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + bob * 0.4 + 0.5);
  // Active-player ring (the Blue you control) and keeper gloves.
  if (active) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 16);
    ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 7);
    ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 7);
    ctx.closePath();
    ctx.fill();
  }
  if (p.index === 0) {
    ctx.fillStyle = team.trim;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('GK', p.x, p.y - PLAYER.radius - 12);
  }
}

function drawBall(ctx, ball, time) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL.radius, BALL.radius, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Spinning pentagon mark so motion reads on screen.
  const a = time * 4;
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(a) * 3.5, ball.y + Math.sin(a) * 3.5, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world, screen) {
  const w = 560;
  const h = 64;
  const x = (PITCH.width - w) / 2;
  const y = 8;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  const label = screen === SCREEN_OVER
    ? 'FULL TIME'
    : `${TEAMS.home.short}  ${world.scoreHome} — ${world.scoreAway}  ${TEAMS.away.short}`;
  ctx.fillText(label, PITCH.width / 2, y + 22);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(fmtClock(world.clock), PITCH.width / 2, y + 48);
  // Match progress bar.
  const played = 1 - world.clock / MATCH_SECONDS;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 14, y + h - 8, w - 28, 4);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x + 14, y + h - 8, (w - 28) * played, 4);
  // Team colour chips.
  ctx.fillStyle = TEAMS.home.colour;
  ctx.fillRect(x + 16, y + 14, 26, 14);
  ctx.fillStyle = TEAMS.away.colour;
  ctx.fillRect(x + w - 42, y + 14, 26, 14);
}

function drawHint(ctx, text) {
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const w = ctx.measureText(text).width + 28;
  const x = (PITCH.width - w) / 2;
  const y = PITCH.height - 34;
  ctx.fillStyle = 'rgba(10,24,40,0.72)';
  roundRect(ctx, x, y, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(text, PITCH.width / 2, y + 18);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6,18,30,0.55)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  const w = 640;
  const h = 96 + lines.length * 34;
  const x = (PITCH.width - w) / 2;
  const y = (PITCH.height - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, PITCH.width / 2, y + 62);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '20px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, PITCH.width / 2, y + 108 + i * 34);
  });
}

export function drawGame(ctx, world, screen, time) {
  ctx.clearRect(0, 0, PITCH.width, PITCH.height);
  ctx.fillStyle = '#2c7a3a';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawPitch(ctx);
  drawGoals(ctx);
  const active = world.home[world.activeHome];
  for (const p of world.away) drawPlayer(ctx, p, TEAMS.away, false, time);
  for (const p of world.home) drawPlayer(ctx, p, TEAMS.home, screen === SCREEN_PLAY && p === active, time);
  drawBall(ctx, world.ball, time);
  drawScoreboard(ctx, world, screen);

  if (screen === SCREEN_TITLE) {
    overlay(ctx, 'HARBOUR CUP', [
      'Harbour Blues vs Ember Reds  ·  2-minute match',
      'Move: WASD / arrows  ·  Shoot: Space  ·  Pass: Z',
      'Click the pitch to shoot at the click  ·  Sprint: Shift',
      'Press Enter to kick off',
    ], PALETTE.gold);
  } else if (screen === SCREEN_PLAY) {
    if (world.phase === 'kickoff') {
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KICK OFF', PITCH.width / 2, 150);
    } else if (world.phase === 'goal') {
      const scorer = world.goalScorer === 'home' ? TEAMS.home.name : TEAMS.away.name;
      overlay(ctx, 'GOAL!', [`${scorer} score — ${world.scoreHome} : ${world.scoreAway}`], PALETTE.gold);
    } else {
      drawHint(ctx, 'WASD move · Space shoot · Z pass · Click to shoot at the mouse · P pause · R restart');
    }
  } else if (screen === SCREEN_OVER) {
    const winner = world.scoreHome > world.scoreAway
      ? `${TEAMS.home.name} win the Harbour Cup!`
      : world.scoreAway > world.scoreHome
        ? `${TEAMS.away.name} win the Harbour Cup!`
        : 'A draw — honours even at the Harbour!';
    overlay(ctx, 'FULL TIME', [
      `${TEAMS.home.name} ${world.scoreHome} — ${world.scoreAway} ${TEAMS.away.name}`,
      winner,
      `Shots: Harbour ${world.shotsHome} · Ember ${world.shotsAway}    Press R to play again`,
    ], PALETTE.gold);
  }
}
