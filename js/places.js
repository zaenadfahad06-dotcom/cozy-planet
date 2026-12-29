// Where everything beyond the Moon is. Kilometres, J2000 equatorial axes, Earth at the origin, true scale.
import { Vector3 } from 'three';
import * as A from 'astronomy-engine';
export const LY = 9.4607304725808e12, PC = 3.0856775814913673e13;
const D = Math.PI / 180;
export const dirOf = (ra, dec) => new Vector3(Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D));

// Galactic axes: x towards the centre of the Milky Way, z towards its north pole.
export const GAL = (() => { const z = dirOf(192.85948, 27.12825), c = dirOf(266.40499, -28.93617), x = c.addScaledVector(z, -c.dot(z)).normalize(); return { x, y: z.clone().cross(x), z }; })();
export const MW = { centre: GAL.x.clone().multiplyScalar(26670 * LY), half: 67760 * LY };       // 26,670 ly to the centre (GRAVITY 2019); the NASA drawing is 24.2 ly per pixel

// equatorial radius km, polar radius km, colour of the air at the edge, its strength
export const PLANETS = {
  Mercury: { R: 2439.7, P: 2438.3, air: [0, 0, 0] }, Venus: { R: 6051.8, P: 6051.8, air: [.55, .5, .38] }, Mars: { R: 3396.2, P: 3376.2, air: [.16, .13, .12] },
  Jupiter: { R: 71492, P: 66854, air: [.05, .05, .06] }, Saturn: { R: 60268, P: 54364, air: [.05, .045, .03] }, Uranus: { R: 25559, P: 24973, air: [.05, .09, .10] }, Neptune: { R: 24764, P: 24341, air: [.05, .10, .17] },
};
// brightness of each planet at 1 AU from Sun and eye, fully lit
export const H = { Mercury: -.6, Venus: -4.4, Earth: -3.86, Moon: .21, Mars: -1.52, Jupiter: -9.4, Saturn: -8.9, Uranus: -7.19, Neptune: -6.87 };
export const STARS = {        // HYG v4.1 positions; radii in km, colours from their temperatures
  sun: { R: 696000, tint: [1, .96, .90], M: 4.83 },
  alphacen: { ra: 219.91148, dec: -60.833976, d: 1.3248 * PC, R: 851000, tint: [1, .955, .89], M: 4.38 },
  alphacenb: { ra: 219.90519, dec: -60.8383, d: 1.3248 * PC, R: 600500, tint: [1, .87, .70], M: 5.74 },
  sirius: { ra: 101.28722, dec: -16.716116, d: 2.6371 * PC, R: 1190000, tint: [.74, .84, 1], M: 1.45 },
  betelgeuse: { ra: 88.792935, dec: 7.407063, d: 152.6718 * PC, R: 532000000, tint: [1, .62, .34], M: -5.47 },
};
export const NEBULAE = {      // distances in light-years; the place and size on the sky come with each photo (assets/deep/nebulae.json)
  orion: { ra: 83.7905, dec: -5.414, w: 29.97, h: 29.97, north: 0, d: 1344 }, soul: { ra: 42.873, dec: 60.411, w: 171.6, h: 89.71, north: 114.5, d: 6500 },
  bubble: { ra: 350.1748, dec: 61.2798, w: 35.76, h: 36.26, north: -179.8, d: 7100 }, ring: { ra: 283.3963, dec: 33.0292, w: 4.97, h: 4.78, north: 6.2, d: 2570 },
  helix: { ra: 337.4159, dec: -20.8388, w: 26.64, h: 26.64, north: .4, d: 650 }, eagle: { ra: 274.7458, dec: -13.8304, w: 38.82, h: 39.76, north: 89.8, d: 5700 },
  lagoon: { ra: 270.9531, dec: -24.3424, w: 66.63, h: 64.94, north: 1.9, d: 4100 }, carina: { ra: 161.3326, dec: -60.4767, w: 79.95, h: 132.38, north: 1, d: 7500 },
};
/** Right, up and forward of a photo on the sky, seen from Earth. */
export function photoAxes(ra, dec, north) { const f = dirOf(ra, dec), E = new Vector3(-Math.sin(ra * D), Math.cos(ra * D), 0), N = f.clone().cross(E), c = Math.cos(north * D), s = Math.sin(north * D);
  return { f, up: N.clone().multiplyScalar(c).addScaledVector(E, -s), right: E.clone().multiplyScalar(-c).addScaledVector(N, -s) }; }
