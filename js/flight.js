// Moves the traveller: on the ground, along the route, or freely. Knows nothing about drawing, sound or buttons.
import * as THREE from 'three';
import { EARTH_R, COMFORT } from './config.js';
import { roomAt, LY } from './places.js';
import { T, rocketAlt } from './route.js';
export function makeFlight(getRoute, getSky, look) {
  const F = { mode: 'ground', s: 0, pos: new THREE.Vector3(), base: new THREE.Quaternion(), view: new THREE.Quaternion(), pitch: 0, local: null, rocket: 0, ended: false, limit: Infinity,
    get canRoam() { return F.mode === 'free' || F.mode === 'return' || (F.mode === 'route' && F.s >= T.fadeEnd); },
    launch() { if (F.mode === 'ground') { F.mode = 'route'; F.s = 0; look.recentre(); } },
    restart() { F.mode = 'ground'; F.s = 0; F.ended = false; look.absorb(); },
    flyThisWay() { if (!F.canRoam) return false; dir = new THREE.Vector3(0, 0, -1).applyQuaternion(F.view); F.base.copy(F.view); F.pitch = 0; look.absorb(); F.mode = 'free'; return true; },
    backToRoute() { look.recentre(); if (F.mode !== 'free') return; F.mode = 'return'; F.s = getRoute().nearest(F.pos); u = 0; p0 = F.pos.clone(); q0 = F.base.clone(); },
    altitude: () => F.pos.length() - EARTH_R, moonDistance: () => F.pos.distanceTo(getSky().moon),
    /** Space around you: the nearest thing sets how fast you may drift. */ room: () => roomAt(getRoute().places, F.pos),
    update(dt, v) {
      const R = getRoute(), step = dt * v;
      if (F.mode === 'free') { const P = R.places, room = Math.max(0, F.room() - 130), k = THREE.MathUtils.lerp(.16, .34, THREE.MathUtils.smoothstep(Math.log10(room + 1), 5, 7)); F.pos.addScaledVector(dir, room * k * step);
        for (const id in P) { const c = P[id]; if (c.kind === 'nebula' || c.kind === 'galaxy') continue; const min = c.R + Math.max(25, id === 'earth' ? 130 : c.R * .06), v = F.pos.clone().sub(c.c); if (v.length() < min) F.pos.copy(v.setLength(min).add(c.c)); }          // nothing solid can be entered
        if (F.pos.length() > 4e6 * LY) F.pos.setLength(4e6 * LY); F.local = null; F.rocket = 1e9; }
      else if (F.mode === 'return') { u = Math.min(1, u + dt * Math.min(1.5, Math.max(.5, v)) / 7); const o = R.at(F.s), k = u * u * u * (u * (6 * u - 15) + 10); F.pos.copy(R.between(p0, o.pos, k)); F.base.copy(q0).slerp(o.quat, k); F.pitch = o.pitch * k; F.rocket = 1e9; if (u >= 1) F.mode = 'route'; }
      else { let n = F.s; if (F.mode === 'route') { n = Math.min(R.end, F.limit, F.s + step); if (n > F.s && F.s > T.arrive - 1) { const w = R.at(n).quat.angleTo(R.at(F.s).quat) * 57.3 / dt; if (w > COMFORT.turn) n = F.s + (n - F.s) * COMFORT.turn / w; } n = Math.max(n, F.s); }
        F.s = n; const o = R.at(F.s); F.pos.copy(o.pos); F.base.copy(o.quat); F.pitch = o.pitch; F.local = o.local; F.rocket = o.rocket; F.ended = F.s >= R.end; }
      F.view.copy(F.base).multiply(look.update(dt, F.pitch));
    } };
  let dir = new THREE.Vector3(), u = 0, p0, q0; return F;
}
