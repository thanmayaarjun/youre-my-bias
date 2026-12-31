import * as THREE from "three";
import type { Finish } from "../card";
import type { MatName } from "./geo";

// one shared "room": a paned window up left, a tall strip light on the right. every shiny thing
// reflects the same room, which is what makes the plastic read as plastic.
const ROOM = /* glsl */ `
float sbox(vec2 p, vec2 c, vec2 s, float b){ vec2 d = abs(p-c)-s; return smoothstep(b,-b,max(d.x,d.y)); }
vec3 room(vec3 d, float soft){
  vec2 p = d.xy/(abs(d.z)+.5);
  p = mat2(.94,-.34,.34,.94)*p;
  vec2 c = vec2(-.56,.40);
  float win = sbox(p,c,vec2(.27,.46),.03+soft);
  win *= 1.-.8*sbox(p,c,vec2(.012,.6),.012);
  win *= 1.-.8*sbox(p,c+vec2(0.,.07),vec2(.4,.012),.012);
  float strip = sbox(p,vec2(.66,-.12),vec2(.055,.85),.04+soft);
  vec2 q = p-c;
  float glow = exp(-dot(q,q)*1.3);
  return vec3(.93,.95,1.)*win + vec3(1.,.66,.95)*strip*.85 + vec3(.72,.70,1.)*glow*.16;
}
`;
const VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vP; varying vec3 vView; varying vec3 vWN; varying vec3 vWP;
void main(){
  vUv = uv; vP = position;
  vec4 w = modelMatrix*vec4(position,1.);
  vWP = w.xyz;
  vWN = normalize(mat3(modelMatrix)*normal);
  // view direction in the card's own space: this is what tilting changes
  vView = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz - position;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

export const FINISH_ID: Record<Finish, number> = { glossy: 0, rainbow: 1, glitter: 2, hearts: 3 };

export function faceMaterial(map: THREE.Texture, front: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, finish: { value: 0 }, sweep: { value: -1 }, front: { value: front ? 1 : 0 }, blank: { value: 0 }, design: { value: 0 }, gold: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: ROOM + /* glsl */ `
uniform sampler2D map; uniform int finish; uniform float sweep; uniform float front; uniform float blank; uniform int design; uniform float gold;
varying vec2 vUv; varying vec3 vP; varying vec3 vView; varying vec3 vWN; varying vec3 vWP;
float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n = h1(p); return vec2(n,h1(p+n+3.1)); }
vec3 hue(float t){
    vec3 c = .5+.5*cos(6.28318*(t+vec3(0.,.36,.64)));
  return mix(c, vec3(1.), .22);
}
// ---- the insert: a black card with a window of liquid holo foil, and a glassy star carved into it ----
// the texture is a plate: red = lettering and line work, green = the window
const float TAU = 6.28318;
float star5(vec2 p, float r, float rf){
  const vec2 k1 = vec2(.809016994,-.587785252), k2 = vec2(-k1.x,k1.y);
  p.x = abs(p.x); p -= 2.*max(dot(k1,p),0.)*k1; p -= 2.*max(dot(k2,p),0.)*k2; p.x = abs(p.x); p.y -= r;
  vec2 ba = rf*vec2(-k1.y,k1.x)-vec2(0.,1.); float h = clamp(dot(p,ba)/dot(ba,ba),0.,r);
  return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
// a made-up constellation, a crescent holding a star, and three falling stars
const vec3 SKY[8] = vec3[8](vec3(-.30,.40,.050),vec3(-.10,.25,.034),vec3(.13,.36,.040),vec3(.31,.15,.052),vec3(.07,-.02,.078),vec3(-.24,-.11,.040),vec3(-.08,-.33,.046),vec3(.25,-.42,.056));
const ivec2 LINKS[8] = ivec2[8](ivec2(0,1),ivec2(1,2),ivec2(2,3),ivec2(3,4),ivec2(4,1),ivec2(4,5),ivec2(5,6),ivec2(6,7));
const vec4 FALL[3] = vec4[3](vec4(-.16,-.16,.40,.43),vec4(.17,-.36,.40,.02),vec4(-.27,.25,-.02,.55)); // head xy, tail end xy
const vec3 FALLR = vec3(.145,.088,.070);
float carve(vec2 p){
  if(design==0) return star5(p,.335,.50)-.045;
  if(design==1){
    float d = 9., near = 9.; vec3 s = SKY[0];
    for(int i=0;i<8;i++){ vec3 q = SKY[i]; float l = length(p-q.xy)-q.z; if(l<near){ near = l; s = q; }
      vec2 a = SKY[LINKS[i].x].xy, ba = SKY[LINKS[i].y].xy-a, pa = p-a; d = min(d,length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-.0065); }
    return min(d,star5(p-s.xy,s.z,.46)-.012);
  }
  if(design==2){
    float c = max(length(p-vec2(-.02,0.))-.375, .315-length(p-vec2(.135,.075)));
    return min(c-.012, star5(p-vec2(.175,.075),.112,.47)-.022);
  }
  float d = 9.;
  for(int i=0;i<3;i++){ vec4 f = FALL[i]; float r = FALLR[i]; vec2 ba = f.zw-f.xy, pa = p-f.xy; float h = clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
    d = min(d,max(length(pa-ba*h)-r*.44*(1.-h), r*.70-length(pa))); d = min(d,star5(pa,r,.47)-.018); }
  return d;
}
float grey(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
vec3 golden(float l){ return l<.45?mix(vec3(.13,.055,.012),vec3(.80,.47,.10),l/.45):mix(vec3(.80,.47,.10),vec3(1.,.95,.70),clamp((l-.45)/.6,0.,1.)); }
// each back has its own colour of foil: silver, deep blue, violet, hot pink
vec3 dye(vec3 c, vec2 u, vec2 t){
  if(gold>.5||design==0) return c;
  float l = grey(c), k = .5+.5*sin(u.x*3.+u.y*2.4+t.x*5.-t.y*4.);
  vec3 a = design==1?vec3(.05,.30,.95):design==2?vec3(.42,.20,.98):vec3(1.,.16,.58);
  vec3 b = design==1?vec3(.10,.88,.95):design==2?vec3(.86,.52,1.):vec3(1.,.58,.34);
  return mix(c, mix(a,b,k)*l*1.25+pow(l,5.)*.45, .80);
}
vec3 pearl(float a){                                              // ice, lilac, pink, a breath of peach
  a = fract(a)*4.;
  vec3 A = vec3(.50,.86,1.), B = vec3(.66,.52,1.), C = vec3(1.,.50,.90), D = vec3(1.,.80,.72);
  return a<1.?mix(A,B,smoothstep(0.,1.,a)):a<2.?mix(B,C,smoothstep(0.,1.,a-1.)):a<3.?mix(C,D,smoothstep(0.,1.,a-2.)):mix(D,A,smoothstep(0.,1.,a-3.));
}
vec3 rainbow(float a){ return .5+.5*cos(TAU*(a+vec3(0.,.34,.66))); }
vec3 liquid(vec2 u, vec2 t){
  vec2 q = u*2.1; q = mat2(.80,-.60,.60,.80)*q; q.x *= 1.9;      // everything runs on the diagonal
  for(int i=1;i<4;i++){ float f = float(i); q += vec2(.42/f*sin(f*1.7*q.y+t.x*1.3+f), .55/f*sin(f*1.4*q.x-t.y*1.1+f*2.3)); }
  float a = q.x*.30+q.y*.16+t.x*1.5-t.y*1.2;
  float s = .5+.5*sin(a*TAU);
  float metal = mix(.20,.95,smoothstep(.05,.85,s));
  metal *= 1.-.75*pow(.5+.5*sin(q.x*3.+q.y*1.3+a*4.),14.);        // thin black reflections
  metal += .55*pow(.5+.5*sin(q.x*3.+q.y*1.3+a*4.+.75),22.);       // each with a hot line beside it
  float ride = smoothstep(.30,.95,.5+.5*sin(a*TAU*.5+u.y*2.+.6));
  return metal*mix(vec3(.90,.94,1.04),.34+rainbow(a*.8+u.x*.35-u.y*.2)*.86,.25+.70*ride);
}
vec3 foilCard(vec2 uv, vec2 u, vec2 t){
  vec4 plate = texture2D(map,uv);
  float aa = max(fwidth(u.x),.0008);
  // black stock with the faintest pearl in it, and a lit edge
  vec2 eq = abs(uv-.5)*vec2(1.,1.545); float edge = min(.5-eq.x,.7725-eq.y);
  vec3 c = vec3(.026,.020,.040)+pearl(u.y*.5+t.x*.8)*(.035+.05*exp(-edge*40.));
  c += (h1(floor(uv*vec2(420.,650.)))-.5)*.014;
  vec3 win = dye(liquid(u,t),u,t);
  if(design>0){                                                   // far-off stars printed in the foil
    vec2 q = u*15., id = floor(q), o = h2(id+3.)-.5; float r = h1(id+5.);
    win += step(.72,r)*smoothstep(.11*r,.0,length(fract(q)-.5-o*.7))*(.35+.65*pow(.5+.5*sin(r*40.+t.x*14.-t.y*11.),2.));
  }

  vec2 p = u-vec2(.5,.898); if(design==0) p = mat2(.985,-.174,.174,.985)*p; // the star sits at a slight lean
  float d = carve(p);
  vec2 e = vec2(.004,0.), w = vec2(.020,0.);
  vec2 g = vec2(carve(p+e.xy)-carve(p-e.xy), carve(p+e.yx)-carve(p-e.yx))/(2.*e.x);
  vec2 gs = vec2(carve(p+w.xy)-carve(p-w.xy), carve(p+w.yx)-carve(p-w.yx))/(2.*w.x); // softer: rounds the folds
  win *= 1.-.72*exp(-max(d,0.)*17.);                              // foil darkens as it dips toward the cut
  win += pearl(p.x+p.y+t.x)*exp(-abs(d)*60.)*.35;
  float in_ = smoothstep(aa,-aa,d);
  if(in_>0.){
    float dep = design==1?.026:design==3?.036:.062;
    float k = clamp(-d/dep,0.,1.);                               // 0 at the lip, 1 where the wall meets the floor
    vec2 n = g*cos(k*3.14159)*.95;                                // the wall is a rounded groove
    float floor_ = smoothstep(.80,1.05,k);
    n = mix(n,gs*.50*smoothstep(.0,.05,length(p)),floor_);
    n = -n;                                                       // carved in, not puffed out
    float r = n.x*.55+n.y*.42+t.x*1.15-t.y*.95;
    vec3 body = pearl(r*.75+p.x*.55-p.y*.35+.12);
    float lit = dot(normalize(vec3(n,.62)),normalize(vec3(-.45+t.x*1.6,.62-t.y*1.6,.62)));
    vec3 fl = body*(.30+.75*smoothstep(-.1,1.,lit))+.75*pow(max(lit,0.),16.);
    // walls: bent reflections, black and white lines crowding together like thick glass
    float bend = k*2.6+(design==0?atan(g.y,g.x)*.95:dot(g,vec2(1.2,-.8)))+t.x*3.-t.y*2.4+dot(p,vec2(6.,4.));
    float ln = .5+.5*sin(bend*TAU*.62);
    vec3 wall = pearl(bend*.28)*mix(.10,1.05,smoothstep(.22,.86,ln))+pow(ln,10.)*.55;
    wall += rainbow(bend*.9)*.22*smoothstep(.4,.6,ln);
    vec3 st = mix(wall,fl,floor_);
    st *= 1.-.55*smoothstep(.30,-.75,dot(g,vec2(.6,-.8)))*exp(d*26.); // shadow under the upper-left lip
    st += exp(-abs(d+.004)*260.)*vec3(1.,.96,1.)*.85;              // bright lip
    st += exp(-abs(d+dep)*210.)*pearl(r+.4)*.55;                  // and the inner edge
    // light collecting in the tips
    float ang = atan(p.x,p.y), tip = pow(max(0.,cos(ang*5.)),6.)*smoothstep(.20,.37,length(p));
    if(design==0) st += tip*(.18+.55*pow(.5+.5*sin(ang*2.+t.x*9.-t.y*7.),3.))*vec3(1.,.90,.96);
    win = mix(win,dye(st,u,t)*.55+st*.45,in_);
  }
  c = mix(c,win,plate.g);
  // lettering and line work are cut from the same foil
  vec3 ink = pearl(u.x*.7+u.y*.4+t.x*1.4-t.y)*(.80+.35*sin((u.x+u.y*.5+t.x*2.)*TAU*1.2))+.22;
  c = mix(c,design==0?ink:mix(ink,dye(ink,u,t),.35),plate.r);
  if(gold>.5){ float l = grey(c); c = mix(golden(l*1.12),c,.10); }
  return c;
}
float heart(vec2 p){ p.y += .25; p.x = abs(p.x);
  if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355;
  return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); }
void main(){
  vec3 base = texture2D(map,vUv).rgb;
  vec3 v = normalize(vView);
  vec2 t = v.xy;                       // tilt
  vec2 u = vUv*vec2(1.,1.545);
  if(blank>.5) base = clamp(foilCard(vUv,u,t),0.,1.);
  vec3 col = base;
  float lum = dot(base,vec3(.299,.587,.114));
  float keep = mix(1.,.45,smoothstep(.5,.95,lum)); // stop bright skin from clipping to white
  if(front>.5){
    if(finish==1 && blank<.5){
      float d = u.x*.9+u.y*.62;
      float f = d*1.05+t.x*2.3-t.y*1.8;
      vec3 r = hue(f);
      float band = .32+.68*pow(.5+.5*cos(6.28318*(d*.8+t.x*1.9-t.y*1.5)),1.6);
      float grain = .9+.1*sin((u.x-u.y*.6)*520.);
      vec3 holo = r*band*grain*keep;
      col = mix(base*(1.+holo*.35),base*(.55+r*.62),band*.42)+holo*.14*(1.-base*.7);
    } else if(finish==2){
      vec3 tint = hue(u.x*.5+u.y*.4+t.x*1.4-t.y);
      col = base*(.97+.12*tint);
      for(int k=0;k<3;k++){
        float sc = k==0?34.:(k==1?62.:105.);
        vec2 g = u*sc+float(k)*17.3, id = floor(g), fr = fract(g)-.5;
        vec2 r = h2(id+float(k)*7.); float r3 = h1(id+9.7);
        vec2 o = (r-.5)*.5;
        float size = .16+.24*r3;
        vec2 q = fr-o; float a = r.x*6.28; q = mat2(cos(a),-sin(a),sin(a),cos(a))*q;
        float flake = smoothstep(size,size*.6,max(abs(q.x),abs(q.x)*.5+abs(q.y)*.866));
        vec2 n = (r-.5)*1.3;
        float on = pow(max(0.,1.-length(t*1.9+n-vec2(-.1,.12))*1.5),3.);
        float tw = .10+on*2.4;
        col += flake*step(.38,r3)*mix(vec3(1.),hue(r.y+t.x*2.),.55)*tw*keep*(k==2?.55:.8);
      }
    } else if(finish==3){
      vec2 g = mat2(.966,-.259,.259,.966)*u*6.2; 
      float row = floor(g.y); g.x += mod(row,2.)*.5;
      vec2 id = floor(g), fr = fract(g)-.5;
      float big = .5+.28*h1(id+2.);
      float s = heart(fr/big*1.05+vec2(0.,.28));
      float inside = smoothstep(.03,-.03,s);
      float edge = smoothstep(.09,.0,abs(s));
      float ph = h1(id);
      float lit = pow(.5+.5*cos(6.28318*(ph+t.x*1.7-t.y*1.4)),2.);
      vec3 r = hue(ph*.6+u.y*.4+t.x*2.-t.y*1.5+s*.35);
      vec3 mist = hue(u.x*.7+u.y*.5+t.x*1.6-t.y*1.2);
      vec3 holo = r*inside*(.22+.78*lit)+r*edge*(.18+.4*lit)+mist*.10;
      holo *= keep;
      col = mix(base,base*(.5+r*.68),inside*.5*(.4+.6*lit))+holo*.30*(1.-base*.6);
    }
    if(gold>.5 && blank<.5){                                       // the rare one: a real gold frame, and gold dust in the light
      float edge = min(.5-abs(vUv.x-.5),.7725-abs(vUv.y-.5)*1.545);
      vec3 g = golden(grey(liquid(u*1.5+3.,t*1.3))*1.15);
      float band = pow(.5+.5*cos(6.28318*(u.x*.75+u.y*.5+t.x*1.7-t.y*1.3)),3.);
      col = mix(col,col*vec3(1.05,.99,.88),.8)+vec3(1.,.70,.24)*band*.26*keep;
      for(int k=0;k<2;k++){
        float sc = k==0?30.:58.; vec2 q = u*sc, id = floor(q), r = h2(id+float(k)*7.); float r3 = h1(id+9.7);
        float dot_ = smoothstep(.20*r3,.04,length(fract(q)-.5-(r-.5)*.5));
        col += dot_*step(.55,r3)*vec3(1.,.82,.42)*keep*(.10+2.2*pow(max(0.,1.-length(t*1.9+(r-.5)*1.3)*1.4),3.));
      }
      float aa = fwidth(edge);
      col = mix(col,g,smoothstep(.040+aa,.040,edge));
      col = mix(col,g*1.1,smoothstep(.0035+aa,.0035,abs(edge-.054)));
      col *= 1.-.35*smoothstep(.012,.0,abs(edge-.044));
    }
    // the one-time light sweep when the card is revealed
    float sw = exp(-pow((u.x*.8+u.y*.45-sweep*1.9)*5.,2.));
    col += sw*(gold>.5?vec3(1.,.80,.36):finish==0?vec3(1.,.97,.9):hue(u.y*.8+sweep))*.62*step(-.5,sweep);
  }
  // coat
  vec3 N = normalize(vWN+vec3(vP.x*.035,vP.y*.02,0.)*(front>.5?1.:-1.));
  vec3 V = normalize(cameraPosition-vWP);
  vec3 R = reflect(-V,N);
  float fr = pow(1.-clamp(dot(N,V),0.,1.),4.);
  float gloss = front>.5?(finish==0?.34:.12):.06;
  col += room(R,front>.5?.0:.12)*(gloss+fr*.6)*mix(1.,.7,lum);
  col *= .97+.03*clamp(dot(N,normalize(vec3(-.4,.6,1.)))*1.3,0.,1.);
  gl_FragColor = vec4(min(col,1.),1.);
}`,
  });
}

