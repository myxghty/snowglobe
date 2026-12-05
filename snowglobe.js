const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");

let cx, cy, R;
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  cx = canvas.width / 2;
  cy = canvas.height / 2 - 40;
  R = Math.min(canvas.width, canvas.height) * 0.33;
}
window.addEventListener("resize", resize);
resize();

// ---- Settings (in globe units) ----
const gravity = 0.0003;   // gravity's strength
const drag = 0.96;        // slwowing the snowflakes
const wall = 0.97;        // rim of glass that the snowflake follows
const cols = 60;
const flake_h = 0.005;    // size
const pile = new Array(cols).fill(0); // pile heights
const slide = flake_h * 2; // checking for sliding to neighbor columns
const inertia = 0.6;      // inertia
const jolt_min = 0.01;    // inertia but better
const floor_y = 0.78;
const tree_slide = 0.2;   // snow sliding off the tree
const tree_snow_max = 0.05; // snow limit on tree


// ---- Pine tree inside the globe ----
// Three triangles, bottom tier first. top/bottom = y, hw = half width
const treeTiers = [
  { top: 0.30,  bottom: 0.72, hw: 0.28 },
  { top: 0.12,  bottom: 0.50, hw: 0.21 },
  { top: -0.05, bottom: 0.30, hw: 0.15 }
];

let offX = 0, offY = 0;
let targetX = 0, targetY = 0;
let prevX = 0, prevY = 0;
let prevVX = 0, prevVY = 0;
let dragging = false;
let grabX = 0, grabY = 0;

function colOf(x) {
  const c = Math.floor((x + 1) / 2 * cols);
  return Math.max(0, Math.min(cols - 1, c));
}

function glassY(x) {
  return Math.sqrt(Math.max(0, wall * wall - x * x));
}

function treeY(x) {
  const ax = Math.abs(x);
  let best = Infinity;
  for (const T of treeTiers) {
    if (ax < T.hw) {
      const y = T.top + (ax / T.hw) * (T.bottom - T.top);
      if (y < best) best = y;
    }
  }
  return best;
}

function groundY(x) {
  return Math.min(glassY(x), floor_y, treeY(x));
}

function onTree(c) {
  const x = colX(c);
  return treeY(x) < Math.min(glassY(x), floor_y);
}

function colX(c) {
  return (c + 0.5) / cols * 2 - 1;
}

function surfaceY(c) {
  return groundY(colX(c)) - pile[c];
}

const flakes = [];
for (let i = 0; i < 1000; i++) {
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.sqrt(Math.random());
  flakes.push({
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
    vx: 0,
    vy: 0,
    size: 1 + Math.random() * 2.5,
    phase: Math.random() * Math.PI * 2,
    settled: false,
    sliding: false
  });
}

function shake(strength) {
  pile.fill(0);
  for (const f of flakes) {
    f.settled = false;
    f.sliding = false;
    f.vx += (Math.random() * 2 - 1) * strength;
    f.vy += (Math.random() * 2 - 1) * strength;
  }
}

function updateGlobe() {
  if (dragging) {
    offX += (targetX - offX) * 0.6;
    offY += (targetY - offY) * 0.6;
  } else {
    offX *= 0.85;
    offY *= 0.85;
  }

  const vx = offX - prevX;
  const vy = offY - prevY;

  const ax = (vx - prevVX) / R;
  const ay = (vy - prevVY) / R;

  prevX = offX;
  prevY = offY;
  prevVX = vx;
  prevVY = vy;

  const jolt = Math.hypot(ax, ay);
  if (jolt > jolt_min) {
    shake(jolt * 0.5);
  }

  for (const f of flakes) {
    if (f.settled) continue;
    f.vx -= ax * inertia;
    f.vy -= ay * inertia;
  }
}

