// Who else lives here: koi under the water, moths among the flowers, the odd shooting star.
class Life {
  // see.blooms() gives open flowers, see.wind(x) and see.gust(x) the air, see.ripple(x, y, amp) touches the pond
  constructor(see) { this.see = see; this.koi = []; this.moths = []; this.fall = null; this.next = 7; this.call = null; }
  settle(L) {
    const was = this.L;
    this.L = L;
    if (was && was.tall === L.tall) {                      // the window changed: everyone keeps their place in it
      for (const k of this.koi) k.x *= L.W / was.W;
      for (const m of this.moths) { m.x *= L.W / was.W; m.y *= L.H / was.H; }
      return;
    }
    const r = Math.random, n = L.tall ? 3 : 5;
    this.koi = Array.from({ length: n }, (_, i) => ({ x: r() * L.W, d: .25 + r() * .5, a: r() < .5 ? .1 : Math.PI, turn: 0, v: 1, p: r() * 6, s: .8 + r() * .45, kind: i % 4, rise: 6 + r() * 20 }));
    this.moths = Array.from({ length: L.tall ? 3 : 5 }, (_, i) => ({ x: r() * L.W, y: L.y0 - L.H * (.1 + r() * .3), vx: 0, vy: 0, p: r() * 6, kind: i % 3, on: null, ox: 0, oy: 0, wait: r() * 3, open: 1, s: .85 + r() * .4 }));
  }
  beckon(x, y) { this.call = { x, y, left: 6 }; }          // a touch on the water brings the fish to look
  startle(x, y, reach) { for (const m of this.moths) if (Math.hypot(m.x - x, m.y - y) < reach) { m.on = null; m.wait = 1.5 + Math.random() * 3; m.to = null; m.vy = Math.min(m.vy, Math.max(m.vy - 60, -110)); if (Math.abs(m.vx) < 110) m.vx += (m.x - x) * 1.5; } }
  step(dt, t) {
    const { L, see } = this, deep = L.H - L.y0;
    if (this.call && (this.call.left -= dt) < 0) this.call = null;
    this.koi.forEach((k, i) => {
      const y = L.y0 + k.d * deep, c = this.call;
      let want = Math.sin(t * .21 + k.p) * .5 + Math.sin(t * .13 + k.p * 2) * .4, fast = 1;
      if (c) {
        const near = Math.hypot(c.x - k.x, (c.y - y) * 2);
        const a = Math.atan2((c.y - y) * 2, c.x - k.x), off = Math.atan2(Math.sin(a - k.a), Math.cos(a - k.a));
        if (near > 46 + i * 12) { want = clamp(off, -1, 1) * 1.6; fast = 2.1; } else fast = .5;
      } else {
        // keep to the pond: steer back towards its middle when close to an edge
        const mx = L.W * .5, my = L.y0 + deep * .5, out = k.x < L.W * .06 || k.x > L.W * .94 || k.d < .2 || k.d > .82;
        if (out) { const a = Math.atan2((my - y) * 2, mx - k.x); want = clamp(Math.atan2(Math.sin(a - k.a), Math.cos(a - k.a)), -1, 1) * 1.2; }
      }
      k.turn = lerp(k.turn, want, 1 - Math.exp(-dt * 1.6));
      k.v = lerp(k.v, fast, 1 - Math.exp(-dt * 1.2));
      k.swim = (k.swim ?? k.p) + dt * (3.2 + k.v * 2.2);
      k.a += k.turn * dt * .7;
      const v = L.unit * .5 * k.v * (.6 + .6 * k.d);
      k.x = clamp(k.x + Math.cos(k.a) * v * dt, -40, L.W + 40);
      k.d = clamp(k.d + Math.sin(k.a) * v * .5 * dt / deep, .14, .9);
      if ((k.rise -= dt) < 0) { k.rise = 12 + Math.random() * 26; see.ripple(k.x + Math.cos(k.a) * L.unit * .4, y, .45); }   // up for a sip
    });
    for (const m of this.moths) {
      if (m.on && (m.on.bye || !m.on.head || Math.abs(see.gust(m.x)) > .3)) { m.on = null; m.wait = 2 + Math.random() * 3; m.to = null; }
      if (m.on) {
        const h = m.on.head, near = Math.exp(-dt * 5);      // settle the last few pixels gently
        m.ox *= near; m.oy *= near; m.x = h.x + m.dx + m.ox; m.y = h.y + m.dy + m.oy;
        m.open = lerp(m.open, .55 + .45 * Math.sin(t * .9 + m.p), 1 - Math.exp(-dt * 3));
        if ((m.wait -= dt) < 0) { m.on = null; m.to = null; m.wait = 3 + Math.random() * 6; m.vy = -30; }
        continue;
      }
      if ((m.wait -= dt) < 0 && !m.to) {
        const b = see.blooms(), free = b.filter(p => !this.moths.some(o => o.on === p || o.to === p));
        if (free.length) { m.to = free[Math.random() * free.length | 0]; m.dx = (Math.random() - .5) * m.to.R * .5; m.dy = -m.to.R * (.12 + Math.random() * .2); }
        else m.wait = 2;
      }
      if (m.to && (m.to.bye || !m.to.head)) m.to = null;
      const tx = m.to ? m.to.head.x + m.dx : L.W * (.5 + .42 * Math.sin(t * .11 + m.p)), ty = m.to ? m.to.head.y + m.dy : L.y0 - L.H * (.26 + .12 * Math.sin(t * .23 + m.p * 2));
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy) + 1, calm = Math.min(1, d / 70);
      m.vx += (dx / d * 130 * calm + Math.sin(t * 3.1 + m.p) * 90 * calm + see.gust(m.x) * 420 - m.vx * 1.7) * dt;
      m.vy += (dy / d * 130 * calm + Math.sin(t * 4.3 + m.p * 3) * 130 * calm - m.vy * 1.7) * dt;
      m.x += m.vx * dt; m.y = Math.min(L.y0 - 8, m.y + m.vy * dt);
      m.open = .5 + .5 * Math.sin(t * 21 + m.p * 9);
      if (m.to && d < 9) { m.on = m.to; m.ox = -dx; m.oy = -dy; m.wait = 5 + Math.random() * 9; }
    }
    if (this.fall) { if ((this.fall.t += dt) > 1.3) this.fall = null; }
    else if ((this.next -= dt) < 0) { this.next = 22 + Math.random() * 30; this.fall = { t: 0, x: L.W * (.12 + Math.random() * .6), y: L.H * (.04 + Math.random() * .14), a: .28 + Math.random() * .3 }; }
  }
  drawFall(g) {
    const f = this.fall;
    if (!f) return;
    const { L } = this, u = f.t / 1.3, len = L.W * .3, x = f.x + Math.cos(f.a) * len * u, y = f.y + Math.sin(f.a) * len * u, tail = len * .42 * Math.sin(Math.PI * u);
    const s = g.createLinearGradient(x, y, x - Math.cos(f.a) * tail, y - Math.sin(f.a) * tail);
    s.addColorStop(0, `rgba(255,250,235,${Math.sin(Math.PI * u)})`); s.addColorStop(1, 'rgba(200,216,255,0)');
    g.strokeStyle = s; g.lineWidth = 1.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(f.a) * tail, y - Math.sin(f.a) * tail); g.stroke();
  }
  drawKoi(g, t) {
    const { L } = this, looks = [['#f2e6dc', '#e8622c'], ['#f08a3c', '#fff0dc'], ['#efe9e6', '#262a44'], ['#f6c56a', '#fff3d6']];
    for (const k of [...this.koi].sort((a, b) => a.d - b.d)) {
      const s = L.unit * k.s * (.42 + .66 * k.d), [skin, mark] = looks[k.kind], y = L.y0 + k.d * (L.H - L.y0);
      const swim = k.swim ?? k.p, bend = u => (Math.sin(swim - u * 3.6) * .13 * u * (.6 + k.v * .5) + k.turn * .22 * u * u) * s * 1.6;
      g.save();
      g.translate(k.x, y); g.scale(1, .5);
      g.globalAlpha = .3; g.fillStyle = '#050a20';          // its shadow on the pond bed
      g.beginPath(); g.ellipse(-Math.cos(k.a) * s * .5, s * .7 - Math.sin(k.a) * s * .5, s * .95, s * .2, k.a, 0, TAU); g.fill();
      g.rotate(k.a);
      const body = [], n = 16, wide = u => s * .235 * Math.sin(Math.PI * Math.min(1, u * .86 + .1)) ** .8 * (1 - u * .45);
      for (let i = 0; i <= n; i++) { const u = i / n; body.push([s * .45 - u * s * 1.55, bend(u), wide(u)]); }
      const [ex, ey] = body[n], [px, py] = body[n - 2], ta = Math.atan2(ey - py, ex - px) + Math.sin(swim - 4.4) * .35;
      g.globalAlpha = .42; g.fillStyle = skin;
      g.beginPath(); g.moveTo(ex, ey);
      for (const [a, l] of [[-.42, .62], [0, .34], [.42, .62]]) g.lineTo(ex + Math.cos(ta + a) * s * l, ey + Math.sin(ta + a) * s * l);
      g.fill();
      for (const side of [-1, 1]) {                         // side fins, sculling
        const [fx, fy, fw] = body[4], a = Math.PI - side * (.95 + .25 * Math.sin(swim * .7 + side));
        g.beginPath(); g.moveTo(fx + s * .08, fy + side * fw * .8);
        g.quadraticCurveTo(fx + Math.cos(a) * s * .2 + s * .1, fy + side * s * .34, fx + Math.cos(a) * s * .4, fy + side * s * .42); g.lineTo(fx - s * .12, fy + side * fw * .8); g.fill();
      }
      const outline = () => { g.beginPath(); smoothPath(g, [...body.map(([x, y2, w]) => [x, y2 - w]), ...[...body].reverse().map(([x, y2, w]) => [x, y2 + w])]); };
      g.globalAlpha = .78;
      const f = g.createLinearGradient(0, -s * .24, 0, s * .24);
      f.addColorStop(0, skin); f.addColorStop(.6, skin); f.addColorStop(1, '#5a4a78');
      g.fillStyle = f; outline(); g.fill();
      g.save(); outline(); g.clip(); g.fillStyle = mark;
      for (const [u, w] of [[.08, .2], [.4, .26], [.72, .16]]) { const [bx, by] = body[Math.round(u * n)]; g.beginPath(); g.ellipse(bx, by + Math.sin(k.p * 7 + u * 9) * s * .07, s * w, s * .15, .3, 0, TAU); g.fill(); }
      g.globalAlpha = .4; g.strokeStyle = '#fff6e4'; g.lineWidth = s * .035;
      g.beginPath(); body.forEach(([x, y2, w], i) => i > 1 && i < n - 2 && g.lineTo(x, y2 - w * .45)); g.stroke();
      g.restore();
      g.restore();
    }
    g.globalAlpha = 1;
  }
  drawMoths(g) {
    const looks = [['#f4ecff', '#8f86c9'], ['#ffe6b8', '#c27a48'], ['#cfe6ff', '#4f6fc0']];
    for (const m of this.moths) {
      const s = this.L.unit * .3 * m.s, [pale, deep] = looks[m.kind], k = .16 + .84 * Math.abs(m.open);
      g.save(); g.translate(m.x, m.y); g.rotate(m.on ? .25 * Math.sin(m.p) : clamp(m.vx * .006, -.5, .5));
      for (const side of [-1, 1]) {
        g.save(); g.scale(side * k, 1);
        const f = g.createRadialGradient(0, 0, 0, 0, 0, s * 1.15);
        f.addColorStop(0, deep); f.addColorStop(.35, pale); f.addColorStop(.8, pale); f.addColorStop(1, deep);
        g.fillStyle = f; g.globalAlpha = .95;
        g.beginPath(); g.moveTo(0, -s * .05); g.bezierCurveTo(s * .3, -s * .95, s * 1.15, -s * .95, s * 1.02, -s * .35); g.bezierCurveTo(s * .95, s * .05, s * .4, s * .15, 0, s * .1); g.fill();
        g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * .6, s * .02, s * .9, s * .35, s * .62, s * .72); g.bezierCurveTo(s * .4, s * .85, s * .12, s * .5, 0, s * .12); g.fill();
        g.fillStyle = deep; g.beginPath(); g.arc(s * .66, -s * .42, s * .1, 0, TAU); g.arc(s * .5, s * .4, s * .07, 0, TAU); g.fill();
        g.restore();
      }
      g.fillStyle = '#3a2f4a'; g.beginPath(); g.ellipse(0, s * .06, s * .07, s * .34, 0, 0, TAU); g.fill();
      g.strokeStyle = '#3a2f4a'; g.lineWidth = .7; g.beginPath(); g.moveTo(0, -s * .24); g.quadraticCurveTo(-s * .1, -s * .5, -s * .24, -s * .58); g.moveTo(0, -s * .24); g.quadraticCurveTo(s * .1, -s * .5, s * .24, -s * .58); g.stroke();
      g.restore();
    }
    g.globalAlpha = 1;
  }
}
