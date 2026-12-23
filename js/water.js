// Finishes the picture and hands it to the painter: the glow around bright things and the
// pond's reflection with its ripples. Uses WebGL, with a plainer 2D version, unpainted,
// for browsers that have none.

const RIPPLES = 12;
const VERT = `
attribute vec2 p; varying vec2 uv; uniform float flip;
void main(){ uv = vec2(p.x*.5+.5, flip > 0. ? .5-p.y*.5 : p.y*.5+.5); gl_Position = vec4(p,0.,1.); }`;

const BRIGHT = `
precision mediump float; varying vec2 uv; uniform sampler2D src; uniform vec2 px;
void main(){
  vec3 c = (texture2D(src,uv+px*vec2(-.5,-.5)).rgb + texture2D(src,uv+px*vec2(.5,-.5)).rgb
          + texture2D(src,uv+px*vec2(-.5,.5)).rgb + texture2D(src,uv+px*vec2(.5,.5)).rgb)*.25;
  float m = max(c.r,max(c.g,c.b));
  gl_FragColor = vec4(c*smoothstep(.62,1.05,m), 1.);
}`;

const BLUR = `
precision mediump float; varying vec2 uv; uniform sampler2D src; uniform vec2 dir;
void main(){
  vec3 c = texture2D(src,uv).rgb*.227027;
  c += (texture2D(src,uv+dir*1.3846).rgb + texture2D(src,uv-dir*1.3846).rgb)*.316216;
  c += (texture2D(src,uv+dir*3.2308).rgb + texture2D(src,uv-dir*3.2308).rgb)*.070270;
  gl_FragColor = vec4(c,1.);
}`;

const SHOW = `
precision highp float; varying vec2 uv; uniform sampler2D src;
${RINGS}
void main(){ vec2 v = uv-.5; gl_FragColor = ringed(vec4(texture2D(src,uv).rgb*(1.-dot(v,v)*.5), 1.)); }`;

const NOISE = `
float hash(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
}
float fbm(vec2 p){ float a = .5, s = 0.; for (int i=0;i<5;i++){ s += a*noise(p); p = mat2(1.6,1.2,-1.2,1.6)*p+7.3; a *= .5; } return s; }`;

// The living sky, small and soft: dusk, moonlight, and clouds on a ceiling that runs to the horizon.
const AIR = `
precision highp float; varying vec2 uv; uniform vec2 size, moon; uniform float y0, t, moonR;
${NOISE}
void main(){
  vec2 p = uv*size; float h = clamp(p.y/y0, 0., 1.);
  vec3 c = mix(vec3(.022,.034,.120), vec3(.060,.100,.290), smoothstep(0.,.34,h));
  c = mix(c, vec3(.200,.290,.560), smoothstep(.22,.56,h));
  c = mix(c, vec3(.640,.480,.640), smoothstep(.46,.70,h));
  c = mix(c, vec3(.930,.650,.560), smoothstep(.62,.84,h));
  vec2 m = (p-moon)/size.y; float r = length(m), near = exp(-r*3.4);
  c += vec3(.95,.70,.46)*(.42*exp(-r*7.5)+.42*exp(-max(0.,r-moonR/size.y)*30.));
  float milk = exp(-pow(abs(dot(p/size.y-vec2(.15,.1), vec2(.45,.89)))*5.2, 2.));
  c += vec3(.20,.22,.38)*milk*fbm(p/size.y*7.)*(1.-h)*.9;
  float up = (1.-h)*.95+.13; vec2 q = vec2((p.x-size.x*.5)/size.y/up*.8, 1.05/up)+vec2(t*.009, t*.0035);
  vec2 w = vec2(fbm(q*1.2+3.1), fbm(q*1.2+11.7));
  float d = fbm(q*1.45+w*1.35), cover = smoothstep(.49,.80,d)*(.55+.45*smoothstep(0.,.5,h))*smoothstep(0.,.25,h+.12);
  vec2 to = -m/(r+.02);
  float lit = clamp((d-fbm((q+to*vec2(.10,.07))*1.45+w*1.35))*4.2+.42, 0., 1.);
  vec3 dark = mix(vec3(.085,.105,.270), vec3(.400,.290,.470), h*h), bright = mix(vec3(.330,.370,.620), vec3(1.,.700,.590), smoothstep(.3,.8,h));
  bright = mix(bright, vec3(1.,.86,.66), near);
  vec3 cloud = mix(dark, bright, lit*(.4+.6*max(near,h*.8)));
  cloud += vec3(.9,.70,.46)*cover*(1.-cover)*3.*near;
  c = mix(c, cloud, cover*.88);
  float disc = 1.-smoothstep(moonR-3., moonR+3., length(p-moon));
  c = mix(c, vec3(1.,.90,.70), disc*(1.-cover*.6));
  gl_FragColor = vec4(c, cover);
}`;

