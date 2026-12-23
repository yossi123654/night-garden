// Sky, water and wind for the realistic look, as programs for the graphics card.
// The sky is a photograph with a real moon map in it; the pond mirrors whatever stands on the bank.

const HEAVEN = `
uniform sampler2D sky, face; uniform vec2 size, moon, skyBox; uniform float y0, t, moonR;
${NOISE}
vec3 heaven(vec2 p){
  float high = y0*.93, span = high*skyBox.x;                        // the photograph's horizon sits behind the trees
  float wide = max(span, size.x*1.12), tall = wide/skyBox.x;        // always a little wider than the window
  float h = clamp(1.-(high-p.y)/tall, 0., 1.), room = wide-size.x;
  float place = clamp(wide*skyBox.y-moon.x, room*.04, room*.96);    // the violet part of it behind the moon
  vec2 u = vec2((p.x+place)/wide, h);
  float slow = t*.0006;                                             // clouds: the high ones slide, all of them slowly change
  vec2 w = vec2(noise(u*vec2(7.,9.)+vec2(slow*22.,3.)), noise(u*vec2(8.,10.)+vec2(9.,slow*26.)))-.5;
  u += w*vec2(.022,.016)*smoothstep(1.,.75,h);
  u.x += clamp(slow*.12, -.03, .03)*(1.-h);
  vec3 c = texture2D(sky, clamp(u, .002, .998)).rgb;
  vec2 m = p-moon; float r = length(m)/moonR;
  float veil = smoothstep(.46,.86, fbm(vec2(p.x*1.1-t*3.2, p.y*2.6)/size.y*3.+7.));
  c = mix(vec3(dot(c,vec3(.3,.59,.11))), c, .80);                    // the camera saw it bluer than an eye would
  c += vec3(1.,.86,.80)*(.20*exp(-(max(r,1.)-1.)*1.1)+.115*exp(-r*.24)) * (1.+veil*.5);
  c = mix(c, c*1.12+vec3(.055,.045,.075), veil*.45);                // a thin high haze the moon shines through
  float top = 1.-smoothstep(.05,.5,p.y/y0);
  if (top > 0.) {
    vec2 g = p/37., i = floor(g); float k = hash(i+.5);
    if (k < .30) { float d = length(g-i-.2-.6*vec2(hash(i+7.7),hash(i+13.1)))*37.; c += vec3(.9,.93,1.)*top*(1.-smoothstep(.2,1.15,d))*(.15+.65*pow(hash(i+3.3),2.))*(.8+.2*sin(t*(1.+2.*hash(i+9.))+k*90.))*(1.-veil)*smoothstep(1.6,5.,r); }
  }
  if (r < 1.06) {
    float disc = 1.-smoothstep(1.-1.2/moonR, 1.+.6/moonR, r);
    float l = texture2D(face, m/moonR*.498+.5).r;
    vec3 lit = vec3(1.17,1.11,1.)*(.30+.86*pow(l,.95));
    c = mix(c, lit*(1.-veil*.34)+c*.10, disc);
  }
  return c;
}`;

const DUSKSKY = `
precision highp float; varying vec2 uv;
${HEAVEN}
void main(){ gl_FragColor = vec4(heaven(uv*size),1.); }`;

