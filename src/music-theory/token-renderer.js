// Music token art, independent of the landing-page app/icon renderer.
// The world projection and collision dimensions are shared with lesson-claw.
import { WORLD, project as sharedProject, surfaceAt, topItemAt } from '../world.js';

const R = WORLD.D / 2;
const RAIL_Y = WORLD.Y + 18;

// Keep the common x/depth projection but fit the vertical track into short
// mobile chambers. Token art stays readable instead of being scaled down.
function project(view, x, y, z) {
  const virtualH = Math.max(view.h, view.w * 1.05);
  const p = sharedProject({ w: view.w, h: virtualH }, x, y, z);
  return { ...p, y: p.y * view.h / virtualH };
}
const COLORS = [
  ['#ffb3ad', '#d75867'], ['#f5b3ae', '#c96f87'], ['#ffd19a', '#bb7040'],
  ['#ffd9b4', '#c97a61'], ['#ffe5a0', '#a47a28'], ['#b8e5c7', '#468776'],
  ['#c7e5bb', '#73984f'], ['#a9d9ed', '#4986ac'], ['#c1d7ee', '#6279b3'],
  ['#bfc7fa', '#6b67aa'], ['#dbbdf3', '#9161ac'], ['#ebc2ee', '#a367a6'],
];

function pathRound(ctx, x, y, w, h, r) {
  const a = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + a, y);
  ctx.arcTo(x + w, y, x + w, y + h, a);
  ctx.arcTo(x + w, y + h, x, y + h, a);
  ctx.arcTo(x, y + h, x, y, a);
  ctx.arcTo(x, y, x + w, y, a);
  ctx.closePath();
}

