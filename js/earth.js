// Earth, sky and Sun drawn in one full-screen pass, so the ground, the blue sky and the globe are one continuous thing.
import * as THREE from 'three';
import { AIR_GLSL, air } from './atmosphere.js';
import { PLACE, FLIGHT } from './config.js';
const D = Math.PI / 180;
export function makeEarth(tex) {
  const uniforms = { ...air,
    uCam: { value: new THREE.Matrix3() }, uEnu: { value: new THREE.Matrix3() }, uTan: { value: new THREE.Vector2() }, uLocal: { value: new THREE.Vector2() },
    uDay: { value: tex.earth_day }, uNight: { value: tex.earth_night }, uCloud: { value: tex.earth_clouds },
    uReg: { value: tex.kuwait_region }, uWide: { value: tex.kuwait_wide }, uArea: { value: tex.kuwait_area }, uCity: { value: tex.kuwait_city },
    uHome: { value: new THREE.Vector2(PLACE.lon * D, PLACE.lat * D) }, uPix: { value: .001 }, uDisc: { value: 1 }, uPad: { value: new THREE.Vector3(...FLIGHT.rocket, 0) },
  };
  const material = new THREE.ShaderMaterial({ uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `out vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: AIR_GLSL + /* glsl */`
in vec2 vP; out vec4 outColor;
uniform mat3 uCam, uEnu; uniform vec2 uTan, uLocal, uHome; uniform vec3 uPad; uniform float uPix, uDisc;
uniform sampler2D uDay, uNight, uCloud, uReg, uWide, uArea, uCity;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + 1.), f.x), f.y); }
float box(vec2 q){ float d = max(abs(q.x), abs(q.y)); return 1. - smoothstep(.78, .98, d); }
void main() {
  vec3 rd = normalize(uCam*vec3(vP*uTan, -1.)); aim(rd); float mu = dot(rd, uUp), t0 = 0., t1 = 0.;
  bool inAir = airSpan(mu, t0, t1); float tg = groundHit(mu); bool hit = tg > 0.;
  // surface coordinates are computed for every pixel so texture filtering stays correct
  float tt = hit ? tg : 1.; vec3 n = normalize(uUp*(R + uAlt) + rd*tt);
  vec2 ll = vec2(atan(n.y, n.x), asin(clamp(n.z, -1., 1.)));
  vec2 uv = vec2(ll.x/(2.*PI) + .5, ll.y/PI + .5), dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
  vec2 off = (ll - uHome)/${D}; off.x -= 360.*floor(off.x/360. + .5);
  vec2 qR = off/10., qW = off/2.6, qA = off/.4, qC = off/.06; vec2 gd = vec2(360., 180.);
  vec3 col = vec3(0.); vec3 T = vec3(1.);
  if (hit) {
    vec3 alb = textureGrad(uDay, uv, dx, dy).rgb;
    float wR = box(qR), wW = box(qW), wA = box(qA), wC = box(qC);
    if (wR > 0.) alb = mix(alb, textureGrad(uReg, qR*.5 + .5, dx*gd/20., dy*gd/20.).rgb, wR);
    if (wW > 0.) { vec3 a = textureGrad(uWide, qW*.5 + .5, dx*gd/5.2, dy*gd/5.2).rgb; alb = mix(alb, a, wW); }
    float water = smoothstep(1.25, 2.1, (alb.b + .004)/(alb.r + .004));
    if (wA > 0.) { vec3 a = textureGrad(uArea, qA*.5 + .5, dx*gd/.8, dy*gd/.8).rgb; a = mix(a, vec3(dot(a, vec3(.3,.6,.1))), .12)*vec3(.80,.76,.72);
      water = mix(water, smoothstep(1.2, 2., (a.b + .004)/(a.r + .004)), wA); alb = mix(alb, a, wA); }
    if (wC > 0.) { vec3 a = textureGrad(uCity, qC*.5 + .5, dx*gd/.12, dy*gd/.12).rgb; a = mix(a, vec3(dot(a, vec3(.3,.6,.1))), .15)*vec3(.80,.76,.72); alb = mix(alb, a, wC); }
    // fine ground texture close to the traveller (the satellite photo stops at 10 m)
    vec2 m = uLocal + (transpose(uEnu)*rd).xy*tg*1000.; float foot = tg*1000.*uPix/max(.02, -mu);
    if (uAlt < 3. && tg < 6.) {
      float k = 1., d = 0.;
      d += (vn(m*.09) - .5)*.35*(1. - smoothstep(3., 10., foot)); d += (vn(m*.7 + 7.) - .5)*.22*(1. - smoothstep(.4, 1.4, foot));
      d += (vn(m*6.) - .5)*.20*(1. - smoothstep(.05, .16, foot)); d += (vn(m*48.) - .5)*.30*(1. - smoothstep(.006, .02, foot));
      float grass = smoothstep(1.02, 1.25, alb.g/(alb.r + .002));
      float slabs = (1. - grass)*(1. - smoothstep(.3, 1.2, foot))*(1. - smoothstep(38., 90., distance(m, vec2(${FLIGHT.viewer.join('.,')}.))));
      vec2 w2 = m/vec2(1.2, .6); w2.x += .5*mod(floor(w2.y), 2.); vec2 s = (.5 - abs(fract(w2) - .5))*vec2(1.2, .6); float joint = 1. - smoothstep(.004, .012 + foot*1.2, min(s.x, s.y));
      alb = mix(alb, vec3(.36, .31, .245), slabs*.85); d += slabs*((h21(floor(w2)) - .5)*.20 - joint*.38*(1. - smoothstep(.02, .10, foot))); d += (vn(m*1.7 + 31.)*vn(m*.23 + 9.) - .25)*.35*slabs;
      float pad = 1. - smoothstep(24., 26., distance(m, uPad.xy)); alb = mix(alb, vec3(.33,.32,.30)*(1. - uPad.z*.5*exp(-distance(m, uPad.xy)/13.)), pad);
      alb *= max(.15, 1. + d*mix(1., .75, pad));
    }
    float ns = dot(n, uSun), above = smoothstep(25., 260., uAlt);
    float cl = textureGrad(uCloud, uv, dx, dy).r, sh = 0.;
    if (above > 0.) {
      vec3 st = uSun - n*ns; vec2 so = vec2(dot(st, normalize(vec3(-n.y, n.x, 1e-5))), 0.)*.0011;
      sh = textureGrad(uCloud, uv + so, dx, dy).r;
      float fade = 1. - smoothstep(6., 30., tg*uPix);
      cl *= 1. + fade*(vn(ll*900.) + vn(ll*2300.)*.6 - .8)*.5; cl = clamp(cl, 0., 1.);
    }
    cl *= above; sh *= above;
    vec3 S = sunThrough(0., ns)*max(ns, 0.), sky = vec3(.10, .15, .23)*smoothstep(-.14, .4, ns)*uAir;
    alb = mix(alb, alb*vec3(.30,.42,.55), water);
    float dark = 1. - smoothstep(-.16, -.02, ns);
    vec3 surf = alb/PI*(S*(1. - .6*sh) + sky);
    vec3 hv = normalize(uSun - rd); float nh = max(dot(n, hv), 0.), fr = .02 + .98*pow(1. - max(dot(hv, -rd), 0.), 5.);
    surf += water*(1. - cl)*S*fr*pow(nh, 160.)*3.;
    float ca = smoothstep(.03, .85, cl); surf = mix(surf, vec3(.80)/PI*(S*(.8 + .25*cl) + sky*1.3), ca*.95);
    col = surf*uSunE;
    vec3 nl = textureGrad(uNight, uv, dx, dy).rgb; float gl = max(0., dot(nl, vec3(.5,.4,.1)) - .012);
    col += vec3(1., .70, .38)*gl*1.6*(1. - smoothstep(-.12, .02, ns))*(1. - ca*.8)*smoothstep(.4, 8., uAlt) + alb*vec3(.10,.072,.042)*dark*exp(-tg*.9)*(1. - smoothstep(.2, 2., uAlt)) + alb*vec3(.004,.005,.008)*(1. - smoothstep(-.2, .0, ns));
  } else {
    // the Sun: true angular size (0.53 degrees), plus a faint eye-like glare
    float a = acos(clamp(dot(rd, uSun), -1., 1.)), e = .00465; float disc = 1. - smoothstep(e - uPix, e + uPix, a);
    float limb = .4 + .6*sqrt(max(0., 1. - a*a/(e*e)));
    col = vec3(1., .96, .90)*(disc*limb*60. + .55*exp(-a*55.) + .05*exp(-a*9.))*step(-1., mu)*uDisc;
  }
  float starVis = hit ? 0. : 1.;
  if (inAir) { vec3 L = airLight(rd, t0, hit ? tg : t1, hit, uSteps, T); col = col*T + L;
    float b = dot(L, vec3(.3, .6, .1)); starVis *= dot(T, vec3(.3,.5,.2))/(1. + b*b*5e4); }   // bright air hides the stars behind it
  outColor = vec4(col, starVis);
}` });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; const scene = new THREE.Scene(); scene.add(mesh);
  return { scene, uniforms };
}