const FINAL = `
precision highp float; varying vec2 uv;
uniform sampler2D src, near, far, air; uniform float moonR;
uniform vec2 size, moon; uniform float y0, t, calm, live;
uniform vec4 rip[${RIPPLES}];
${NOISE}
vec3 glow(vec2 u){ return texture2D(near,u).rgb*.1 + texture2D(far,u).rgb*.22; }
float star(vec2 p, float cell, float keep, float big){
  vec2 g = p/cell, i = floor(g); float h = hash(i+.5);
  if (h > keep) return 0.;
  float d = length(g-i-.2-.6*vec2(hash(i+7.7), hash(i+13.1)))*cell;
  return (.3+.7*hash(i+3.3))*(1.-smoothstep(0.,big,d))*(.7+.3*sin(t*(1.+3.*hash(i+9.))+hash(i+5.)*40.));
}
vec3 heaven(vec2 p, vec2 u){                           // the sharp things in the sky, over the soft ones
  vec4 a = texture2D(air,u); vec3 c = a.rgb;
  float h = p.y/y0, r = length(p-moon), clear = (1.-a.a)*(1.-smoothstep(.1,.62,h))*smoothstep(moonR*1.6,moonR*5.,r);
  if (clear > .01) c += clear*(vec3(.80,.88,1.)*(star(p,11.,.30,1.1)*.55+star(p+50.,29.,.32,1.7)) + vec3(1.,.90,.74)*star(p+90.,83.,.34,2.6)*1.3);
  if (r < moonR+2.) {
    vec2 d = (p-moon)/moonR; float l = min(1.,dot(d,d)), seas = smoothstep(.44,.64, fbm(d*1.35+vec2(4.2,1.3))), pock = noise(d*8.+3.)*.6+noise(d*19.)*.4;
    vec3 m = vec3(1.10,1.02,.86)*(.86+.20*sqrt(1.-l*.92)) - seas*vec3(.19,.19,.17) - (pock-.5)*.10;
    c = mix(c, m, (1.-smoothstep(moonR-.8, moonR+.8, r))*(1.-a.a*.42));
  }
  return c;
}
vec3 above(vec2 u){ vec4 s = texture2D(src,u); return s.a > .995 ? s.rgb : s.rgb+texture2D(air,u).rgb*(1.-s.a); }
void main(){
  vec2 p = uv*size; vec4 s = texture2D(src,uv); vec3 col;
  if (p.y < y0) col = (s.a > .995 ? s.rgb : s.rgb+heaven(p,uv)*(1.-s.a)) + glow(uv);
  else {
    float d = (p.y-y0)/(size.y-y0);
    float z = 1./(d*1.5+.14);                       // distance across the pond
    vec2 w = vec2((p.x-size.x*.5)*z/120., z*7.);    // the same point seen from above
    vec2 o = vec2(noise(w*vec2(.7,1.)+vec2(t*.11,t*.32)), noise(w*vec2(.9,1.2)+vec2(-t*.09,t*.26)+17.)) - .5;
    o += .5*(vec2(noise(w*2.3+vec2(t*.2,-t*.4)+5.), noise(w*2.1+vec2(-t*.16,t*.45)+31.)) - .5);
    vec2 off = o*vec2(3.+22.*d, 4.+34.*d)*calm;
    float shine = 0.;
    for (int i=0;i<${RIPPLES};i++){
      vec4 r = rip[i];
      if (r.w > 0.) {
        vec2 v = (p-r.xy)*vec2(1.,3.1); float l = length(v)+.001, front = r.z*62., k = l-front;
        float a = r.w*exp(-r.z*1.05)*exp(-k*k/(mix(300.,220.,live)+front*9.))*smoothstep(0.,14.,l);
        float wave = sin(k*mix(.17,.26,live));               // broader rings when they have to be painted
        off += v/l*wave*a*vec2(15.,17.);
        shine += wave*a;
      }
    }
    float ry = min(y0-1.5, y0-(p.y-y0)*1.5+off.y), rx = p.x+off.x;
    vec3 refl = vec3(0.);
    float reach = 1.+9.*d;
    for (int i=-4;i<=4;i++){
      float f = float(i)*.5;
      vec2 u = vec2(rx+f*o.x*3., min(y0-1.5, ry+f*reach))/size;
      refl += above(u)*(.1456-.02145*f*f);
    }
    vec2 gu = vec2(rx,ry)/size;
    refl += glow(gu)*.9;
    vec3 deep = mix(vec3(.075,.110,.270), vec3(.035,.050,.160), d);
    col = mix(deep, refl*vec3(.9,.94,1.), mix(.88,.6,d));
    float cx = (p.x-moon.x)/(26.+150.*d), column = exp(-cx*cx);
    float glint = smoothstep(.66,.93, noise(vec2(w.x*3.4+t*.15, w.y*2.6+t*.8)));
    col += vec3(1.,.8,.5)*glint*column*(.62-.2*d);
    col += vec3(.74,.8,1.)*max(0.,shine)*mix(.55,.3,live);
    col *= mix(.5,1.,smoothstep(0.,.09,d));         // the bank's own shadow
    col = col*(1.-s.a)+s.rgb;                       // lilies float on top
    col += glow(uv)*.8;
  }
  if (live > 0.) {                                      // breath of mist lying along the water's edge
    float f = (p.y-y0)/size.y, bank = exp(-f*f*(f > 0. ? 90. : 420.)), warm = exp(-abs(p.x-moon.x)/(size.x*.25));
    float n = fbm(vec2(p.x/size.y*2.1-t*.022, p.y/size.y*8.+t*.012));
    col = mix(col, mix(vec3(.42,.43,.66), vec3(.86,.68,.68), warm), bank*smoothstep(.36,.78,n)*.5*live);
  }
  float m = max(col.r,max(col.g,col.b));            // roll bright light off gently, keeping its colour
  if (m > .78) { float to = .78+.22*(1.-exp(-(m-.78)/.22)); col = mix(col*to/m, vec3(to), .35*smoothstep(.9,1.5,m)); }
  col = mix(col, col*col*(3.-2.*col), mix(.22,.42,live));
  col += (hash(uv*size+fract(t)*61.)-.5)/150.;       // keeps the dark gradients from banding
  gl_FragColor = vec4(col,1.);
}`;