/** one clear sheet of the toploader. drawn as light added on top, plus thin grey seams. */
export function sheetMaterial(w: number, h: number, r: number, notch: boolean, scratches: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { size: { value: new THREE.Vector2(w, h) }, rad: { value: r }, notch: { value: notch ? 1 : 0 }, scratch: { value: scratches }, fade: { value: 1 } },
    vertexShader: VERT,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    fragmentShader: ROOM + /* glsl */ `
uniform vec2 size; uniform float rad; uniform float notch; uniform sampler2D scratch; uniform float fade;
varying vec2 vUv; varying vec3 vP; varying vec3 vView; varying vec3 vWN; varying vec3 vWP;
float line(float d, float at, float w, float aa){ return smoothstep(w+aa,w,abs(d-at)); }
void main(){
  vec2 q = abs(vP.xy)-size*.5+rad;
  float sd = -(length(max(q,0.))+min(max(q.x,q.y),0.)-rad);   // + inside
  float cut = length(vP.xy-vec2(0.,size.y*.5+.12))-.86;        // thumb notch
  if(notch>.5) sd = min(sd,cut);
  float aa = fwidth(sd)*1.2;
  float inside = smoothstep(-aa*.5,aa*.5,sd);
  if(inside<=0.) discard;
  float side = min(size.x*.5-abs(vP.x), vP.y+size.y*.5);       // welded on three sides, open at the top
  vec3 N = normalize(vWN*(gl_FrontFacing?1.:-1.));
  // moulded plastic is never perfectly flat
  float wob = sin(vP.y*1.1+vP.x*.6)*.012+sin(vP.x*2.3-vP.y*.7)*.008;
  N = normalize(N+vec3(vP.x*.052+wob,vP.y*.030+wob,0.));
  vec3 V = normalize(cameraPosition-vWP);
  vec3 R = reflect(-V,N);
  float fr = pow(1.-clamp(dot(N,V),0.,1.),3.);
  vec3 L = room(R,0.);
  vec3 soft = room(R,.35);
  float sc = texture2D(scratch,vUv*vec2(1.,1.)).r;
  vec3 light = L*(.26+fr*.55);
  light += sc*(soft*1.15+.07+fr*.5);
  float weld = smoothstep(.40+aa,.40,side);
  float grey = line(sd,.030,.022,aa)*.52 + line(side,.40,.013,aa)*.40 + line(side,.10,.008,aa)*.16;
  float white = line(sd,.085,.022,aa)*.75 + line(side,.435,.014,aa)*.55;
  white += weld*(.10+.35*soft.r);
  light += white*vec3(.92,.90,1.)*(.38+.7*soft);
  float a = .02+fr*.10+weld*.05+grey;
  vec3 neon = mix(vec3(.55,.90,1.),vec3(1.,.62,.94),smoothstep(-.7,.7,vP.x/size.x*1.2-vP.y/size.y+vView.x*.03));
  vec3 ink = neon*((.02+fr*.10)*.8+weld*.05+grey*.62);
  vec3 col = ink+light;
  col = min(col,1.);
  a = clamp(max(a,max(col.r,max(col.g,col.b))),0.,1.); // colour above alpha is undefined: safari paints it blue and black
  gl_FragColor = vec4(col,a)*inside*fade;
}`,
  });
}

