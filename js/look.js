// One finger turns your head. It never changes where you are flying. A quick, still tap is reported separately.
import * as THREE from 'three';
import { LOOK } from './config.js';
export function makeLook(el, onTap) {
  let yaw = 0, pitch = 0, ty = 0, tp = 0, id = null, x = 0, y = 0, sx = 0, sy = 0, t0 = 0, far = false, home = false, bp = 0; const max = LOOK.maxPitch * Math.PI / 180;
  el.addEventListener('pointerdown', e => { if (id !== null) { far = true; return; } id = e.pointerId; x = sx = e.clientX; y = sy = e.clientY; t0 = performance.now(); far = false; home = false; try { el.setPointerCapture(id); } catch {} });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; if (Math.hypot(e.clientX - sx, e.clientY - sy) > 9) far = true; if (!far) return;
    const k = LOOK.fov * Math.PI / 180 / el.clientHeight; ty += (e.clientX - x) * k; tp = THREE.MathUtils.clamp(tp + (e.clientY - y) * k, -max - bp, max - bp); x = e.clientX; y = e.clientY; });
  const up = e => { if (e.pointerId !== id) return; id = null; if (e.type === 'pointerup' && !far && performance.now() - t0 < 350) onTap(e.clientX, e.clientY); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  return { get offset() { return Math.hypot(Math.atan2(Math.sin(ty), Math.cos(ty)), tp); },
    recentre() { home = true; ty = Math.atan2(Math.sin(ty), Math.cos(ty)); yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); },
    /** Make the current view the new "straight ahead" without any visible jump. */
    absorb() { yaw = pitch = ty = tp = 0; home = false; },
    update(dt, basePitch = 0) { bp = basePitch; if (home) { const k = Math.exp(-dt * 1.1); ty *= k; tp *= k; if (Math.hypot(ty, tp) < .002) { ty = tp = 0; home = false; } } const a = 1 - Math.exp(-dt * LOOK.damping * 2); yaw += (ty - yaw) * a; pitch += (tp - pitch) * a; return q.setFromEuler(e.set(THREE.MathUtils.clamp(pitch + basePitch, -max, max), yaw, 0)); } };
}
