// How each flower looks. Petals are little curved surfaces in 3D, projected flat,
// so a bud really does open rather than just getting bigger.

const WIDTHS = {
  round: s => Math.sin(Math.PI * Math.min(1, s * .93 + .02) ** .72) ** .7,
  point: s => 1.55 * s ** .62 * (1 - s ** 2.1),
  cup: s => Math.sin(Math.PI * s ** .74) ** .82,
  spoon: s => 1.12 * s ** .9 * (1 - s ** 7) ** .6,
};

const palette = (heart, mid, tip, shade, light) =>
  ({ heart: hex(heart), mid: hex(mid), tip: hex(tip), shade: hex(shade), light: hex(light) });

// len and wid are fractions of the bloom radius. e0 and e1 are how far a petal leans
// away from the flower's axis when shut and when open; curl bends it along its length.
const SPECIES = {
  poppy: {
    name: 'Moon poppy', kind: 'rings', R: 1.12, tilt: .92, leaf: 'feather', note: 0,
    rings: [
      { n: 5, len: 1, wid: .56, e0: .12, e1: 1.42, curl: -.5, cup: .34, shape: 'round', crinkle: .07 },
      { n: 5, len: .8, wid: .46, e0: .08, e1: 1.12, curl: -.5, cup: .42, shape: 'round', crinkle: .08 },
    ],
    heart: 'stamens',
    colours: [
      palette('#c65a78', '#f5a3a4', '#ffe6dc', '#8d3f63', '#ffb3a8'),
      palette('#c9a16a', '#f3dfc0', '#fffaf0', '#7f7a86', '#ffe9c4'),
      palette('#a33c62', '#ee7f86', '#ffd0c0', '#70284f', '#ff8f8a'),
    ],
  },
  dahlia: {
    name: 'Star dahlia', kind: 'rings', R: 1.02, tilt: 1.12, leaf: 'lance', note: 2,
    rings: [
      { n: 13, len: 1, wid: .165, e0: .1, e1: 1.72, curl: -.3, cup: .5, shape: 'point' },
      { n: 13, len: .84, wid: .155, e0: .08, e1: 1.42, curl: -.35, cup: .5, shape: 'point' },
      { n: 11, len: .64, wid: .135, e0: .05, e1: 1.08, curl: -.35, cup: .5, shape: 'point' },
      { n: 8, len: .42, wid: .11, e0: .03, e1: .66, curl: -.35, cup: .5, shape: 'point' },
    ],
    heart: 'button',
    colours: [
      palette('#d8504f', '#ff9d6f', '#ffe3b4', '#93334c', '#ffb07a'),
      palette('#b8386c', '#f283a8', '#ffdfe6', '#702458', '#ff9dbd'),
    ],
  },
  bells: {
    name: 'Rain bells', kind: 'bells', R: 1, leaf: 'lance', note: 4,
    colours: [
      palette('#ffe9a8', '#5b97e2', '#cfe8ff', '#263f92', '#8fc4ff'),
      palette('#ffe9a8', '#5cbfb4', '#d6fbec', '#1d5a78', '#8fe8d4'),
    ],
  },
  clock: {
    name: 'Dandelion clock', kind: 'clock', R: .98, leaf: 'tooth', note: 6,
    colours: [
      palette('#c8b48a', '#dfe9e6', '#ffffff', '#6d8890', '#dff3f2'),
      palette('#c8b48a', '#ecdfd2', '#fffaf2', '#8b7f86', '#fbe8d2'),
    ],
  },
  spire: {
    name: 'Dusk lupin', kind: 'spire', R: 1, leaf: 'feather', note: 3,
    rings: [{ n: 5, len: 1, wid: .5, e0: .15, e1: 1.1, curl: -.55, cup: .4, shape: 'round' }],
    colours: [
      palette('#ffe3a6', '#9470dc', '#e3ccff', '#3d2a86', '#b79cff'),
      palette('#ffe3a6', '#d868a8', '#ffcfe6', '#6a2470', '#ff9ed2'),
    ],
  },
  tulip: {
    name: 'Lantern tulip', kind: 'rings', R: 1.16, tilt: .34, face: true,   // face: keep a petal to the front, so none is seen edge-on
    leaf: 'blade', note: 1,
    rings: [
      { n: 3, len: 1.12, wid: .6, e0: .16, e1: .66, curl: -.86, cup: .62, shape: 'cup' },
      { n: 3, len: 1.14, wid: .58, e0: .12, e1: .52, curl: -.74, cup: .62, shape: 'cup' },
    ],
    heart: 'lantern',
    colours: [
      palette('#ffe59a', '#ffa35c', '#ff8272', '#97364f', '#ffc070'),
      palette('#fff0b8', '#ffcb74', '#ffe9b0', '#a65b45', '#ffd98c'),
    ],
  },
  lily: {
    name: 'Water lily', kind: 'lily', R: .92, tilt: .74, note: 5,
    rings: [
      { n: 9, len: 1, wid: .2, e0: .2, e1: 1.46, curl: -.5, cup: .55, shape: 'cup' },
      { n: 9, len: .88, wid: .19, e0: .14, e1: 1.12, curl: -.48, cup: .55, shape: 'cup' },
      { n: 7, len: .7, wid: .16, e0: .08, e1: .76, curl: -.45, cup: .55, shape: 'cup' },
    ],
    heart: 'stamens',
    colours: [
      palette('#eaa6c0', '#fbdbe6', '#ffffff', '#8c6796', '#ffdcea'),
      palette('#d9779f', '#f7a9c4', '#fff0f4', '#84467f', '#ffb8d2'),
    ],
  },
};
const LAND = ['poppy', 'dahlia', 'bells', 'clock', 'spire', 'tulip'];
const STEPS = 9;