function rect(ctx, x, y, w, h, r, fill, stroke, line = 1) {
  pathRound(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
}

function quad(ctx, view, points, fill, stroke, line = 1) {
  ctx.beginPath();
  points.forEach(([x, y, z], idx) => {
    const p = project(view, x, y, z);
    if (idx) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  });
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
}

function line3(ctx, view, a, b, stroke, width = 1) {
  const p = project(view, ...a);
  const q = project(view, ...b);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
  ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
}

function ellipse(ctx, x, y, rx, ry, fill, stroke, width = 1) {
  if (!(rx > 0 && ry > 0)) return;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function itemColor(token) {
  const pitch = token.notes?.find(Number.isFinite);
  return COLORS[Number.isFinite(pitch) ? ((pitch % 12) + 12) % 12 : 0];
}

function tileSize(p, token) {
  // Readable lettering even on compact layouts, with a mild perspective scale.
  return p.unitX * WORLD.D * 1.18 * Math.max(.82, p.scale) * (token.kind === 'chord' ? 1.08 : 1);
}

function paintToken(ctx, token, size, selected = false) {
  const [light, edge] = itemColor(token);
  const isChord = token.kind === 'chord';
  const w = size;
  const h = size * .9;
  const x = -w / 2;
  const y = -h / 2;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#fffdf7'); grad.addColorStop(.26, light); grad.addColorStop(1, light);
  if (selected) {
    rect(ctx, x - 4, y - 5, w + 8, h + 10, w * .24, '#f9d56c40', '#fef0a4', 2.5);
  }
  // Soft charm ears and small face; the label remains the main focal point.
  if (!isChord) {
    ellipse(ctx, -w * .29, y + h * .05, w * .15, w * .15, edge, '#fff2d0', .8);
    ellipse(ctx, w * .29, y + h * .05, w * .15, w * .15, edge, '#fff2d0', .8);
  } else {
    rect(ctx, -w * .11, y - h * .1, w * .22, h * .18, w * .08, '#f7ca71', '#a66e39');
  }
  rect(ctx, x, y + h * .06, w, h, w * .21, edge);
  rect(ctx, x, y, w, h, w * .21, grad, '#fff5d8', Math.max(1, size * .035));
  // The eyes are offset above the large written pitch/chord.
  if (!isChord) {
    ellipse(ctx, -w * .15, y + h * .22, w * .045, w * .053, '#352844');
    ellipse(ctx, w * .15, y + h * .22, w * .045, w * .053, '#352844');
    ellipse(ctx, -w * .27, y + h * .31, w * .065, w * .038, '#ff8d9266');
    ellipse(ctx, w * .27, y + h * .31, w * .065, w * .038, '#ff8d9266');
  } else {
    // A tiny three-strand voicing symbol distinguishes whole chord tokens.
    for (let i = -1; i <= 1; i++) {
      ellipse(ctx, i * w * .13, y + h * .22, w * .055, w * .055, edge);
    }
  }
  const label = token.label || token.id || '?';
  const available = w * .88;
  const style = '800';
  let fontSize = Math.min(25, w * (isChord ? .38 : .48));
  while (fontSize > Math.max(9, w * .22)) {
    ctx.font = `${style} ${fontSize}px "Noto Sans KR","Apple SD Gothic Neo",system-ui,sans-serif`;
    if (ctx.measureText(label).width <= available) break;
    fontSize -= .5;
  }
  ctx.font = `${style} ${fontSize}px "Noto Sans KR","Apple SD Gothic Neo",system-ui,sans-serif`;
  ctx.fillStyle = '#282039'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, y + h * .59, available);
  // A quiet base line gives the pieces some scale without adding tiny text.
  rect(ctx, -w * .22, y + h * .82, w * .44, Math.max(1.5, h * .045), 2, edge);
}

function drawChamber(ctx, view) {
  const { w, h } = view;
  const back = ctx.createLinearGradient(0, 0, 0, h);
  back.addColorStop(0, '#35334d'); back.addColorStop(.48, '#4b5266'); back.addColorStop(1, '#293647');
  rect(ctx, 0, 0, w, h, Math.min(14, w * .05), back);
  // Glass side walls and a shaded floor, aligned to shared world coordinates.
  quad(ctx, view, [[0,0,60], [0,88,60], [100,88,60], [100,0,60]], '#5f6578', '#8b97a066', 1.5);
  quad(ctx, view, [[0,0,0], [0,88,0], [0,88,60], [0,0,60]], '#9fb0c622', '#a9bbc144');
  quad(ctx, view, [[100,0,0], [100,88,0], [100,88,60], [100,0,60]], '#c9ceab18', '#a9bbc144');
  quad(ctx, view, [[0,0,0], [100,0,0], [100,0,60], [0,0,60]], '#56756c', '#b8dbbf80', 1.4);
  for (let x = 0; x <= WORLD.X; x += 12.5) line3(ctx, view, [x,0,0], [x,0,60], '#d5ecd224');
  for (let z = 0; z <= WORLD.Z; z += 12) line3(ctx, view, [0,0,z], [100,0,z], '#d5ecd224');
  // Soft light bars on the back panel. They are painted beneath the tokens.
  for (const x of [10, 90]) {
    line3(ctx, view, [x,12,60], [x,80,60], '#d3eaca49', Math.max(2, w * .007));
    line3(ctx, view, [x,12,60], [x,80,60], '#e8f2d25c', 1);
  }
}

function drawRails(ctx, view, claw) {
  line3(ctx, view, [2,RAIL_Y,claw.z], [98,RAIL_Y,claw.z], '#202536', Math.max(3, view.w * .017));
  line3(ctx, view, [2,RAIL_Y,claw.z], [98,RAIL_Y,claw.z], '#bdc7ce', Math.max(1.5, view.w * .007));
  line3(ctx, view, [claw.x,RAIL_Y,0], [claw.x,RAIL_Y,60], '#b4c1cb7d', 2.4);
}

function drawChute(ctx, view, front = false) {
  const {x0,x1,z0,z1,wall} = WORLD.CHUTE;
  if (!front) {
    quad(ctx, view, [[x0,0,z0], [x1,0,z0], [x1,0,z1], [x0,0,z1]], '#242837', '#bfa963', 2);
    quad(ctx, view, [[x0,0,z1], [x1,0,z1], [x1,wall,z1], [x0,wall,z1]], '#59687c70', '#d9c99685', 1.2);
  } else {
    quad(ctx, view, [[x1,0,z0], [x1,0,z1], [x1,wall,z1], [x1,wall,z0]], '#303c4a72', '#efce858f', 1.4);
    quad(ctx, view, [[x0,0,z0], [x1,0,z0], [x1,wall,z0], [x0,wall,z0]], '#303c4a72', '#efce858f', 1.4);
  }
}

function drawClaw(ctx, view, claw) {
  const top = project(view, claw.x, RAIL_Y, claw.z);
  const head = project(view, claw.x, claw.y + 6, claw.z);
  const s = Math.max(1.1, head.unitX * head.scale);
  ctx.save(); ctx.translate(top.x, top.y); ctx.rotate(claw.sway);
  const len = head.y - top.y;
  ctx.strokeStyle = '#222537'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, s * .8);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
  ctx.strokeStyle = '#e3e8de'; ctx.lineWidth = Math.max(1, s * .23);
  ctx.beginPath(); ctx.moveTo(-s * .12, 0); ctx.lineTo(-s * .12, len); ctx.stroke();
  rect(ctx, -s*3.2, -s*1.6, s*6.4, s*3.2, s*.7, '#e2be83', '#302e42', Math.max(1, s*.4));
  if (claw.held) {
    ctx.save(); ctx.translate(0, len+s*6.4);
    paintToken(ctx, claw.held.app.token, tileSize(head, claw.held.app.token));
    ctx.restore();
  }
  ctx.translate(0, len);
  for (const sign of [-1, 1]) {
    ctx.save(); ctx.rotate(sign * (12 + 26*claw.open) * Math.PI/180);
    ctx.strokeStyle = '#25283c'; ctx.lineWidth = Math.max(3, s*1.05);
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,s*5.4);
    ctx.quadraticCurveTo(0,s*7.8,-sign*s*2.25,s*8.4); ctx.stroke();
    ctx.strokeStyle = '#e2d9bb'; ctx.lineWidth = Math.max(1.4, s*.49); ctx.stroke();
    ctx.restore();
  }
  rect(ctx, -s*2.7, -s*2.1, s*5.4, s*3.8, s*.9, '#d8d8d0', '#32334a', Math.max(1,s*.35));
  ellipse(ctx, 0,-s*.35,s*.68,s*.68,'#d3aa5d');
  ctx.restore();
}