export function shadowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { box: { value: new THREE.Vector2(3, 4.6) }, blur: { value: 1.3 }, strength: { value: 0.34 } },
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 p; uniform vec2 box; uniform float blur; uniform float strength;
void main(){ vec2 q = abs(p)-box+.5; float d = length(max(q,0.))+min(max(q.x,q.y),0.)-.5;
 float a = exp(-max(d,0.)*1.7)*smoothstep(3.6,.6,d)*smoothstep(-.9,.1,d); // only around the outside: the plastic stays clear
 vec3 c = mix(vec3(.30,.62,1.),vec3(.94,.28,.86),smoothstep(-5.,5.,p.x*.8-p.y*.7));
 gl_FragColor = vec4(c,a*strength); }`,
  });
}

export function sparkleMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, px: { value: 1 }, gold: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `attribute vec3 vel; attribute vec4 rnd; uniform float t; uniform float px; varying float a; varying vec4 r;
void main(){ float l = clamp((t-rnd.x*.45)/(.7+rnd.y*.7),0.,1.); r = rnd;
 vec3 p = position+vel*(1.-pow(1.-l,2.5))+vec3(0.,-1.6*l*l,0.);
 a = l<=0.?0.:sin(min(l*1.15,1.)*3.1416)*(.7+.3*sin(t*24.*rnd.z+rnd.w*6.));
 vec4 m = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m; gl_PointSize = px*(10.+34.*rnd.z)*(.5+.5*a); }`,
    fragmentShader: `varying float a; varying vec4 r; uniform float gold;
