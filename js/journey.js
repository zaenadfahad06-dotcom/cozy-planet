// The guided flight beyond the Moon: from one place to the next, at true scale. Continues js/route.js without a cut.
import * as THREE from 'three';
import { T as T0 } from './route.js';
import { makePlaces, roomAt, GAL, MW, M31, LY } from './places.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1), L = THREE.MathUtils.lerp, SS = THREE.MathUtils.smootherstep;
function turnTo(a, b, t) { return a.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), t)); }
function look(from, to, up) { return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, up)); }

// Going round a place keeps level, like walking round a globe: first which way (left or right), then how far.
const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), dAz = (v, to) => wrap(Math.atan2(to.y, to.x) - Math.atan2(v.y, v.x));
function swing(v, to, w, plan) { const a = Math.atan2(v.y, v.x), e = Math.asin(THREE.MathUtils.clamp(v.z, -1, 1)), e1 = Math.asin(THREE.MathUtils.clamp(to.z, -1, 1)); let d = wrap(Math.atan2(to.y, to.x) - a); if (Math.abs(d - plan) > Math.PI) d += Math.sign(plan) * 2 * Math.PI; const A = a + d * w, E = L(e, e1, w); return v.set(Math.cos(E) * Math.cos(A), Math.cos(E) * Math.sin(A), Math.sin(E)); }

