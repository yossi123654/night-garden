// The living look: the same place as scenery.js, but seen rather than painted.
// Trees are built from leaves, distance softens, and the sky comes from the shader in water.js.

const toMoon = (L, x, y) => { const dx = L.moon.x - x, dy = L.moon.y - y, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d, Math.exp(-Math.abs(dx) / (L.W * .3))]; };

function leafyTree(g, L, rand, x, y, s, dark, lit, slim) {
  const [mx, my, near] = toMoon(L, x, y), lobes = [];
  const rim = mix(lit, [255, 214, 170], near * .5);
  if (slim) for (let i = 0; i < 9; i++) lobes.push([x + (rand() - .5) * s * .1, y - s * (.2 + i * .27), s * .24 * Math.sin(Math.PI * (.2 + i / 9 * .75))]);
  else for (let i = 0, n = 6 + rand() * 4; i < n; i++) lobes.push([x + (rand() + rand() - 1) * s * .75, y - s * (.32 + rand() * .75), s * (.24 + rand() * .2)]);
  g.strokeStyle = rgba(dark); g.lineWidth = s * .09;
  g.beginPath(); g.moveTo(x, y + s * .1); g.lineTo(x, y - s * .6); g.stroke();
  g.fillStyle = rgba(dark);
  g.beginPath(); for (const [lx, ly, r] of lobes) { g.moveTo(lx + r * .9, ly); g.arc(lx, ly, r * .88, 0, TAU); } g.fill();
  const leaves = [];
  for (let i = 0; i < 190; i++) {
    const [lx, ly, r] = lobes[rand() * lobes.length | 0], a = rand() * TAU, k = Math.sqrt(rand()) * .92;
    const dx = Math.cos(a) * k, dy = Math.sin(a) * k;
    leaves.push([lx + dx * r, ly + dy * r, clamp((dx * mx + dy * my) * .55 + .22 + (rand() - .5) * .4), s * (.022 + rand() * .034)]);
  }
  leaves.sort((a, b) => a[2] - b[2]);
  for (const [px, py, l, r] of leaves) {
    g.fillStyle = rgba(mix(dark, rim, l * (.5 + near * .5)), .9);
    g.beginPath(); g.ellipse(px, py, r * 1.35, r * .8, rand() * 3, 0, TAU); g.fill();
  }
}

