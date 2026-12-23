// The painter. It never draws the garden itself: it looks at the finished picture and
// repaints it, every frame, with tens of thousands of brush strokes. Broad ones first,
// then finer ones only where there is something worth looking at. Each stroke takes its
// colour from the spot it covers and its direction from the form beneath it.

// Half-length and half-width of a stroke, and the gap between strokes, in pixels on a
// 1000px picture. from/span: when the layer goes on, in seconds, as the painting begins.
const COATS = [
  { long: 44, wide: 12.5, gap: 17, from: 0, span: 1.7, seed: 3 },
  { long: 23, wide: 5.6, gap: 8.6, from: 1.1, span: 2.1, seed: 5 },
  { long: 11.5, wide: 2.9, gap: 5, from: 2.3, span: 2.2, seed: 8 },
  { long: 6, wide: 1.5, gap: 3.6, from: 3.4, span: 2.2, seed: 13 },
];
const PAINTED = 6.4;                                       // seconds until the last stroke is down

const FORM = `
precision mediump float; varying vec2 uv; uniform sampler2D src; uniform vec2 px; uniform float gain;
vec3 at(float x, float y){ return texture2D(src, uv+px*vec2(x,y)).rgb; }
void main(){
  vec3 l = at(-1.,-1.)+2.*at(-1.,0.)+at(-1.,1.), r = at(1.,-1.)+2.*at(1.,0.)+at(1.,1.);
  vec3 u = at(-1.,-1.)+2.*at(0.,-1.)+at(1.,-1.), d = at(-1.,1.)+2.*at(0.,1.)+at(1.,1.);
  vec3 gx = r-l, gy = d-u;
  vec2 e = -vec2(dot(gx,gx)-dot(gy,gy), 2.*dot(gx,gy));       // along the edge, as a doubled angle
  float m = clamp(sqrt(dot(gx,gx)+dot(gy,gy))*.85*gain, 0., 1.);
  gl_FragColor = vec4(e/(length(e)+1e-4)*m*.5+.5, m, 1.);
}`;

const STROKE_V = `
precision highp float;
attribute vec2 corner; attribute vec4 spot; attribute vec3 dice;
uniform sampler2D pic, soft, form;
uniform vec2 size, moon, brush; uniform float y0, t, coat, made, from, span, k, lively;
varying vec2 at; varying vec3 col, lit; varying float thick;
vec2 twice(float a){ return vec2(cos(2.*a), sin(2.*a)); }
void main(){
  vec2 p = spot.xy*size, v = p-moon; float far = length(v)+1.;
  // Which way does the brush go when there is no form to follow?
  float crest = y0-size.y*.095, sway = sin(p.x*.0071/k+sin(p.y*.012/k)*1.7+t*.03);
  vec2 round_ = twice(atan(v.x,-v.y)+.22*sway), across = twice(.42*sway-.12);
  vec2 way = mix(across, round_, exp(-far/(size.y*.42)));
  float heart = smoothstep(size.y*.03, size.y*.075, far);     // circling strokes leave a hole at the very middle
  way = mix(across, way, heart);
  float drift = smoothstep(size.y*.1, size.y*.2, far);
  if (p.y > crest) { way = twice(1.5708+.42*sin(p.x*.045/k+dice.x*2.)); drift = 0.; }
  if (p.y > y0+3.) { way = twice(.1*sin(p.x*.013/k+p.y*.07/k+t*.35)); drift = .55; }
  vec2 rest = normalize(way+vec2(1e-5,0.));
  vec4 f = texture2D(form, p/size);
  float hold = smoothstep(.07,.34,f.z);
  way = mix(way, (f.xy*2.-1.)/max(f.z,.06), hold);
  // Measured from the resting direction, so a small sway can never turn a stroke end for end
  float a = .5*atan(rest.y, rest.x+1e-5)+.5*atan(way.y*rest.x-way.x*rest.y, dot(way,rest)+1e-5)+(dice.y-.5)*mix(.55,.16,hold);
  vec2 dir = vec2(cos(a), sin(a));
  // Open sky and water creep along their own strokes, each fading out and in again.
  float beat = fract(t*.045+dice.x), fade = 1.;
  drift *= lively*(1.-hold);
  if (coat < 1.5) {
    p += dir*brush.x*1.1*(beat-.5)*drift;
    fade = mix(1., smoothstep(0.,.22,beat)*(1.-smoothstep(.78,1.,beat)), smoothstep(0.,.25,drift));
    f = texture2D(form, p/size);
  }
  float need = coat < .5 ? 1. : coat < 1.5 ? mix(.94,.74,hold) : coat < 2.5 ? smoothstep(.05,.2,f.z) : smoothstep(.2,.42,f.z);
  if (coat > 1.5) need *= .55+.45*need;
  vec3 c = vec3(0.);                                       // broad strokes take their colour from the squinting blur
  if (coat < 1.5) c = texture2D(soft,p/size).rgb;
  if (coat > .5) { vec3 sharp = texture2D(pic,p/size).rgb; c = coat < 1.5 ? mix(c, sharp, .7) : sharp; }
  // Broken colour: neighbours lean warm or cool, and a few take a stray note.
  float l = dot(c, vec3(.3,.55,.15)), w = dice.z-.5, quiet = coat < 1.5 ? 1. : .5;
  c *= 1.+.34*(dice.y-.5)*quiet;
  c += w*vec3(.115,-.012,-.095)*(.22+l)*quiet;
  if (spot.w > .9 && coat < 2.5) c += (dice.x > .5 ? vec3(.085,.012,.07) : vec3(-.02,.05,.085))*(.35+l);
  col = max(c, 0.);
  // The painting begins at the moon and works outward.
  float born = from+span*(.72*min(1.,far/(length(size)*.72))+.28*dice.x), g = clamp((made-born)/.32, 0., 1.);
  g *= g*(3.-2.*g);
  vec2 half_ = brush*(.72+.56*spot.z)*vec2(need, mix(.6,1.,need));
  half_.x *= mix(1.12, coat < 1.5 ? .82 : mix(.55, .82, smoothstep(.62,.8,k)), hold);   // short touches on a small screen, or petals run together
  vec2 q = p+dir*half_.x*corner.x+vec2(-dir.y,dir.x)*half_.y*corner.y;
  at = vec2(corner.x*.5+.5, (corner.y*.44+.5+floor(dice.x*8.))/8.);
  thick = fade*(coat < .5 ? 1. : .93);
  vec2 to = normalize(vec2(-.55,-.83));                     // light rakes across the paint from the upper left
  lit = vec3(dot(vec2(-dir.y,dir.x), to), .5+.5*l, (g*1.25-at.x)*5.);   // z: how far along the brush has got
  if (need < .04 || g <= 0.) q = vec2(-99.);
  gl_Position = vec4(q.x/size.x*2.-1., 1.-q.y/size.y*2., 0., 1.);
}`;

