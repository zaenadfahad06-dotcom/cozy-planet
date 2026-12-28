// Real sky positions. Everything is in J2000 equatorial axes, kilometres, Earth at the origin.
import * as A from 'astronomy-engine';
import { Matrix3, Vector3 } from 'three';
import { PLACE, AU } from './config.js';
const D = Math.PI / 180;

/** Today's date in Kuwait at the given local hour. */
export function kuwaitTime(hour, now = new Date()) {
  const k = new Date(now.getTime() + PLACE.utcOffset * 3600e3);
  return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) + (hour - PLACE.utcOffset) * 3600e3);
}
const rot3 = r => new Matrix3().set(r[0][0], r[1][0], r[2][0], r[0][1], r[1][1], r[2][1], r[0][2], r[1][2], r[2][2]);

// NASA JPL "Approximate Positions of the Planets", Table 1 (1800-2050): a, e, I, L, long.peri, long.node + rates per century.
export const JPL = {
  Mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  Venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  Earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  Mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  Jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  Uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  Neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
};
/** Heliocentric position (AU, J2000 equatorial) from the JPL elements. */
export function jplPosition(name, date) {
  const T = (date.getTime() / 86400000 + 2440587.5 + 69.2 / 86400 - 2451545) / 36525;
  const [a, e, I, L, wb, O] = JPL[name].slice(0, 6).map((v, i) => v + JPL[name][i + 6] * T);
  const w = (wb - O) * D, M = (((L - wb) % 360 + 540) % 360 - 180) * D, o = O * D, i = I * D;
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(o), so = Math.sin(o), ci = Math.cos(i), si = Math.sin(i);
  const X = (cw * co - sw * so * ci) * x + (-sw * co - cw * so * ci) * y;
  const Y = (cw * so + sw * co * ci) * x + (-sw * so + cw * co * ci) * y, Z = sw * si * x + cw * si * y;
  const q = 23.43928 * D;
  return new Vector3(X, Math.cos(q) * Y - Math.sin(q) * Z, Math.sin(q) * Y + Math.cos(q) * Z);
}

/** Everything the scene needs to know about one moment. */
export function skyAt(date) {
  const t = A.MakeTime(date), km = v => new Vector3(v.x, v.y, v.z).multiplyScalar(AU);
  const g = A.SiderealTime(t) * 15 * D, c = Math.cos(g), s = Math.sin(g);
  const earthToSky = rot3(A.Rotation_EQD_EQJ(t).rot).multiply(new Matrix3().set(c, -s, 0, s, c, 0, 0, 0, 1));
  const lat = PLACE.lat * D, lon = PLACE.lon * D;
  const up = new Vector3(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat));
  const east = new Vector3(-Math.sin(lon), Math.cos(lon), 0), north = up.clone().cross(east);
  const enuToEarth = new Matrix3().set(east.x, north.x, up.x, east.y, north.y, up.y, east.z, north.z, up.z);
  const sun = km(A.GeoVector('Sun', t, true)), moon = km(A.GeoVector('Moon', t, true));
  // Moon orientation (IAU axis and spin): columns = selenographic x (towards longitude 0), y, z (north).
  const ax = A.RotationAxis('Moon', t), n = new Vector3(ax.north.x, ax.north.y, ax.north.z).normalize();
  const Q = new Vector3(-Math.sin(ax.ra * 15 * D), Math.cos(ax.ra * 15 * D), 0), W = ax.spin * D, P = n.clone().cross(Q);
  const mx = Q.clone().multiplyScalar(Math.cos(W)).addScaledVector(P, Math.sin(W)), my = n.clone().cross(mx);
  const moonToSky = new Matrix3().set(mx.x, my.x, n.x, mx.y, my.y, n.y, mx.z, my.z, n.z);
  const E = jplPosition('Earth', date);
  const planets = Object.keys(JPL).filter(p => p !== 'Earth').map(name => {
    const v = jplPosition(name, date).sub(E);
    return { name, dir: v.clone().normalize(), distance: v.length() * AU, mag: A.Illumination(name, t).mag };
  });
  return { date, earthToSky, enuToEarth, enuToSky: earthToSky.clone().multiply(enuToEarth), up, sun, sunDir: sun.clone().normalize(), moon, moonToSky, planets };
}