// Everything about one bloom that depends on chance is decided here, once.
function buildPetals(sp, rand) {
  const petals = [];
  (sp.rings || []).forEach((ring, ri) => {
    const turn = sp.face ? Math.PI / 2 + (rand() - .5) * .3 : rand() * TAU;
    for (let i = 0; i < ring.n; i++) petals.push({
      ring, ri,
      a: turn + (i + ri * .5) / ring.n * TAU + (rand() - .5) * .16,
      len: ring.len * (.94 + rand() * .12),
      wid: ring.wid * (.93 + rand() * .14),
      de: (rand() - .5) * .12,
      phase: rand() * TAU,
    });
  });
  return petals;
}

// One petal: work out its outline in 3D and flatten it to the screen.
function shapePetal(p, open, tilt, R) {
  const { ring } = p, ct = Math.cos(tilt), st = Math.sin(tilt);
  const ca = Math.cos(p.a), sa = Math.sin(p.a), width = WIDTHS[ring.shape];
  const grow = .45 + .55 * open, ds = p.len * R * grow / STEPS;
  const start = lerp(ring.e0, ring.e1, open) + p.de * open;
  let r = R * .035, y = 0;
  const left = [], right = [], mid = [];
  let facing = 0, depth = 0;
  for (let i = 0; i <= STEPS; i++) {
    const s = i / STEPS, e = start - ring.curl * .35 * open + ring.curl * s * lerp(.5, 1, open);
    const nr = -Math.cos(e), ny = Math.sin(e);
    let w = Math.max(0, width(s)) * p.wid * R * grow * lerp(.55, 1, open);
    if (ring.crinkle) w *= 1 + ring.crinkle * Math.sin(s * 15 + p.phase) * s;
    const real = look === 'live', frill = real && ring.shape === 'round' ? s * s * open * .3 : 0;
    const lift = ring.cup * w * (1.15 - .5 * open);
    for (const [side, out] of [[-1, left], [1, right], [0, mid]]) {
      const k = side ? lift * (1 + frill * 1.5 * Math.sin(s * 19 + p.phase * 2 + side)) : lift * frill * Math.sin(p.phase * 3);
      const x3 = r * ca - sa * w * side + nr * k * ca;
      const z3 = r * sa + ca * w * side + nr * k * sa;
      const y3 = y + ny * k;
      out.push([x3, -(y3 * ct - z3 * st), y3 * st + z3 * ct]);
    }
    facing += ny * st + nr * sa * ct;
    depth += mid[i][2];
    r += Math.sin(e) * ds;
    y += Math.cos(e) * ds;
  }
  return { left, right, mid, facing: facing / (STEPS + 1), depth: depth / (STEPS + 1), p };
}

function smoothPath(g, pts) {
  g.moveTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i % pts.length], b = pts[(i + 1) % pts.length];
    g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  g.closePath();
}

