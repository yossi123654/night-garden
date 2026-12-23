// The realistic look. Its flowers, grass, trees, fish and butterflies are pictures made from 3D scans of real ones,
// all in the same dusk light (see photos/CREDITS.md). This file fetches them and moves them; the water and
// the sky are in dusk.js.

// What grows when you plant each seed. R is the bloom's size, stem and leaf say which pictures go with it, and
// colours turn the petals (hue in degrees, saturation, brightness) and leave the greens and yellows alone.
const WILD = {
  poppy: { name: 'Cosmos', pic: 'cosmos', kind: 'bloom', R: .86, stem: 3, wide: .075, shade: .14, leaf: [6, 7], n: 4, len: 1.5, colours: [[0, 1, 1], [22, .5, 1.7], [0, .42, 1.65]] },
  dahlia: { name: 'Peony', pic: 'peony', kind: 'bloom', R: .98, shade: .12, stem: 2, wide: .085, leaf: [4, 5], n: 4, len: 1.75, colours: [[0, .9, 1], [18, .42, 1.28], [14, .34, 1.75]] },
  bells: { name: 'Iris', pic: 'iris', kind: 'bloom', R: .95, shade: .14, stem: 1, wide: .1, leaf: [2, 3], n: 5, len: 2.9, low: true, up: .5, colours: [[0, 1, 1], [0, .3, 1.5], [-34, 1, .85]] },
  clock: { name: 'Dandelion', pic: 'clock', kind: 'clock', R: .8, stem: 5, wide: .075, leaf: [10, 11], n: 5, len: 1.7, low: true, flat: true, colours: [[0, 1, 1]] },
  spire: { name: 'Delphinium', pic: 'spire', kind: 'spire', R: .6, shade: .3, stem: 4, wide: .13, leaf: [8, 9], n: 5, len: 1.7, colours: [[0, 1, 1], [-46, .75, 1.15], [-24, .5, 1.35]] },
  tulip: { name: 'Tulip', pic: 'tulip', kind: 'bloom', R: .68, shade: .34, stem: 0, wide: .13, leaf: [0, 1], n: 3, len: 3, low: true, up: .22, colours: [[0, 1, 1], [-22, .8, 1.25], [26, .7, 1.05]] },
  lily: { name: 'Water lily', pic: 'lily', kind: 'lily', R: .92, colours: [[0, 1, 1], [0, 1, 1]] },
};

class Film {
  constructor() { this.pics = {}; this.ready = false; this.cut = new Map(); }
  // Fetched as data, not as page images, because the browser lets WebGL use only pictures it can vouch for.
  load(progress = () => {}) {
    return this.loading ??= (async () => {
      const get = async url => { const r = await fetch(url); if (!r.ok) throw Error(`${url}: ${r.status}`); return r; };
      this.meta = await (await get('photos/photos.json')).json();
      const names = Object.keys(this.meta), total = names.reduce((s, n) => s + this.meta[n].bytes, 0);
      let got = 0;
      await Promise.all(names.map(async n => {
        const blob = await (await get('photos/' + this.meta[n].file)).blob();
        this.pics[n] = await createImageBitmap(blob);
        progress((got += this.meta[n].bytes) / total);
      }));
      this.tufts = this.cutTufts();
      this.ready = true;
    })().catch(e => { this.loading = null; throw e; });
  }

