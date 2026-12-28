// All sound is made in code (Web Audio): launch, ambience and small effects. Artistic, not recordings: space itself is silent.
import { VOLUME } from './config.js';
export function makeSound() {
  let c, master, rumble, crackle, wind, pad, on = true, noise;
  const src = (type, f, q = .7) => { const s = c.createBufferSource(); s.buffer = noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(0, Math.random() * 3); return { g: g.gain, f: b.frequency }; };
  const to = (p, v, t = .25) => p.setTargetAtTime(v, c.currentTime, t);
  function build() {
    c = new (window.AudioContext || window.webkitAudioContext)(); const comp = c.createDynamicsCompressor(); master = c.createGain(); master.gain.value = 0; master.connect(comp).connect(c.destination);
    noise = c.createBuffer(2, c.sampleRate * 5, c.sampleRate); for (let k = 0; k < 2; k++) { const d = noise.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .25; d[i] = l * .75 + (Math.random() * 2 - 1) * .12; } for (let i = 0; i < 4000; i++) { const m = i / 4000; d[i] = d[i] * m + d[d.length - 4000 + i] * (1 - m); } }
    rumble = src('lowpass', 120, .5); wind = src('bandpass', 500, .4); crackle = src('bandpass', 1500, .8);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'sawtooth'; lfo.frequency.value = 13; lg.gain.value = .0; lfo.connect(lg); lfo.start(); crackle.mod = lg.gain; lg.connect(crackle.g);
    const pg = c.createGain(), pf = c.createBiquadFilter(), dl = c.createDelay(1), fb = c.createGain(); pg.gain.value = 0; pf.type = 'lowpass'; pf.frequency.value = 650; dl.delayTime.value = .47; fb.gain.value = .45; pf.connect(pg); pf.connect(dl); dl.connect(fb).connect(dl); dl.connect(pg); pg.connect(master); pad = pg.gain;
    [[55, .2], [82.4, .15], [110.3, .11], [164.8, .07], [246.9, .035], [329.6, .02]].forEach(([f, a], i) => { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), h = c.createGain(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i % 3 - 1) * 4; g.gain.value = a; l.frequency.value = .03 + i * .017; h.gain.value = a * .7; l.connect(h).connect(g.gain); o.connect(g).connect(pf); o.start(); l.start(); });
  }
  const blip = (f0, f1, len, v, type = 'sine') => { if (!c || !on) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + .05); };
  const sweep = (f0, f1, len, v) => { if (!c || !on) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = noise; b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .35); g.gain.linearRampToValueAtTime(0, t + len); s.connect(b).connect(g).connect(master); s.start(t, Math.random() * 2); s.stop(t + len); };
  return {
    get on() { return on; }, get running() { return !!c && c.state === 'running'; },
    /** Browsers only allow sound after a touch: call from the first tap. */
    unlock() { try { if (!c) { build(); to(master.gain, on ? VOLUME : 0, .4); } if (c.state !== 'running') c.resume().catch(() => {}); } catch { c = null; } },
    toggle() { on = !on; this.unlock(); if (c) to(master.gain, on ? VOLUME : 0, .08); return on; },
    click() { blip(880, 620, .09, .12); }, tick() { blip(520, 500, .07, .1); }, card() { blip(660, 990, .28, .09); blip(990, 1320, .4, .05); }, whoosh(up = true) { up ? sweep(260, 1500, 1.1, .35) : sweep(1300, 220, 1.1, .3); }, airOff() { sweep(1800, 90, 1.6, .5); }, arrive() { [220, 330, 440, 660].forEach((f, i) => setTimeout(() => blip(f, f, 2.4, .07), i * 170)); },
    /** power 0-1, altKm: engines fade as the air that carries sound runs out. */
    update(power, altKm, speed, flying) { if (!c) return; const a = Math.exp(-altKm / 16), p = power * (.10 + .9 * a) * Math.min(1, speed * 1.5); to(rumble.g, p * 2.1); to(rumble.f, 90 + 130 * a); to(crackle.g, p * .32 * a); to(crackle.mod, p * .2 * a);
      const w = flying && altKm < 90 ? Math.min(1, altKm / 2) * a * Math.min(1, speed) : 0; to(wind.g, altKm < .012 ? .035 : w * .5); to(wind.f, 350 + 500 * w); to(pad, altKm < .012 ? .10 : .22 + .4 * Math.min(1, altKm / 90), 1.5); },
    pause(v) { if (c) v ? c.suspend() : c.resume().catch(() => {}); } };
}
