// The place itself: sky, moon, hills, bank, grass, willow. The parts that never move
// are painted once per window size; the parts that sway are drawn every frame.

const SKY = [[0, '#0a1036'], [.22, '#17286a'], [.42, '#36529a'], [.57, '#7379b4'], [.68, '#bb8fae'], [.78, '#e3a596'], [1, '#e8b890']].map(([p, c]) => [p, hex(c)]);

function layout(W, H) {
  const tall = H > W, y0 = Math.round(H * (tall ? .7 : .715));
  const small = Math.min(W, H);
  return {
    W, H, tall, y0,
    bankTop: x => y0 - H * .074 - Math.sin(x / W * 3.1 + .35) * H * .026 - Math.sin(x / W * 8.3 + 1) * H * .011 - Math.sin(x / W * 21) * H * .004,
    shore: x => y0 + 7 + Math.sin(x * .0063 + 1) * 4 + Math.sin(x * .021) * 2,
    skyLine: H * .17,                                      // touches above this light a star
    unit: clamp(Math.sqrt(W * H) * .046, 25, 60),
    moon: { x: W * (tall ? .6 : .585), y: H * (tall ? .33 : .3), r: clamp(small * .078, 28, 78) },
  };
}

function paintBackdrop(L, q) {
  const { W, H, y0, moon } = L, c = makeCanvas(W * q, H * q), g = c.getContext('2d'), rand = rng(41);
  g.scale(q, q);

  // Sky, lit from the moon
  g.save();
  g.beginPath(); g.rect(0, 0, W, y0 + 1); g.clip();
  const sky = g.createLinearGradient(0, 0, 0, y0);
  for (const [p, col] of SKY) sky.addColorStop(p, rgba(col));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, y0 + 1);
  for (let i = 0, n = Math.min(420, W * H / 2600); i < n; i++) {
    const y = rand() ** 1.5 * y0 * .72;
    g.globalAlpha = (.12 + rand() * .5) * (1 - y / y0);
    g.fillStyle = rand() < .3 ? '#ffe9cf' : '#dcefff';
    g.beginPath(); g.arc(rand() * W, y, .35 + rand() ** 3 * .95, 0, TAU); g.fill();
  }
  g.globalCompositeOperation = 'lighter';
  for (let i = 0, n = L.tall ? 20 : 34; i < n; i++) {      // brighter stars, big enough to catch a brush
    const x = rand() * W, y = rand() ** 1.3 * y0 * .56, r = L.unit * (.03 + rand() ** 2 * .055), c = rand() < .35 ? [255, 214, 170] : [206, 226, 255];
    if (Math.hypot(x - moon.x, y - moon.y) < moon.r * 2.4) continue;
    drawGlow(g, c, x, y, r * 7, .5);
    drawGlow(g, [255, 250, 236], x, y, r * 2.1, 1);
  }
  drawGlow(g, hex('#d9a878'), moon.x, moon.y, moon.r * 8, .3);
  drawGlow(g, hex('#f0c890'), moon.x, moon.y, moon.r * 3.6, .34);
  drawGlow(g, hex('#e08a80'), moon.x, y0 - H * .1, W * .5, .22, H * .16);
  g.globalCompositeOperation = 'source-over';
  // Long clouds, dusky above and lit from the moon's side
  for (const [cx, cy, w, h, a] of [[.18, .3, .3, .026, .5], [.36, .44, .26, .02, .55], [.62, .52, .36, .024, .6], [.9, .4, .3, .03, .5], [.06, .55, .26, .02, .55], [.8, .62, .3, .016, .5]]) {
    for (let i = 0; i < 22; i++) {
      const u = rand() * 2 - 1, x = (cx + u * w * .5) * W, y = cy * y0 + (rand() - .5) * H * h * 1.4 * (1 - u * u), r = W * w * (.1 + rand() * .13) * (1.1 - Math.abs(u) * .6);
      drawGlow(g, hex('#4a4a86'), x, y + H * h * .5, r, a * .55, H * h * .9);
      const near = Math.exp(-Math.hypot(x - moon.x, y - moon.y) / (H * .4));
      drawGlow(g, mix(hex('#b98fb4'), hex('#ffd9a8'), near), x, y - H * h * .1, r * .85, a * (.3 + .5 * near), H * h * .45);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  const face = g.createRadialGradient(moon.x - moon.r * .3, moon.y - moon.r * .35, moon.r * .1, moon.x, moon.y, moon.r);
  face.addColorStop(0, '#fdeec6'); face.addColorStop(.6, '#f6dca2'); face.addColorStop(1, '#e9b878');
  g.fillStyle = face;
  g.beginPath(); g.arc(moon.x, moon.y, moon.r, 0, TAU); g.fill();
  g.save();
  g.clip();
  for (const [x, y, r, a] of [[-.35, -.25, .34, .2], [.05, -.42, .24, .16], [-.12, .12, .28, .15], [.38, .02, .22, .16], [.2, .42, .3, .1], [-.5, .3, .18, .1]]) {
    const s = g.createRadialGradient(moon.x + x * moon.r, moon.y + y * moon.r, 0, moon.x + x * moon.r, moon.y + y * moon.r, r * moon.r);
    s.addColorStop(0, `rgba(150,134,128,${a * 1.5})`); s.addColorStop(.6, `rgba(150,134,128,${a * 1.1})`); s.addColorStop(1, 'rgba(150,134,128,0)');
    g.fillStyle = s;
    g.fillRect(moon.x - moon.r, moon.y - moon.r, moon.r * 2, moon.r * 2);
  }
  g.restore();

  // Hills and trees, each layer nearer and darker, with mist pooled between them
  const ridge = (base, amp, seed, col, trees) => {
    const f = x => base - amp * (.55 * Math.sin(x / W * 3.3 + seed) + .3 * Math.sin(x / W * 7.1 + seed * 2.3) + .15 * Math.sin(x / W * 17 + seed * 5));
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, y0 + 2);
    for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, f(x));
    g.lineTo(W + 8, y0 + 2); g.closePath(); g.fill();
    if (trees) {
      g.beginPath();
      for (let x = -20; x < W + 20; x += trees * (.35 + rand() * .7)) {
        const wood = Math.sin(x / W * 11 + seed) + Math.sin(x / W * 4.3 + seed * 3);
        if (wood < -.35) continue;
        const s = trees * (.5 + rand() * .75), y = f(x) + s * .25;
        if (rand() < .13) {                                // the odd slim poplar among round crowns
          g.moveTo(x + s * .24, y); g.ellipse(x, y - s * .95, s * .22, s * 1.25, 0, 0, TAU);
        } else for (let k = 0; k < 7; k++) {
          const low = k === 6, cx = low ? x : x + (rand() - .5) * s * 1.1, cy = low ? y - s * .1 : y - rand() * s * .8, cr = low ? s * .55 : s * (.2 + rand() * .26);
          g.moveTo(cx + cr, cy); g.arc(cx, cy, cr, 0, TAU);
        }
      }
      g.fill();
    }
    return f;
  };
  const haze = (y, h, a, col = '196,170,200') => {
    const m = g.createLinearGradient(0, y - h, 0, y + h * .5);
    m.addColorStop(0, `rgba(${col},0)`); m.addColorStop(.75, `rgba(${col},${a})`); m.addColorStop(1, `rgba(${col},${a * .8})`);
    g.fillStyle = m;
    g.fillRect(0, y - h, W, h * 1.5);
  };
  ridge(y0 - H * .2, H * .035, 1.2, '#7276ac');
  haze(y0 - H * .15, H * .08, .2);
  ridge(y0 - H * .155, H * .022, 3.9, '#4b538c', H * .026);
  haze(y0 - H * .11, H * .07, .24, '226,176,176');
  const near = ridge(y0 - H * .115, H * .018, 5.4, '#2a3666', H * .045);
  // Someone's home, far away, with the light still on
  const hx = W * (L.tall ? .2 : .255), hy = near(hx) + 2, hs = H * .02;
  g.fillStyle = '#1c2450';
  g.beginPath();
  g.moveTo(hx - hs, hy); g.lineTo(hx - hs, hy - hs * .8); g.lineTo(hx - hs * 1.25, hy - hs * .75); g.lineTo(hx - hs * .1, hy - hs * 1.75);
  g.lineTo(hx + hs * .5, hy - hs * 1.25); g.lineTo(hx + hs * .5, hy - hs * 1.75); g.lineTo(hx + hs * .75, hy - hs * 1.75);
  g.lineTo(hx + hs * .75, hy - hs); g.lineTo(hx + hs * 1.15, hy - hs * .75); g.lineTo(hx + hs * .95, hy - hs * .8); g.lineTo(hx + hs * .95, hy);
  g.fill();
  g.fillStyle = '#ffd595';
  g.fillRect(hx - hs * .5, hy - hs * .72, hs * .36, hs * .42);
  g.fillRect(hx + hs * .2, hy - hs * .72, hs * .36, hs * .42);
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, hex('#ffbf70'), hx, hy - hs * .5, hs * 2.8, .5);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  haze(y0 - H * .075, H * .05, .3, '190,160,190');
  g.restore();

  // The bank: solid ground from its crest down to the waterline
  const bank = g.createLinearGradient(0, y0 - H * .115, 0, y0 + 8);
  bank.addColorStop(0, '#3f6c62'); bank.addColorStop(.35, '#27505a'); bank.addColorStop(.85, '#12304a'); bank.addColorStop(1, '#0a1a38');
  g.fillStyle = bank;
  g.beginPath(); g.moveTo(-5, L.bankTop(0));
  for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, L.bankTop(x));
  for (let x = W + 6; x >= -6; x -= 6) g.lineTo(x, L.shore(x));
  g.closePath(); g.fill();
  g.save();
  g.clip();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, hex('#a9c3a0'), moon.x, L.bankTop(moon.x), W * .4, .26, H * .05);
  g.restore();
  g.globalAlpha = 1;
  // Stones along the water
  for (let x = rand() * 60; x < W; x += 26 + rand() ** 2 * 190) {
    const s = 3 + rand() ** 2 * 11, y = L.shore(x) - s * .1, st = g.createLinearGradient(0, y - s * .7, 0, y + s * .4);
    st.addColorStop(0, '#8f93b0'); st.addColorStop(.5, '#3a4570'); st.addColorStop(1, '#101c3c');
    g.fillStyle = st;
    g.beginPath(); g.ellipse(x, y, s, s * .55, (rand() - .5) * .3, 0, TAU); g.fill();
  }
  return c;
}

