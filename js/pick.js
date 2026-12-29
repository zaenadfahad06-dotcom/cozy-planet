// Finds what a tap points at. Small things win over the large clouds behind them.
import { GAL, LY } from './places.js';
const deg = Math.PI / 180;
export function pick(d, pos, P, { nebulae, galaxies, names, starPos, faint }) {
  let best = null, score = 1; const v = pos.clone(), solid = [];
  for (const id in P) { const p = P[id]; if (p.kind === 'nebula' || p.kind === 'galaxy') continue; const l = v.copy(p.c).sub(pos).length(), a = d.angleTo(v), r = Math.asin(Math.min(1, p.R / l)); solid.push({ id, a, r, l }); }
  const hides = (a, l) => solid.some(o => o.l < l && d.angleTo(v.copy(P[o.id].c).sub(pos)) < o.r * .985);          // is a globe in front of the finger?
  for (const o of solid) { const p = P[o.id]; if (faint && p.kind === 'planet' && o.id !== 'earth') continue; if (p.kind === 'planet' && pos.distanceTo(P.sun.c) > 3e10) continue; if (p.kind === 'moon' && pos.length() > 5e7) continue; const reach = Math.max(o.r * (o.id === 'earth' ? 1.06 : 1.03), 2.4 * deg); if (o.a > reach || hides(o.a, o.l * .999999)) continue; const s = o.a / reach * (o.r > 2 * deg ? .5 : .9); if (s < score) { score = s; best = { id: o.id, place: p }; } }
  if (best) return best; if (hides(0, Infinity)) return null;
  let near = 1e99; for (const id in P) { const p = P[id]; if (p.kind !== 'nebula' || !nebulae || nebulae.shown(p, pos) < .15) continue; const l = v.copy(p.c).sub(pos).length(); if (d.angleTo(v) < Math.asin(Math.min(1, p.R / l)) * .85 && l < near) { near = l; best = { id, place: p }; } }
  if (starPos && !faint) { let m = (best ? .35 : 1.8) * deg, k = -1; const f = Math.min(1, pos.length() / 1e8); names.forEach((n, i) => { v.copy(starPos[i]).addScaledVector(pos, -f); const l = v.length(), a = d.angleTo(v); if (a < m && n[5] + 5 * Math.log10(l / 3.0856775814913673e13 / 10) < 4.6) { m = a; k = i; } }); if (k >= 0 && !(galaxies && galaxies.outside(pos) > .5)) return { id: 'star', star: names[k] }; }
  if (best || !galaxies) return best; const out = galaxies.outside(pos);
  if (out > .3) { const s = id => { const p = P[id], l = v.copy(p.c).sub(pos).length(); return d.angleTo(v) / Math.max(Math.asin(Math.min(1, p.R * .9 / l)), 3 * deg); }, a = s('andromeda'), b = s('milkyway'); if (Math.min(a, b) < 1) { const id = a < b ? 'andromeda' : 'milkyway'; return { id, place: P[id] }; } }
  else if (!faint && pos.length() > 1e5 && Math.abs(d.dot(GAL.z)) < .10) return { id: 'milkyway', place: P.milkyway }; return null;
}