  // ---------- the lie of the land, matched to the pictures ----------
  layout(W, H) {
    const tall = H > W, y0 = Math.round(H * (tall ? .705 : .72)), unit = clamp(Math.sqrt(W * H) * .046, 25, Math.max(64, W / 40.5)), V = Math.min(unit * 17.3, H * 1.06);   // V: how tall a window the pictures were taken for
    const r = clamp(Math.min(W, H) * .06, 23, 66), clear = W <= 620 ? 210 : W <= 860 ? 122 : 0;   // the moon keeps below the buttons
    const swell = x => Math.sin(x / V * 2.1 + .6) * .006 * V;
    return {
      W, H, tall, y0, unit, V,
      bankTop: x => y0 - V * .118 - swell(x), shore: () => y0 + 5, base: (x, z) => y0 - V * lerp(.122, .07, z) - swell(x),
      skyLine: H * .17,
      moon: H < 460 && W > 540 && W <= 860               // a phone on its side: in the gap between the words and the buttons
        ? W > 730 ? { x: (W + 115) / 2, y: H * .2, r } : W > 620 ? { x: W * .56, y: 130, r: 18 } : { x: (W + 314) / 2, y: H * .2, r }
        : { x: W * (tall ? .64 : .7), y: Math.max(H * (tall ? .3 : .235), Math.min(clear + r, H * .42)), r },
    };
  }
  strip(L, name) {                                         // where a wide picture lies: left, top, width, height
    const m = this.meta[name];
    return [L.W / 2 - m.span * L.V / 2, L.y0 + (m.top - m.water) * L.V, m.span * L.V, (m.bottom - m.top) * L.V];
  }
  backdrop(L, q) {                                         // the far shore; the sky behind it stays clear
    const c = makeCanvas(L.W * q, L.H * q), g = c.getContext('2d'), [x, y, w, h] = this.strip(L, 'far');
    g.scale(q, q); g.imageSmoothingQuality = 'high';
    for (let i = Math.floor(-x / w); x + i * w < L.W; i++) {   // on a very wide window it carries on, mirrored
      g.save(); g.translate(x + i * w + (i % 2 ? w : 0), y); g.scale(i % 2 ? -1 : 1, 1); g.drawImage(this.pics.far, 0, 0, w, h); g.restore();
    }
    return c;
  }