// The same projection governs the art and the actual collision coordinates.
export function renderLearningMachine(ctx, canvasWidth, canvasHeight, world, claw) {
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  rect(ctx, 0, 0, canvasWidth, canvasHeight, 12, '#323348');
  const w = Math.min(canvasWidth, canvasHeight * 1.55);
  const h = canvasHeight;
  const offset = (canvasWidth - w) / 2;
  const view = { w, h };
  ctx.save(); ctx.translate(offset, 0);
  drawChamber(ctx, view);
  const hit = (claw.state === 'ready' || claw.state === 'moving')
    ? topItemAt(world, claw.x, claw.z, claw.assist ? 1.3 : 1) : null;
  drawRails(ctx, view, claw);
  drawChute(ctx, view);
  const visible = world.items.filter(item => item.delay <= 0 && item.state !== 'held' && item.state !== 'gone');
  const ordered = visible.sort((a,b) => b.z - a.z || a.y - b.y);
  const hitboxes = [];
  for (const item of ordered) {
    const token = item.app.token;
    if (!token) continue;
    const floor = surfaceAt(world.items,item.x,item.z,WORLD.D*.8,{exclude:item,below:item.y+.01}).height;
    const shadow = project(view,item.x,floor,item.z);
    ellipse(ctx, shadow.x, shadow.y, shadow.unitX*shadow.scale*R*.92, shadow.unitX*shadow.scale*R*.29, '#15233255');
    const p = project(view,item.x,item.y + WORLD.H/2,item.z);
    const size = tileSize(p,token);
    ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(Math.max(-.1, Math.min(.1, item.tilt * .46)));
    paintToken(ctx, token, size, hit?.item === item);
    ctx.restore();
    if (item.state !== 'chute') hitboxes.push({
      x:p.x+offset,y:p.y,w:size+6,h:size+6,item,
    });
  }
  drawChute(ctx,view,true);
  if (claw.state !== 'attract') {
    const floor=surfaceAt(world.items,claw.x,claw.z,R).height;
    const shadow=project(view,claw.x,Math.min(floor,claw.y),claw.z);
    const radius=R*.53*shadow.unitX*shadow.scale;
    ellipse(ctx,shadow.x,shadow.y,radius,radius*.38,'#1c283680','#ffe0a7',1.35);
  }
  drawClaw(ctx,view,claw);
  ctx.restore();
  return hitboxes;
}

export function hitToken(boxes,x,y) {
  return [...boxes].reverse().find(box => Math.abs(box.x-x) <= box.w/2 && Math.abs(box.y-y) <= box.h/2)?.item || null;
}