void main(){ vec2 q = abs(gl_PointCoord-.5)*2.; float s = pow(max(0.,1.-q.x),3.)*pow(max(0.,1.-q.y*6.),1.)+pow(max(0.,1.-q.y),3.)*pow(max(0.,1.-q.x*6.),1.);
 s += .7*exp(-dot(q,q)*22.); vec3 c = r.w<.4?vec3(1.,.97,1.):(r.w<.7?vec3(.58,.90,1.):vec3(1.,.56,.92));
 c = mix(c,mix(vec3(1.,.72,.25),vec3(1.,.95,.75),r.w),gold);
 gl_FragColor = vec4(c,clamp(s,0.,1.)*a); }`,
  });
}

export function studioEnv(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const add = (geo: THREE.BufferGeometry, color: string, k: number, x: number, y: number, z: number, side: THREE.Side = THREE.DoubleSide) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  add(new THREE.SphereGeometry(20, 24, 16), "#4a4358", 0.55, 0, 0, 0.001, THREE.BackSide);
  add(new THREE.PlaneGeometry(9, 9), "#ffffff", 7, -7, 9, 8);
  add(new THREE.PlaneGeometry(2.2, 13), "#ffb4ee", 6, 11, 1, 6);
  add(new THREE.PlaneGeometry(16, 5), "#dfe9ff", 2.4, 0, 13, -4);
  add(new THREE.PlaneGeometry(14, 5), "#9a7bff", 2.2, 0, -10, 7);
  add(new THREE.PlaneGeometry(4, 10), "#62d8ff", 3, -13, -2, 2);
  add(new THREE.PlaneGeometry(5, 12), "#0b0912", 0.35, 6, -3, 13);
  add(new THREE.PlaneGeometry(3, 8), "#0b0912", 0.3, -4, -6, 13);
  const p = new THREE.PMREMGenerator(renderer);
  const rt = p.fromScene(s, 0.02);
  p.dispose();
  s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return rt;
}

/** keeps the foil alive while a card sits still. the engine moves it, unless motion is reduced. */
export const SHINE = { value: 0 };

/** a flat die-cut sticker: printed colour under a holographic film */
export function flatMaterial(map: THREE.Texture, pattern: number) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, pattern: { value: pattern }, shine: SHINE },
    vertexShader: VERT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    fragmentShader: /* glsl */ `
