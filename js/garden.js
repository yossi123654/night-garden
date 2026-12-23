// The living part: what has been planted, how it grows and moves, and how you touch it.
{
  const $ = id => document.getElementById(id);
  const screen = new Screen($('garden')), canvas = screen.canvas, sound = new Sound();
  const scene = document.createElement('canvas'), g = scene.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'night-garden', LOOK = 'night-garden-look', MOST = 90, FALL = .8, GROW = 2.6, OPEN = 3.4;
  const paints = () => live() ? 5 : 14;                    // blooms repainted in one frame at most; the living ones take longer

  let L, q = 1, quality = 1, backdrop, grass, meadow, willow, reeds, near, t = 0, last = 0, wake = 0;
  let plants = [], past = [], motes = [], flies = [], choice = 'any', saving = 0;
  const gust = new Float32Array(72);
  const light = { x: 0, y: 0, a: 0, keys: false, seen: false };   // the soft light under the pointer
  const touches = new Map();
  const live = () => look !== 'painted', real = () => look === 'real', film = new Film();
  const nameOf = k => (real() ? WILD : SPECIES)[k].name;

  // ---------- wind ----------
  const breeze = x => still.matches ? 0 : (Math.sin(t * .55 + x * .0035) * .5 + Math.sin(t * .93 - x * .008 + 1.3) * .3 + Math.sin(t * .23) * .35) * .075;
  const gustAt = x => {
    const f = clamp(x / L.W) * (gust.length - 1), i = Math.min(gust.length - 2, f | 0);
    return lerp(gust[i], gust[i + 1], f - i);
  };
  const wind = x => breeze(x) + gustAt(x) * .5;
  function stir(x, dx, dt) {
    if (still.matches) return;
    const push = clamp(dx / Math.max(dt, .008) / 1900, -.5, .5), c = x / L.W * (gust.length - 1), reach = Math.max(2.2, 90 / L.W * gust.length);
    for (let i = 0; i < gust.length; i++) gust[i] = clamp(gust[i] + push * Math.exp(-(((i - c) / reach) ** 2)), -1.1, 1.1);
  }

  // ---------- planting ----------
  // What is saved is small: kind, place (as fractions of the window), size, colour and a seed.
  function sprout(d, delay = 0, fall = null) {
    const sp = SPECIES[d.k], rand = rng(d.r), p = { d, sp, age: -delay, fall, a: 0, va: 0, pulse: 0, bye: 0, open: 0, grown: 0 };
    if (d.k === 'star') return p;
    p.pal = sp.colours[d.c % sp.colours.length];
    p.petals = buildPetals(sp, rand);
    p.lean = (rand() - .5) * .16;
    p.bow = (rand() - .5) * .09;
    p.dir = rand() < .5 ? -1 : 1;
    p.tilt = (sp.tilt || 0) * (.86 + rand() * .22);
    p.roll = (rand() - .5) * .3;
    p.flex = .8 + rand() * .5;
    p.beat = rand() * TAU;
    p.tone = mix([52, 108, 88], [84, 134, 96], rand());
    p.leaves = [];
    const n = { blade: 3, tooth: 5, feather: 4, lance: 4 }[sp.leaf] || 0;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, low = sp.leaf === 'blade' || sp.leaf === 'tooth';
      p.leaves.push({ t: low ? .01 + rand() * .05 : .08 + i / n * .5 + rand() * .06, side, up: low ? .35 + rand() * .5 : .75 + rand() * .3, l: (low ? .95 : .72) * (.75 + rand() * .5) });
    }
    if (sp.kind === 'spire') {
      p.florets = Array.from({ length: 34 }, (_, i) => {
        const u = i / 34, a = i * 2.39996 + rand() * .3;
        return { u, side: Math.cos(a), front: Math.sin(a), v: i % 3, s: .95 + rand() * .3 };
      });
      p.florets.sort((a, b) => a.front - b.front);
    }
    p.left = CLOCK;
    p.wildLeaves = film.leavesFor(d, rand);
    return p;
  }

  const newSeed = () => Math.random() * 4294967296 >>> 0;
  function add(d, fall) {
    const p = sprout(d, fall ? FALL : 0, fall);
    if (still.matches) { p.age = 99; p.fall = null; }
    plants.push(p);
    const living = plants.filter(o => !o.bye);
    if (living.length > MOST) living[0].bye = .001;        // a full garden lets its oldest flower go
    past.push({ added: d });
    changed();
    return p;
  }
  const byDepth = (a, b) => (a.d.z ?? 0) - (b.d.z ?? 0);   // plants stay in planting order; sort only to draw or touch

  function touchDown(x, y, held) {                         // a finished touch: decide what it meant
    const big = easeOut((held - .15) / 1.6), s = .92 + .8 * big, fx = clamp(x / L.W, .01, .99);
    const hit = [...plants].sort(byDepth).reverse().find(p => p.head && p.open > .5 && !p.bye && Math.hypot(x - p.head.x, y - p.head.y) < Math.max(16, p.R * .6));
    if (hit && held < .7) return sing(hit, true);
    const colour = Math.random() * 6 | 0, r = newSeed();
    if (y > L.shore(x)) {
      add({ k: 'lily', x: fx, y: clamp((y - L.y0) / (L.H - L.y0), .1, .97), z: 2 + y / L.H, s, c: colour, r });
      screen.ripple(x, y, 1); life.beckon(x, y); sound.bell(fx, .5, true); learn('lily'); say('Water lily planted');
    } else if (y < L.skyLine) {
      add({ k: 'star', x: fx, y: y / L.H, s, c: colour, r, z: -1 });
      sound.bell(.65 + fx * .35, .3); learn('star'); say('Star lit');
    } else {
      const z = .1 + Math.random() * .85, k = choice === 'any' ? pickKind() : choice;
      const h = clamp((baseAt(x, z) - y) / L.H, lerp(.13, .3, big), .62);
      add({ k, x: fx, h, z, s, c: colour, r }, { x, y });
      sound.bell(fx, .32); learn('land'); say(nameOf(k) + ' planted');
    }
    if (held > .7) learn('hold');
  }
  let bag = [];
  const pickKind = () => {                                 // surprise, but every kind gets its turn
    if (!bag.length) bag = [...LAND].sort(() => Math.random() - .5);
    return bag.pop();
  };

  function sing(p, touched) {
    p.pulse = 1;
    sound.bell(p.d.x, touched ? .5 : .2, p.d.k === 'lily');
    if (!p.head) return;
    if (touched) life.startle(p.head.x, p.head.y, L.unit * 2);
    if (p.d.k === 'lily') screen.ripple(p.head.x, p.head.y + p.R * .3, touched ? .8 : .3);
    if (touched && p.sp) say(nameOf(p.d.k) + ' chimes');
    if (touched && !still.matches) {
      if (p.d.k === 'clock') blow(p, 40, (Math.random() - .5) * .8);
      else for (let i = 0; i < 12; i++) mote(p, true);
    }
  }

  // ---------- drifting things ----------
  function mote(p, burst) {
    if (motes.length > 240 || still.matches || !p.head) return;
    const a = Math.random() * TAU, v = burst ? 14 + Math.random() * 34 : 5;
    motes.push({ x: p.head.x + Math.cos(a) * p.R * .3, y: p.head.y + Math.sin(a) * p.R * .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 7, age: 0, life: 4 + Math.random() * 5, r: 1.6 + Math.random() * 2, c: p.pal.light, p: Math.random() * TAU });
  }
  function blow(p, n, w) {
    p.calm = 0;
    for (let i = 0; i < n && p.left > 0; i++) {
      p.left--;
      const [dx, dy] = clockDirs[clockOrder.indexOf(p.left)];
      motes.push({ seed: true, x: p.head.x + dx * p.R, y: p.head.y + dy * p.R, vx: w * 130 + dx * 20, vy: -16 - Math.random() * 26, age: -Math.random() * .25, life: 6 + Math.random() * 6, r: p.R * .13, c: p.pal.tip, p: Math.random() * TAU });
    }
  }
  function shed(p) {                                       // a petal lets go
    if (motes.length > 240 || still.matches || !p.head) return;
    motes.push({ petal: true, from: p.d, x: p.head.x + (Math.random() - .5) * p.R, y: p.head.y, vx: gustAt(p.X) * 90, vy: 0, age: 0, life: 40, r: p.R * (.17 + Math.random() * .08), c: p.pal.mid, tip: p.pal.tip, p: Math.random() * TAU });
  }
  function drift(dt) {
    for (const m of motes) {
      if ((m.age += dt) < 0) continue;
      const w = wind(m.x), k = Math.exp(-dt * (m.seed ? .8 : 1.5));
      if (m.petal) {
        if (m.wet) { m.x += (w * 14 + Math.sin(t * .4 + m.p) * 2) * dt; continue; }
        m.floor ??= Math.random() < .55 ? lerp(L.y0 + 12, L.H * .93, Math.random() ** 1.6) : lerp(L.bankTop(m.x) + 8, L.y0 - 4, Math.random());
        m.vx = m.vx * k + (w * 190 + Math.sin(m.age * 2.1 + m.p) * 46) * dt * 1.6;
        m.vy = m.vy * k + (44 + Math.cos(m.age * 4.2 + m.p) * 26) * dt * 1.6;
        m.x += m.vx * dt; m.y += m.vy * dt;
        if (m.y >= m.floor) { m.turn = m.p + m.age * .9; m.flat = .25 + .75 * Math.abs(Math.sin(m.age * 2.6 + m.p)); m.at = t; m.wet = true; m.age = m.life - (m.floor > L.y0 ? 16 : 5); if (m.floor > L.y0) screen.ripple(m.x, m.y, .28); }
        continue;
      }
      m.vx = m.vx * k + (w * (m.seed ? 210 : 130) + Math.sin(m.age * 1.3 + m.p) * 5) * dt * 1.6;
      m.vy = m.vy * k + ((m.seed ? 2.5 : -5) + Math.cos(m.age * .9 + m.p) * 5) * dt * 1.6;
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.y > L.y0 + 14 && !m.wet) {
        m.wet = true; m.life = Math.min(m.life, m.age + .5);
        if (m.seed && Math.random() < .5) screen.ripple(m.x, m.y, .22);
      }
    }
    motes = motes.filter(m => m.age < m.life);
  }
  function drawMotes() {
    g.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      if (m.age < 0) continue;
      const a = Math.min(1, m.age * 2.5) * Math.min(1, (m.life - m.age) * .7);
      if (m.seed || m.petal) continue;
      if (real()) { drawGlow(g, [255, 236, 200], m.x, m.y, m.r * .95, a * .5); continue; }   // pollen in the moonlight
      drawGlow(g, m.c, m.x, m.y, m.r * 3.4, a * .55);
      drawGlow(g, [255, 250, 232], m.x, m.y, m.r * 1.2, a);
    }
    g.globalCompositeOperation = 'source-over';
    for (const m of motes) {
      if (!m.petal) continue;
      const rest = m.wet ? 1 - Math.exp((m.at - t) * 3) : 0, flip = m.wet ? lerp(m.flat, .5, rest) : .25 + .75 * Math.abs(Math.sin(m.age * 2.6 + m.p));
      g.globalAlpha = Math.min(1, m.age * 3) * Math.min(1, (m.life - m.age) * .4);
      g.save(); g.translate(m.x, m.y); g.rotate(m.wet ? m.turn + Math.sin((t - m.at) * .3) * .3 : m.p + m.age * .9); g.scale(1, flip);
      if (real()) { g.scale(1, 1 / flip); film.petal(g, m, g.globalAlpha, Math.max(.35, flip)); g.restore(); continue; }
      const f = g.createLinearGradient(-m.r, 0, m.r, 0); f.addColorStop(0, rgba(m.c)); f.addColorStop(1, rgba(m.tip));
      g.fillStyle = f; g.beginPath(); g.moveTo(-m.r, 0); g.bezierCurveTo(-m.r * .3, -m.r * .9, m.r, -m.r * .7, m.r, 0); g.bezierCurveTo(m.r, m.r * .6, -m.r * .3, m.r * .7, -m.r, 0); g.fill();
      g.restore();
    }
    g.lineWidth = .8;
    for (const m of motes) {
      if (!m.seed || m.age < 0) continue;
      g.globalAlpha = Math.min(1, m.age * 5) * Math.min(1, (m.life - m.age) * .7) * .9;
      const lean = clamp(m.vx * .006, -.7, .7) + Math.sin(m.age * 1.7 + m.p) * .2;
      g.save(); g.translate(m.x, m.y); g.rotate(lean);
      if (real()) { film.seed(g, m); g.restore(); continue; }
      g.strokeStyle = rgba(m.c);
      g.beginPath();
      g.moveTo(0, m.r * 1.3); g.lineTo(0, 0);
      for (let i = -3; i <= 3; i++) { g.moveTo(0, 0); g.lineTo(Math.sin(i * .42) * m.r, -Math.cos(i * .42) * m.r * .8); }
      g.stroke();
      g.restore();
    }
    g.globalAlpha = 1;
  }

  function tendFlies(dt) {
    const blooms = plants.filter(p => p.head && p.open > .8 && p.d.k !== 'star'), want = Math.min(34, 7 + blooms.length * .6 | 0);
    while (flies.length < want) flies.push({ x: Math.random() * L.W, y: L.y0 - L.H * (.02 + Math.random() * .3), vx: 0, vy: 0, p: Math.random() * TAU, w: .7 + Math.random() * .8, next: 0, a: 0 });
    if (flies.length > want) flies.pop();
    for (const f of flies) {
      if ((f.next -= dt) < 0) {
        f.next = 4 + Math.random() * 6;
        const b = blooms.length && Math.random() < .7 ? blooms[Math.random() * blooms.length | 0].head : null;
        f.tx = b ? b.x + (Math.random() - .5) * 90 : Math.random() * L.W;
        f.ty = b ? b.y + (Math.random() - .5) * 80 : L.y0 - L.H * (.03 + Math.random() * .26);
      }
      const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy) + 30;
      f.vx += (dx / d * 16 + Math.sin(t * 1.1 + f.p * 3) * 16 + gustAt(f.x) * 260) * dt;
      f.vy += (dy / d * 16 + Math.cos(t * .9 + f.p * 5) * 14) * dt;
      f.vx *= 1 - dt * .9; f.vy *= 1 - dt * .9;
      f.x += f.vx * dt; f.y = Math.min(f.y + f.vy * dt, L.y0 - 4);
      f.a = Math.min(1, f.a + dt * .4);
    }
  }
  function drawFlies() {
    g.globalCompositeOperation = 'lighter';
    for (const f of flies) {
      const b = f.a * (.1 + .9 * Math.max(0, Math.sin(t * f.w + f.p)) ** 2.4);
      if (real()) {                                        // a few fly close to the lens, soft and large
        const near = f.w > 1.32;
        if (near) drawGlow(g, [240, 224, 112], f.x, f.y, L.unit * .55, b * .2);
        else { drawGlow(g, [206, 226, 84], f.x, f.y, 15, b * .38); drawGlow(g, [252, 255, 196], f.x, f.y, 2.6, b); }
        continue;
      }
      drawGlow(g, [214, 240, 130], f.x, f.y, 17, b * .5);
      drawGlow(g, [250, 255, 214], f.x, f.y, 4.2, b);
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  // ---------- drawing plants ----------
  const baseAt = (x, z) => L.base ? L.base(x, z) : lerp(L.bankTop(x), L.shore(x) - 5, z);
  function place(p) {                                      // window size in, pixels out
    const { d, sp } = p;
    p.X = d.x * L.W;
    if (d.k === 'star') { p.Y = d.y * L.H; return; }
    if (d.k === 'lily') {
      p.Y = L.y0 + d.y * (L.H - L.y0);
      p.R = L.unit * (real() ? WILD.lily.R : sp.R) * d.s * (.5 + .62 * d.y);
    } else {
      p.h = d.h * L.H;
      p.R = Math.min(L.unit * (real() ? WILD[d.k].R : sp.R) * d.s * (.84 + .26 * d.z), Math.max(15, p.h * .62));
      p.Y = baseAt(p.X, d.z);
      p.arch = sp.kind === 'bells' && !real() ? Math.min(p.h * .34, p.R * 1.9) : 0;
      if (p.arch) {                                        // a short stalk carries fewer bells
        const n = Math.round(clamp((p.h * .5 + p.arch * .6) / (p.R * .56) + 1, 3, 7));
        p.bells = Array.from({ length: n }, (_, i) => ({ u: .5 + i / (n - 1) * .5, s: 1.05 - i / (n - 1) * .5, p: i * 2.4 }));
      }
      p.foot = p.X - p.lean * p.h - p.dir * p.arch * .35;
    }
    p.artKey = null;                                       // repaint when there is time; keep the old picture till then
  }
  function stalk(p, s) {
    const k = p.arch ? Math.max(0, (s - .5) * 2) : 0, a = p.a;
    return [
      p.foot + p.lean * p.h * s ** 1.6 + Math.sin(Math.PI * s) * p.bow * p.h + a * p.h * s * s + p.dir * p.arch * k * k,
      p.Y - p.h * s + Math.min(.45, a * a * .5) * p.h * s * s + p.arch * .62 * k ** 3,
    ];
  }

  let paintsLeft = 0, wanting = 0, turns = 1, tick = 0;    // when many bloom at once they take turns
  function art(p, key, half, paint, colour, shade) {        // keep a bloom's picture until it changes
    key = look + key;
    if (p.art && p.artKey === key) return p.art;
    wanting++;
    if (p.art && p.artLook === look && (paintsLeft <= 0 || (tick + p.d.r) % turns)) return p.art;
    paintsLeft--;
    const size = Math.ceil(half * 2 * q);
    if (!p.art || p.art.width !== size || p.artLook !== look) p.art = makeCanvas(size, size);
    const c = p.art.getContext('2d', { willReadFrequently: real() });
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, size, size);
    c.setTransform(q, 0, 0, q, size / 2, size / 2);
    c.globalAlpha = 1; c.scaleNow = q;                     // canvas shadows ignore the scale, so petals need to know it
    if (real()) c.imageSmoothingQuality = 'high';
    paint(c);
    if (colour) film.tint(c, size, size, colour);
    if (shade) {                                           // darker below, where less of the sky reaches
      const f = c.createLinearGradient(0, -half * .4, 0, half * .8);
      f.addColorStop(0, 'rgba(12,14,40,0)'); f.addColorStop(1, `rgba(12,14,40,${shade})`);
      c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 1; c.fillStyle = f; c.fillRect(-half, -half, half * 2, half * 2); c.globalCompositeOperation = 'source-over';
    }
    p.artKey = key; p.artLook = look; p.half = half;
    return p.art;
  }
  const stampArt = (p, x, y, turn = 0, scale = 1) => {
    g.save(); g.translate(x, y); g.rotate(turn); g.scale(scale, scale);
    g.drawImage(p.art, -p.half, -p.half, p.half * 2, p.half * 2);
    g.restore();
  };
  const halo = (p, x, y, r, a) => {
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, p.pal.light, x, y, r * (1 + p.pulse * .25), a * p.open * (1 + p.pulse * 1.7) * (.9 + .1 * Math.sin(t * .8 + p.beat)));
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  };

  const wild = { stalk, art, stamp: stampArt, turn: ([hx, hy], [ux, uy]) => Math.atan2(hx - ux, uy - hy) };
  function drawPlant(p) {
    const { sp, R } = p, fade = 1 - p.bye;
    if (p.age <= 0) return;
    const s = p.grown;
    if (s <= 0) return;
    g.save();
    if (p.bye) { g.globalAlpha = 1; g.translate(p.foot, p.Y); g.scale(lerp(.8, 1, fade), smooth(fade)); g.translate(-p.foot, -p.Y); }

    if (real()) {
      wild.s = s;
      film.plant(g, p, wild);
      film.root(g, p, L, still.matches ? 0 : wind(p.foot));
      if (p.pulse > .05) { g.globalCompositeOperation = 'lighter'; drawGlow(g, [255, 226, 190], p.head.x, p.head.y, R * 2.2, p.pulse * .16); }
      g.restore(); g.globalAlpha = 1;
      return;
    }

    // light it sheds on the ground
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, p.pal.light, p.foot, p.Y, R * 1.9, .17 * p.open * (1 + p.pulse), R * .42);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;

    // stalk
    const n = 14, pts = Array.from({ length: n + 1 }, (_, i) => stalk(p, i / n * s));
    const w = clamp(R * (sp.kind === 'spire' ? .1 : .075), 1.4, 5);
    g.lineCap = g.lineJoin = 'round';
    for (const [col, wide, off] of [[rgba(mix(p.tone, [6, 26, 28], .5)), w, 0], [rgba(mix(p.tone, [196, 232, 200], .35), .8), w * .3, -w * .2 * Math.sign(p.foot - L.moon.x || 1)]]) {
      g.strokeStyle = col; g.lineWidth = wide;
      g.beginPath(); g.moveTo(pts[0][0] + off, pts[0][1]);
      for (let i = 1; i < n; i++) g.quadraticCurveTo(pts[i][0] + off, pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2 + off, (pts[i][1] + pts[i + 1][1]) / 2);
      g.lineTo(pts[n][0] + off, pts[n][1]);
      g.stroke();
    }
    for (const lf of p.leaves) {
      const [x, y] = stalk(p, lf.t * s), un = smooth((s - lf.t) * 2.2);
      const len = Math.min(R * 1.75, p.h * .5) * lf.l * (sp.leaf === 'blade' ? 1.35 : 1), a = lf.side > 0 ? -lf.up : Math.PI + lf.up;
      g.save(); g.translate(x, y);
      if (lf.side < 0) g.scale(-1, 1);
      paintLeaf(g, sp.leaf, 0, 0, -lf.up - (.5 * (1 - un)) + lf.side * p.a * 1.1, len, un, p.tone);
      g.restore();
    }

    const [hx, hy] = pts[n], [ux, uy] = pts[n - 1];
    p.head = { x: hx, y: hy };
    const turn = Math.atan2(hx - ux, uy - hy);

    if (sp.kind === 'rings') {
      const o = Math.round(p.open * 64) / 64;
      art(p, o, R * 1.4 + 2, c => paintBloom(c, sp, p.petals, p.pal, R, o, p.tilt, p.d.r));
      const up = sp.tilt < .5 ? 0 : R * .02;
      halo(p, hx, hy - (sp.heart === 'lantern' ? R * .4 : 0), R * 2.5, .1);
      stampArt(p, hx, hy - up, turn * .8 + p.roll, (1 + p.pulse * .05) * smooth(s * 3));
    } else if (sp.kind === 'clock') {
      const o = Math.round(p.open * 40) / 40;
      halo(p, hx, hy, R * 2.2, .12);
      art(p, o + '/' + p.left, R * 1.25 + 2, c => paintClock(c, p.pal, R * .95, o, p.left));
      stampArt(p, hx, hy, turn * .5, smooth(s * 3));
    } else if (sp.kind === 'bells') {
      const size = R * .56;
      art(p, 'bell', size * 1.7, c => { c.translate(0, -size * .5); paintBell(c, p.pal, size); });
      for (const b of p.bells) {
        const o = smooth((p.open * 1.5 - (b.u - .5)) * 1.3);
        if (o <= 0 || b.u > s + .001) continue;
        const [x, y] = stalk(p, b.u), swing = p.a * 1.5 + p.va * .16 + Math.sin(t * 1.1 + b.p) * .045 * (still.matches ? 0 : 1);
        const k = b.s * lerp(.25, 1, o), drop = size * .32 * k;
        g.save(); g.translate(x, y); g.rotate(-swing);
        g.strokeStyle = rgba(mix(p.tone, [190, 230, 200], .25)); g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(p.dir * size * .1, drop * .3, 0, drop); g.stroke();
        g.restore();
        const bx = x + Math.sin(swing) * drop, by = y + Math.cos(swing) * drop;
        halo(p, bx, by + size * .6, size * 2, .04);
        g.save(); g.translate(bx, by); g.rotate(-swing); g.scale(k, k); g.translate(0, size * .5);
        g.drawImage(p.art, -p.half, -p.half, p.half * 2, p.half * 2);
        g.restore();
      }
      const m = stalk(p, Math.min(s, .78));
      p.head = { x: m[0], y: m[1] + size * .7 };
    } else if (sp.kind === 'spire') {
      const f = R * .36, cell = f * 2.9;                   // three florets side by side in one picture
      art(p, 'floret', cell * 1.5, c => [0, 1, 2].forEach(i => {
        c.save(); c.translate((i - 1) * cell, 0);
        paintBloom(c, sp, p.petals.map(b => ({ ...b, a: b.a + i * .7 })), p.pal, f, 1, .75 + i * .16, p.d.r);
        drawGlow(c, p.pal.heart, 0, -f * .2, f * .3, .8);
        c.restore();
      }));
      const from = Math.max(.4, 1 - R * 3.4 / p.h), src = p.art.width / 3;
      const m = stalk(p, Math.min(s, lerp(from, 1, .45)));
      g.strokeStyle = rgba(p.pal.shade, .85 * p.open); g.lineWidth = R * .3; // dark within, so each floret stands out
      g.beginPath();
      for (let i = 0; i <= 6; i++) g.lineTo(...stalk(p, Math.min(s, lerp(from, .97, i / 6))));
      g.stroke();
      halo(p, m[0], m[1], R * 2.6, .08);
      for (const b of p.florets) {
        const at = lerp(from, 1, b.u ** .92), o = smooth(p.open * 2.1 - b.u * 1.1);
        if (o <= 0 || at > s + .001) continue;
        const [x, y] = stalk(p, at), taper = (1 - b.u) ** .55 * .85 + .15, k = b.s * taper * o;
        g.save();
        g.translate(x + b.side * R * .4 * taper, y + b.front * R * .07 * taper);
        g.rotate(b.side * .85 + turn);
        g.scale(k, k);
        g.globalAlpha = b.front < -.2 ? .5 : 1;            // the far side falls into shadow
        g.drawImage(p.art, b.v * src, src, src, src, -cell / 2, -cell / 2, cell, cell);
        g.restore();
      }
      p.head = { x: m[0], y: m[1] };
    }
    g.restore();
    g.globalAlpha = 1;
  }

  function drawFalling(p) {                                // the seed on its way down from your finger
    const u = clamp(1 + p.age / FALL), y = lerp(p.fall.y, p.Y, u * u), x = lerp(p.fall.x, p.foot, u) + Math.sin(u * 7) * 5 * (1 - u);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const v = Math.max(0, u - i * .035);
      drawGlow(g, p.pal.light, lerp(p.fall.x, p.foot, v) + Math.sin(v * 7) * 5 * (1 - v), lerp(p.fall.y, p.Y, v * v), 13 - i * 2, .6 - i * .11);
    }
    drawGlow(g, [255, 252, 240], x, y, 5, 1);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  function drawLily(p) {
    const fade = 1 - p.bye, { R } = p, o = Math.round(p.open * 64) / 64;
    if (p.age < 0 || fade <= 0) return;
    const bob = still.matches ? 0 : Math.sin(t * .8 + p.beat) * R * .03, x = p.X + (still.matches ? 0 : Math.sin(t * .31 + p.beat) * R * .05), y = p.Y + bob;
    p.head = { x, y: y - R * .3 };
    if (real()) { wild.fade = fade; film.lily(g, p, x, y, wild); g.globalAlpha = 1; return; }
    art(p, o, R * 1.4 + 2, c => paintBloom(c, p.sp, p.petals, p.pal, R, o, p.tilt, p.d.r));
    g.save();
    g.globalAlpha = fade;
    g.translate(x, y);
    paintLilyPad(g, R, p.roll * 6, p.grown);
    g.globalAlpha = .28 * fade * p.open;                   // its own faint reflection, on the pad
    g.save(); g.translate(0, R * .2); g.scale(1, -.45); g.drawImage(p.art, -p.half, -p.half, p.half * 2, p.half * 2); g.restore();
    g.restore();
    g.globalAlpha = fade;
    if (p.open > .02) { halo(p, x, y - R * .25, R * 2.2, .14 * fade); g.globalAlpha = fade; stampArt(p, x, y - R * .3, p.roll * .4, 1 + p.pulse * .05); }
    g.globalAlpha = 1;
  }

  function drawStar(p) {
    const o = easeOut(p.age / 1.4) * (1 - p.bye);
    if (o <= 0) return;
    const r = (1.5 + p.d.s * .9) * o, tw = still.matches ? 1 : .8 + .2 * Math.sin(t * 1.7 + p.d.r % 7) + p.pulse, flash = Math.max(0, 1 - p.age / 1.4);
    p.head = { x: p.X, y: p.Y }; p.R = 16; p.open = o; p.pal ??= { light: [[255, 236, 206], [214, 234, 255], [255, 214, 214]][p.d.c % 3] };
    g.globalCompositeOperation = 'lighter';
    if (real()) {
      drawGlow(g, p.pal.light, p.X, p.Y, r * 5 + flash * 46, (.26 * tw + flash * .4) * o);
      drawGlow(g, [255, 255, 250], p.X, p.Y, r * 1.5, o * Math.min(1, tw));
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      return;
    }
    drawGlow(g, p.pal.light, p.X, p.Y, r * 11 + flash * 60, (.42 * tw + flash * .5) * o);
    drawGlow(g, p.pal.light, p.X, p.Y, r * 11 * tw, .55 * o, r * .8);
    drawGlow(g, p.pal.light, p.X, p.Y, r * .8, .55 * o, r * 11 * tw);
    drawGlow(g, [255, 255, 250], p.X, p.Y, r * 2, o);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  // ---------- each frame ----------
  const life = new Life({ wind, gust: gustAt, ripple: (x, y, a) => screen.ripple(x, y, a), blooms: () => plants.filter(p => p.h && p.head && p.open > .9 && !p.bye && p.sp.kind !== 'clock') });
  let singAt = 5, stirAt = 4;
  function step(dt) {
    t += still.matches ? 0 : dt;
    let loud = 0;
    for (let i = 0; i < gust.length; i++) loud = Math.max(loud, Math.abs(gust[i]));
    const old = gust.slice();
    for (let i = 0; i < gust.length; i++) {
      const a = old[Math.max(0, i - 1)], b = old[Math.min(gust.length - 1, i + 1)];
      gust[i] = (old[i] + (a + b - 2 * old[i]) * Math.min(.24, dt * 7)) * Math.exp(-dt * 1.5);
    }
    sound.breathe(loud * .8 + Math.abs(breeze(L.W / 2)) * 2);
    screen.tick(dt);

    for (const p of plants) {
      p.age += dt;
      if (p.age > 0 && p.fall) { p.fall = null; sound.bell(p.d.x, .18, true); }
      p.pulse *= Math.exp(-dt * 1.7);
      if (p.bye) p.bye = Math.min(1, p.bye + dt * .9);
      const quick = still.matches ? 99 : p.d.k === 'lily' ? 1.3 : 1;
      p.grown = smooth(p.age * quick / GROW);
      if (p.d.k !== 'star') p.open = easeOut((p.age * quick - GROW * .62) / OPEN);
      if (p.h) {
        const dx = (light.x - p.X) / (L.unit * 4), lean = live() && !still.matches && light.a > .2 ? dx * Math.exp(-dx * dx) * .16 * light.a : 0;
        const want = wind(p.X) * p.flex + lean;            // flowers near your light turn towards it
        p.va += ((want - p.a) * 26 - p.va * 3.4) * dt;
        p.a = clamp(p.a + p.va * dt, -.75, .75);
      }
      if (p.d.k === 'clock' && p.open > .9) {
        const w = gustAt(p.X);
        if (Math.abs(w) > .3 && p.left > 0) blow(p, Math.ceil(Math.abs(w) * dt * 90), w);
        else if (p.left < CLOCK && (p.calm = (p.calm || 0) + dt) > 9) p.left = Math.min(CLOCK, p.left + Math.ceil(dt * 24));
      }
      if (p.open > .7 && p.pal && p.d.k !== 'star' && p.d.k !== 'clock' && Math.random() < dt * (.1 + Math.abs(gustAt(p.X)) * 5)) mote(p);
      if (live() && p.open > .95 && p.sp?.kind === 'rings' && Math.random() < dt * (.006 + Math.abs(gustAt(p.X)) * .8)) shed(p);
    }
    if (plants.some(p => p.bye >= 1)) plants = plants.filter(p => p.bye < 1);
    if (still.matches) return;
    drift(dt); tendFlies(dt); life.step(dt, t);
    if ((singAt -= dt) < 0) {                              // now and then a flower hums to itself
      singAt = 2.6 + Math.random() * 3.4;
      const up = plants.filter(p => p.open > .95 && !p.bye);
      if (up.length) sing(up[Math.random() * up.length | 0]);
    }
    if ((stirAt -= dt) < 0) {                              // something small touches the pond
      stirAt = 4 + Math.random() * 7;
      screen.ripple(Math.random() * L.W, lerp(L.y0, L.H, .1 + Math.random() * .6), .3);
    }
  }

  function draw() {
    const { W, H, y0 } = L;
    paintsLeft = paints(); turns = Math.max(1, Math.ceil(wanting / (paints() - 1))); wanting = 0; tick++;
    g.setTransform(q, 0, 0, q, 0, 0);
    g.clearRect(0, 0, W, H);
    g.drawImage(backdrop, 0, 0, backdrop.width / q, backdrop.height / q);
    g.globalCompositeOperation = 'lighter';
    if (!live()) for (let i = 0; i < 26; i++) {                         // a few of the sky's own stars twinkle
      const x = (i * .6180339 % 1) * W, y = ((i * .7548777) % 1) ** 1.4 * y0 * .5;
      if (Math.hypot(x - L.moon.x, y - L.moon.y) > L.moon.r * 2) drawGlow(g, [226, 240, 255], x, y, L.unit * .2, .5 + .5 * Math.sin(t * (.6 + i % 5 * .23) + i));
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    for (const p of plants) if (p.d.k === 'star') drawStar(p);
    if (live()) life.drawFall(g); else drawMist(g, L, t);
    const land = plants.filter(p => p.h).sort(byDepth);
    let i = 0;
    if (real()) { screen.breathe(wind); screen.sways(L, t, still.matches ? 0 : 1); }
    (real() ? [.4, 9, 9] : [.3, .7, 9]).forEach((upTo, row) => {
      if (real()) screen.lift(g, row);
      else if (live()) { drawField(g, L, grass[row], wind, t); drawWild(g, meadow[row], wind); }
      else { drawGrass(g, grass[row], wind, t); drawMeadow(g, meadow[row], wind); }
      for (; i < land.length && land[i].d.z < upTo; i++) drawPlant(land[i]);
    });
    for (const p of land) if (p.fall && p.age < 0) drawFalling(p);
    drawFlies();
    if (real()) { film.moths(g, L, life.moths); film.koi(g, L, life.koi); }
    else { life.drawMoths(g); life.drawKoi(g, t); }
    for (const p of plants.filter(o => o.d.k === 'lily').sort(byDepth)) drawLily(p);
    if (real()) film.drawTwigs(g, near.twigs, wind, t, still.matches ? 0 : Math.min(.05, screen.dt || 0)); else drawWillow(g, willow, wind, t);
    drawMotes();
    if (real()) film.drawReeds(g, L, near.reeds, wind, t); else if (live()) drawReeds(g, L, reeds, wind, t);
    drawLight();
    screen.show(scene, L, t, still.matches ? .35 : 1);
  }

  function drawLight() {
    screen.rings.fill(0);
    let hold = 0, at = light;
    for (const c of touches.values()) if (!c.moved) { hold = Math.max(hold, (performance.now() - c.start) / 1000); at = c; }
    light.a = lerp(light.a, light.keys && document.activeElement === canvas ? 1 : light.seen ? .55 : 0, .12);
    g.globalCompositeOperation = 'lighter';
    if (light.a > .01) {
      drawGlow(g, [255, 240, 214], light.x, light.y, 30, light.a * .32);
      drawGlow(g, [255, 252, 240], light.x, light.y, 5, light.a * .9);
    }
    // A clear ring when keys are steering. The screen adds it over the finished picture; the plain page draws it here.
    if (light.keys && light.a > .05 && screen.gl) screen.rings.set([light.x, light.y, 15, light.a]);
    else if (light.keys && light.a > .05) {
      g.globalCompositeOperation = 'source-over';
      for (const [r, w, c] of [[15.5, 4, '4,18,26'], [15, 2, '255,250,232']]) {
        g.globalAlpha = light.a; g.strokeStyle = `rgb(${c})`; g.lineWidth = w;
        g.beginPath(); g.arc(light.x, light.y, r, 0, TAU); g.stroke();
      }
      g.globalCompositeOperation = 'lighter';
    }
    if (hold > .15) {
      const k = easeOut((hold - .15) / 1.6), r = L.unit * lerp(.5, 1.7, k);
      drawGlow(g, [255, 226, 180], at.x, at.y, r * 1.8, .25 + .3 * k);
      if (screen.gl) screen.rings.set([at.x, at.y, r, .45 + .4 * k], 4);
      else {
        g.strokeStyle = `rgba(255,240,212,${.3 + .4 * k})`; g.lineWidth = 1.4; g.globalAlpha = 1;
        g.beginPath(); g.arc(at.x, at.y, r, 0, TAU); g.stroke();
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  // If frames come slowly, paint fewer pixels; if that doesn't help, put them back.
  const pace = { sum: 0, n: 0, before: 0, was: 1, done: false, slow: 0 };
  function keepPace(ms) {
    // One very long frame is a tab that was away. A run of them is a machine without a graphics card.
    pace.slow = ms > 250 ? pace.slow + 1 : 0;
    if (pace.slow > 7) {
      if (!live()) { wear('live', true); return tell('This device is too slow for the painting, so here is the animated garden.'); }
      if (quality > .5) { quality = .5; pace.done = true; return fit(); }
    }
    // While flowers open or a painting is going on, the time a frame takes says little about the next ones
    if (pace.done || busy || ms > 250 || screen.gl && screen.made !== (live() ? 0 : PAINTED)) return;
    pace.sum += ms;
    if (++pace.n < 80 && pace.sum < 2500) return;
    const mean = pace.sum / pace.n;
    pace.sum = pace.n = 0;
    if (pace.before && mean > pace.before * .92) { quality = pace.was; pace.done = true; return fit(); }   // it didn't help
    pace.before = 0;
    if (mean < 23) return;
    if (quality < .6) { pace.done = true; return; }
    pace.before = mean; pace.was = quality; quality *= mean > 90 ? .55 : .78; fit();
  }

  let busy = false;                                        // painting blooms: says nothing about pixel cost
  // Reduced motion can be switched on or off at any time. Asked each frame, as the change event isn't always sent.
  let calm = still.matches;
  function settle() {
    calm = still.matches;
    for (const p of plants) { if (calm) { p.age = 99; p.fall = null; } p.a = p.va = 0; }
    if (calm) screen.made = live() ? 0 : PAINTED;
    motes = []; life.fall = null; gust.fill(0); stirAwake();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const ms = now - last;
    last = now;
    if (still.matches !== calm) settle();
    if (still.matches && (wake -= clamp(ms, 0, 50)) < 0 && !touches.size) return sound.breathe(0);   // nothing moves, so rest
    if (!still.matches) keepPace(ms);                      // before drawing: a change of size empties the canvas
    step(clamp(ms / 1000, 0, .05));
    draw();
    busy = paintsLeft < paints();
  }
  const stirAwake = () => { wake = 1600; };                // spent only by frames that really run
  screen.onback = () => { stirAwake(); if (real() && !screen.dusk) wear('live', true); };
  document.addEventListener('visibilitychange', () => { sound.rouse(!document.hidden); stirAwake(); });

  function fit() {
    const W = Math.max(200, innerWidth), H = Math.max(200, innerHeight);
    const Q = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (W * H))) * quality;
    q = screen.gl && !live() ? Math.min(Q, 1.25) : Q;        // the picture under the paint needn't be so sharp
    if (L && (L.W !== W || L.H !== H)) motes = motes.filter(m => !m.petal);   // the ground they were falling to has moved
    L = real() ? film.layout(W, H) : layout(W, H);
    scene.width = Math.floor(W * q); scene.height = Math.floor(H * q);   // whole pixels, or the edge shows a seam
    dress();
    screen.resize(W, H, q, Q, quality ** 2);
    plants.forEach(place);
    life.settle(L);
    stirAwake();
  }
  // The parts of the place that differ between the two looks
  function dress() {
    if (real()) { backdrop = film.backdrop(L, q); near = film.frameWith(L); return; }
    meadow = growMeadow(L); willow = growWillow(L);
    backdrop = live() && screen.gl ? paintLand(L, q) : paintBackdrop(L, q);
    grass = live() ? growField(L) : growGrass(L);
    reeds = growReeds(L, q);
  }
  let started = null, wanted = null;                       // started: how to begin before the photographs are here
  let far = null;                                          // how much of the photographs has come, while they are coming
  const arriving = (p = far) => {
    const b = $('arriving'), done = Math.round((far = p) * 100);
    b.hidden = p === null || wanted !== 'real';
    b.setAttribute('aria-valuenow', done); b.firstChild.style.width = done + '%';
  };
  async function develop() {                               // fetch the photographs, showing how far along they are
    let on = true;                                         // pictures still on their way after one has failed say nothing
    arriving(far ?? 0);
    try {
      await film.load(p => { if (on) arriving(p); });
      try { screen.develop(film); } catch (e) { why = 'This device can’t show the realistic garden'; throw e; }
      if (wanted === 'real') say('The realistic garden is ready');
      return true;
    } catch (e) { console.warn('Garden: no realistic look,', e.message); return false; }
    finally { on = false; arriving(null); }
  }
  const disk = location.protocol === 'file:';
  let why = disk ? 'The realistic garden needs a web server to load its photographs' : 'The realistic photographs would not load';
  const remember = name => { try { localStorage.setItem(LOOK, name); } catch { /* it just won't be remembered */ } };
  async function wear(name, atOnce = still.matches) {
    wanted = name;
    if (name !== 'real') remember(name);
    if (started) return name === 'real' ? undefined : started(name);
    if (name === look) return showLook();
    if (told) hint();
    if (name === 'real' && !screen.dusk) {
      showLook();
      const ok = await develop();
      if (wanted !== 'real' || real()) return;             // another look was chosen meanwhile, or this one twice
      if (!ok) { wanted = look; showLook(); return tell(why + (disk || film.ready ? '.' : '. Please try again in a moment.')); }
    }
    look = name;
    Object.assign(pace, { sum: 0, n: 0, before: 0, done: false, slow: 0 });   // the looks differ in how much work they are
    if (live()) quality = 1;
    screen.wear(name, atOnce);
    fit();
    remember(name);
    showLook();
  }
  function showLook() {
    $('credits').hidden = !real(); arriving();
    for (const b of document.querySelectorAll('#look button')) b.setAttribute('aria-pressed', b.value === (wanted || look));
    seeds.forEach((b, i) => {
      const k = kinds[i], pic = real() ? photo(k) : icon(k);
      b.firstChild.replaceWith(live() || k === 'clock' ? pic : daub(pic, 7));
      if (k !== 'any') b.lastChild.textContent = nameOf(k);
    });
  }
  $('look').onclick = e => { const b = e.target.closest('button'); if (b) wear(b.value); };

  // ---------- keeping the garden ----------
  const living = () => plants.filter(p => !p.bye).map(p => p.d);
  function changed() {
    const undo = $('undo'), clear = $('clear'), had = document.activeElement;
    undo.disabled = !past.length;
    clear.disabled = !plants.some(p => !p.bye);
    if (had === clear && clear.disabled) undo.focus();     // never strand the keyboard on a dead button
    else if (had === undo && undo.disabled) canvas.focus();
    plants.forEach(p => { if (p.X === undefined) place(p); });
    stirAwake();
    clearTimeout(saving);
    saving = setTimeout(save, 200);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ plants: living(), learnt: [...learnt] })); } catch { /* private window: the garden lasts as long as the page */ } }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
  const frac = v => typeof v === 'number' && v >= 0 && v <= 1;
  const valid = d => d && (d.k === 'star' || Object.keys(SPECIES).includes(d.k)) && frac(d.x) && Number.isFinite(d.r) && Number.isInteger(d.c) && d.c >= 0 && d.s > 0 && d.s < 3
    && (d.k === 'star' || d.k === 'lily' ? frac(d.y) : frac(d.h) && frac(d.z));

  $('undo').onclick = () => {
    const step = past.pop();
    if (step?.added) { const p = plants.find(o => o.d === step.added && !o.bye); if (p) letGo(p); }
    if (step?.cleared) { step.cleared.forEach((d, i) => plants.push(sprout(d, i * .05))); if (still.matches) plants.forEach(p => { p.age = 99; }); }
    if (step) say(step.added ? 'Undone' : 'Garden restored');
    changed();
  };
  $('clear').onclick = () => {
    const all = plants.filter(p => !p.bye);
    if (!all.length) return;
    past.push({ cleared: all.map(p => p.d) });
    all.forEach(letGo);
    say('Garden cleared. Undo brings it back.');
    changed();
  };
  function letGo(p) {
    for (let i = 0; i < 9 && p.pal && p.open > .3; i++) mote(p, true);
    p.bye = still.matches ? 1 : .001;
  }
  $('sound').onclick = e => {
    const on = sound.toggle();
    e.currentTarget.textContent = on ? 'Sound on' : 'Sound off';
    e.currentTarget.setAttribute('aria-pressed', on);
  };

  // ---------- one hint at a time, until each thing has been tried ----------
  const HINTS = [
    ['keys', 'Arrow keys move the light. Enter plants a flower there.'],
    ['land', 'Touch above the grass and a flower will grow to meet your finger.'],
    ['hold', 'Hold a little longer for a bigger bloom.'],
    ['lily', 'Touch the water for a lily.'],
    ['star', 'Touch high in the sky to light a star.'],
    ['wind', 'Drag across the garden to stir the wind.'],
  ];
  const learnt = new Set();
  const fits = id => id === 'keys' ? light.keys : id !== 'wind' || !(still.matches || light.keys);
  const nextHint = () => HINTS.find(([id]) => !learnt.has(id) && fits(id));
  let turning = 0;
  function learn(id) { if (!learnt.has(id)) { learnt.add(id); hint(); changed(); } }
  function hint() {
    const next = nextHint(), el = $('hint');
    clearTimeout(turning); told = false;
    if (next && el.textContent === next[1]) return el.classList.remove('away');
    el.classList.add('away');
    turning = setTimeout(() => { el.textContent = next ? next[1] : ''; el.classList.toggle('away', !next); }, still.matches ? 0 : 900);
  }

  let told = false;                                        // something other than a hint stands there
  function tell(text) {                                    // something the visitor should know, then back to hints
    clearTimeout(turning); told = true;
    $('hint').textContent = text; $('hint').classList.remove('away');
    turning = setTimeout(hint, 9000);
  }

  // For screen readers: say what just happened, even if it is the same thing twice.
  let saying = 0;
  function say(text) {
    clearTimeout(saying);
    $('said').textContent = '';
    saying = setTimeout(() => { $('said').textContent = text; }, 60);
  }

  const credits = $('credits');                            // closes when you turn to anything else
  credits.addEventListener('keydown', e => { if (e.key === 'Escape') { credits.open = false; credits.firstElementChild.focus(); } });
  credits.addEventListener('focusout', e => { if (e.relatedTarget && !credits.contains(e.relatedTarget)) credits.open = false; });
  addEventListener('pointerdown', e => { if (!credits.contains(e.target)) credits.open = false; });

  // ---------- touch, mouse, keys ----------
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
    light.keys = false;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, start: performance.now(), at: e.timeStamp, trail: 0 });
  });
  canvas.addEventListener('pointermove', e => {
    const c = touches.get(e.pointerId), x = e.clientX, y = e.clientY;
    if (e.pointerType === 'mouse') { light.seen = true; light.keys = false; }
    const from = c || light, dx = x - from.x, dt = (e.timeStamp - (from.at || 0)) / 1000;
    if (c) life.startle(x, y, L.unit * 1.2);
    if (dt < .2 && y < L.y0 + 10) stir(x, dx * (c ? 1 : .22), dt);
    if (c) {
      if (Math.hypot(x - c.x0, y - c.y0) > 14) c.moved = true;
      c.trail += Math.hypot(dx, y - c.y);
      if (c.moved && y > L.y0 && c.trail > 34) { c.trail = 0; screen.ripple(x, y, .38); }
      if (c.moved && Math.abs(x - c.x0) > L.W * .16) learn('wind');
      Object.assign(c, { x, y, at: e.timeStamp });
    }
    Object.assign(light, { x, y, at: e.timeStamp });
    stirAwake();
  });
  canvas.addEventListener('pointerup', e => {
    const c = touches.get(e.pointerId);
    touches.delete(e.pointerId);
    sound.rouse(true);
    if (c && !c.moved) touchDown(c.x0, c.y0, (performance.now() - c.start) / 1000);
    stirAwake();
  });
  canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); stirAwake(); });
  canvas.addEventListener('pointerleave', () => { light.seen = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  const MOVES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function byKeys() {
    if (light.keys || !L) return;
    light.keys = true;
    if (!light.x && !light.y) { light.x = L.W * .5; light.y = L.y0 - L.H * .25; }
    hint(); stirAwake();
  }
  const zone = () => light.y > L.shore(light.x) ? 'Over the water' : light.y < L.skyLine ? 'High in the sky' : 'Over the bank';
  canvas.addEventListener('focus', () => { if (canvas.matches(':focus-visible')) byKeys(); });
  canvas.addEventListener('keydown', e => {
    const m = MOVES[e.key];
    if (!L || !m && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    stirAwake();
    byKeys();
    if (m) {
      const k = e.shiftKey ? 60 : 18, was = zone();
      light.x = clamp(light.x + m[0] * k, 8, L.W - 8);
      light.y = clamp(light.y + m[1] * k, 18, $('seeds').getBoundingClientRect().top - 18);
      if (zone() !== was) say(zone());
      const c = touches.get('key');
      if (c) { c.x = c.x0 = light.x; c.y = c.y0 = light.y; }
    } else if (!e.repeat) touches.set('key', { x: light.x, y: light.y, x0: light.x, y0: light.y, start: performance.now() });
  });
  canvas.addEventListener('keyup', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const c = touches.get('key');
    touches.delete('key');
    if (!c) return;
    touchDown(c.x0, c.y0, (performance.now() - c.start) / 1000);
    learn('keys');
    stirAwake();
  });
  canvas.addEventListener('blur', () => { touches.clear(); light.keys = false; hint(); stirAwake(); });
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); $('undo').click(); } });

  // ---------- the pouch of seeds ----------
  function icon(k) {
    const c = makeCanvas(112, 112), i = c.getContext('2d');
    i.scaleNow = 1;
    i.translate(56, 56);
    if (k === 'any') {
      ['poppy', 'spire', 'bells'].forEach((s, n) => {
        const a = n / 3 * TAU - Math.PI / 2, pal = SPECIES[s].colours[0], x = Math.cos(a) * 19, y = Math.sin(a) * 19 + 3;
        i.globalCompositeOperation = 'lighter'; drawGlow(i, pal.light, x, y, 26, .6); i.globalCompositeOperation = 'source-over'; i.globalAlpha = 1;
        i.save(); i.translate(x, y); i.rotate(a + Math.PI / 2);
        i.fillStyle = rgba(pal.tip); i.beginPath(); i.moveTo(0, -13); i.bezierCurveTo(12, -1, 9, 11, 0, 11); i.bezierCurveTo(-9, 11, -12, -1, 0, -13); i.fill();
        i.restore();
      });
      return c;
    }
    const sp = SPECIES[k], pal = sp.colours[0], petals = buildPetals(sp, rng(5));
    if (sp.kind === 'rings') { i.translate(0, k === 'tulip' ? 27 : 3); paintBloom(i, sp, petals, pal, k === 'tulip' ? 52 : 40, 1, sp.tilt, 5); }
    else if (sp.kind === 'clock') paintClock(i, pal, 38, 1, CLOCK);
    else if (sp.kind === 'bells') {
      i.strokeStyle = '#7fb09a'; i.lineWidth = 3; i.beginPath(); i.moveTo(-34, 34); i.quadraticCurveTo(-32, -34, 28, -26); i.stroke();
      [[-20, -16, 26], [4, -27, 28], [28, -26, 22]].forEach(([x, y, r]) => { i.save(); i.translate(x, y); paintBell(i, pal, r); i.restore(); });
    } else for (let n = 0; n < 24; n++) {
      const u = n / 24, a = n * 2.4, w = (1 - u) ** .6;
      i.save(); i.translate(Math.cos(a) * 17 * w, 32 - u * 72); i.rotate(Math.cos(a) * .8); paintBloom(i, sp, petals, pal, 14 * (w * .8 + .2), 1, .9, 5); i.restore();
    }
    return c;
  }
  function photo(k) {                                      // the same, from the photographs
    const c = makeCanvas(112, 112), i = c.getContext('2d');
    i.imageSmoothingQuality = 'high';
    const put = (kind, x, y, size) => {
      const w = WILD[kind], n = film.meta[w.pic + '-a'] ? w.pic + '-a' : 'clock-open', m = film.meta[n], tall = w.kind === 'spire', s = size / (tall ? m.ch : m.cw);
      const bit = makeCanvas(112, 112), b = bit.getContext('2d'); b.imageSmoothingQuality = 'high';
      film.frame(b, n, m.frames - 1, 56 + (m.ax - .5) * m.cw * s, 56 + (m.ay - .5) * m.ch * s, s);
      i.drawImage(bit, x - 56, y - 56);
    };
    if (k === 'any') { put('bells', 37, 40, 66); put('poppy', 77, 45, 60); put('dahlia', 56, 76, 70); }
    else put(k, 56, 56, k === 'spire' ? 112 : 104);
    return c;
  }
  const pouch = $('seeds'), kinds = ['any', ...LAND];
  const seeds = kinds.map(k => {
    const b = document.createElement('button'), label = document.createElement('span');
    b.type = 'button'; b.id = 'seed-' + k;
    b.setAttribute('role', 'radio');
    label.textContent = k === 'any' ? 'Surprise me' : SPECIES[k].name;
    b.append(icon(k), label);
    b.onclick = () => choose(k);
    pouch.append(b);
    return b;
  });
  function choose(k, focus) {
    choice = k;
    seeds.forEach((b, i) => { const on = kinds[i] === k; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
  }
  pouch.addEventListener('keydown', e => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (by) { e.preventDefault(); choose(kinds[(kinds.indexOf(choice) + by + kinds.length) % kinds.length], true); }
  });

  // ---------- begin ----------
  // The garden you find the first time: [kind, x, height, depth, size, colour]
  const FIRST = {
    wide: [
      ['clock', .085, .27, .15, .8, 0], ['spire', .135, .34, .12, 1, 0], ['dahlia', .1, .15, .85, .95, 0], ['bells', .19, .28, .35, 1, 0], ['poppy', .16, .19, .6, .8, 1],
      ['spire', .238, .4, .1, 1.1, 0], ['poppy', .285, .27, .5, 1.12, 0], ['tulip', .235, .14, .9, .8, 1], ['clock', .345, .33, .2, .95, 0], ['dahlia', .335, .17, .7, .85, 1],
      ['tulip', .388, .2, .55, .95, 0], ['poppy', .43, .12, .88, .7, 2], ['bells', .7, .19, .3, .8, 1], ['poppy', .745, .17, .6, .85, 1], ['spire', .8, .29, .15, .95, 1],
      ['dahlia', .845, .2, .5, .85, 0], ['tulip', .79, .11, .9, .75, 1], ['clock', .9, .25, .3, .8, 1],
    ],
    tall: [
      ['bells', .14, .25, .25, .95, 0], ['spire', .27, .32, .12, 1, 0], ['poppy', .37, .21, .5, 1.05, 0], ['clock', .84, .24, .2, .9, 0], ['dahlia', .12, .12, .85, .85, 0],
      ['tulip', .68, .15, .7, .9, 0], ['spire', .93, .19, .1, .8, 1], ['poppy', .25, .1, .9, .7, 1], ['dahlia', .8, .1, .88, .7, 1], ['tulip', .5, .1, .8, .65, 1],
    ],
    ponds: { wide: [[.33, .4, 1.1, 0], [.88, .6, .9, 1], [.72, .34, .95, 1]], tall: [[.27, .3, 1.1, 0], [.72, .42, .95, 1]] },
  };
  function firstGarden() {
    const way = innerHeight > innerWidth ? 'tall' : 'wide';
    return [
      ...FIRST[way].map(([k, x, h, z, s, c], i) => ({ k, x, h, z, s, c, r: 1234 + i * 77 })),
      ...FIRST.ponds[way].map(([x, y, s, c], i) => ({ k: 'lily', x, y, s, c, z: 2 + y, r: 99 + i * 31 })),
    ];
  }
  async function begin(kept) {
    const from = [kept, load()].find(s => Array.isArray(s?.plants));
    if (Array.isArray(from?.learnt)) from.learnt.forEach(id => learnt.add(id));
    const list = from ? from.plants.filter(valid).slice(-MOST) : firstGarden();
    plants = list.map((d, i) => sprout(d, .3 + i * Math.min(.32, 9 / list.length)));
    if (still.matches) plants.forEach(p => { p.age = 99; });
    const guide = () => { const next = nextHint(); $('hint').textContent = next ? next[1] : ''; $('hint').classList.toggle('away', !next); };
    choose('any');
    $('look').hidden = !screen.gl;
    let first = 'real';
    try { first = { live: 'live', painted: 'painted' }[localStorage.getItem(LOOK)] || first; } catch { /* storage is off */ }
    if (!screen.gl) first = 'live';
    if (first === 'real') {
      wanted = 'real'; showLook();
      $('hint').textContent = 'Bringing the realistic garden into view. Animated starts at once.';
      const other = new Promise(done => { started = done; });
      const got = await Promise.race([develop(), other]);
      started = null;
      if (typeof got === 'string') first = wanted = got;
      else if (!got) { first = wanted = 'live'; tell(why + ', so here is the animated one.'); }
    }
    if (!told) guide();
    if (first === 'real' && !screen.dusk) first = wanted = 'live';
    look = first;
    document.body.classList.remove('waiting');
    if (still.matches && !live()) screen.made = PAINTED;
    screen.wear(look, still.matches, true); showLook();
    fit();
    if (canvas.matches(':focus-visible')) byKeys();
    $('clear').disabled = !plants.length;
    let wait = 0;
    addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(fit, 120); });
    requestAnimationFrame(now => { last = now; frame(now); });
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ plants: living(), learnt: [...learnt] }));
  hot?.ready ? hot.ready(begin) : begin(hot?.data);
}