class Screen {
  constructor(canvas) {
    this.canvas = canvas;
    this.ripples = [];
    this.rings = new Float32Array(8);                      // clear marks on top of everything: x, y, radius, strength
    this.made = 0;                                         // seconds of painting so far
    const opt = { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
    try { this.gl = canvas.getContext('webgl', opt); if (this.gl) this.setup(); } catch (e) { console.warn('Garden: plain water,', e.message); this.fail(); }
    if (!this.gl) this.g = this.canvas.getContext('2d');
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.setup(); try { if (this.film) this.develop(this.film); } catch (e) { console.warn('Garden:', e.message); } this.resize(this.W, this.H, this.q, this.Q, this.share); this.lost = false; this.onback?.(); });
  }
  fail() {                                                 // a canvas that has tried WebGL can't switch, so swap it
    this.gl = null;
    const fresh = this.canvas.cloneNode(false);
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
  }
  setup() {
    const gl = this.gl;
    const make = (frag, vert = VERT) => {
      const pr = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(pr, s);
      }
      gl.bindAttribLocation(pr, 0, 'p');
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(pr) || 'link');
      const at = {};
      return { pr, u: n => at[n] ??= gl.getUniformLocation(pr, n) };
    };
    this.bright = make(BRIGHT); this.blur = make(BLUR); this.final = make(FINAL); this.air = make(AIR);
    this.dusk = this.dusksky = this.swayer = null; this.shots = {}; this.make = make;
    this.painter = new Painter(gl, make); this.varnish = make(SHOW);
    this.tri = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tri);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.src = this.texture();
    this.buf = this.kept = null;
  }
  texture(w, h) {
    const gl = this.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return tex;
  }
  // q is the scale of the picture underneath, Q the scale of the paint on top of it.
  resize(W, H, q, Q, share) {
    const keep = !this.buf || this.going < 0 || this.made >= PAINTED ? null : this.hold ? this.buf[2][0] : this.kept;
    this.hold = false;
    Object.assign(this, { W, H, q, Q, share });
    this.canvas.width = Math.floor(W * (this.gl ? Q : q));
    this.canvas.height = Math.floor(H * (this.gl ? Q : q));
    if (!this.gl) return;
    const gl = this.gl;
    [...(this.buf?.flat() || []), ...(this.kept ? [this.kept] : [])].forEach(b => {
      if (b === keep) return;
      gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fb);
    });
    this.painter.resize(W, H);
    this.kept = keep; this.fresh = true;
    this.buf = [3, 9, 1 / q, 3 * Math.min(1, this.painter.k), 12, 4].map((k, i) => (i === 2 || i === 5 ? [0] : i === 3 ? [0, 1, 2] : [0, 1]).map(() => {
      return this.target(Math.max(2, Math.ceil(W / k)), Math.max(2, Math.ceil(H / k)));
    }));
  }
  target(w, h) {
    const gl = this.gl, tex = this.texture(w, h), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }
  ripple(x, y, amp, age = 0) {
    this.ripples.push({ x, y, amp, age });
    if (this.ripples.length > RIPPLES) this.ripples.shift();
  }
  tick(dt) {
    this.dt = dt;
    this.made = clamp(this.made + dt * (this.going < 0 ? -3.2 : 1), 0, PAINTED);
    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter(r => r.age < 5);
  }
  show(scene, L, t, calm) {
    if (this.lost) return;
    if (!this.gl) return this.showPlain(scene, L, t, calm);
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tri);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const draw = (prog, to, tex, set) => {
      gl.useProgram(prog.pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null);
      gl.viewport(0, 0, to ? to.w : this.canvas.width, to ? to.h : this.canvas.height);
      gl.uniform1f(prog.u('flip'), to ? 0 : 1);
      tex.forEach(([name, tx], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(prog.u(name), i); });
      set?.();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.src);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
    const [[a, b], [c, d], [pic], [form, form2, hand], [soft, soft2], [air]] = this.buf;
    const soften = (x, y, k) => {
      draw(this.blur, y, [['src', x.tex]], () => gl.uniform2f(this.blur.u('dir'), k / x.w, 0));
      draw(this.blur, x, [['src', y.tex]], () => gl.uniform2f(this.blur.u('dir'), 0, k / x.h));
    };
    draw(this.bright, a, [['src', this.src]], () => gl.uniform2f(this.bright.u('px'), 1 / a.w, 1 / a.h));
    soften(a, b, 1);
    draw(this.blur, c, [['src', a.tex]], () => gl.uniform2f(this.blur.u('dir'), 1 / a.w, 0));
    soften(c, d, 1); soften(c, d, 1.7);
    const real = look === 'real' && this.dusk, photo = real ? [['sky', this.shots.sky], ['face', this.shots.moon]] : [];
    const place = u => { this.place(u, L, t); if (real) gl.uniform2f(u('skyBox'), ...this.skyBox); };
    if (real) draw(this.dusksky, air, photo, () => place(this.dusksky.u));
    else if (look !== 'painted') draw(this.air, air, [], () => place(this.air.u));
    const f = real ? this.dusk : this.final, rip = new Float32Array(RIPPLES * 4);
    this.ripples.forEach((r, i) => rip.set([r.x, r.y, r.age, r.amp], i * 4));
    draw(f, pic, [['src', this.src], ['near', a.tex], ['far', c.tex], ['air', air.tex], ...photo], () => {
      place(f.u);
      gl.uniform1f(f.u('live'), look === 'painted' ? 0 : 1);
      gl.uniform1f(f.u('calm'), calm);
      gl.uniform4fv(f.u('rip'), rip);
    });
    const mark = (prog, rings) => { gl.uniform2f(prog.u('size'), this.W, this.H); gl.uniform4fv(prog.u('ring'), rings); };
    if (this.made <= 0 && this.going < 0) {               // nothing painted: show the picture itself
      draw(this.varnish, null, [['src', pic.tex]], () => mark(this.varnish, this.rings));
      return gl.disableVertexAttribArray(0);
    }
    // What the painter looks at: the picture, a squinting blur of it, and the lie of its forms
    draw(this.blur, soft, [['src', pic.tex]], () => gl.uniform2f(this.blur.u('dir'), 2 / this.W, 2 / this.H));
    soften(soft, soft2, 1);
    draw(this.blur, form2, [['src', pic.tex]], () => gl.uniform2f(this.blur.u('dir'), 1 / this.W, 1 / this.H));
    draw(this.painter.form, form, [['src', form2.tex]], () => {
      gl.uniform2f(this.painter.form.u('px'), 1 / form.w, 1 / form.h);
      gl.uniform1f(this.painter.form.u('gain'), Math.max(1, 1 / this.painter.k));
    });
    soften(form, form2, .9);
    // The hand follows the eye a moment behind, which keeps resting strokes from twitching
    const follow = this.fresh || calm < .9 ? 1 : Math.max(.12, 1 - Math.exp(-this.dt * 12));
    this.fresh = false;
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, follow);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    draw(this.blur, hand, [['src', form.tex]], () => gl.uniform2f(this.blur.u('dir'), 0, 0));
    gl.disable(gl.BLEND);
    const under = this.going < 0 ? pic.tex : this.kept && this.made < PAINTED ? this.kept.tex : null;
    this.painter.paint({ under, show: x => { draw(this.varnish, null, [['src', x]], () => mark(this.varnish, new Float32Array(8))); }, pic: pic.tex, soft: soft.tex, form: hand.tex }, L, t, this.made, calm > .9 ? 1 : 0, this.canvas, this.share);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tri);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    draw(this.painter.varnish, null, [['near', a.tex], ['far', c.tex]], () => mark(this.painter.varnish, this.rings));
    gl.disable(gl.BLEND);
  }
  place(u, L, t) {
    const gl = this.gl;
    gl.uniform2f(u('size'), this.W, this.H);
    gl.uniform2f(u('moon'), L.moon.x, L.moon.y);
    gl.uniform1f(u('moonR'), L.moon.r);
    gl.uniform1f(u('y0'), L.y0);
    gl.uniform1f(u('t'), 1000 - Math.abs(t % 2000 - 1000));  // there and back, so nothing ever jumps
  }
  // ---------- photographs, for the realistic look ----------
  develop(film) {                                          // hand the pictures to the graphics card, once
    if (this.dusk || !this.gl) return;
    const gl = this.gl, dusksky = this.make(DUSKSKY), dusk = this.make(DUSK), swayer = this.make(SWAY);
    for (const n of ['sky', 'moon', 'bank0', 'bank1', 'bank2']) {
      this.shots[n] = this.texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film.pics[n]);
    }
    this.shots.wind = this.texture(); this.air1 = new Uint8Array(64 * 4);
    const m = film.meta.sky; this.skyBox = [m.cw / m.ch, m.violet];
    Object.assign(this, { film, dusksky, swayer, dusk });    // last: dusk says that all of it is there
  }
  breathe(wind) {                                          // the wind across the window, as a tiny picture
    const gl = this.gl;
    for (let i = 0; i < 64; i++) this.air1[i * 4] = Math.round(clamp(wind((i + .5) / 64 * this.W) * .5 + .5) * 255);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shots.wind);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.air1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }
  // The bank's grass at three depths, leaning in the wind. Drawn here and lifted off into g before anyone sees it:
  // all three stacked first, as every lift after a drawing costs a copy of the whole window.
  sways(L, t, calm) {
    const Q = this.canvas.width / this.W;
    let at = 0;
    this.bands = [0, 1, 2].map(i => {
      const [, y, , h] = this.film.strip(L, 'bank' + i), top = Math.max(0, Math.floor(y * Q)), deep = Math.max(0, Math.min(this.canvas.height - top, Math.ceil(h * Q)));
      return { i, top, deep, at: (at += deep) - deep, Q };
    });
    this.stacked = at <= this.canvas.height;
    this.again = b => this.sway(b, L, t, calm);
    if (this.stacked) this.bands.forEach(this.again); else for (const b of this.bands) b.at = b.top;
  }
  lift(g, i) {
    const b = this.bands[i];
    if (b.deep <= 0 || this.lost) return;
    if (!this.stacked) this.again(b);
    g.globalAlpha = 1;
    g.drawImage(this.canvas, 0, b.at, this.canvas.width, b.deep, 0, b.top / b.Q, this.W, b.deep / b.Q);
  }
  sway({ i, top, deep, at }, L, t, calm) {
    if (deep <= 0 || this.lost) return;
    const gl = this.gl, { pr, u } = this.swayer, name = 'bank' + i, [x, y, w, h] = this.film.strip(L, name);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, top - at, this.canvas.width, this.canvas.height);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, this.canvas.height - at - deep, this.canvas.width, deep);
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tri); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shots.wind); gl.uniform1i(u('air'), 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shots[name]); gl.uniform1i(u('src'), 0);
    gl.uniform1f(u('flip'), 1); gl.uniform2f(u('size'), this.W, this.H); gl.uniform4f(u('box'), x, y, w, h);
    gl.uniform1f(u('t'), t % 1000); gl.uniform1f(u('y0'), L.y0); gl.uniform1f(u('V'), L.V); gl.uniform1f(u('calm'), calm);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  // Changing to the painted look paints over the last thing seen; changing back lifts the paint away.
  wear(name, atOnce, first) {
    this.going = name === 'painted' ? 1 : -1;
    this.fresh = true;
    if (atOnce) this.made = name === 'painted' ? PAINTED : 0;
    else if (name === 'painted' && !first) { this.made = 0; this.hold = true; }
  }
  showPlain(scene, L, t, calm) {
    const { g, W, H, q } = this, { y0 } = L;
    g.setTransform(q, 0, 0, q, 0, 0);
    g.fillStyle = '#121c48';
    g.fillRect(0, 0, W, H);
    g.drawImage(scene, 0, 0, W * q, y0 * q, 0, 0, W, y0);
    for (let y = Math.floor(y0); y < H; y += 3) {                      // the reflection, a thin strip at a time
      const d = (y - y0) / (H - y0), sy = y0 - (y - y0) * 1.5 - 4;
      const dx = Math.sin(y * .32 / (d + .3) + t * 1.4) * (1 + 7 * d) * calm;
      g.globalAlpha = lerp(.84, .42, d);
      g.drawImage(scene, 0, Math.max(0, sy) * q, W * q, 4 * q, dx - 9, y, W + 18, 3);
    }
    g.globalAlpha = 1;
    for (const r of this.ripples) {
      g.strokeStyle = `rgba(190,226,226,${.4 * r.amp * Math.exp(-r.age)})`;
      g.beginPath(); g.ellipse(r.x, r.y, r.age * 62, r.age * 20, 0, 0, TAU); g.stroke();
    }
    g.drawImage(scene, 0, y0 * q, W * q, (H - y0) * q, 0, y0, W, H - y0);
  }
}