// Grass, in three rows so flowers can stand among it.
function growGrass(L) {
  const { W, H, y0 } = L, rand = rng(77), step = clamp(W / 260, 2.6, 5.2);
  const rows = [
    { lo: -.02, hi: .3, h: .04, col: ['#7d9a6c', '#45766f'] },
    { lo: .3, hi: .72, h: .036, col: ['#41735a', '#2c5874'] },
    { lo: .74, hi: 1.02, h: .046, col: ['#1f4750', '#1b3462'] },
  ];
  return rows.map(r => r.col.map(col => {
    const blades = [];
    for (let x = -10; x < W + 10; x += step * (.6 + rand() * 1.9)) {
      const clump = .55 + .45 * Math.sin(x * .021 + r.lo * 9) * Math.sin(x * .0077 + 2) + rand() * .35;
      const top = L.bankTop(x), bottom = L.shore(x), d = lerp(r.lo, r.hi, rand());
      blades.push({ x, y: lerp(top, bottom, d) + 2, h: H * r.h * (.35 + clump * .8), lean: (rand() - .5) * .8, w: .8 + rand() * 1.05, p: rand() * 6 });
    }
    return { col, blades };
  }));
}

function drawGrass(g, row, wind, t) {
  for (const { col, blades } of row) {
    g.fillStyle = col;
    g.beginPath();
    for (const b of blades) {
      const s = b.lean + wind(b.x) * 1.5 + Math.sin(t * 1.3 + b.p) * .05, tx = b.x + s * b.h * .7, ty = b.y - b.h * (1 - Math.min(.4, s * s * .22));
      const mx = b.x + s * b.h * .16, my = b.y - b.h * .55;
      g.moveTo(b.x - b.w, b.y);
      g.quadraticCurveTo(mx - b.w * .6, my, tx, ty);
      g.quadraticCurveTo(mx + b.w * .6, my, b.x + b.w, b.y);
    }
    g.fill();
  }
}