const STROKE_F = `
precision mediump float;
varying vec2 at; varying vec3 col, lit; varying float thick;
uniform sampler2D bristle; uniform float relief;
void main(){
  vec4 b = texture2D(bristle, at);
  float a = b.r*thick*clamp(lit.z,0.,1.), r = (b.b-.5)*2.*lit.x;
  vec3 c = col*(1.+r*relief)*(.93+.14*b.g);
  c += max(0.,r)*relief*.1*lit.y;
  gl_FragColor = vec4(c*a, a);
}`;

// Light that sits on top of the paint, and the darkening towards the edges.
const VARNISH = `
precision highp float; varying vec2 uv; uniform sampler2D near, far;
${RINGS}
void main(){
  vec2 v = uv-.5;
  gl_FragColor = ringed(vec4(texture2D(near,uv).rgb*.05+texture2D(far,uv).rgb*.16, dot(v,v)*.5));
}`;

// Eight different loaded brushes, side by side in one small picture:
// red is how much paint, green how thick, blue which way the surface tilts.
function makeBristles() {
  const W = 256, H = 512, row = H / 8, h = new Float32Array(W * H), out = new Uint8Array(W * H * 4);
  for (let b = 0; b < 8; b++) {
    const r = rng(900 + b * 17), hairs = 11 + b % 4 * 3;
    const load = Array.from({ length: hairs + 2 }, () => .35 + r() * .65), start = load.map(() => r() ** 2 * .13), stop = load.map(() => .78 + r() * .24), wave = r() * 6;
    for (let y = 0; y < row; y++) for (let x = 0; x < W; x++) {
      const u = x / (W - 1), v = (y + .5) / row, bow = (v - .5) + .035 * Math.sin(u * 4 + wave), e = Math.abs(bow) * 2;
      const s = clamp(bow + .5, 0, .999) * hairs, i = s | 0, f = smooth(s - i);
      const mixed = a => lerp(a[i], a[i + 1], f);
      const body = smooth((1.0 - .1 * Math.sin(u * 9 + wave) - e - .1) * 7) * smooth((u - mixed(start)) * 16) * smooth((mixed(stop) - u) * 7)
        * smooth((.88 - Math.abs(v - .5) * 2) * 6) * smooth((1 - u) * 12);   // nothing left at the edges, or strokes would end in steps
      const dry = lerp(1, smooth((mixed(load) - .34) * 5), smooth((u - .5) * 2) * .8);   // the brush runs out towards the end
      const at = (b * row + y) * W + x, ridge = .22 * smooth((e - .5) * 4);
      out[at * 4] = 255 * body * dry;
      h[at] = (mixed(load) * .8 + ridge + .1 * Math.sin(s * 6.28)) * body;
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const at = y * W + x, up = h[Math.max(0, y - 1) * W + x], down = h[Math.min(H - 1, y + 1) * W + x];
    out[at * 4 + 1] = clamp(h[at]) * 255;
    out[at * 4 + 2] = clamp(.5 + (down - up) * 1.5) * 255;
    out[at * 4 + 3] = 255;
  }
  return { W, H, out };
}

// The same idea by hand, for the small pictures on the buttons.
function daub(c, seed = 1) {
  const w = c.width, h = c.height, from = c.getContext('2d').getImageData(0, 0, w, h).data, to = makeCanvas(w, h), g = to.getContext('2d'), r = rng(seed);
  const pick = (x, y) => { const i = ((clamp(y | 0, 0, h - 1)) * w + clamp(x | 0, 0, w - 1)) * 4; return [from[i], from[i + 1], from[i + 2], from[i + 3]]; };
  const lum = (x, y) => { const p = pick(x, y); return (p[0] + p[1] + p[2]) * p[3] / 255; };
  g.lineCap = 'round';
  for (const [n, long, wide, a] of [[500, 9, 6.5, .9], [1500, 6, 3.2, .92], [2200, 3.6, 1.7, .95]]) for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, p = pick(x, y);
    if (p[3] < 120) continue;
    const gx = lum(x + 2, y) - lum(x - 2, y), gy = lum(x, y + 2) - lum(x, y - 2), dir = Math.hypot(gx, gy) > 12 ? Math.atan2(gx, -gy) : r() * TAU;
    const k = .86 + r() * .3, warm = (r() - .5) * 26, l = long * (.5 + r() * .7);
    g.strokeStyle = `rgba(${p[0] * k + warm | 0},${p[1] * k | 0},${p[2] * k - warm | 0},${a})`;
    g.lineWidth = wide * (.7 + r() * .5);
    g.beginPath(); g.moveTo(x - Math.cos(dir) * l, y - Math.sin(dir) * l); g.lineTo(x + Math.cos(dir) * l, y + Math.sin(dir) * l); g.stroke();
  }
  return to;
}