let t = 0;
function update() {
  t += 0.02;
  for (const f of flakes) {
    if (f.settled) continue;

    f.vy += gravity;
    f.vx *= drag;
    f.vy *= drag;

    const drift = f.sliding ? 0 : Math.sin(t + f.phase) * 0.0006;
    f.x += f.vx + drift;
    f.y += f.vy;

    const d = Math.hypot(f.x, f.y);
    if (d > wall) {
      const nx = f.x / d, ny = f.y / d;
      f.x = nx * wall;
      f.y = ny * wall;
      const out = f.vx * nx + f.vy * ny;
      if (out > 0) {
        f.vx -= out * nx * 1.5;
        f.vy -= out * ny * 1.5;
      }
    }

    let c = colOf(f.x);
    const top = groundY(f.x) - pile[c];
    if (f.y > top) {
      let s = slide;
      if (onTree(c)) {
        const tip = Math.abs(colX(c)) < 0.04;
        s = (tip || pile[c] > tree_snow_max) ? 0 : tree_slide;
      }
      let best = c;
      if (c > 0 && surfaceY(c - 1) > surfaceY(best) + s) best = c - 1;
      if (c < cols - 1 && surfaceY(c + 1) > surfaceY(best) + s) best = c + 1;

      if (best !== c) {
        const drop = surfaceY(best) - top;
        const dir = best - c;
        f.x = colX(best) + (Math.random() - 0.5) * (1 / cols);
        f.y = top;
        f.vy = 0;
        if (drop > 0.05) {
          f.vx = dir * (0.001 + Math.random() * 0.002);
          f.sliding = false;
        } else {
          f.vx = 0;
          f.sliding = true;
        }
        continue;
      }

      let sx = colX(c) + (Math.random() - 0.5) * (2 / cols);
      if (Math.abs(groundY(sx) - groundY(colX(c))) > 0.05) sx = colX(c);
      f.x = sx;
      f.y = groundY(sx) - pile[c];
      f.vx = 0;
      f.vy = 0;
      pile[c] += flake_h * 0.5 + Math.random() * flake_h * 0.5;
      f.settled = true;
      f.sliding = false;
    }
  }
}

function drawRoom() {
  const W = canvas.width;
  const H = canvas.height;
  const floorY = cy + R * 0.75;

  const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
  wallGrad.addColorStop(0, "#2e1f2b");
  wallGrad.addColorStop(1, "#5a3a33");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, floorY);

  const floor = ctx.createLinearGradient(0, floorY, 0, H);
  floor.addColorStop(0, "#4a2e1e");
  floor.addColorStop(1, "#24160e");
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, W, H - floorY);

  drawWindow(cx + R * 0.55, Math.max(10, cy - R * 1.3), R * 0.9, R * 0.9);
  drawFireplace(cx - R * 2.0, floorY);
  drawXmasTree(cx + R * 2.05, floorY);
  drawSofa(cx, floorY);

  const glow = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 3);
  glow.addColorStop(0, "rgba(255, 190, 110, 0.2)");
  glow.addColorStop(1, "rgba(255, 190, 110, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const backY = cy + R * 1.1, frontY = cy + R * 1.4;
  const backHW = R * 1.35, frontHW = R * 1.55;
  const top = ctx.createLinearGradient(0, backY, 0, frontY);
  top.addColorStop(0, "#7a4e25");
  top.addColorStop(1, "#9a6532");
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(cx - backHW, backY);
  ctx.lineTo(cx + backHW, backY);
  ctx.lineTo(cx + frontHW, frontY);
  ctx.lineTo(cx - frontHW, frontY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#6b4220";
  ctx.fillRect(cx - frontHW, frontY, frontHW * 2, R * 0.1);
  ctx.fillStyle = "#5a361a";
  ctx.fillRect(cx - frontHW + R * 0.12, frontY + R * 0.1, R * 0.14, H);
  ctx.fillRect(cx + frontHW - R * 0.26, frontY + R * 0.1, R * 0.14, H);
}

function drawWindow(x, y, w, h) {
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, "#0b1026");
  sky.addColorStop(1, "#24305e");
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = "#f5f0d0";
  ctx.beginPath();
  ctx.arc(x + w * 0.7, y + h * 0.3, w * 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#7a5230";
  ctx.lineWidth = 8;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
}

function drawFireplace(x, floorY) {
  const w = R * 1.1, h = R * 1.2;

  const chW = w * 0.75;
  ctx.fillStyle = "#6a3328";
  ctx.fillRect(x - chW / 2, 0, chW, floorY - h);
  drawBricks(x - chW / 2, 0, chW, floorY - h);

  ctx.fillStyle = "#7a3b2e";
  ctx.fillRect(x - w / 2, floorY - h, w, h);
  drawBricks(x - w / 2, floorY - h, w, h);

  ctx.fillStyle = "#4a2c1a";
  ctx.fillRect(x - w / 2 - R * 0.08, floorY - h - R * 0.08, w + R * 0.16, R * 0.1);

  const ow = w * 0.6, oh = h * 0.55;
  ctx.fillStyle = "#1a0d08";
  ctx.fillRect(x - ow / 2, floorY - oh, ow, oh);

  let middleH = 0;
  for (let i = 0; i < 3; i++) {
    const fx = x + (i - 1) * ow * 0.22;
    const fh = oh * (0.45 + 0.12 * Math.sin(t * 6 + i * 2) + 0.06 * Math.sin(t * 9 + i));
    drawFlame(fx, floorY, ow * 0.13, fh, "#ff6a1f");
    if (i === 1) middleH = fh;
  }
  drawFlame(x, floorY, ow * 0.07, middleH * 0.6, "#ffd36b");

  const glow = ctx.createRadialGradient(x, floorY - oh * 0.3, 0, x, floorY - oh * 0.3, R * 1.3);
  glow.addColorStop(0, "rgba(255, 120, 40, 0.3)");
  glow.addColorStop(1, "rgba(255, 120, 40, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - R * 1.3, floorY - R * 1.6, R * 2.6, R * 2.6);
}

function drawFlame(x, baseY, halfW, height, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - halfW, baseY);
  ctx.quadraticCurveTo(x - halfW, baseY - height * 0.5, x, baseY - height);
  ctx.quadraticCurveTo(x + halfW, baseY - height * 0.5, x + halfW, baseY);
  ctx.fill();
}

function drawBricks(x, y, w, h) {
  const bh = R * 0.06;
  const bw = R * 0.14;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  let row = 0;
  for (let yy = y; yy < y + h; yy += bh) {
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy);
    const shift = row % 2 === 0 ? 0 : bw / 2;
    for (let xx = x + shift; xx < x + w; xx += bw) {
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx, Math.min(yy + bh, y + h));
    }
    row++;
  }
  ctx.stroke();
}