uniform sampler2D map; uniform int pattern; uniform float shine;
varying vec2 vUv; varying vec3 vP; varying vec3 vView; varying vec3 vWN; varying vec3 vWP;
vec3 rb(float a){ return .5+.5*cos(6.28318*(a+vec3(0.,.34,.66))); }
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
void main(){
  vec4 m = texture2D(map,vUv);
  if(m.a<.02) discard;
  if(!gl_FrontFacing){ gl_FragColor = vec4(vec3(.80,.77,.88),m.a); return; }
  vec2 u = vUv-.5, t = normalize(vView).xy+vec2(sin(shine*.7),cos(shine*.55))*.13;
  float f = dot(u,vec2(1.5,1.1))+t.x*2.-t.y*1.6, lit;
  if(pattern==1){                                        // cracked ice: shards that flash one at a time
    vec2 g = u*7., id = floor(g), best = vec2(0.); float d = 9.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c = id+vec2(x,y), o = c+h2(c)-g; float k = dot(o,o); if(k<d){ d = k; best = h2(c+7.); } }
    f += best.x*.9; lit = pow(.5+.5*cos(6.28318*(best.y+t.x*1.8-t.y*1.5)),2.);
  } else if(pattern==2){                                 // rays from the middle, like a disc
    float a = atan(u.y,u.x); f = a*.48+length(u)*1.2+t.x*1.6-t.y*1.3; lit = pow(.5+.5*cos(a*2.+t.x*9.-t.y*7.),3.);
  } else {                                               // rolling bands with fine dust
    lit = pow(.5+.5*cos(6.28318*(dot(u,vec2(1.1,.8))+t.x*1.5-t.y*1.2)),2.);
    vec2 g = u*46., id = floor(g), r = h2(id); float s = smoothstep(.34,.1,length(fract(g)-.5+(r-.5)*.4));
    lit += s*step(.72,r.x)*pow(.5+.5*sin(r.y*40.+t.x*22.-t.y*18.),6.)*1.4;
  }
  float lum = dot(m.rgb,vec3(.3,.59,.11));
  vec3 r = rb(f);
  vec3 c = m.rgb*mix(vec3(1.),.45+r*.95,.30+.45*smoothstep(.55,1.,lum));   // white parts turn into silver holo
  c += r*lit*(.16+.30*lum)+lit*.12*lum;
  c += pow(max(0.,1.-abs(dot(u,vec2(.8,.6))+t.x*1.1-t.y*.9)*5.),3.)*.38;   // one hard glare
  gl_FragColor = vec4(min(c,1.),m.a);
}`,
  });
}

/** lays a moving rainbow film over any of the solid stickers */
function film<T extends THREE.MeshPhysicalMaterial>(m: T, amount: number): T {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.shine = SHINE; sh.uniforms.film = { value: amount };
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", "uniform float shine; uniform float film;\nvoid main() {").replace("#include <opaque_fragment>", `
  vec3 fv = normalize(vViewPosition);
  float fa = dot(normal.xy,vec2(.62,.48))+fv.x*2.2-fv.y*1.8+shine*.05;
  vec3 fr = .5+.5*cos(6.28318*(fa+vec3(0.,.34,.66)));
  float edge = 1.-clamp(dot(normal,fv),0.,1.);
  outgoingLight = outgoingLight*mix(vec3(1.),.40+fr*1.35,film)+fr*film*(.05+.42*edge*edge);
#include <opaque_fragment>`);
  };
  return m;
}

export function stickerMaterials(): Record<Exclude<MatName, "flat">, THREE.MeshPhysicalMaterial> {
  const m = (p: THREE.MeshPhysicalMaterialParameters, f = 0.5) => film(new THREE.MeshPhysicalMaterial({ vertexColors: true, ...p }), f);
  const g = (color: string) => m({ color, metalness: 0.8, roughness: 0.06, flatShading: true, envMapIntensity: 2.6 }, 0.75);
  return {
    vinyl: m({ metalness: 0.15, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 }, 0.5),
    chrome: m({ color: "#eef1f5", metalness: 1, roughness: 0.06, envMapIntensity: 1.9 }, 0.6),
    foil: m({ metalness: 0.4, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.7 }, 0.6),
    gem: g("#f4f8ff"), gemCherry: g("#ff2f86"), gemPink: g("#ff86e0"), gemSky: g("#38c4ff"), gemButter: g("#ffd23c"),
    holo: m({ metalness: 0.45, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.9 }, 0.8),
    pearl: m({ color: "#f6ecff", roughness: 0.16, clearcoat: 1, envMapIntensity: 1.3 }, 0.6),
  };
}