// The order of the visits. r = how close (in radii), stay = seconds beside it, angle = how far from the Sun's direction you stand (0 = fully lit).
export const VISITS = [
  { id: 'venus', r: 3.3, stay: 6, angle: .75 }, { id: 'mercury', r: 3.4, stay: 6, angle: .7 }, { id: 'sun', r: 5.2, stay: 6 }, { id: 'mars', r: 3.2, stay: 7, angle: .6 }, { id: 'jupiter', r: 3.1, stay: 8, angle: .55 },
  { id: 'saturn', r: 6.2, stay: 9, angle: .6, lift: .36 }, { id: 'uranus', r: 3.4, stay: 6, angle: .6 }, { id: 'neptune', r: 3.4, stay: 7, angle: .6 },
  { id: 'alphacen', r: 6, stay: 6 }, { id: 'sirius', r: 6, stay: 5 }, { id: 'betelgeuse', r: 5.2, stay: 6 },
  ...['orion', 'soul', 'bubble', 'ring', 'helix', 'eagle', 'lagoon', 'carina'].map(id => ({ id, stay: 8 })),
  { id: 'milkyway', stay: 15 }, { id: 'andromeda', stay: 12 },
];
export function makeJourney(sky, near) {
  const P = makePlaces(sky), stops = [{ id: 'moon', c: sky.moon, eye: sky.moon, p0: near.at(T0.arrive).pos, up: Z, w: 0, s0: T0.arrive, s1: T0.arrive + 6 }];
  VISITS.forEach((v, i) => {
    const o = P[v.id], before = stops[i], st = { id: v.id, c: o.c, eye: o.c, up: o.kind === 'planet' || o.kind === 'star' ? Z : o.kind === 'nebula' ? Z : GAL.z, axis: Z, w: .02 }, from = before.p0.clone().sub(o.c).normalize();
    if (o.kind === 'planet') { const s = sky.sun.clone().sub(o.c).normalize(), a = s.angleTo(from); let d = a > v.angle ? turnTo(s, from, v.angle / a) : from; if (v.lift) { const n = o.axis.clone().multiplyScalar(Math.sign(o.axis.dot(s))); d = d.addScaledVector(n, -d.dot(n)).normalize().multiplyScalar(Math.cos(v.lift)).addScaledVector(n, Math.sin(v.lift)); } st.p0 = o.c.clone().addScaledVector(d, v.r * o.R); st.axis = o.axis; }
    else if (o.kind === 'star') { if (Math.abs(from.z) > .8) from.z *= .5, from.normalize(); st.p0 = o.c.clone().addScaledVector(from, v.r * o.R); }
    else if (o.kind === 'nebula') { const size = Math.max(1, o.tall) * o.half; st.axis = o.up; st.p0 = o.c.clone().addScaledVector(o.f, -size * 1.85); st.w = .045; }          // celestial north is up, as on a sky chart
    else if (v.id === 'milkyway') { const h = M31.core.clone().addScaledVector(GAL.z, -M31.core.dot(GAL.z)).normalize(); st.p0 = MW.centre.clone().addScaledVector(h, -86000 * LY).addScaledVector(GAL.z, 104000 * LY); st.axis = GAL.z; st.w = .012;
      const n = st.p0.clone().sub(before.p0).normalize(); st.c = st.p0.clone().addScaledVector(n, 26000 * LY); }
    else { const d = turnTo(M31.core.clone().negate(), M31.normal, .07 / M31.core.clone().negate().angleTo(M31.normal)); st.p0 = o.c.clone().addScaledVector(d, 142000 * LY); st.up = M31.up; st.axis = M31.normal; st.w = .006; }
    const D = st.c.distanceTo(before.c), ra = before.p0.distanceTo(before.c), rb = st.p0.distanceTo(st.c), folds = Math.log(Math.max(1.5, D / ra)) + Math.log(Math.max(1.5, D / rb));
    const n = st.c.clone().sub(before.c).normalize(); st.turnA = dAz(before.p0.clone().sub(before.c), n); st.turnB = dAz(st.p0.clone().sub(st.c), n.clone().negate());
    st.turnL = dAz(before.eye.clone().sub(before.p0), st.eye.clone().sub(before.p0));
    st.T = THREE.MathUtils.clamp(folds / 1.75, 10, 21) + 2.6 * (Math.abs(st.turnA) + Math.abs(st.turnB)) / Math.PI; const m = Math.log(Math.max(1.02, D / ra - 1)), k = m / (m + Math.log(Math.max(1.02, D / rb - 1))); let lo = 0, hi = 1; for (let q = 0; q < 30; q++) { const x = (lo + hi) / 2; SS(x, 0, 1) < k ? lo = x : hi = x; } st.mid = THREE.MathUtils.clamp(lo, .02, .98); if (v.id === 'milkyway') st.T = 19; if (v.id === 'andromeda') st.T = 22; st.s0 = before.s1 + st.T; st.s1 = st.s0 + v.stay; stops.push(st);
  });
  const end = stops.at(-1).s1, q = new THREE.Quaternion();
  const beside = (st, s) => st.p0.clone().sub(st.eye).applyQuaternion(q.setFromAxisAngle(st.axis || Z, st.w * (s - (st.s0 + st.s1) / 2))).add(st.eye);          // a slow drift around the place
  function at(s) {
    if (s <= T0.arrive) return near.at(s);
    const o = { pitch: 0, rocket: 1e12, local: null }; let i = 0; while (i < stops.length - 1 && s > stops[i].s1) i++;
    const b = stops[i]; if (i === 0 || s >= b.s0) { o.pos = i ? beside(b, Math.min(s, end)) : b.p0.clone(); o.quat = look(o.pos, b.eye, b.up); return o; }
    // Travel. Speed follows distance: gentle beside each place, enormous in the emptiness between (a logistic curve).
    const a = stops[i - 1], t = (s - a.s1) / b.T, e = SS(t, 0, 1), A = beside(a, s).sub(a.c), B = beside(b, s).sub(b.c), ra = A.length(), rb = B.length(), n = b.c.clone().sub(a.c), D = n.length(); n.divideScalar(D);
    const u0 = -Math.log(Math.max(1.02, D / ra - 1)), u1 = Math.log(Math.max(1.02, D / rb - 1)), u = L(u0, u1, e), wa = SS(t / b.mid, 0, 1), wb = SS((1 - t) / (1 - b.mid), 0, 1);
    if (u < 0) o.pos = swing(A.divideScalar(ra), n, wa, b.turnA).multiplyScalar(D / (1 + Math.exp(-u))).add(a.c); else o.pos = swing(B.divideScalar(rb), n.clone().negate(), wb, b.turnB).multiplyScalar(D / (1 + Math.exp(u))).add(b.c);
    const S = P.sun; if (a.id !== 'sun' && b.id !== 'sun') { const v = o.pos.clone().sub(S.c), d = v.length(), r0 = 1.8e7; if (d < 2 * r0) { v.z += 7e6 * (1 - d / (2 * r0)); o.pos.copy(S.c).add(v.setLength(r0 + d * d / (4 * r0))); } }      // give the Sun a wide berth
    const h = SS(t, .0, .78), d = swing(a.eye.clone().sub(beside(a, s)).normalize(), b.eye.clone().sub(o.pos).normalize(), h, b.turnL), up = turnTo(a.up, b.up, h);
    o.quat = look(new THREE.Vector3(), d, up); return o;
  }
  let samples = null;
  return { places: P, stops, at, end, dirE: near.dirE, dEnd: near.dEnd, curve: near.curve,
    stopAt(s) { return stops.find(o => s >= o.s0 - .5 && s <= o.s1 + 1); },
    nearest(p) { const deep = roomAt(P, p) > 6e5 || p.length() > 1.2e6; if (!deep) return near.nearest(p); if (!samples) { samples = []; for (let s = T0.arrive; s <= end; s += .5) { const c = at(s).pos; samples.push([s, c, roomAt(P, c)]); } }
      const r = roomAt(P, p); let b = T0.arrive, m = Infinity; for (const [s, c, k] of samples) { const d = c.distanceTo(p) / (Math.min(k, r) + 1); if (d < m) { m = d; b = s; } } return b; },
    /** Back to the route, slow at both ends and never through a planet or star. */
    between(p, g, t) { if (p.length() < 1.2e6 && g.length() < 1.2e6) return near.between(p, g, t); const D = p.distanceTo(g); if (D < 1) return g.clone(); const ra = Math.min(D * .3, roomAt(P, p) * .5), rb = Math.min(D * .3, roomAt(P, g) * .5), u0 = -Math.log(D / ra), u1 = Math.log(D / rb), f = u => 1 / (1 + Math.exp(-u)), k = (f(L(u0, u1, t)) - f(u0)) / (f(u1) - f(u0));
      const o = p.clone().lerp(g, k); for (const id in P) { const c = P[id]; if (c.kind === 'nebula' || c.kind === 'galaxy') continue; const v = o.clone().sub(c.c), safe = Math.min(c.R * 1.7, p.distanceTo(c.c), g.distanceTo(c.c)); if (v.length() < safe) o.copy(c.c).add(v.lengthSq() < 1 ? Z.clone().multiplyScalar(safe) : v.setLength(safe)); } return o; } };
}
/** Which stage a place in space belongs to, and its name. */
export function placeName(P, p, stop) {
  let best = null, m = 1; for (const id in P) { const o = P[id]; if (id === 'milkyway' || id === 'andromeda') continue; const k = p.distanceTo(o.c) / (o.R * (o.kind === 'nebula' ? 4.5 : o.kind === 'star' ? 40 : 14)); if (k < m) { m = k; best = o; } }
  const dSun = p.distanceTo(P.sun.c), g = p.clone().sub(MW.centre), z = Math.abs(g.dot(GAL.z)), toM31 = p.distanceTo(M31.centre);
  if (toM31 < 1.2e6 * LY) return [8, 'The Andromeda Galaxy', 'andromeda']; if (z > 3000 * LY || g.length() > 60000 * LY) return [7, g.length() < 400000 * LY ? 'The Milky Way from outside' : 'Between the galaxies', 'milkyway'];
  if (best) return [best.kind === 'nebula' ? 6 : dSun < .3 * LY ? 4 : 5, best.name, best.id];
  return dSun < .3 * LY ? [4, 'The solar system'] : dSun < 560 * LY ? [5, 'Among the nearby stars'] : [6, 'Inside the Milky Way'];
}