function paintPetal(g, q, pal, R) {
  const inside = smooth(q.facing * 1.5 + .5);              // 1 when we look into the petal, 0 at its back
  const [bx, by] = q.mid[0], [tx, ty] = q.mid[STEPS];
  let dx = tx - bx, dy = ty - by, d = Math.hypot(dx, dy);
  if (d < R * .3) { const k = R * .3 / (d || 1); dx = (dx || .01) * k; dy *= k; }
  const lit = .5 + .5 * clamp(-dy / (R || 1) + .35);       // moonlight from above
  const fill = g.createLinearGradient(bx, by, bx + dx, by + dy);
  const base = mix(pal.shade, pal.heart, .1 + .7 * inside);
  const body = mix(pal.shade, pal.mid, .35 + .65 * inside * lit);
  const tip = mix(pal.mid, pal.tip, .1 + .8 * inside * lit * lit);
  fill.addColorStop(0, rgba(base, .97));
  fill.addColorStop(.5, rgba(body, .97));
  fill.addColorStop(1, rgba(tip, .95));
  g.beginPath();
  smoothPath(g, [...q.left, ...q.right.reverse()]);
  q.right.reverse();
  const live = look === 'live';
  if (live) { g.shadowColor = rgba(mix(pal.shade, [10, 8, 40], .6), .6); g.shadowBlur = R * .11 * g.scaleNow; g.shadowOffsetY = R * .035 * g.scaleNow; }
  g.fillStyle = fill;
  g.fill();
  if (live) { g.shadowColor = 'transparent'; return finishPetal(g, q, pal, R, inside); }
  g.lineWidth = Math.max(.6, R * .034);
  g.strokeStyle = rgba(pal.shade, .5);                     // a shadow round each petal gives the brush an edge to follow
  g.stroke();
  g.beginPath();
  for (const k of [-.5, -.18, .18, .5]) {
    for (let i = 1; i < STEPS; i++) {
      const e = k < 0 ? q.left[i] : q.right[i], m = q.mid[i], f = Math.abs(k);
      const x = lerp(m[0], e[0], f), y = lerp(m[1], e[1], f);
      i === 1 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
  }
  g.lineWidth = Math.max(.3, R * .008);
  g.strokeStyle = rgba(mix(pal.shade, pal.mid, .3), .2);
  g.stroke();
}

// Close-up detail: fine veins, a freckled throat, light caught along the upper edge, a drop of dew.
function finishPetal(g, q, pal, R, inside) {
  const { p } = q;
  const along = (k, i) => { const e = k < 0 ? q.left[i] : q.right[i], m = q.mid[i], f = Math.abs(k); return [lerp(m[0], e[0], f), lerp(m[1], e[1], f)]; };
  const n = p.ring.wid > .3 ? 13 : 5, at = i => (i / (n - 1) * 2 - 1) * .93;
  g.save();
  g.beginPath(); smoothPath(g, [...q.left, ...[...q.right].reverse()]); g.clip();
  // Soft pleats: every other strip between veins catches the light, its neighbour doesn't
  for (const [odd, c] of [[0, rgba([255, 250, 240], .1 + .1 * inside)], [1, rgba(mix(pal.shade, [30, 10, 60], .3), .13)]]) {
    g.beginPath();
    for (let v = odd; v < n - 1; v += 2) {
      const a = at(v) + .03 * Math.sin(v * 7 + p.phase), b = at(v + 1);
      for (let i = 1; i <= STEPS; i++) g[i === 1 ? 'moveTo' : 'lineTo'](...along(a, i));
      for (let i = STEPS; i >= 1; i--) g.lineTo(...along(b, i));
    }
    g.fillStyle = c; g.fill();
  }
  g.beginPath();
  for (let v = 0; v < n; v++) for (let i = 1, end = STEPS - (Math.abs(at(v)) > .5 ? 1 : 0) - (v % 2); i < end; i++) g[i === 1 ? 'moveTo' : 'lineTo'](...along(at(v), i));
  g.lineWidth = Math.max(.3, R * .008);
  g.strokeStyle = rgba(mix(pal.shade, pal.mid, .2), .2 + .16 * inside);
  g.stroke();
  // The half turned from the moon, and the hollow near the heart
  const [lx, ly] = q.left[5], [rx, ry] = q.right[5], flip = ly > ry;
  const side = g.createLinearGradient(...(flip ? [rx, ry, lx, ly] : [lx, ly, rx, ry]));
  side.addColorStop(0, 'rgba(255,246,226,.2)'); side.addColorStop(.45, 'rgba(255,246,226,0)'); side.addColorStop(.55, rgba(pal.shade, 0)); side.addColorStop(1, rgba(pal.shade, .42));
  g.fillStyle = side; g.fillRect(-R * 3, -R * 3, R * 6, R * 6);
  const [hx, hy] = q.mid[0], pit = g.createRadialGradient(hx, hy, 0, hx, hy, R * .55);
  pit.addColorStop(0, rgba(mix(pal.shade, pal.heart, .45), .55)); pit.addColorStop(1, rgba(pal.shade, 0));
  g.fillStyle = pit; g.fillRect(-R * 3, -R * 3, R * 6, R * 6);
  g.restore();
  if (p.ring.shape === 'round' && inside > .5) {
    g.fillStyle = rgba(pal.shade, .4);
    for (let i = 0; i < 9; i++) {
      const s = 1 + (i * .37 % 1) * 2.4, a = s | 0, k = Math.sin(i * 5.1 + p.phase) * .5, e = k < 0 ? q.left[a] : q.right[a], m = q.mid[a];
      g.beginPath(); g.arc(lerp(m[0], e[0], Math.abs(k)), lerp(m[1], e[1], Math.abs(k)), R * .011, 0, TAU); g.fill();
    }
  }
  const rim = g.createLinearGradient(0, -R, 0, R * .5);
  rim.addColorStop(0, 'rgba(255,244,222,.62)'); rim.addColorStop(.6, 'rgba(255,232,214,.2)'); rim.addColorStop(1, 'rgba(255,232,214,.04)');
  g.beginPath(); smoothPath(g, [...q.left, ...[...q.right].reverse()]);
  g.strokeStyle = rim; g.lineWidth = Math.max(.35, R * .012);
  g.stroke();
  if (R > 20 && p.ring.wid > .3 && Math.sin(p.phase * 3) > .35) {
    const i = 5, e = q.left[i], m = q.mid[i], x = lerp(m[0], e[0], .4), y = lerp(m[1], e[1], .4), r = R * .026;
    const d = g.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r);
    d.addColorStop(0, 'rgba(255,255,255,.95)'); d.addColorStop(.35, 'rgba(255,255,255,.25)'); d.addColorStop(1, 'rgba(60,40,90,.35)');
    g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
}

function paintHeart(g, sp, pal, R, open, tilt, rand) {
  const a = smooth(open * 1.4 - .3);
  if (a <= 0) return;
  if (sp.heart === 'lantern') {
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, pal.heart, 0, -R * .42, R * .75, .75 * a);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    return;
  }
  const gold = [255, 222, 140], ct = Math.cos(tilt), st = Math.sin(tilt);
  g.globalAlpha = a;
  if (sp.heart === 'button') {
    for (let i = 0; i < 26; i++) {
      const r = Math.sqrt(i / 26) * R * .15, t = i * 2.39996;
      g.fillStyle = rgba(mix(gold, pal.heart, r / R * 5), 1);
      g.beginPath();
      g.arc(Math.cos(t) * r, Math.sin(t) * r * st - R * .2 * ct, R * .024, 0, TAU);
      g.fill();
    }
  } else {
    g.lineWidth = Math.max(.4, R * .012);
    for (let i = 0; i < 30; i++) {
      const t = i * 2.39996 + rand() * .3, r = R * (.1 + .2 * Math.sqrt(i / 30)), h = R * (.26 + rand() * .1);
      const x = Math.cos(t) * r, y = Math.sin(t) * r * st - h * ct;
      g.strokeStyle = rgba(gold, .4);
      g.beginPath(); g.moveTo(x * .25, y * .25); g.lineTo(x, y); g.stroke();
      g.fillStyle = rgba(mix(gold, [255, 250, 225], rand()), 1);
      g.beginPath(); g.arc(x, y, R * .026, 0, TAU); g.fill();
    }
  }
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, gold, 0, -R * .15 * ct, R * .5, .5 * a);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
}

