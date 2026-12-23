// Small shared helpers. Every script here is a plain script: they share one global scope,
// so the page also works when index.html is opened straight from disk.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - (1 - clamp(t)) ** 3;

// Which look the garden wears: 'real' (from photographs), 'live' (animated) or 'painted' (in brush strokes).
let look = 'live';

// Repeatable random numbers, so a saved flower grows back exactly as it was.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

// A soft round light in any colour, painted once and reused.
const glows = new Map();
function glowSprite(c) {
  const key = c.join();
  let s = glows.get(key);
  if (!s) {
    s = makeCanvas(128, 128);
    const g = s.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [p, a] of [[0, 1], [.1, .72], [.25, .36], [.45, .13], [.7, .03], [1, 0]]) r.addColorStop(p, rgba(c, a));
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    glows.set(key, s);
  }
  return s;
}
function drawGlow(g, c, x, y, r, a, ry = r) {
  if (a <= .003) return;
  g.globalAlpha = Math.min(1, a);
  g.drawImage(glowSprite(c), x - r, y - ry, r * 2, ry * 2);
}

// GLSL for the marks that must stay readable over anything: a pale ring with a dark edge.
// The first shows where the keys are steering, the second how big a held bloom will be.
const RINGS = `
uniform vec2 size; uniform vec4 ring[2];
vec4 ringed(vec4 c){
  for (int i=0;i<2;i++){
    float d = abs(length(uv*size-ring[i].xy)-ring[i].z);
    float dark = (1.-smoothstep(2.4,3.8,d))*ring[i].w*(i == 0 ? .95 : .4), pale = (1.-smoothstep(.6,1.6,d))*ring[i].w;
    c = c*(1.-dark)+vec4(.012,.05,.08,1.)*dark;
    c = c*(1.-pale)+vec4(1.,.98,.91,1.)*pale;
  }
  return c;
}`;