// Wildflowers in drifts, little more than touches of colour among the blades.
const MEADOW = ['#ffd98a', '#f08ea6', '#8fb0ff', '#ffe6cf', '#ff9f6a', '#b795f5'].map(hex);
function growMeadow(L) {
  const { W, H } = L, rand = rng(303), rows = [[], [], []];
  for (let d = 0, drifts = Math.round(clamp(W / 62, 7, 26)); d < drifts; d++) {
    const cx = rand() * W, wide = L.unit * (.7 + rand() * 1.9), n = rand() * MEADOW.length | 0, c = MEADOW[n], row = rand() * 3 | 0;
    for (let i = 0, m = 5 + rand() * 11; i < m; i++) {
      const x = cx + (rand() + rand() - 1) * wide * 1.6, z = (row + rand()) / 3;
      rows[row].push({ n, x, y: lerp(L.bankTop(x), L.shore(x) - 6, z) - H * (.012 + rand() * .03), r: L.unit * (.035 + rand() * .05) * (.8 + z * .5), c: mix(c, [255, 240, 225], rand() * .3), h: H * .03 });
    }
  }
  return rows;
}
function drawMeadow(g, row, wind) {
  for (const f of row) {
    const x = f.x + wind(f.x) * f.h * 1.2;
    g.fillStyle = rgba(f.c, .8);
    g.beginPath(); g.ellipse(x, f.y, f.r * 1.25, f.r, 0, 0, TAU); g.fill();
  }
}