// A whole ringed bloom (poppy, dahlia, tulip, lily, and each tiny lupin floret).
function paintBloom(g, sp, petals, pal, R, open, tilt, seed) {
  const shaped = petals.map(p => {
    const late = p.ri * .12;                               // inner petals open a little later
    return shapePetal(p, smooth((open - late) / (1 - late)), tilt, R);
  });
  if (sp.heart) shaped.push({ heart: true, depth: R * .2 * Math.sin(tilt) });
  shaped.sort((a, b) => a.depth - b.depth);
  for (const q of shaped) q.heart ? paintHeart(g, sp, pal, R, open, tilt, rng(seed + 7)) : paintPetal(g, q, pal, R);
  if (sp.heart === 'lantern') {                            // light showing through the petals
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, pal.heart, 0, -R * .4, R * .62, .34 * open);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
}

// One hanging bell, its stalk at the origin and its mouth one unit (R) below.
function paintBell(g, pal, R) {
  const f = g.createLinearGradient(0, 0, 0, R);
  f.addColorStop(0, rgba(pal.shade));
  f.addColorStop(.5, rgba(pal.mid));
  f.addColorStop(1, rgba(pal.tip));
  g.beginPath();
  g.ellipse(0, R * .93, R * .5, R * .13, 0, 0, TAU);
  g.fillStyle = rgba(mix(pal.shade, pal.heart, .55));
  g.fill();
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(R * .3, 0, R * .4, R * .22, R * .4, R * .5);
  g.bezierCurveTo(R * .4, R * .74, R * .5, R * .82, R * .64, R * .88);
  g.quadraticCurveTo(R * .46, R * 1.12, R * .24, R * .95);
  g.quadraticCurveTo(0, R * 1.2, -R * .24, R * .95);
  g.quadraticCurveTo(-R * .46, R * 1.12, -R * .64, R * .88);
  g.bezierCurveTo(-R * .5, R * .82, -R * .4, R * .74, -R * .4, R * .5);
  g.bezierCurveTo(-R * .4, R * .22, -R * .3, 0, 0, 0);
  g.fillStyle = f;
  g.fill();
  g.strokeStyle = rgba(pal.shade, .7);
  g.lineWidth = Math.max(.6, R * .06);
  g.stroke();
  g.beginPath();
  for (const k of [-.24, 0, .24]) { g.moveTo(R * k * .5, R * .12); g.quadraticCurveTo(R * k * 1.4, R * .5, R * k * 1.1, R * .95); }
  g.strokeStyle = rgba(pal.shade, .35);
  g.stroke();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, pal.heart, 0, R * .95, R * .5, .5);
  drawGlow(g, pal.light, -R * .14, R * .45, R * .35, .15);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
}