const DUSK = `
precision highp float; varying vec2 uv;
uniform sampler2D src, near, far, air; uniform float calm;
uniform vec4 rip[${RIPPLES}];
${HEAVEN}
vec3 glow(vec2 u){ return texture2D(near,u).rgb*.07 + texture2D(far,u).rgb*.17; }
vec3 above(vec2 u){ vec4 s = texture2D(src,u); return s.rgb+texture2D(air,u).rgb*(1.-s.a); }
float afloat(vec2 u, float a){                             // a lily, soft edge and all, rather than a fish (those are never this solid)
  if (a > .86 || a < .004) return step(.86,a);
  vec2 e = 1.6/size; float m = 0.;
  for (int i=0;i<4;i++) m = max(m, texture2D(src, u+(i==0 ? vec2(e.x,0.) : i==1 ? vec2(-e.x,0.) : i==2 ? vec2(0.,e.y) : vec2(0.,-e.y))).a);
  return step(.86,m);
}
float swell(vec2 w){                                       // the height of still water that isn't quite still
  float s = noise(w*vec2(.55,.9)+vec2(t*.10,-t*.30))*1.1 + noise(w*vec2(1.3,1.7)+vec2(-t*.16,-t*.42)+17.)*.55;
  return s + noise(w*vec2(3.1,3.6)+vec2(t*.3,-t*.75)+5.)*.2;
}
void main(){
  vec2 p = uv*size; vec4 s = texture2D(src,uv); vec3 col;
  if (p.y < y0) col = s.rgb + (s.a > .995 ? vec3(0.) : heaven(p)*(1.-s.a)) + glow(uv);
  else {
    float d = (p.y-y0)/(size.y-y0), z = 1./(d*1.7+.16);
    vec2 w = vec2((p.x-size.x*.5)*z/95., z*6.5);
    float e = .09, a = swell(w), sx = (swell(w+vec2(e,0.))-a)/e, sy = (swell(w+vec2(0.,e))-a)/e;
    vec2 off = vec2(sx*(1.2+6.*d), sy*(2.+17.*d))*calm;
    float shine = 0.;
    for (int i=0;i<${RIPPLES};i++){
      vec4 r = rip[i];
      if (r.w > 0.) {
        vec2 v = (p-r.xy)*vec2(1.,2.9); float l = length(v)+.001, front = r.z*58., k = l-front;
        float g = r.w*exp(-r.z*.95)*exp(-k*k/(170.+front*11.))*smoothstep(0.,12.,l), wave = sin(k*.30);
        off += v/l*wave*g*vec2(9.,19.);
        shine += wave*g*(v.y/l*.6+.4);
      }
    }
    float ry = min(y0-1., y0-(p.y-y0)*1.28+off.y), rx = p.x+off.x, reach = .8+6.*d;
    vec3 refl = vec3(0.);
    for (int i=-4;i<=4;i++){ float f = float(i)*.5; refl += above(vec2(rx+f*off.x*.10, clamp(ry+f*reach, 1., y0-1.))/size)*(.1456-.02145*f*f); }
    float graze = mix(.90,.50,pow(d,.8)) - clamp(off.y*.007, -.10, .10);                     // looking further down, we see further in
    vec3 deep = mix(vec3(.030,.044,.052), vec3(.026,.050,.050), d) + vec3(.030,.034,.050)*noise(w*.6+3.);
    vec2 dive = uv+off*vec2(.5,.35)/size; vec4 under = texture2D(src, dive); float top = afloat(uv, s.a);  // fish waver with the water, lilies ride on it
    if (top > .5 || afloat(dive, under.a) > .5) under = vec4(0.);
    deep = mix(deep, under.rgb/max(under.a,.01)*vec3(.80,.86,.84), under.a);
    col = mix(deep, refl*vec3(.90,.93,.98), graze*(1.-under.a*.42));
    float cx = (p.x+off.x*2.-moon.x)/(moonR*(.7+2.4*d)), path = exp(-cx*cx);
    float face1 = smoothstep(.55+.35*d,1.5, sy*.9+noise(vec2(w.x*8.+t*.2, w.y*13.-t*.9))*.9);
    col += vec3(1.,.90,.78)*face1*path*(.50-.42*d)*calm;
    col += vec3(.66,.68,.86)*max(0.,shine)*.30;
    float near2 = p.y-y0;
    col *= mix(.42,1.,smoothstep(0.,size.y*.035,near2))*mix(.9,1.,smoothstep(0.,3.,near2));   // the bank leans over the water
    if (top > .5) col = col*(1.-s.a)+s.rgb;
    col += glow(uv)*.6;
  }
  float f = (p.y-y0)/size.y, bank = exp(-f*f*(f > 0. ? 160. : 260.));
  float n = fbm(vec2(p.x/size.y*1.7-t*.016, p.y/size.y*7.+t*.008));
  col = mix(col, vec3(.47,.42,.60), bank*smoothstep(.40,.85,n)*.24);
  float m = max(col.r,max(col.g,col.b));                    // film: bright light rolls off, shadows keep a little blue
  if (m > .80) { float to = .80+.20*(1.-exp(-(m-.80)/.20)); col = mix(col*to/m, vec3(to), .4*smoothstep(.9,1.5,m)); }
  float l = dot(col,vec3(.3,.59,.11));
  col = mix(vec3(l), col, .94);
  col = mix(col, col*col*(3.-2.*col), .16)+vec3(.004,.005,.012);
  float grain = hash(uv*size+fract(t*7.)*61.)+hash(uv*size*.73+fract(t*5.)*37.)-1.;
  col += grain*(.013+.012*(1.-l))*min(1.,calm+.5);
  gl_FragColor = vec4(col,1.);
}`;

// Wind in a picture of grass: every blade leans with the air where it stands, and trembles by itself.
const SWAY = `
precision highp float; varying vec2 uv;
uniform sampler2D src, air; uniform vec2 size; uniform vec4 box; uniform float t, y0, V, calm;
${NOISE}
void main(){
  vec2 p = uv*size; float up = max(0.,(y0-V*.03-p.y)/V), wind = (texture2D(air, vec2(p.x/size.x,.5)).r-.5)*2.;
  vec2 w = p/V;                                              // neighbours lean nearly alike, or the picture would fold over itself
  float own = (noise(vec2(w.x*9., t*1.1))-.5) + (noise(vec2(w.x*26.+9., t*2.3+w.y*7.))-.5)*.32;
  float d = (wind*1.25 + own*(.05+min(abs(wind),.6)*.22)*calm)*up*(.35+up*3.4)*V;
  vec2 u = vec2((p.x-d-box.x)/box.z, (p.y+abs(d)*.18-box.y)/box.w);
  u.x = 1.-abs(mod(u.x,2.)-1.);
  float on = step(.001,u.y)*(1.-smoothstep(y0+1.,y0+6.,p.y + 3.*(noise(vec2(p.x*.05,2.))-.5)));
  gl_FragColor = texture2D(src,u)*on;
}`;
