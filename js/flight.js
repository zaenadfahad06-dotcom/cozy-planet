// Moves the traveller: on the ground, along the route, or freely. Knows nothing about drawing, sound or buttons.
import * as THREE from 'three';
import { EARTH_R, MOON_R } from './config.js';
import { T, rocketAlt } from './route.js';
export function makeFlight(getRoute, getSky, look) {
  const F = { mode: 'ground', s: 0, pos: new THREE.Vector3(), base: new THREE.Quaternion(), view: new THREE.Quaternion(), pitch: 0, local: null, rocket: 0, ended: false,
    get canRoam() { return F.mode === 'free' || F.mode === 'return' || (F.mode === 'route' && F.s >= T.fadeEnd); },
    launch() { if (F.mode === 'ground') { F.mode = 'route'; F.s = 0; look.recentre(); } },
    restart() { F.mode = 'ground'; F.s = 0; F.ended = false; look.absorb(); },
    flyThisWay() { if (!F.canRoam) return false; dir = new THREE.Vector3(0, 0, -1).applyQuaternion(F.view); F.base.copy(F.view); F.pitch = 0; look.absorb(); F.mode = 'free'; return true; },
    backToRoute() { look.recentre(); if (F.mode !== 'free') return; F.mode = 'return'; F.s = getRoute().nearest(F.pos); u = 0; p0 = F.pos.clone(); q0 = F.base.clone(); },
    altitude: () => F.pos.length() - EARTH_R, moonDistance: () => F.pos.distanceTo(getSky().moon),
    update(dt, v) {
      const R = getRoute(), step = dt * v;
      if (F.mode === 'free') { const room = Math.max(0, Math.min(F.altitude() - 130, F.moonDistance() - MOON_R - 25)); const sp = Math.min(room * .16, 22000); F.pos.addScaledVector(dir, sp * step);
        const c = F.moonDistance(); if (c < MOON_R + 25) F.pos.sub(getSky().moon).setLength(MOON_R + 25).add(getSky().moon); if (F.pos.length() < EARTH_R + 130) F.pos.setLength(EARTH_R + 130); if (F.pos.length() > 1.5e6) F.pos.setLength(1.5e6); F.local = null; F.rocket = 1e9; }
      else if (F.mode === 'return') { u = Math.min(1, u + dt * Math.max(.5, v) / 7); const o = R.at(F.s), k = u * u * u * (u * (6 * u - 15) + 10); F.pos.copy(R.between(p0, o.pos, k)); F.base.copy(q0).slerp(o.quat, k); F.pitch = o.pitch * k; F.rocket = 1e9; if (u >= 1) F.mode = 'route'; }
      else { if (F.mode === 'route') F.s = Math.min(R.end, F.s + step); const o = R.at(F.s); F.pos.copy(o.pos); F.base.copy(o.quat); F.pitch = o.pitch; F.local = o.local; F.rocket = o.rocket; F.ended = F.s >= R.end; }
      F.view.copy(F.base).multiply(look.update(dt, F.pitch));
    } };
  let dir = new THREE.Vector3(), u = 0, p0, q0; return F;
}
