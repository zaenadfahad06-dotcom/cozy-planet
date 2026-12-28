// Faster / slower / stop. The real speed always glides towards the chosen one.
import { SPEEDS, SPEED_EASE } from './config.js';
export function makeSpeed() {
  let i = SPEEDS.indexOf(1), stopped = false, now = 1;
  return { get value() { return now; }, get target() { return stopped ? 0 : SPEEDS[i]; }, get stopped() { return stopped; }, get atMin() { return i === 0; }, get atMax() { return i === SPEEDS.length - 1; }, get chosen() { return SPEEDS[i]; },
    faster() { stopped = false; i = Math.min(SPEEDS.length - 1, i + 1); }, slower() { stopped = false; i = Math.max(0, i - 1); }, toggle() { stopped = !stopped; }, reset() { i = SPEEDS.indexOf(1); stopped = false; },
    update(dt) { now += (this.target - now) * (1 - Math.exp(-dt * SPEED_EASE)); if (Math.abs(now - this.target) < .002) now = this.target; return now; } };
}