function paintLand(L, q) {
  const { W, H, y0 } = L, c = makeCanvas(W * q, H * q), g = c.getContext('2d'), rand = rng(58);
  // The distance is painted small and enlarged, so it falls out of focus by itself.
  const fq = q * .5, far = makeCanvas(W * fq, H * fq), f = far.getContext('2d');
  f.scale(fq, fq);
  f.beginPath(); f.rect(0, 0, W, y0 + 2); f.clip();
  const ridge = (base, amp, seed, top, low, trees, leaf) => {
    const at = x => base - amp * (.55 * Math.sin(x / W * 3.3 + seed) + .27 * Math.sin(x / W * 7.1 + seed * 2.3) + .12 * Math.sin(x / W * 19 + seed * 5) + .06 * Math.sin(x / W * 47 + seed));
    const m = f.createLinearGradient(0, base - amp, 0, base + H * .075);
    m.addColorStop(0, top); m.addColorStop(1, low);
    const put = [];
    if (trees) for (let x = -20; x < W + 20; x += trees * (.3 + rand() * .75)) {
      const wood = Math.sin(x / W * 11 + seed) + Math.sin(x / W * 4.3 + seed * 3);
      if (wood > -.4) put.push([x, trees * (.45 + rand() * .75), rand() < .14]);
    }
    for (const [x, s, slim] of put) leafyTree(f, L, rand, x, at(x) + s * .12, s, hex(top), hex(leaf), slim);
    f.fillStyle = m;
    f.beginPath(); f.moveTo(0, y0 + 2);
    for (let x = 0; x <= W + 6; x += 6) f.lineTo(x, at(x));
    f.lineTo(W + 6, y0 + 2); f.fill();
    return at;
  };
  const haze = (y, h, a, col) => {
    const m = f.createLinearGradient(0, y - h, 0, y + h * .6);
    m.addColorStop(0, `rgba(${col},0)`); m.addColorStop(.7, `rgba(${col},${a})`); m.addColorStop(1, `rgba(${col},${a * .6})`);
    f.globalCompositeOperation = 'source-atop'; f.fillStyle = m; f.fillRect(0, y - h, W, h * 1.6); f.globalCompositeOperation = 'source-over';
  };
  ridge(y0 - H * .205, H * .04, 1.2, '#5d6699', '#8a83ad');
  ridge(y0 - H * .172, H * .026, 2.6, '#4a5488', '#7c78a6', H * .014, '#8d8ab2');
  haze(y0 - H * .13, H * .06, .3, '196,160,182');
  ridge(y0 - H * .142, H * .022, 3.9, '#2f3a68', '#5b5f92', H * .034, '#7f82b0');
  haze(y0 - H * .1, H * .05, .28, '186,158,186');
  const near = ridge(y0 - H * .108, H * .016, 5.4, '#141f40', '#2b3863', H * .07, '#5d6d9a');
  const hx = W * (L.tall ? .2 : .255), hy = near(hx) + 3, s = H * .02;
  f.fillStyle = '#121a38';
  f.beginPath(); f.moveTo(hx - s, hy); f.lineTo(hx - s, hy - s * .8); f.lineTo(hx - s * 1.2, hy - s * .75); f.lineTo(hx - s * .1, hy - s * 1.7);
  f.lineTo(hx + s * .5, hy - s * 1.25); f.lineTo(hx + s * .5, hy - s * 1.75); f.lineTo(hx + s * .75, hy - s * 1.75); f.lineTo(hx + s * .75, hy - s); f.lineTo(hx + s * 1.15, hy - s * .75); f.lineTo(hx + s * .95, hy); f.fill();
  f.fillStyle = '#ffcf87'; f.fillRect(hx - s * .5, hy - s * .72, s * .34, s * .4); f.fillRect(hx + s * .2, hy - s * .72, s * .34, s * .4);
  f.globalCompositeOperation = 'lighter'; drawGlow(f, hex('#ff9f4a'), hx, hy - s * .5, s * 3, .5);
  g.imageSmoothingQuality = 'high';
  g.drawImage(far, 0, 0, far.width / fq * q, far.height / fq * q);

  g.scale(q, q);
  const crest = y0 - H * .115, bank = g.createLinearGradient(0, crest, 0, y0 + 10);
  bank.addColorStop(0, '#46635f'); bank.addColorStop(.3, '#254550'); bank.addColorStop(.8, '#0f2036'); bank.addColorStop(1, '#070d1f');
  g.fillStyle = bank;
  g.beginPath(); g.moveTo(-5, L.bankTop(0));
  for (let x = 0; x <= W + 6; x += 6) g.lineTo(x, L.bankTop(x));
  for (let x = W + 6; x >= -6; x -= 6) g.lineTo(x, L.shore(x));
  g.fill();
  // A deep bed of still grass under the blades that move
  g.lineCap = 'round';
  for (let i = 0, n = clamp(W * H / 170, 1500, 7000); i < n; i++) {
    const z = i / n, x = rand() * W, y = lerp(L.bankTop(x) + 2, L.shore(x), z ** .9), h = H * (.012 + .022 * rand()) * (.7 + z * .6), near = toMoon(L, x, y)[2];
    const l = (1 - z) * .6 + rand() * .35;
    g.strokeStyle = rgba(mix([14, 30, 48], mix([92, 128, 108], [186, 180, 146], near * .5), l * .85), .8);
    g.lineWidth = .7 + z * .9;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (rand() - .5) * h * .2, y - h * .6, x + (rand() - .5) * h * .9, y - h); g.stroke();
  }
  L.stones = [];
  for (let x = rand() * 60; x < W; x += 22 + rand() ** 2 * 170) {
    const r = 3 + rand() ** 2 * 12, y = L.shore(x) - r * .1; L.stones.push([x, y, r]);
    const st = g.createRadialGradient(x + r * .2, y - r * .4, 0, x, y, r * 1.1);
    st.addColorStop(0, '#9b9cb4'); st.addColorStop(.4, '#4b5270'); st.addColorStop(1, '#0c1229');
    g.fillStyle = st;
    g.beginPath(); g.ellipse(x, y, r, r * (.5 + rand() * .15), (rand() - .5) * .3, 0, TAU); g.fill();
  }
  return c;
}