const treeLights = [];
const lightColors = ["#ff4d4d", "#ffd84d", "#4dc3ff", "#7dff6b", "#ff7ae0"];
for (let i = 0; i < 25; i++) {
  treeLights.push({
    u: Math.random() * 2 - 1,
    v: 0.05 + Math.random() * 0.8,
    color: lightColors[i % lightColors.length],
    phase: Math.random() * Math.PI * 2
  });
}

function drawXmasTree(x, floorY) {
  const h = R * 1.7, w = R * 1.0;
  const baseY = floorY - R * 0.15;

  ctx.fillStyle = "#5a361a";
  ctx.fillRect(x - R * 0.06, baseY, R * 0.12, R * 0.15);

  ctx.fillStyle = "#1f5a2e";
  for (let i = 0; i < 3; i++) {
    const bottom = baseY - i * h * 0.25;
    const tierW = w * (1 - i * 0.25);
    ctx.beginPath();
    ctx.moveTo(x - tierW / 2, bottom);
    ctx.lineTo(x + tierW / 2, bottom);
    ctx.lineTo(x, bottom - h * 0.4);
    ctx.closePath();
    ctx.fill();
  }

  for (const L of treeLights) {
    const halfW = (w / 2) * (1 - L.v) * 0.85;
    const lx = x + L.u * halfW;
    const ly = baseY - L.v * h * 0.9;
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 1.5 + L.phase);
    ctx.fillStyle = L.color;
    ctx.beginPath();
    ctx.arc(lx, ly, R * 0.025, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffd84d";
  drawStar(x, baseY - h * 0.9, R * 0.08);
  drawPresent(x - R * 0.32, floorY, R * 0.2, "#c0392b");
  drawPresent(x + R * 0.3,  floorY, R * 0.16, "#2e6fd1");
}

function drawStar(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPresent(x, floorY, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - s / 2, floorY - s, s, s);
  ctx.fillStyle = "#f5d76e";
  ctx.fillRect(x - s * 0.08, floorY - s, s * 0.16, s);
  ctx.fillRect(x - s / 2, floorY - s * 0.58, s, s * 0.16);
}

function drawSofa(x, floorY) {
  const w = R * 2.6;

  ctx.fillStyle = "#2a1a12";
  ctx.fillRect(x - w / 2 + R * 0.1, floorY - R * 0.1, R * 0.06, R * 0.1);
  ctx.fillRect(x + w / 2 - R * 0.16, floorY - R * 0.1, R * 0.06, R * 0.1);

  ctx.fillStyle = "#6e1f2b";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, floorY - R * 0.85, w, R * 0.6, R * 0.1);
  ctx.fill();

  ctx.fillStyle = "#8e2a3a";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, floorY - R * 0.35, w, R * 0.25, R * 0.06);
  ctx.fill();

  ctx.fillStyle = "#5e1a24";
  ctx.beginPath();
  ctx.roundRect(x - w / 2 - R * 0.15, floorY - R * 0.55, R * 0.25, R * 0.45, R * 0.08);
  ctx.roundRect(x + w / 2 - R * 0.1,  floorY - R * 0.55, R * 0.25, R * 0.45, R * 0.08);
  ctx.fill();
}

