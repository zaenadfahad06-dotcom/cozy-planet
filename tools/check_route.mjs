// Flies the route for many dates and hours: must be smooth and never touch Earth or the Moon.
import { skyAt } from '../js/astro.js'; import { makeRoute, T } from '../js/route.js'; import { EARTH_R, MOON_R } from '../js/config.js';
let minE = 1e9, minM = 1e9, jump = 0, turn = 0, back = 0, lit = 1, bad = 0, back0 = '', n = 0, at = '';
for (let d = 0; d < 360; d += 5) for (const h of [9, 21]) { const sky = skyAt(new Date(Date.UTC(2026, 11, 28 + d, h))), R = makeRoute(sky); n++; let p = null, q = null, ph = 0, v0 = 0;
  for (let s = 0; s <= T.arrive; s += .1) { const o = R.at(s), alt = o.pos.length() - EARTH_R, m = o.pos.distanceTo(sky.moon); if (s > 91) minE = Math.min(minE, alt); minM = Math.min(minM, m - MOON_R); if (s < 90 && alt < ph - 1e-6) back++; 
    if (p) { const st = o.pos.distanceTo(p) / Math.min(alt + .06, m - MOON_R); if (st > jump) { jump = st; at = s.toFixed(1); } const w = o.quat.angleTo(q) / .1 * 57.3; if (w > turn) { turn = w; back0 = s.toFixed(1) + ' day ' + d + ' h ' + h; } } p = o.pos.clone(); q = o.quat.clone(); ph = alt; if (!isFinite(alt)) bad++; }
  lit = Math.min(lit, R.dEnd.dot(sky.sun.clone().sub(sky.moon).normalize())); }
console.log({ routes: n, closestToEarthKmAfterClimb: Math.round(minE), closestToMoonKm: Math.round(minM), biggestStepVsHeight: +jump.toFixed(3), at, fastestTurnDegPerSec: +turn.toFixed(1), turnAt: back0, movedBackwards: back, moonSunlitCos: +lit.toFixed(2), bad });