// Moving grass: finer and denser than the painted kind, lit at the tips, with seed heads above.
function growField(L) {
  const { W, H } = L, rand = rng(177), step = clamp(W / 520, 1.5, 2.8);
  return [
    { lo: -.02, hi: .3, h: .036, tip: '#8ea58c', foot: '#2f4c57' },
    { lo: .28, hi: .72, h: .046, tip: '#668e74', foot: '#152c3d' },
    { lo: .72, hi: 1.02, h: .052, tip: '#3e6562', foot: '#081428' },
  ].map((r, n) => {
    const blades = [], bright = [], heads = [];
    for (let x = -10; x < W + 10; x += step * (.5 + rand() * 1.9)) {
      const clump = .6 + .4 * Math.sin(x * .021 + n * 3) * Math.sin(x * .0077 + 2) + rand() * .5, z = lerp(r.lo, r.hi, rand());
      const b = { x, y: lerp(L.bankTop(x), L.shore(x), z) + 2, h: H * r.h * (.3 + clump * .8), lean: (rand() - .5) * 1.1, w: .45 + rand() * .75, p: rand() * 6 };
      if (n === 2 && L.stones?.some(([sx, sy, r]) => Math.abs(b.x - sx) < r + 1 && b.y > sy - r * .7)) continue;   // nothing grows out of a stone
      (rand() < .05 + .22 * toMoon(L, x, 0)[2] ? bright : blades).push(b);
      if (n < 2 && rand() < .022) heads.push({ ...b, h: H * (.07 + rand() * .05), lean: (rand() - .5) * .7, w: .5 });
    }
    return { ...r, blades, bright, heads, y: L.y0 - H * (.115 - n * .03), n };
  });
}

function drawField(g, L, row, wind, t) {
  const { H } = L;
  const bend = b => { const s = b.lean + wind(b.x) * 1.7 + Math.sin(t * 1.4 + b.p) * .06; return [b.x + s * b.h * .7, b.y - b.h * (1 - Math.min(.4, s * s * .22)), b.x + s * b.h * .14, b.y - b.h * .55]; };
  const blade = b => {
    const [tx, ty, mx, my] = bend(b);
    g.moveTo(b.x - b.w, b.y); g.quadraticCurveTo(mx - b.w * .7, my, tx, ty); g.quadraticCurveTo(mx + b.w * .7, my, b.x + b.w, b.y);
  };
  const f = g.createLinearGradient(0, row.y - H * .035, 0, row.y + H * .06);
  f.addColorStop(0, row.tip); f.addColorStop(1, row.foot);
  g.fillStyle = f; g.beginPath(); row.blades.forEach(blade); g.fill();
  g.fillStyle = ['rgba(222,214,170,.62)', 'rgba(190,206,160,.5)', 'rgba(128,160,150,.42)'][row.n];
  g.beginPath(); row.bright.forEach(blade); g.fill();
  if (!row.heads.length) return;
  g.strokeStyle = 'rgba(150,152,130,.75)'; g.lineWidth = .9; g.fillStyle = 'rgba(214,194,158,.85)';
  g.beginPath();
  const seeds = new Path2D();
  for (const b of row.heads) {
    const [tx, ty, mx, my] = bend(b), a = Math.atan2(ty - my, tx - mx);
    g.moveTo(b.x, b.y); g.quadraticCurveTo(mx, my, tx, ty);
    for (let i = 0; i < 6; i++) {
      const k = i * H * .0034, side = i % 2 ? 1 : -1, x = tx - Math.cos(a) * k + side * 1.5 * Math.sin(a), y = ty - Math.sin(a) * k - side * 1.5 * Math.cos(a);
      seeds.moveTo(x + 2.3, y); seeds.ellipse(x, y, H * .0032, H * .0014, a + side * .4, 0, TAU);
    }
  }
  g.stroke(); g.fill(seeds);
}

