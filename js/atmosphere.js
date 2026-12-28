// Shared light-in-air model (Rayleigh + Mie + ozone). The blue sky, haze and Earth's glowing edge all come from this one function.
import * as THREE from 'three';
import { EARTH_R as R, ATMO_H as H, LIGHTING } from './config.js';
const bR = [5.802e-3, 13.558e-3, 33.1e-3], bM = 4.44e-3, bO = [0.65e-3, 1.881e-3, 0.085e-3];

function transmittanceTable() {
  const W = 256, N = 64, d = new Uint16Array(W * N * 4), half = THREE.DataUtils.toHalfFloat, top = R + H, HH = Math.sqrt(top * top - R * R);
  for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
    const rho = HH * j / (N - 1), r = Math.sqrt(rho * rho + R * R), dm = top - r, dM = rho + HH, L = dm + (dM - dm) * i / (W - 1);
    const mu = L === 0 ? 1 : Math.min(1, Math.max(-1, (HH * HH - rho * rho - L * L) / (2 * r * L)));
    let a = 0, m = 0, o = 0; const S = 60;
    for (let k = 0; k < S; k++) {
      const t = L * (k + .5) / S, h = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * mu * t) - R);
      a += Math.exp(-h / 8); m += Math.exp(-h / 1.2); o += Math.max(0, 1 - Math.abs(h - 25) / 15);
    }
    for (let c = 0; c < 3; c++) d[(j * W + i) * 4 + c] = half(Math.exp(-(a * bR[c] + m * bM + o * bO[c]) * L / S));
    d[(j * W + i) * 4 + 3] = half(1);
  }
  const x = new THREE.DataTexture(d, W, N, THREE.RGBAFormat, THREE.HalfFloatType);
  x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; return x;
}

export const air = {            // uniforms shared by Earth, Moon and buildings
  uTrans: { value: transmittanceTable() }, uAir: { value: 1 }, uSunE: { value: LIGHTING.sun },
  uSun: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uAlt: { value: .002 }, uSteps: { value: 16 },
};

export const AIR_GLSL = /* glsl */`
precision highp float; precision highp int;
const float R = ${R}.0, HT = ${H}.0, PI = 3.14159265;
const vec3 bR = vec3(5.802e-3, 13.558e-3, 33.1e-3); const vec3 bO = vec3(.65e-3, 1.881e-3, .085e-3);
const float bMs = 3.996e-3, bMe = 4.44e-3;
uniform sampler2D uTrans; uniform float uAir, uSunE, uAlt; uniform vec3 uSun, uUp; uniform int uSteps;
vec3 sunThrough(float h, float mu) {          // sunlight that survives down to height h
  float r = R + h, top = R + HT, HH = sqrt(top*top - R*R), rho = sqrt(max(0., h*(2.*R + h)));
  float d = max(0., -r*mu + sqrt(max(0., r*r*(mu*mu - 1.) + top*top))), dm = top - r, dM = rho + HH;
  vec2 uv = vec2((d - dm)/(dM - dm), rho/HH); uv = uv*vec2(255./256., 63./64.) + .5/vec2(256., 64.);
  float hor = -rho/r;                         // Earth's own shadow, softened by the Sun's size
  return pow(texture(uTrans, uv).rgb, vec3(uAir))*smoothstep(-.006, .006, mu - hor);
}
// distance to the ground, or -1. Written so it stays exact with the eye 1.7 m above a 6371 km sphere.
float sin2; void aim(vec3 rd) { vec3 c = cross(uUp, rd); sin2 = dot(c, c); }     // call first: keeps far-away views exact
float groundHit(float mu) {
  float b = (R + uAlt)*mu, c = uAlt*(2.*R + uAlt), q = uAlt > 2000. ? R*R - (R + uAlt)*(R + uAlt)*sin2 : b*b - c;
  return (mu >= 0. || q < 0.) ? -1. : c/(-b + sqrt(q));
}
bool airSpan(float mu, out float t0, out float t1) {
  float r = R + uAlt, b = r*mu, c = (uAlt - HT)*(2.*R + uAlt + HT), q = uAlt > 2000. ? (R + HT)*(R + HT) - r*r*sin2 : b*b - c;
  if (q < 0.) return false; q = sqrt(q); t0 = max(0., -b - q); t1 = -b + q; return t1 > 0.;
}
// light added by the air between t0 and t1, and what survives of the light behind it
vec3 airLight(vec3 rd, float t0, float t1, bool ground, int N, out vec3 T) {
  float mu = dot(uUp, rd), r0 = R + uAlt, nu = dot(rd, uSun), odR = 0., odM = 0., odO = 0.; vec3 L = vec3(0.);
  float a0 = uAlt, mus = dot(uUp, uSun);
  if (uAlt > HT) {                             // start from the top of the air instead of from far away
    float top = R + HT, q = uAlt > 2000. ? top*top - r0*r0*sin2 : r0*r0*mu*mu - (uAlt - HT)*(2.*R + uAlt + HT);
    mus = (r0*mus + t0*nu)/top; mu = -sqrt(max(q, 0.))/top; a0 = HT; r0 = top; t1 -= t0; t0 = 0.; }
  float g = .78, pR = 3./(16.*PI)*(1. + nu*nu);
  float pM = 3./(8.*PI)*(1. - g*g)*(1. + nu*nu)/((2. + g*g)*pow(1. + g*g - 2.*g*nu, 1.5));
  float p = uAlt < HT ? mix(2., 1., uAlt/HT) : 1.; float prev = 0.;
  for (int i = 0; i < N; i++) {
    float x = (float(i) + 1.)/float(N), xm = (float(i) + .5)/float(N);
    if (uAlt >= HT && ground) { x = 1. - (1. - x)*(1. - x); xm = 1. - (1. - xm)*(1. - xm); } else { x = pow(x, p); xm = pow(xm, p); }
    float t = t0 + (t1 - t0)*xm, dt = (t1 - t0)*(x - prev); prev = x;
    float r = sqrt(r0*r0 + 2.*r0*mu*t + t*t), h = max(0., (a0*(2.*R + a0) + 2.*r0*mu*t + t*t)/(r + R));
    float dR = exp(-h/8.)*dt*uAir, dM = exp(-h/1.2)*dt*uAir, dO = max(0., 1. - abs(h - 25.)/15.)*dt*uAir;
    vec3 ext = bR*(odR + .5*dR) + bMe*(odM + .5*dM) + bO*(odO + .5*dO);
    odR += dR; odM += dM; odO += dO;
    float ms = (r0*mus + t*nu)/r; vec3 S = sunThrough(h, ms);
    vec3 multi = vec3(.022, .028, .036)*smoothstep(-.12, .35, ms);     // light scattered more than once (approximation)
    L += exp(-ext)*(S*(bR*dR*pR + bMs*dM*pM) + multi*(bR*dR + bMs*dM));
  }
  T = exp(-(bR*odR + bMe*odM + bO*odO)); return L*uSunE;
}
`;