export const M31 = (() => { const d = 2.5e6 * LY, ax = photoAxes(10.7045, 41.2102, -125.8), core = dirOf(10.6847, 41.26875), E = new Vector3(-Math.sin(10.6847 * D), Math.cos(10.6847 * D), 0), N = core.clone().cross(E);
  // the disc: long axis 38 degrees east of north, tipped 77 degrees from face-on, north-west side nearer to us
  const major = N.clone().multiplyScalar(Math.cos(38 * D)).addScaledVector(E, Math.sin(38 * D)), minor = major.clone().cross(core), tip = 77 * D;       // minor points to the north-west side
  if (minor.dot(E) > 0) minor.negate(); const inDisc = minor.clone().multiplyScalar(Math.cos(tip)).addScaledVector(core, -Math.sin(tip)), normal = major.clone().cross(inDisc).normalize(); if (normal.dot(core) > 0) normal.negate();
  return { d, core, centre: core.clone().multiplyScalar(d), photo: ax.f.clone().multiplyScalar(d), right: ax.right, up: ax.up, normal, major, half: d * Math.tan(217.62 / 2 / 60 * D) }; })();

/** All the places the journey knows, for one moment. */
export function makePlaces(sky) {
  const P = {}, sun = sky.sun, t = A.MakeTime(sky.date);
  P.earth = { id: 'earth', name: 'Earth', kind: 'planet', c: new Vector3(), R: 6371 }; P.moon = { id: 'moon', name: 'The Moon', kind: 'moon', c: sky.moon, R: 1737.4 }; P.sun = { id: 'sun', name: 'The Sun', kind: 'star', c: sun, ...STARS.sun };
  for (const p of sky.planets) { const ax = A.RotationAxis(p.name, t), n = new Vector3(ax.north.x, ax.north.y, ax.north.z).normalize(), q = new Vector3(-Math.sin(ax.ra * 15 * D), Math.cos(ax.ra * 15 * D), 0), w = (ax.spin % 360) * D, r = n.clone().cross(q), x = q.clone().multiplyScalar(Math.cos(w)).addScaledVector(r, Math.sin(w));
    P[p.name.toLowerCase()] = { id: p.name.toLowerCase(), name: p.name, kind: 'planet', c: p.dir.clone().multiplyScalar(p.distance), ...PLANETS[p.name], axis: n, x, y: n.clone().cross(x) }; }
  for (const [id, name] of [['alphacen', 'Alpha Centauri A'], ['alphacenb', 'Alpha Centauri B'], ['sirius', 'Sirius'], ['betelgeuse', 'Betelgeuse']]) { const s = STARS[id]; P[id] = { id, name, kind: 'star', c: dirOf(s.ra, s.dec).multiplyScalar(s.d), ...s }; }
  const names = { orion: 'The Orion Nebula', soul: 'The Soul Nebula', bubble: 'The Bubble Nebula', ring: 'The Ring Nebula', helix: 'The Helix Nebula', eagle: 'The Eagle Nebula', lagoon: 'The Lagoon Nebula', carina: 'The Carina Nebula' };
  for (const id in NEBULAE) { const n = NEBULAE[id], ax = photoAxes(n.ra, n.dec, n.north), d = n.d * LY, half = d * Math.tan(n.w / 120 * D); P[id] = { id, name: names[id], kind: 'nebula', c: ax.f.clone().multiplyScalar(d), ...ax, half, tall: n.h / n.w, R: half * Math.sqrt(1 + (n.h / n.w) ** 2) }; }
  P.milkyway = { id: 'milkyway', name: 'The Milky Way', kind: 'galaxy', c: MW.centre, R: 52000 * LY }; P.andromeda = { id: 'andromeda', name: 'Andromeda', kind: 'galaxy', c: M31.centre, R: 76000 * LY };
  return P;
}
/** Empty space around a point: how far the nearest thing is. Sets a comfortable speed. */
export function roomAt(P, p) { let m = Infinity; for (const id in P) { const o = P[id]; if (id === 'milkyway') continue; const d = p.distanceTo(o.c); m = Math.min(m, o.kind === 'planet' || o.kind === 'moon' || o.kind === 'star' ? d - o.R : Math.max(d - o.R * .5, o.R * .25)); } return m; }