  // ---------- pictures cut from their sheets ----------
  frame(g, name, i, x, y, k, alpha = 1) {                  // frame i with its anchor at x, y; k screen pixels per picture pixel
    const m = this.meta[name], col = i % m.cols, row = i / m.cols | 0, at = v => Array.isArray(v) ? v[i] : v;
    g.globalAlpha = alpha;
    g.drawImage(this.pics[name], col * m.cw, row * m.ch, m.cw, m.ch, x - at(m.ax) * m.cw * k, y - at(m.ay) * m.ch * k, m.cw * k, m.ch * k);
  }
  between(g, name, f, x, y, k) {                           // a moment between two frames
    const m = this.meta[name], i = Math.min(m.frames - 1, f | 0), u = f - i;
    this.frame(g, name, i, x, y, k, u ? 1 - smooth(u * 2 - 1) : 1);
    if (u > .01 && i + 1 < m.frames) this.frame(g, name, i + 1, x, y, k, smooth(u * 1.6));
    g.globalAlpha = 1;
  }
  tint(c, w, h, [hue, sat, val]) {                         // other colours of the same flower
    if (!hue && sat === 1 && val === 1) return;
    const d = c.getImageData(0, 0, w, h), p = d.data, a = hue * Math.PI / 180, cs = Math.cos(a) * sat, sn = Math.sin(a) * sat;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 3) continue;
      const r = p[i], gr = p[i + 1], b = p[i + 2], top = Math.max(r, b), k = clamp(((top - gr) / (top + 8) - .06) * 5);
      if (!k) continue;
      const l = r * .299 + gr * .587 + b * .114, y1 = (r - l) * .877, u1 = (b - l) * .492;            // turn the colour, keep the light
      const u2 = u1 * cs + y1 * sn, v2 = y1 * cs - u1 * sn, L = Math.min(250, l * val), hi = 1 - (L / 255) ** 4 * .7;
      p[i] += (L + v2 * val * hi / .877 - r) * k; p[i + 1] += (L - (u2 * .3946 + v2 * .5806) * val * hi - gr) * k; p[i + 2] += (L + u2 * val * hi / .492 - b) * k;
    }
    c.putImageData(d, 0, 0);
  }
  of(d) {                                                  // which pictures a plant uses, and its own shade of the colour
    const w = WILD[d.k], plain = w.colours[d.c % w.colours.length], v = n => (d.r >>> n) % 16 / 15 - .5;
    return { w, view: w.pic + '-' + 'ab'[d.r & 1], flip: d.r & 2 ? -1 : 1, plain, colour: [plain[0] + v(3) * 14, plain[1] * (1 + v(7) * .2), plain[2] * (1 + v(11) * .22)] };
  }
  // A bloom at the size it is seen, its anchor in the middle. art(key, half, paint) keeps it until it changes.
  reach(name, R) { const m = this.meta[name], k = R / (m.r * m.cw); return { k, half: Math.ceil(Math.max(m.ax, 1 - m.ax) * m.cw * k + 2) , tall: Math.ceil(Math.max(m.ay, 1 - m.ay) * m.ch * k + 2) }; }

  cutTufts() {                                             // small pieces of the front grass, soft at the sides and below
    const m = this.meta.bank2, pic = this.pics.bank2, V = pic.width / m.span, w = V * .15, h = V * .17;
    return [.06, .16, .2, .33, .42, .47, .55, .9].map(at => {
      const c = makeCanvas(w, h), g = c.getContext('2d');
      g.drawImage(pic, at * pic.width, V * .015, w, h, 0, 0, w, h);
      g.globalCompositeOperation = 'destination-in';
      for (const [x, y, stops] of [[w, 0, [0, 1, 1, 0]], [0, h, [1, 1, 1, 0]]]) {
        const f = g.createLinearGradient(0, 0, x, y); stops.forEach((a, i) => f.addColorStop(i / 3, `rgba(0,0,0,${a})`));
        g.fillStyle = f; g.fillRect(0, 0, w, h);
      }
      return c;
    });
  }
  root(g, p, L, lean) {                                    // grass in front of a plant's foot, so that it stands in it
    const up = smooth(p.grown * 3), r = L.V * .075, dark = g.createRadialGradient(0, 0, 0, 0, 0, r), deep = WILD[p.d.k].low ? .82 : .7;
    dark.addColorStop(0, `rgba(12,17,12,${deep * up})`); dark.addColorStop(.5, `rgba(12,17,12,${deep * .58 * up})`); dark.addColorStop(1, 'rgba(12,17,12,0)');
    g.save(); g.globalAlpha = 1; g.translate(p.foot, p.Y - r * .1); g.scale(.8, 1); g.fillStyle = dark; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    const c = this.tufts[p.d.r % 8], h = Math.min(L.V * .17 * (.62 + .3 * p.d.z), p.h * .75), w = h * c.width / c.height, y = p.Y + h * .36, k = lean * .35;
    g.save(); g.transform(p.d.r & 8 ? -1 : 1, 0, -k * (p.d.r & 8 ? -1 : 1), 1, p.foot + k * h * .2, y); g.globalAlpha = up; g.drawImage(c, -w / 2, -h, w, h); g.restore();
  }

  // ---------- a plant ----------
  plant(g, p, { stalk, art, stamp, s, turn }) {
    const { w, view, flip, colour } = this.of(p.d), { R } = p, n = 12;
    const pts = Array.from({ length: n + 1 }, (_, i) => stalk(p, i / n * s)), wide = Math.max(1.6, R * w.wide), stems = this.meta.stems, leaves = this.meta.leaves;
    const rise = p.h * s;
    g.imageSmoothingQuality = 'medium';
    const leaf = l => {
      const [x, y] = stalk(p, l.t * s), un = smooth((s - l.t * .8) * 1.9), len = Math.min(R * w.len, p.h * (w.low ? 1.05 : .62)) * l.l * lerp(.3, 1, un), i = w.leaf[l.i % 2];
      if (un <= .02) return;
      g.save(); g.translate(x, y); g.scale(l.side, 1);
      g.rotate(-l.up - (1 - un) * .5 + l.side * p.a * (w.low ? .5 : 1.1));
      this.frame(g, 'leaves', i, 0, 0, len / (leaves.len[i] * leaves.cw));
      g.restore();
    };
    p.wildLeaves.forEach(l => l.back && leaf(l));
    const sw = stems.w[w.stem] * stems.cw, sx = w.stem * stems.cw + (stems.cw - sw) / 2, per = wide / sw;     // stem picture pixels to the screen
    let down = 0;
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i], [x2, y2] = pts[i + 1], len = Math.hypot(x2 - x, y2 - y), need = Math.min(stems.ch, (len + 1.2) / per), taper = 1.12 - .24 * i / n;
      if (len < .05) continue;
      if (down + need > stems.ch) down = 0;
      g.save(); g.translate(x2, y2); g.rotate(Math.atan2(x2 - x, y - y2)); g.globalAlpha = 1;
      g.drawImage(this.pics.stems, sx, stems.ch - down - need, sw, need, -wide * taper / 2, 0, wide * taper, len + 1.2);
      g.restore();
      down += need * .97;
    }
    p.wildLeaves.forEach(l => l.back || leaf(l));

    const [hx, hy] = pts[n], grow = smooth(s * 2.6);
    p.head = { x: hx, y: hy };
    const nod = turn(pts[n], pts[n - 1]);
    if (w.kind === 'bloom') {
      const m = this.meta[view], last = m.frames - 1 - (p.d.r >>> 5) % 2, f = Math.round(p.open * last * 8) / 8, { k, half, tall } = this.reach(view, R), box = Math.max(half, tall);   // some never open quite so wide
      art(p, `${view}/${f}/${p.d.c}`, box, c => { c.scale(flip, 1); this.between(c, view, f, 0, 0, k); }, colour, w.shade);
      stamp(p, hx, hy + 1, nod * .8 + p.roll * .7, grow * (1 + p.pulse * .025));
      p.head = { x: hx + Math.sin(nod) * R * .5, y: hy - R * .55 };
    } else if (w.kind === 'clock') {
      const open = p.open < .999 || p.left === CLOCK, name = open ? 'clock-open' : 'clock-left', m = this.meta[name];
      const f = open ? Math.round(p.open * (m.frames - 1) * 8) / 8 : Math.round((1 - p.left / CLOCK) * (m.frames - 1) * 4) / 4, { k, half, tall } = this.reach(name, R);
      art(p, `${name}/${f}`, Math.max(half, tall), c => { c.scale(flip, 1); this.between(c, name, f, 0, 0, k); });
      stamp(p, hx, hy, nod * .6 + p.roll * .5, grow);
    } else if (w.kind === 'spire') {
      const m = this.meta[view], k = R / (m.r * m.cw), f = Math.round(p.open * (m.frames - 1) * 6) / 6, high = (m.ay - m.top) * m.ch * k;
      const from = Math.max(.42, 1 - high / p.h), scale = Math.min(1, p.h * (1 - from) / high), box = Math.ceil(m.ch * k * scale + 2);
      art(p, `${view}/${f}/${p.d.c}/${scale.toFixed(2)}`, box / 2, c => { c.translate(0, box / 2); c.scale(flip, 1); this.between(c, view, f, 0, 0, k * scale); }, colour, w.shade);
      const cuts = 14, src = p.art.width;                  // bend it along the stalk, a slice at a time
      for (let i = 0; i < cuts; i++) {
        const u = i / cuts, v = (i + 1) / cuts, slim = grow * (.62 + .38 * smooth(u * 5)), a = stalk(p, Math.min(s, lerp(from, 1, u))), b = stalk(p, Math.min(s, lerp(from, 1, v)));
        const ya = 1 - u * high * scale / box, yb = 1 - v * high * scale / box, end = i === cuts - 1 ? yb : 0, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(b[0] - a[0], a[1] - b[1])); g.globalAlpha = 1;
        const lap = .6, extra = end * box;
        g.drawImage(p.art, 0, yb * src - end * src, src, (ya - yb + end) * src + lap, -box / 2 * slim, -len - extra * grow, box * slim, len + extra * grow + lap);
        g.restore();
      }
      const mid = stalk(p, Math.min(s, lerp(from, 1, .5)));
      p.head = { x: mid[0], y: mid[1] };
    }
  }
  leavesFor(d, rand) {                                     // which leaves a plant has, the same every time it is drawn
    const w = WILD[d.k];
    return Array.from({ length: w.n || 0 }, (_, i) => ({
      i, side: i % 2 ? 1 : -1, back: i % 3 !== 1,
      t: w.low ? .005 + rand() * .03 : .1 + i / w.n * .52 + rand() * .07,
      up: w.flat ? .3 + rand() * .55 : w.low ? w.up + rand() * .42 : .35 + rand() * .45,
      l: (.72 + rand() * .42) * (w.low ? 1 : 1 - i / w.n * .35),
    }));
  }
  lily(g, p, x, y, { art, stamp, fade }) {
    const { view, flip } = this.of(p.d), { R } = p, pads = this.meta.pads, i = p.d.r % 3, k = R * 1.72 * lerp(.25, 1, p.grown) / (pads.r * pads.cw);
    g.imageSmoothingQuality = 'high';
    g.save(); g.translate(x, y); g.scale(p.d.r & 4 ? -1 : 1, .92);
    this.frame(g, 'pads', i, 0, 0, k, fade);
    g.restore();
    if (p.open <= .01) return;
    const m = this.meta[view], f = Math.round(p.open * (m.frames - 1) * 8) / 8, b = this.reach(view, R * .92), box = Math.max(b.half, b.tall);
    art(p, `${view}/${f}`, box, c => { c.scale(flip, 1); this.between(c, view, f, 0, 0, b.k); });
    const sx = x + R * .22 * flip, sy = y - R * .02;
    g.save(); g.globalAlpha = .26 * fade; g.translate(sx, sy + R * .04); g.scale(1, -.34); g.drawImage(p.art, -p.half, -p.half, p.half * 2, p.half * 2); g.restore();   // in the wet pad
    g.globalAlpha = .5 * fade; g.fillStyle = '#05080a'; g.beginPath(); g.ellipse(sx, sy, R * .42, R * .1, 0, 0, TAU); g.fill();
    g.globalAlpha = fade;
    stamp(p, sx, sy, p.roll * .15, smooth(p.open * 6));
  }

  // ---------- creatures and falling things ----------
  koi(g, L, fish) {
    g.imageSmoothingQuality = 'high';
    for (const k of [...fish].sort((a, b) => a.d - b.d)) {
      const name = 'koi-' + 'abca'[k.kind], m = this.meta[name], len = L.unit * k.s * (1.05 + 1.5 * k.d), scale = len / (m.len * m.cw), y = L.y0 + k.d * (L.H - L.y0);
      const swim = k.swim ?? k.p, f = ((swim / TAU % 1) + 1) % 1 * m.frames, i = f | 0;
      g.save(); g.translate(k.x, y); g.scale(1, .5); g.rotate(k.a + k.turn * .08);
      this.frame(g, name, i, 0, 0, scale, .74);
      this.frame(g, name, (i + 1) % m.frames, 0, 0, scale, .74 * smooth(f - i));
      g.restore();
    }
    g.globalAlpha = 1;
  }
  moths(g, L, all) {
    const kinds = ['monarch', 'swallowtail', this.meta.blue ? 'blue' : 'monarch'];
    for (const m of all.slice(0, L.tall ? 2 : 3)) {        // fewer than the animated garden has: here they are an event
      const name = kinds[m.kind], o = this.meta[name], size = L.unit * [.47, .52, .32][m.kind] * m.s, f = clamp(m.open) * (o.frames - 1), i = Math.round(f), way = m.on ? (m.p > 3 ? -1 : 1) : m.vx > 12 ? -1 : m.vx < -12 ? 1 : m.way || 1;
      m.way = way;
      g.save(); g.translate(m.x, m.y); g.scale(way, 1); g.rotate(m.on ? .12 * Math.sin(m.p) : clamp(m.vy * .004, -.4, .4));
      this.frame(g, name, i, 0, 0, size / (o.r * o.cw));
      g.restore();
    }
    g.globalAlpha = 1;
  }
  petal(g, m, a, flip) {                                   // a petal of the flower it fell from, tumbling
    const s = this.meta.petals, { plain: colour } = this.of(m.from), row = { dahlia: 0, tulip: 1, poppy: 2, bells: 2, lily: 0 }[m.from.k] ?? 0, key = row + '/' + colour;
    if (!this.cut.has(key)) {
      const c = makeCanvas(s.cw * s.cols, s.ch), k = c.getContext('2d', { willReadFrequently: true });
      k.drawImage(this.pics.petals, 0, row * s.ch, s.cw * s.cols, s.ch, 0, 0, s.cw * s.cols, s.ch);
      this.tint(k, c.width, c.height, m.from.k === 'lily' ? [0, .1, 1.5] : colour);
      this.cut.set(key, c);
    }
    const spin = (((m.p + m.age * 1.5) / TAU * s.cols | 0) % s.cols + s.cols) % s.cols, i = m.wet ? (m.face ??= spin) : (m.face = spin), r = m.r * .95;   // it lies the way it fell
    g.globalAlpha = a;
    g.drawImage(this.cut.get(key), i * s.cw, 0, s.cw, s.ch, -r, -r * (m.wet ? flip : 1), r * 2, r * 2 * (m.wet ? flip : 1));
  }
  seed(g, m) { const s = this.meta.seed, i = (m.p * 3 | 0) % s.frames; this.frame(g, 'seed', i, 0, 0, Math.max(16, m.r * 3.4) / s.ch, g.globalAlpha); }

  // ---------- what hangs and stands close to the eye ----------
  frameWith(L) {                                           // twigs from the top corner, reeds at both sides
    const rand = rng(5), { W, H, unit, V } = L, twigs = [], reeds = [];
    for (let i = 0, n = L.tall ? 7 : 15; i < n; i++) {
      const u = (i + .2 + rand() * .7) / n, x = W * (L.tall ? 1.03 - .36 * (1 - u) : 1.02 - .27 * (1 - u) ** 1.0);
      twigs.push({ x, y: -V * (.05 + rand() * .06), k: V * lerp(.3, .62, u ** 1.4) * (.72 + rand() * .5), i: rand() * 6 | 0, flip: rand() < .5 ? -1 : 1, p: rand() * TAU, a: 0, va: 0 });
    }
    const put = (x, i, h, flip) => reeds.push({ x: x * W, i, h: h * V, flip, p: rand() * TAU });
    if (L.tall) { put(-.03, 0, .36, 1); put(1.03, 4, .34, -1); }
    else { put(.012, 0, .5, 1); put(-.006, 3, .42, 1); put(.052, 2, .36, -1); put(.99, 1, .47, -1); put(1.012, 4, .52, 1); put(.957, 0, .31, 1); }
    return { twigs, reeds };
  }
  drawTwigs(g, twigs, wind, t, dt) {
    const m = this.meta.willow;
    for (const w of twigs) {
      w.va += ((wind(w.x) * 1.1 - w.a) * 9 - w.va * 1.5) * dt; w.a += w.va * dt;   // heavy, so it answers late and swings on
      const k = w.k / m.ch, cuts = 12, sw = m.cw * k, h = w.k / cuts, bend = u => (w.a * u * .55 + Math.sin(t * .9 + w.p + u * 2.2) * .012 * u) * w.k * u;
      for (let i = 0; i < cuts; i++) {
        const a = bend(i / cuts), b = bend((i + 1) / cuts);
        g.save(); g.transform(w.flip, 0, (b - a) / h, 1, w.x + a, w.y + i * h);
        g.drawImage(this.pics.willow, w.i * m.cw, i / cuts * m.ch, m.cw, m.ch / cuts + (i < cuts - 1 ? 1 : 0), -m.ax[w.i] * sw, 0, sw, h + (i < cuts - 1 ? k : 0));
        g.restore();
      }
    }
  }
  drawReeds(g, L, reeds, wind, t) {
    const m = this.meta.reeds;
    for (const r of reeds) {
      const k = r.h / m.ch, cuts = 10, w = m.cw * k, h = r.h / cuts, bend = u => (wind(r.x) * .55 + Math.sin(t * .8 + r.p) * .012) * u * u * r.h;
      for (let i = 0; i < cuts; i++) {                     // from the top down
        const a = bend(1 - i / cuts), b = bend(1 - (i + 1) / cuts);
        g.save(); g.transform(r.flip, 0, (b - a) / h, 1, r.x + a, L.H - r.h * .93 + i * h);
        g.drawImage(this.pics.reeds, r.i * m.cw, i / cuts * m.ch, m.cw, m.ch / cuts + (i < cuts - 1 ? 1 : 0), -m.ax[r.i] * w, 0, w, h + (i < cuts - 1 ? k : 0));
        g.restore();
      }
    }
  }
}
