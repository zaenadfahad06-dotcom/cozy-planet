// The guided flight: given a time s (seconds), where the traveller is and which way "ahead" points. True scale throughout.
import * as THREE from 'three';
import { EARTH_R, MOON_R, FLIGHT } from './config.js';
const S = THREE.MathUtils.smoothstep, L = THREE.MathUtils.lerp, V = (x, y, z) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0);
export const T = { fadeEnd: 47, levelOff: 91, leave: 97, arrive: 139 };
const T0 = 45, K = 1 / FLIGHT.climb;
export function rocketAlt(s) { const t = Math.max(0, s - FLIGHT.liftOff), u = t * t / (t + 1.5); return 30 * (Math.exp(u * K) - 1); } // metres
function slerpDir(a, b, t) { const q = new THREE.Quaternion().setFromUnitVectors(a, b); return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, t)); }
function look(from, to, up) { const m = new THREE.Matrix4().lookAt(from, to, up); return new THREE.Quaternion().setFromRotationMatrix(m); }

export function makeRoute(sky) {
  const enu = new THREE.Matrix4().setFromMatrix3(sky.enuToSky), zen = V(0, 0, 1).applyMatrix4(enu), Z = V(0, 0, 1);
  const [g0, g1] = FLIGHT.glide, NOSE = 74, glide = s => THREE.MathUtils.clamp((s - g0) / (g1 - g0), 0, 1);
  const camAlt = s => 1.7 + S(s, 4, 13) * (rocketAlt(s) + 36) + (NOSE - 37.7) * THREE.MathUtils.smootherstep(glide(s), .15, .9);                                          // metres above the ground, before the glide
  const h0 = camAlt(T0) / 1000, d = .01, slope = Math.log(camAlt(T0 + d) / camAlt(T0)) / d, hEnd = FLIGHT.earthViewRadius - EARTH_R, span = T.levelOff - T0;
  const c1 = slope * span, c3 = Math.log(hEnd / h0);                                                   // smooth deceleration in log-altitude
  const lnH = s => { const x = Math.min(1, (s - T0) / span); return Math.log(h0) + c1 * x + (3 * c3 - 2 * c1) * x * x + (c1 - 2 * c3) * x * x * x; };
  // look back at Earth from its daylight side
  const a = zen.angleTo(sky.sunDir), dirE = a > .95 ? slerpDir(zen, sky.sunDir, (a - .95) / a) : zen.clone();
  const P0 = dirE.clone().multiplyScalar(FLIGHT.earthViewRadius);
  // arrive with the Sun almost behind you, so the whole round face is lit, whatever phase Earth sees today
  const toEarth = sky.moon.clone().negate().normalize(), sunM = sky.sun.clone().sub(sky.moon).normalize(), pa = sunM.angleTo(toEarth);
  const dEnd = pa > FLIGHT.moonSunAngle ? slerpDir(sunM, toEarth, FLIGHT.moonSunAngle / pa) : toEarth.clone().lerp(sunM.clone().cross(Z).normalize(), .25).normalize();
  const P3 = sky.moon.clone().addScaledVector(dEnd, FLIGHT.moonViewRadius), P2 = sky.moon.clone().addScaledVector(dEnd, 60000);
  const side = dirE.clone().cross(sky.moon).cross(dirE).normalize(); if (side.lengthSq() < .5) side.copy(dirE).cross(Z).normalize();
  let curve; for (let k = 0; k < 14; k++) { curve = new THREE.CubicBezierCurve3(P0, dirE.clone().multiplyScalar(26000 + k * 9000).addScaledVector(side, k * 14000), P2, P3); let ok = true;
    for (let i = 1; i <= 200; i++) { const p = curve.getPoint(i / 200 * i / 200); if (p.length() < 15500 || p.distanceTo(sky.moon) < 5200) { ok = false; break; } } if (ok) break; }
  // Pace the crossing by nearness: slow beside Earth and the Moon, fast in the empty space between.
  const N = 3000, cum = new Float64Array(N + 1); { let a = curve.getPoint(0); for (let i = 1; i <= N; i++) { const b = curve.getPoint(i / N); cum[i] = cum[i - 1] + a.distanceTo(b) / Math.min(b.length(), b.distanceTo(sky.moon) * .8); a = b; } }
  const along = u => { const g = u * cum[N]; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; cum[m] <= g ? lo = m : hi = m; } return Math.min(1, (lo + (g - cum[lo]) / (cum[hi] - cum[lo])) / N); };
  const qLevel = (pitch, yaw = 0) => new THREE.Quaternion().setFromRotationMatrix(enu).multiply(new THREE.Quaternion().setFromAxisAngle(Z, yaw)).multiply(new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2 + pitch));
  const [vx, vy] = FLIGHT.viewer, [rx, ry] = FLIGHT.rocket;

  // From level flight, tip forward until Earth is straight ahead, then roll gently until north is up.
  const down = (s, r) => new THREE.Quaternion().setFromUnitVectors(zen, dirE).slerp(new THREE.Quaternion(), 1 - S(s, 54, T.levelOff)).multiply(qLevel(-Math.PI / 2 * S(s, 48, 70))).multiply(new THREE.Quaternion().setFromAxisAngle(Z, r));
  const rel = down(97, 0).invert().multiply(look(dirE, V(0, 0, 0), Z)); let roll = 2 * Math.atan2(rel.z, rel.w); roll = Math.atan2(Math.sin(roll), Math.cos(roll));
  let turn = null;
  function at(s) {
    const o = { pos: V(), quat: new THREE.Quaternion(), pitch: 0, rocket: rocketAlt(s), local: null };
    if (s <= T0) { const b = S(s, 5, 17), g = glide(s), far = Math.exp(L(Math.log(111), Math.log(7), THREE.MathUtils.smootherstep(g, 0, .8))) * (1 - THREE.MathUtils.smootherstep(g, .72, 1)), l = V(L(vx, rx + .234 * far, b), L(vy, ry - .972 * far, b), camAlt(s)); o.local = l; o.pos.copy(l).multiplyScalar(.001).applyMatrix4(enu).addScaledVector(zen, EARTH_R); }
    else if (s < T.leave) { const side = V(rx / 1000, ry / 1000, 0).applyMatrix4(enu).multiplyScalar(1 - S(s, T0, T0 + 12));
      o.pos.copy(slerpDir(zen, dirE, S(s, 54, T.levelOff))).multiplyScalar(EARTH_R + Math.exp(lnH(s))).add(side); }
    else o.pos.copy(curve.getPoint(along(S(s, T.leave, T.arrive))));
    // On the ground: rocket in view. Climbing: slightly down, to watch the horizon. Then turn to Earth, then to the Moon.
    const pitch = L(L(.13, -.02, S(s, 9, 22)), -.30, S(s, 26, 44)), qm = () => look(o.pos, sky.moon, Z);
    let near = 0, aim = 0; if (s <= T0) { const g = glide(s); near = THREE.MathUtils.smootherstep(g, 0, .35) * (1 - THREE.MathUtils.smootherstep(g, .55, 1)); aim = Math.atan2(rocketAlt(s) + 52 - camAlt(s), Math.hypot(o.local.x - rx, o.local.y - ry, 12)); }
    const wide = globalThis.innerWidth > globalThis.innerHeight ? 1 : 0; o.yaw = .236 * near - wide * FLIGHT.heading * Math.PI / 180 * (1 - S(s, 1, 9)); o.pitch = L(pitch, aim, near) * (1 - S(s, 48, 70)); // kept apart from quat, so turning your head keeps the horizon level
    if (s <= T0) o.quat.copy(qLevel(0, o.yaw)); else if (s < 97) o.quat.copy(down(s, roll * S(s, 62, 97))); else if (!turn) o.quat.identity(); else if (s < 118) o.quat.copy(turn[0]).slerp(turn[1], S(s, 97, 118)); else o.quat.copy(qm()); // fixed ends: the turn can never flip over
    return o;
  }
  turn = [look(at(97).pos, V(0, 0, 0), Z), look(at(118).pos, sky.moon, Z)];
  const samples = []; for (let s = T.fadeEnd + 1; s <= T.arrive; s += .5) samples.push([s, at(s).pos]);
  return { at, end: T.arrive, dirE, dEnd, curve,
    nearest(p) { let b = samples[0], m = Infinity; for (const e of samples) { const d = e[1].distanceTo(p) / Math.min(e[1].length(), e[1].distanceTo(sky.moon)); if (d < m) { m = d; b = e; } } return b[0]; },
    /** Smooth way from a to b that bends around Earth and the Moon instead of through them. */
    between(p, q, t) { for (const [c, R] of [[V(), EARTH_R], [sky.moon, MOON_R]]) { const a = p.clone().sub(c), b = q.clone().sub(c), d = b.clone().sub(a), k = THREE.MathUtils.clamp(-a.dot(d) / d.lengthSq(), 0, 1);
      if (a.clone().addScaledVector(d, k).length() < Math.min(R * 1.6, a.length() * .97, b.length() * .97)) return slerpDir(a.clone().normalize(), b.clone().normalize(), t).multiplyScalar(Math.exp(L(Math.log(a.length()), Math.log(b.length()), t))).add(c); } return p.clone().lerp(q, t); } };
}
export function stageAt(altKm, moonDist, free) {
  if (altKm < .012) return [1, 'On the ground, Kuwait']; if (altKm < 100) return [2, 'Through the atmosphere'];
  return [3, moonDist < 60000 ? 'The Moon' : altKm < 60000 ? 'Earth from space' : 'Between Earth and the Moon'];
}