class Painter {
  constructor(gl, make) {
    this.gl = gl;
    this.inst = gl.getExtension('ANGLE_instanced_arrays');
    if (!this.inst || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) throw Error('no brushes on this device');
    this.form = make(FORM); this.stroke = make(STROKE_F, STROKE_V); this.varnish = make(VARNISH);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const { W, H, out } = makeBristles();
    this.bristle = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.bristle);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  resize(W, H) { Object.assign(this, { W, H, k: clamp(Math.sqrt(W * H) / 1000, .6, 2) }); }
  // Lay out where every stroke goes: a jittered grid, shuffled so no row shows. Done when first needed.
  layout() {
    const { gl, W, H } = this;
    if (this.laid === W + 'x' + H) return;
    this.laid = W + 'x' + H;
    this.coats?.forEach(c => gl.deleteBuffer(c.buf));
    this.coats = COATS.map(coat => {
      const r = rng(coat.seed), gap = coat.gap * this.k, nx = Math.ceil(W / gap) + 1, ny = Math.ceil(H / gap) + 1, n = nx * ny, d = new Float32Array(n * 7), order = new Uint32Array(n);
      for (let i = 0; i < n; i++) { const j = r() * (i + 1) | 0; order[i] = order[j]; order[j] = i; }
      for (let i = 0; i < n; i++) {
        const c = order[i];
        d.set([((c % nx) + (r() - .5) * 1.1) / (nx - 1), ((c / nx | 0) + (r() - .5) * 1.1) / (ny - 1), r(), r(), r(), r(), r()], i * 7);
      }
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      return { ...coat, buf, n };
    });
  }
  paint(tex, L, t, made, lively, canvas, share) {
    const gl = this.gl, { inst, stroke: { pr, u } } = this;
    this.layout();
    gl.useProgram(pr);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(.2, .135, .17, 1);                       // the toned ground a painter starts from
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (tex.under) tex.show(tex.under);
    gl.disableVertexAttribArray(0);
    gl.useProgram(pr);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    [['pic', tex.pic], ['soft', tex.soft], ['form', tex.form], ['bristle', this.bristle]].forEach(([name, x], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u(name), i);
    });
    gl.uniform2f(u('size'), L.W, L.H);
    gl.uniform2f(u('moon'), L.moon.x, L.moon.y);
    gl.uniform1f(u('y0'), L.y0); gl.uniform1f(u('t'), t); gl.uniform1f(u('k'), this.k);
    gl.uniform1f(u('made'), made); gl.uniform1f(u('lively'), lively);
    const [corner, spot, dice] = ['corner', 'spot', 'dice'].map(n => gl.getAttribLocation(pr, n));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    inst.vertexAttribDivisorANGLE(corner, 0);
    this.coats.forEach((c, i) => {
      if (made < c.from) return;
      gl.uniform1f(u('coat'), i); gl.uniform1f(u('from'), c.from); gl.uniform1f(u('span'), c.span);
      gl.uniform2f(u('brush'), c.long * this.k, c.wide * this.k);
      gl.uniform1f(u('relief'), [.55, .6, .42, .28][i]);
      gl.bindBuffer(gl.ARRAY_BUFFER, c.buf);
      for (const [loc, size, at] of [[spot, 4, 0], [dice, 3, 16]]) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, at);
        inst.vertexAttribDivisorANGLE(loc, 1);
      }
      inst.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(c.n * (i < 2 ? 1 : share)));   // a slow device lays fewer fine strokes
    });
    for (const loc of [corner, spot, dice]) { inst.vertexAttribDivisorANGLE(loc, 0); gl.disableVertexAttribArray(loc); }
    gl.disable(gl.BLEND);
  }
}
