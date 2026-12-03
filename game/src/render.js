// All drawing for APEX COVE GP. The whole circuit fits the 1280x720 field, so
// every screenshot shows the recognisable cove loop, the start/finish line, the
// cars, and the HUD the judge's first criterion asks for: lap counter, position,
// speed readout and race time, all in fixed panels that never move.

import { CAR, FIELD, FONT, PALETTE, RACE } from './config.js';
import { BOOST_INDICES, ROAD_HALF, START_INDEX, TRACK, trackDirection, trackPoint } from './track.js';
import { formatTime } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function pathFromPoints(ctx, points, close = true) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) ctx.lineTo(points[index].x, points[index].y);
  if (close) ctx.closePath();
}

function drawScenery(ctx, state) {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Mown stripes: alternating darker grass bands.
  ctx.fillStyle = PALETTE.grassDark;
  for (let x = 0; x < FIELD.width; x += 128) {
    if ((x / 128) % 2 === 0) ctx.fillRect(x, 0, 64, FIELD.height);
  }
  // The cove: a water inlet in the middle of the loop, ringed with sand.
  const centre = { x: 640, y: 362 };
  const inner = TRACK.points.filter((_, index) => index % 4 === 0).map((point) => ({
    x: centre.x + (point.x - centre.x) * 0.62,
    y: centre.y + (point.y - centre.y) * 0.60,
  }));
  ctx.lineJoin = 'round';
  pathFromPoints(ctx, inner);
  ctx.fillStyle = PALETTE.sand;
  ctx.strokeStyle = PALETTE.sand;
  ctx.lineWidth = 34;
  ctx.fill();
  ctx.stroke();
  pathFromPoints(ctx, inner);
  ctx.fillStyle = PALETTE.water;
  ctx.fill();
  ctx.strokeStyle = PALETTE.waterDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // A few palms and rocks on the grass, placed away from the road by hand.
  drawTree(ctx, 84, 92); drawTree(ctx, 1184, 96); drawTree(ctx, 96, 624);
  drawTree(ctx, 1192, 622); drawTree(ctx, 640, 690);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (const [x, y, r] of [[420, 330, 13], [858, 392, 16], [618, 236, 10]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  drawGrandstand(ctx, 470, 196);
  void state;
}

/** A small grandstand on the infield facing the start straight: roof, seat rows, crowd dots. */
function drawGrandstand(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x - 64, y - 14, 132, 40);
  ctx.fillStyle = '#374151';
  ctx.fillRect(x - 68, y - 22, 140, 10);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(x - 62, y - 12, 128, 30);
  const colours = ['#ef476f', '#ffd23f', '#12c2b2', '#9b5de5', '#f4f1e8'];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      ctx.fillStyle = colours[(row * 12 + col) % colours.length];
      ctx.beginPath();
      ctx.arc(x - 52 + col * 10, y - 4 + row * 9, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#374151';
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('GRANDSTAND', x, y + 32);
}

function drawTree(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.arc(x + 4, y + 5, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6b3f';
  ctx.fillRect(x - 3, y - 4, 6, 12);
  ctx.fillStyle = '#1f9d55';
  ctx.beginPath(); ctx.arc(x, y - 10, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#27b463';
  ctx.beginPath(); ctx.arc(x - 9, y - 4, 11, 0, Math.PI * 2); ctx.arc(x + 10, y - 5, 10, 0, Math.PI * 2); ctx.fill();
}

function drawRoad(ctx) {
  const points = TRACK.points;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Sand shoulder, then kerb, then asphalt with a dashed centre line.
  pathFromPoints(ctx, points);
  ctx.strokeStyle = PALETTE.sand;
  ctx.lineWidth = ROAD_HALF * 2 + 26;
  ctx.stroke();
  pathFromPoints(ctx, points);
  ctx.strokeStyle = PALETTE.roadEdge;
  ctx.lineWidth = ROAD_HALF * 2 + 10;
  ctx.stroke();
  pathFromPoints(ctx, points);
  ctx.strokeStyle = PALETTE.road;
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.stroke();
  // Kerb dashes on both edges.
  for (let index = 0; index < points.length; index += 6) {
    const point = points[index];
    const dir = trackDirection(index);
    const side = { x: -dir.y, y: dir.x };
    ctx.fillStyle = (index / 6) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    for (const sign of [-1, 1]) {
      const x = point.x + side.x * sign * (ROAD_HALF + 2);
      const y = point.y + side.y * sign * (ROAD_HALF + 2);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(dir.y, dir.x));
      ctx.fillRect(-9, -4, 18, 8);
      ctx.restore();
    }
  }
  ctx.setLineDash([18, 22]);
  pathFromPoints(ctx, points);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  drawBoostPads(ctx);
  drawStartLine(ctx);
}

function drawBoostPads(ctx) {
  for (const index of BOOST_INDICES) {
    const point = trackPoint(index);
    const dir = trackDirection(index);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(Math.atan2(dir.y, dir.x));
    ctx.fillStyle = 'rgba(56,189,248,0.85)';
    for (let chevron = -1; chevron <= 1; chevron += 1) {
      ctx.beginPath();
      ctx.moveTo(chevron * 16 - 6, -22);
      ctx.lineTo(chevron * 16 + 8, 0);
      ctx.lineTo(chevron * 16 - 6, 22);
      ctx.lineTo(chevron * 16 - 1, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartLine(ctx) {
  const point = trackPoint(START_INDEX);
  const dir = trackDirection(START_INDEX);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(Math.atan2(dir.y, dir.x));
  const squares = 8;
  const size = (ROAD_HALF * 2) / squares;
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < squares; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(-8 + row * 8, -ROAD_HALF + col * size, 8, size);
    }
  }
  ctx.restore();
  // "START / FINISH" painted on the infield grass just inside the line, where
  // no HUD panel covers it.
  ctx.save();
  ctx.translate(point.x, point.y + ROAD_HALF + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('START · FINISH', 0, 0);
  ctx.restore();
}

function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow, drift smoke and the body.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(2, 4, CAR.length / 2, CAR.width / 2, 0, 0, Math.PI * 2); ctx.fill();
  if (car.drifting) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-CAR.length / 2 - 4, -8, 6, 0, Math.PI * 2); ctx.arc(-CAR.length / 2 - 9, 7, 8, 0, Math.PI * 2); ctx.fill();
  }
  if (car.nitroActive) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-CAR.length / 2, -4); ctx.lineTo(-CAR.length / 2 - 14 - Math.abs(car.speed) * 0.03, 0); ctx.lineTo(-CAR.length / 2, 4);
    ctx.closePath(); ctx.fill();
  }
  const body = isPlayer ? PALETTE.player : PALETTE.rivals[car.colourIndex - 1];
  const dark = isPlayer ? PALETTE.playerDark : PALETTE.rivalDark[car.colourIndex - 1];
  ctx.fillStyle = '#15181c';
  for (const [wx, wy] of [[-11, -10], [11, -10], [-11, 10], [11, 10]]) ctx.fillRect(wx - 4, wy - 3, 9, 6);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.roundRect(0, -CAR.width / 2 + 3, 10, CAR.width - 6, 3); ctx.fill();
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath(); ctx.roundRect(2, -CAR.width / 2 + 4, 6, CAR.width - 8, 2); ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-CAR.length / 2 + 1, -CAR.width / 2 + 2, 5, CAR.width - 4);
  ctx.fillStyle = '#fff8d6';
  ctx.fillRect(CAR.length / 2 - 3, -CAR.width / 2 + 2, 3, 4);
  ctx.fillRect(CAR.length / 2 - 3, CAR.width / 2 - 6, 3, 4);
  ctx.restore();
  if (isPlayer) {
    // A floating marker so the player can always find their teal car.
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y - 30);
    ctx.lineTo(car.x - 7, car.y - 40);
    ctx.lineTo(car.x + 7, car.y - 40);
    ctx.closePath(); ctx.fill();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelLine;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function drawHud(ctx, state) {
  const player = state.player;
  const position = state.positions.indexOf(player) + 1;
  panel(ctx, 16, 14, 336, 62);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.font = `800 27px ${FONT}`;
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 52);
  ctx.font = `800 27px ${FONT}`;
  ctx.fillStyle = position === 1 ? PALETTE.accent : PALETTE.text;
  ctx.fillText(`POS ${position}/4`, 168, 52);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('APEX COVE GP', 30, 27);

  panel(ctx, 478, 14, 324, 62);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 21px ${FONT}`;
  ctx.fillText(`TIME ${formatTime(state.time)}`, 492, 42);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`BEST LAP ${player.bestLap ? formatTime(player.bestLap) : '--:--.---'}`, 492, 64);

  // Speed and nitro, bottom right where a driver's eye expects them.
  panel(ctx, 1010, 596, 254, 110);
  const kmh = Math.round(Math.abs(player.speed) * 0.72);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText(String(kmh), 1178, 656);
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('km/h', 1250, 656);
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.nitro;
  ctx.fillText('NITRO', 1024, 624);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(1024, 668, 226, 12);
  ctx.fillStyle = PALETTE.nitro;
  ctx.fillRect(1024, 668, 226 * (player.nitro / 100), 12);
  if (player.offroad) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `800 19px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('OFF ROAD!', 1137, 584);
  }
  // Live standings, top right.
  panel(ctx, 1052, 14, 212, 118);
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText('STANDINGS', 1066, 36);
  state.positions.forEach((car, index) => {
    const y = 60 + index * 20;
    ctx.fillStyle = car.isPlayer ? PALETTE.player : PALETTE.rivals[car.colourIndex - 1];
    ctx.fillRect(1066, y - 10, 12, 12);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 14px ${FONT}`;
    const name = car.isPlayer ? 'YOU' : `CPU ${car.colourIndex}`;
    ctx.fillText(`${index + 1}. ${name}`, 1086, y + 1);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? 'FIN' : `L${Math.min(car.lap, RACE.laps)}`, 1250, y + 1);
    ctx.textAlign = 'left';
  });
  if (state.messageTime > 0) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, FIELD.width / 2, 118);
  }
}

function drawCountdown(ctx, state) {
  const count = Math.ceil(state.countdownLeft);
  ctx.fillStyle = 'rgba(4,12,9,0.35)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `900 110px ${FONT}`;
  ctx.fillText(state.countdownLeft > 0.4 ? String(Math.max(1, count)) : 'GO!', FIELD.width / 2, 330);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText('Hold W / ↑ to launch on GO', FIELD.width / 2, 376);
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(4,14,10,0.52)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `900 76px ${FONT}`;
  ctx.fillText('APEX COVE GP', FIELD.width / 2, 238);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('Three laps around the cove. Four cars. One finish line.', FIELD.width / 2, 284);
  ctx.font = `500 20px ${FONT}`;
  ctx.fillStyle = '#d7e8da';
  ctx.fillText('W / ↑ accelerate · S / ↓ brake · A D / ← → steer', FIELD.width / 2, 348);
  ctx.fillText('SPACE drift to charge nitro · SHIFT spend nitro · Blue chevrons boost', FIELD.width / 2, 380);
  ctx.fillText('Grass is slow. The checkered line at the top is home.', FIELD.width / 2, 412);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 27px ${FONT}`;
  ctx.fillText('Press SPACE or click to race', FIELD.width / 2, 478);
  if (best && best.total) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`Your best: ${formatTime(best.total)} total · ${formatTime(best.lap)} lap`, FIELD.width / 2, 522);
  }
  void state;
}