// Willow branches hanging in from the top right.
function growWillow(L) {
  const { W, H } = L, rand = rng(12), strands = [], reach = L.tall ? W * .34 : Math.min(W * .27, H * .62);
  const n = Math.round(clamp(reach / 8.5, 13, 44));
  for (let i = 0; i < n; i++) {
    const u = (i + rand() * .8) / n;                       // 0 at the tip of the bough, 1 at the edge
    const x = W - reach + u * (reach + 24), len = H * lerp(.13, .47, u ** .8) * (.62 + rand() * .5), leaves = [];
    for (let s = .05; s < 1; s += (5.5 + rand() * 3) / len) leaves.push([s, rand() < .5 ? -1 : 1, L.unit * (.2 + rand() * .22) + 3, rand() * .5]);
    strands.push({ x, y: -14 - (1 - u) * 6, len, leaves, p: rand() * 6, near: rand() < .5 });
  }
  return strands;
}

function drawWillow(g, strands, wind, t) {
  for (const near of [false, true]) {
    g.beginPath();
    const stems = new Path2D();
    for (const s of strands) {
      if (s.near !== near) continue;
      const a = wind(s.x) * .55 + Math.sin(t * .5 + s.p) * .022;
      const at = k => [s.x + a * s.len * k * k + Math.sin(k * 3.2 + s.p + t * .35) * 3.5 * k, s.y + s.len * k];
      stems.moveTo(s.x, s.y);
      for (let k = .125; k <= 1.001; k += .125) stems.lineTo(...at(k));
      for (const [k, side, l, turn] of s.leaves) {
        const [x, y] = at(k), size = l * (1.1 - k * .45), ang = Math.PI / 2 - side * (.42 + turn) - a * k * 1.6;
        const dx = Math.cos(ang) * size, dy = Math.sin(ang) * size, nx = -dy * .24, ny = dx * .24;
        g.moveTo(x, y);
        g.quadraticCurveTo(x + dx * .45 + nx, y + dy * .45 + ny, x + dx, y + dy);
        g.quadraticCurveTo(x + dx * .45 - nx, y + dy * .45 - ny, x, y);
      }
    }
    g.fillStyle = look !== 'painted' ? (near ? '#0d1c26' : '#29474a') : near ? '#101d40' : '#2a4a72';
    g.fill();
    g.strokeStyle = look !== 'painted' ? (near ? '#0b1722' : '#223a40') : near ? '#101f3e' : '#243e64';
    g.lineWidth = look !== 'painted' ? 1.1 : 2;
    g.stroke(stems);
  }
}

// Slow banks of mist, moonlit.
const MIST = [[.1, .5, .34, .05], [.42, .8, .4, .035], [.7, .2, .3, .045], [.95, .65, .36, .03]];
function drawMist(g, L, t) {
  const { W, H, y0 } = L, col = [226, 198, 212];
  MIST.forEach(([x, d, w, speed], i) => {
    const span = 1 + w * 2, px = ((x + t * speed * .09) % span + span) % span - w;
    drawGlow(g, col, px * W, y0 - H * (.09 + d * .06), W * w, .2 + .06 * Math.sin(t * .11 + i), H * .06);
  });
  g.globalAlpha = 1;
}