// Dandelion: a ball of tiny parachutes. `left` is how many are still holding on.
const CLOCK = 130;
const clockDirs = Array.from({ length: CLOCK }, (_, i) => {
  const y = 1 - (i + .5) / CLOCK * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}).sort((a, b) => a[2] - b[2]);
// Seeds leave in a scattered order, not back to front.
const clockOrder = clockDirs.map((_, i) => (i * 47) % CLOCK);

function paintClock(g, pal, R, open, left) {
  const size = R * (.35 + .65 * open);
  drawGlow(g, pal.light, 0, 0, size * 1.05, .3 * left / CLOCK);
  g.globalAlpha = 1;
  for (const front of [false, true]) {
    g.beginPath();
    const dots = [];
    clockDirs.forEach(([x, y, z], i) => {
      if (clockOrder[i] >= left || (z > 0) !== front) return;
      const px = x * size, py = y * size;
      g.moveTo(px * .1, py * .1); g.lineTo(px, py);
      const spread = size * .15 * open, base = Math.atan2(y, x), flat = Math.hypot(x, y);
      for (let k = 0; k < 7; k++) {
        const t = k / 7 * TAU, u = Math.cos(t) * spread * (1 - flat * .7), v = Math.sin(t) * spread;
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(base) * (u + flat * spread * .45) - Math.sin(base) * v,
                 py + Math.sin(base) * (u + flat * spread * .45) + Math.cos(base) * v);
      }
      dots.push([px * .16, py * .16]);
    });
    g.lineWidth = Math.max(.35, R * .009);
    g.strokeStyle = rgba(front ? pal.tip : pal.mid, front ? .74 : .34);
    g.stroke();
    g.fillStyle = rgba(pal.heart, .9);
    for (const [x, y] of dots) { g.beginPath(); g.ellipse(x, y, R * .022, R * .022, 0, 0, TAU); g.fill(); }
  }
  const core = g.createRadialGradient(-R * .03, -R * .04, 0, 0, 0, R * .12);
  core.addColorStop(0, rgba(mix(pal.heart, [255, 255, 255], .5)));
  core.addColorStop(1, rgba(mix(pal.heart, pal.shade, .55)));
  g.fillStyle = core;
  g.beginPath(); g.arc(0, 0, R * .1, 0, TAU); g.fill();
}