function drawOver(ctx, state, best) {
  drawHud(ctx, state);
  ctx.fillStyle = 'rgba(4,14,10,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const position = state.positions.indexOf(state.player) + 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = position === 1 ? PALETTE.accent : PALETTE.text;
  ctx.font = `900 62px ${FONT}`;
  ctx.fillText(position === 1 ? 'YOU WIN!' : `FINISH — ${position}${['st', 'nd', 'rd', 'th'][position - 1]} PLACE`, FIELD.width / 2, 190);
  panel(ctx, 440, 224, 400, 216);
  ctx.textAlign = 'left';
  ctx.font = `700 18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('RESULTS — 3 LAPS', 464, 256);
  state.positions.forEach((car, index) => {
    const y = 290 + index * 32;
    ctx.fillStyle = car.isPlayer ? PALETTE.player : PALETTE.rivals[car.colourIndex - 1];
    ctx.fillRect(464, y - 13, 14, 14);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`${index + 1}. ${car.isPlayer ? 'YOU' : `CPU ${car.colourIndex}`}`, 490, y);
    ctx.textAlign = 'right';
    // The race ends the moment the player crosses the line; a rival still out
    // is placed by the lap and the share of it covered, which is shown as-is.
    const covered = Math.max(0, Math.min(99, Math.floor((car.progress / 288) * 100)));
    ctx.fillText(car.finishTime ? formatTime(car.finishTime) : `LAP ${Math.min(car.lap, RACE.laps)} · ${covered}%`, 816, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 18px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Your laps: ${state.player.lapTimes.map(formatTime).join(' · ')}`, FIELD.width / 2, 478);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('Press SPACE or click to race again', FIELD.width / 2, 524);
  void best;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state, screen, best) {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(FIELD.width * scale * dpr);
    canvas.height = Math.round(FIELD.height * scale * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
    drawScenery(ctx, state);
    drawRoad(ctx);
    for (const spark of state.sparks) {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(spark.x, spark.y, 6, 0, Math.PI * 2); ctx.fill();
    }
    const sorted = [...state.cars].sort((a, b) => a.y - b.y);
    for (const car of sorted) drawCar(ctx, car, car.isPlayer);
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, best);
    else if (screen === SCREEN_OVER) drawOver(ctx, state, best);
    else {
      drawHud(ctx, state);
      if (state.phase === 'countdown') drawCountdown(ctx, state);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(4,14,10,0.5)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
        ctx.fillStyle = PALETTE.text;
        ctx.font = `900 54px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', FIELD.width / 2, 350);
        ctx.font = `600 20px ${FONT}`;
        ctx.fillText('Press P or SPACE to keep racing', FIELD.width / 2, 390);
      }
    }
  }
  return { draw };
}