function drawGlobeTree() {
  ctx.fillStyle = "#4a2c18";
  ctx.fillRect(cx - R * 0.035, cy + R * 0.68, R * 0.07, R * (floor_y - 0.68));
  for (const T of treeTiers) {
    const g = ctx.createLinearGradient(cx - T.hw * R, 0, cx + T.hw * R, 0);
    g.addColorStop(0, "#1d4d2a");
    g.addColorStop(0.5, "#2f7a3e");
    g.addColorStop(1, "#163d21");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - T.hw * R, cy + T.bottom * R);
    ctx.lineTo(cx + T.hw * R, cy + T.bottom * R);
    ctx.lineTo(cx, cy + T.top * R);
    ctx.closePath();
    ctx.fill();
  }

}

function drawGlobeStar() {
  ctx.fillStyle = "#ffd84d";
  drawStar(cx, cy - R * 0.07, R * 0.05);
}

function drawBase() {
  const wood = ctx.createLinearGradient(cx - R * 0.95, 0, cx + R * 0.95, 0);
  wood.addColorStop(0, "#3e2414");
  wood.addColorStop(0.5, "#8b5a2b");
  wood.addColorStop(1, "#3e2414");
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * 0.8, R * 0.75, R * 0.05, 0, 0, Math.PI);
  ctx.lineTo(cx - R * 0.95, cy + R * 1.25);
  ctx.lineTo(cx + R * 0.95, cy + R * 1.25);
  ctx.closePath();
  ctx.fill();

  const baseHW = (y) => 0.75 + (y - 0.8) / 0.45 * 0.2;
  const g1 = 0.9, g2 = 0.97;
  const gold = ctx.createLinearGradient(cx - R * 0.85, 0, cx + R * 0.85, 0);
  gold.addColorStop(0, "#7a5c14");
  gold.addColorStop(0.5, "#f2d16b");
  gold.addColorStop(1, "#7a5c14");
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(cx - R * baseHW(g1), cy + R * g1);
  ctx.lineTo(cx + R * baseHW(g1), cy + R * g1);
  ctx.lineTo(cx + R * baseHW(g2), cy + R * g2);
  ctx.lineTo(cx - R * baseHW(g2), cy + R * g2);
  ctx.closePath();
  ctx.fill();
}

function drawSnowGround() {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R * wall, 0, Math.PI * 2);
  ctx.clip();
  const snow = ctx.createLinearGradient(0, cy + R * (floor_y - 0.05), 0, cy + R * (floor_y + 0.06));
  snow.addColorStop(0, "#c9d4e4");
  snow.addColorStop(1, "#ffffff");
  ctx.fillStyle = snow;
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * (floor_y + 0.01), R * 0.62, R * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBaseTop() {
  const face = ctx.createLinearGradient(0, cy + R * 0.75, 0, cy + R * 0.85);
  face.addColorStop(0, "#2a170c");
  face.addColorStop(1, "#5a3820");
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * 0.8, R * 0.75, R * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawRoom();
  ctx.save();
  ctx.translate(offX, offY);

  const glass = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
  glass.addColorStop(0, "rgba(180, 220, 255, 0.30)");
  glass.addColorStop(1, "rgba(50, 90, 150, 0.55)");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  drawBaseTop();
  drawSnowGround();
  drawGlobeTree();
  ctx.fillStyle = "white";
  for (const f of flakes) {
    ctx.beginPath();
    ctx.arc(cx + f.x * R, cy + f.y * R, f.size, 0, Math.PI * 2);
    ctx.fill();
  }
  drawGlobeStar();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.85, Math.PI * 1.1, Math.PI * 1.4);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.45, cy - R * 0.5, R * 0.1, R * 0.045, -0.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 220, 170, 0.25)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.93, Math.PI * 0.05, Math.PI * 0.4);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  drawBase();

  ctx.restore();
}

const STEP = 1000 / 60;
let last = performance.now();
let acc = 0;
function loop(now) {
  acc += Math.min(now - last, 100);
  last = now;
  while (acc >= STEP) {
    updateGlobe();
    update();
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

canvas.addEventListener("pointerdown", (e) => {

  const dx = e.clientX - (cx + offX);
  const dy = e.clientY - (cy + offY);

  if (Math.hypot(dx, dy) < R * 1.25) {
    dragging = true;
    grabX = e.clientX - offX;
    grabY = e.clientY - offY;
    targetX = offX;
    targetY = offY;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  targetX = e.clientX - grabX;
  targetY = e.clientY - grabY;
});

function letGo() {
  dragging = false;
  canvas.style.cursor = "grab";
}
canvas.addEventListener("pointerup", letGo);
canvas.addEventListener("pointercancel", letGo);