function paintLilyPad(g, R, turn, open) {
  const s = R * 1.5 * easeOut(open), ry = .36;
  g.save();
  g.scale(1, ry);
  const f = g.createRadialGradient(-s * .3, -s * .5, 0, 0, 0, s * 1.2);
  f.addColorStop(0, '#4f8f78'); f.addColorStop(.6, '#1f5a50'); f.addColorStop(1, '#0d3334');
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, s, turn + .2, turn + TAU - .2);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(190,230,208,.42)';
  g.lineWidth = Math.max(.6, R * .03);
  g.stroke();
  g.beginPath();
  for (let i = 1; i < 12; i++) {
    const a = turn + i / 12 * TAU;
    g.moveTo(0, 0); g.lineTo(Math.cos(a) * s * .92, Math.sin(a) * s * .92);
  }
  g.strokeStyle = 'rgba(180,225,200,.16)';
  g.stroke();
  g.restore();
}

// Leaves are flat shapes along the stalk. `a` is the direction the leaf points.
function paintLeaf(g, type, x, y, a, L, unfold, tone) {
  if (unfold <= 0 || L < 1) return;
  L *= unfold;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const f = g.createLinearGradient(0, 0, L, 0);
  f.addColorStop(0, rgba(mix(tone, [8, 30, 30], .45)));
  f.addColorStop(1, rgba(mix(tone, [190, 230, 200], .3)));
  g.fillStyle = f;
  g.strokeStyle = 'rgba(196,232,206,.3)';
  g.lineWidth = .6;
  g.beginPath();
  if (type === 'feather') {
    for (let i = 1; i <= 7; i++) {
      const s = i / 7, px = L * s, l = L * .34 * Math.sin(Math.PI * (s * .8 + .12)), droop = L * .16 * s * s;
      for (const k of [-1, 1]) {
        g.moveTo(px - L * .05, droop);
        g.quadraticCurveTo(px + l * .3, droop + k * l * .75, px + l * .75, droop + k * l);
        g.quadraticCurveTo(px + l * .55, droop + k * l * .3, px + L * .03, droop);
      }
    }
    g.fill();
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .5, 0, L * 1.02, L * .17); g.stroke();
  } else if (type === 'tooth') {
    g.moveTo(0, 0);
    for (let i = 1; i <= 5; i++) { const s = i / 5; g.lineTo(L * (s - .1), -L * .05); g.lineTo(L * (s - .13), -L * .13 * Math.sin(Math.PI * s * .85 + .3)); }
    g.lineTo(L, L * .06);
    for (let i = 5; i >= 1; i--) { const s = i / 5; g.lineTo(L * (s - .13), L * .15 * Math.sin(Math.PI * s * .85 + .3)); g.lineTo(L * (s - .18), L * .05); }
    g.closePath(); g.fill();
  } else {
    const w = type === 'blade' ? .1 : .16, droop = type === 'blade' ? .2 : .1;
    g.moveTo(0, 0);
    g.bezierCurveTo(L * .3, -L * w, L * .72, -L * w * .8, L, L * droop);
    g.bezierCurveTo(L * .66, L * (w * .75 + droop * .5), L * .3, L * w, 0, 0);
    g.fill(); g.stroke();
    if (look === 'live') {                                 // the side turned from the moon, and side veins
      g.fillStyle = 'rgba(6,16,38,.3)';
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .55, -L * .01, L, L * droop); g.bezierCurveTo(L * .66, L * (w * .75 + droop * .5), L * .3, L * w, 0, 0); g.fill();
      g.beginPath();
      for (let i = 1; i < 7; i++) for (const k of [-1, 1]) { const s = i / 7.5; g.moveTo(L * s, L * droop * s * s); g.lineTo(L * (s + .1), L * droop * s * s + k * L * w * .62 * Math.sin(Math.PI * (s * .85 + .12))); }
      g.save(); g.globalAlpha *= .35; g.stroke(); g.restore();
    }
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .55, -L * .01, L * .94, L * droop * .85); g.stroke();
  }
  g.restore();
}