// Small wild daisies and the like, each on its own thread of a stalk.
let daisies;
function daisySprite(n) {
  daisies ??= MEADOW.map((c, k) => {
    const s = makeCanvas(48, 48), g = s.getContext('2d'), petals = 7 + k % 4 * 2;
    g.translate(24, 24);
    for (let i = 0; i < petals; i++) {
      g.save(); g.rotate(i / petals * TAU);
      const f = g.createLinearGradient(0, 0, 0, -21);
      f.addColorStop(0, rgba(mix(c, [60, 40, 90], .45))); f.addColorStop(.5, rgba(c)); f.addColorStop(1, rgba(mix(c, [255, 250, 240], .55)));
      g.fillStyle = f; g.beginPath(); g.ellipse(0, -12.5, 24 / petals + 1.4, 9.5, 0, 0, TAU); g.fill();
      g.restore();
    }
    const m = g.createRadialGradient(-1, -2, 0, 0, 0, 6.5);
    m.addColorStop(0, '#fff0a8'); m.addColorStop(1, '#b9772f');
    g.fillStyle = m; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill();
    return s;
  });
  return daisies[n];
}
function drawWild(g, row, wind) {
  g.strokeStyle = 'rgba(94,128,104,.8)'; g.lineWidth = .9;
  g.beginPath();
  for (const f of row) { const x = f.x + wind(f.x) * f.h * 1.2; g.moveTo(f.x, f.y + f.h); g.quadraticCurveTo(f.x, f.y + f.h * .5, x, f.y); }
  g.stroke();
  for (const f of row) {
    const r = f.r * 1.9, x = f.x + wind(f.x) * f.h * 1.2;
    g.drawImage(daisySprite(f.n), x - r, f.y - r * .62, r * 2, r * 1.24);
  }
}

// Bulrushes close to the eye at either side, too near to be sharp.
function growReeds(L, q) {
  const { W, H } = L, rand = rng(9), list = [], n = L.tall ? 5 : 8;
  for (const side of [0, 1]) for (let i = 0; i < n; i++) {
    const h = H * (.2 + rand() * (side ? .2 : .26)), w = H * .06, k = q * .55, c = makeCanvas(w * 2 * k, h * k), g = c.getContext('2d');
    g.scale(k, k); g.translate(w, h);
    const lean = (side ? -1 : 1) * (rand() - .25) * w * .95, tall = i % 3 === 0, f = g.createLinearGradient(0, 0, 0, -h);
    f.addColorStop(0, '#060a1a'); f.addColorStop(.7, '#16283a'); f.addColorStop(1, '#3f5a62');
    g.strokeStyle = g.fillStyle = f;
    if (tall) {
      g.lineWidth = H * .0035; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0, -h * .5, lean, -h * .98); g.stroke();
      g.lineCap = 'round'; g.lineWidth = H * .013; g.strokeStyle = '#2b1f2c'; g.beginPath(); g.moveTo(lean * .72, -h * .8); g.lineTo(lean * .9, -h * .92); g.stroke();
      g.lineWidth = H * .003; g.strokeStyle = 'rgba(214,170,140,.6)'; g.beginPath(); g.moveTo(lean * .72 + H * .004, -h * .8); g.lineTo(lean * .9 + H * .004, -h * .92); g.stroke();
    } else {
      const b = H * .0042, tip = clamp(lean * 1.5, -w * .95, w * .95); g.beginPath(); g.moveTo(-b, 0); g.quadraticCurveTo(-b, -h * .62, tip, -h * (.82 + rand() * .14)); g.quadraticCurveTo(b * 1.8, -h * .56, b, 0); g.fill();
    }
    const u = rand() ** 1.5 * (L.tall ? .1 : .085) * W;
    list.push({ c, w, h, x: side ? W - u : u, p: rand() * 6 });
  }
  return list;
}
function drawReeds(g, L, reeds, wind, t) {
  for (const r of reeds) {
    g.save(); g.translate(r.x, L.H + 6); g.rotate(wind(r.x) * .32 + Math.sin(t * .6 + r.p) * .012);
    g.drawImage(r.c, -r.w, -r.h, r.w * 2, r.h);
    g.restore();
  }
}
