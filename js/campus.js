// The ACM campus, modelled in metres after photos of the campus and the college's own video: white blocks, tan stone piers, recessed blue-tinted windows,
// a tall glass entrance, slate garden walls. Block positions are traced from satellite; which wall holds which part is our guess.
import * as THREE from 'three';
import { AIR_GLSL, air } from './atmosphere.js';
import { FLIGHT } from './config.js';
const M = { white: 0, taupe: 1, glass: 2, frame: 3, slate: 4, roof: 5, metal: 6 };
const GF = 4.6, FH = 3.9, PAR = 1.3;                                       // ground floor, upper floors, parapet
export const rightEdge = y => 68.5 - .0875 * (y + 385), leftEdge = y => -115 - .135 * (y + 358);   // courtyard sides
const NOISE = `float h1(float x){ return fract(sin(x*12.9898)*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); float a = h1(i.x + i.y*57.), b = h1(i.x + 1. + i.y*57.), c = h1(i.x + i.y*57. + 57.), d = h1(i.x + i.y*57. + 58.); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }`;
const SHADOW = `uniform sampler2D uSh; uniform mat4 uShM; uniform float uShOn;
float inSun(vec3 p, vec3 n){ vec4 q = uShM*vec4(p + n*.34, 1.); vec3 s = q.xyz*.5 + .5; float edge = smoothstep(.5, .47, max(abs(s.x - .5), abs(s.y - .5))); if (edge <= 0. || uShOn < .5) return 1.;
  vec2 t = 1./vec2(textureSize(uSh, 0)); float k = 0.; vec2 g = s.xy/t - .5, b = floor(g), f = g - b; for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) { float w = (i == -1 ? 1. - f.x : i == 2 ? f.x : 1.)*(j == -1 ? 1. - f.y : j == 2 ? f.y : 1.); k += w*step(s.z - .0009, texture(uSh, (b + vec2(i, j) + .5)*t).r); } return mix(1., k/9., edge); }`;

export function makeCampus(blocks, uniforms) {
  const P = [], N = [], U = [], A = [], I = [], signs = [], boards = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const quad = (a, b, c, d, n, uv, m, ao = 1, id = 0) => { const o = P.length / 3; [a, b, c, d].forEach((p, i) => { P.push(...p); N.push(...n); U.push(...uv[i]); A.push(m, ao, id); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // One wall plane: u runs along it, z up, d outward.
  const face = (p, dir, n) => { const at = (u, z, d) => [p[0] + dir[0] * u + n[0] * d, p[1] + dir[1] * u + n[1] * d, z], T = [dir[0], dir[1], 0], B = [-dir[0], -dir[1], 0], O = [n[0], n[1], 0];
    const f = {
      front(u0, u1, z0, z1, d, m, ao, id) { if (u1 - u0 > .001 && z1 - z0 > .001) quad(at(u0, z0, d), at(u1, z0, d), at(u1, z1, d), at(u0, z1, d), O, [[u0, z0], [u1, z0], [u1, z1], [u0, z1]], m, ao, id); },
      // reveals or sides between depths d0 (back) and d1 (front); inward = opening in a wall, otherwise a projecting box
      rim(u0, u1, z0, z1, d0, d1, m, inward) { const s = inward ? 1 : -1, ao = inward ? .72 : 1;
        quad(at(u0, z0, d0), at(u0, z0, d1), at(u0, z1, d1), at(u0, z1, d0), s > 0 ? T : B, [[d0, z0], [d1, z0], [d1, z1], [d0, z1]], m, ao); quad(at(u1, z0, d1), at(u1, z0, d0), at(u1, z1, d0), at(u1, z1, d1), s > 0 ? B : T, [[d1, z0], [d0, z0], [d0, z1], [d1, z1]], m, ao);
        quad(at(u0, z0, d0), at(u1, z0, d0), at(u1, z0, d1), at(u0, z0, d1), [0, 0, s], [[u0, d0], [u1, d0], [u1, d1], [u0, d1]], m, inward ? .95 : .55); quad(at(u0, z1, d1), at(u1, z1, d1), at(u1, z1, d0), at(u0, z1, d0), [0, 0, -s], [[u0, d1], [u1, d1], [u1, d0], [u0, d0]], m, inward ? .55 : 1); },
      box(u0, u1, z0, z1, d0, d1, m) { f.front(u0, u1, z0, z1, d1, m); f.rim(u0, u1, z0, z1, d0, d1, m, false); },
      glazing(u0, u1, z0, z1, d, cols, rows) { const id = 1 + Math.floor(rnd() * 900), w = (u1 - u0) / cols, h = (z1 - z0) / rows, t = .045;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) f.front(u0 + i * w, u0 + i * w + w, z0 + j * h, z0 + j * h + h, d, M.glass, 1, id + i * 7 + j * 31);
        for (let i = 0; i <= cols; i++) f.box(u0 + i * w - t, u0 + i * w + t, z0, z1, d, d + .07, M.frame); for (let j = 0; j <= rows; j++) f.box(u0, u1, z0 + j * h - t, z0 + j * h + t, d, d + .06, M.frame); },
      // wall with real openings
      wall(u0, u1, z0, z1, d, m, holes = []) { const us = [...new Set([u0, u1, ...holes.flatMap(h => [h.u0, h.u1])])].sort((a, b) => a - b), zs = [...new Set([z0, z1, ...holes.flatMap(h => [h.z0, h.z1])])].sort((a, b) => a - b);
        for (let j = 0; j + 1 < zs.length; j++) { let run = null; for (let i = 0; i + 1 < us.length; i++) { const cu = (us[i] + us[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2, open = holes.some(h => cu > h.u0 && cu < h.u1 && cz > h.z0 && cz < h.z1); if (!open && run === null) run = us[i]; if (open && run !== null) { f.front(run, us[i], zs[j], zs[j + 1], d, m); run = null; } } if (run !== null) f.front(run, u1, zs[j], zs[j + 1], d, m); }
        for (const h of holes) { const r = h.rec || .32; f.rim(h.u0, h.u1, h.z0, h.z1, d - r, d, h.m ?? m, true); f.glazing(h.u0, h.u1, h.z0, h.z1, d - r, h.c, h.r || 1); if (h.sill) f.box(h.u0 - .1, h.u1 + .1, h.z0 - .12, h.z0, d, d + .1, m); } },
    }; return f; };
  const win = (u, w, z, h, c, r) => ({ u0: u, u1: u + w, z0: z, z1: z + h, c, r, sill: true });
  const modules = {
    strips(f, u, w, nf, H) { const s = Math.max(0, (w - 9.4) / 2), hs = []; for (let k = 0; k < nf; k++) { const z = k ? GF + (k - 1) * FH + 1.15 : 1; hs.push(win(u + s + .7, 1.5, z, k ? 1.75 : 2.3, 2, k ? 1 : 2), win(u + s + 3.4, 5.2, z, k ? 1.75 : 2.3, 5, k ? 1 : 2)); } f.wall(u, u + w, 0, H, 0, M.white, hs); if (nf > 2) f.box(u + s + .3, u + w, GF + FH - .1, GF + FH + .75, 0, .16, M.taupe); },
    boxed(f, u, w, nf, H) { f.wall(u, u + w, 0, H, 0, M.white, [win(u + w / 2 - 4.2, 8.4, 1, 2.3, 7, 2)]); const a = u + .8, b = u + w - .8, z0 = GF - .35, z1 = H - .55, D = 1.1, c = (b - a - 3 * 1.5) / 2, hs = [];
      f.rim(a, b, z0, z1, 0, D, M.taupe, false); const cols = [a + 1.5, a + 3 + c]; for (const x of cols) for (let k = 1; k < nf; k++) hs.push({ u0: x, u1: x + c, z0: GF + (k - 1) * FH + 1.2, z1: GF + (k - 1) * FH + 3, c: 4, sill: false });
      f.wall(a, b, z0, z1, D, M.taupe, hs); for (const x of cols) for (let k = 1; k < nf; k++) { const z = GF + (k - 1) * FH; f.box(x, x + c, z + (k > 1 ? -.75 : .15), z + 1.2, D - .1, D + .03, M.white); } },
    entrance(f, u, w, nf, H) { const HT = H + 4.2, a = u + w / 2 - 4.9, b = a + 9.8, D = 1.3, zt = H - .2; f.front(u, u + w, 0, HT, .4, M.white); f.rim(u, u + w, 0, HT, -7, .4, M.white, false); f.front(u, u + w, H - 1, HT, -7, M.white); f.rim(a, b, 0, zt, .4, D, M.taupe, false);
      f.wall(a, b, 0, zt, D, M.taupe, [{ u0: a + 2, u1: b - 2, z0: .15, z1: zt - 1.7, c: 4, r: Math.round((zt - 1.9) / 1.15), rec: .55 }]); const m = (a + b) / 2; f.box(m - 1.35, m + 1.35, .15, 2.75, D - .5, D - .34, M.frame); f.front(m - 1.22, m - .05, .25, 2.62, D - .33, M.glass, 1, 5); f.front(m + .05, m + 1.22, .25, 2.62, D - .33, M.glass, 1, 9); f.box(m - 2.4, m + 2.4, 2.95, 3.12, D - .4, D + 1.5, M.metal); },
    // The corner block that carries the college's name: it stands well forward over an open porch.
    sign(f, u, w, nf, H, p, k) { const D = 6, zc = H - 3.7, a = u + .4, b = u + w - .1, top = H + .9, P3 = (x, d) => [p.p[0] + p.dir[0] * x + p.n[0] * d, p.p[1] + p.dir[1] * x + p.n[1] * d]; f.wall(u, u + w, 0, H, 0, M.white);
      f.wall(a, b, 0, zc, D, M.taupe, [{ u0: a + 3.2, u1: b - 2.3, z0: .15, z1: 5, c: 9, r: 3, rec: 4.6, m: M.white }]); f.front(a, b, zc, top, D + .1, M.white); f.box(a - .1, b + .1, zc - .16, zc + .12, D, D + .28, M.white); f.box(a - .1, b + .1, top, top + .16, 0, D + .3, M.white); f.box(a - .05, b + .05, top - .5, top - .34, D, D + .22, M.white); f.front(a, b, H, top, -.2, M.white);
      const R = face(P3(b, D), [-p.n[0], -p.n[1]], p.dir), Lf = face(P3(a, 0), p.n, [-p.dir[0], -p.dir[1]]), hs = []; for (let q = 1; q < nf; q++) hs.push({ u0: 2.7, u1: 5.5, z0: GF + (q - 1) * FH + 1.1, z1: GF + (q - 1) * FH + 2.8, c: 3 }); hs.push({ u0: 2.7, u1: 5.5, z0: .15, z1: 4, c: 3, r: 2 });
      R.wall(0, D, 0, top, 0, M.white, hs); R.box(0, 2.1, 0, zc, 0, .14, M.taupe); R.box(-.1, D, zc - .16, zc + .12, 0, .3, M.white); Lf.wall(0, D, 0, zc, 0, M.taupe); Lf.front(0, D, zc, top, 0, M.white); signs.push({ ...p, u: (a + b) / 2, z: (zc + top) / 2, d: D + .16, k }); },
    // Side walls: tan piers carrying a white upper storey
    bays(f, u, w, nf, H) { const s = (w - 9.6) / 2, hs = []; for (let k = 0; k < nf; k++) { const z = k ? GF + (k - 1) * FH + 1.1 : .9; hs.push(win(u + s + 2.5, 3, z, k ? 1.75 : 2.4, 3, k ? 1 : 2), win(u + s + 6.2, 2.9, z, k ? 1.75 : 2.4, 3, k ? 1 : 2)); } f.wall(u, u + w, 0, H, 0, M.white, hs);
      const t = GF + (nf - 2) * FH + .2; f.box(u + s + .2, u + s + 2, 0, t, 0, .5, M.taupe); f.box(u + s + .1, u + s + 2.1, t, t + .22, 0, .66, M.white); f.box(u + s + .2, u + s + 2, t + .22, t + 1.3, 0, .5, M.white); f.box(u + s + 5.6, u + s + 6.1, 0, H - 1.6, 0, .22, M.white); },
    stair(f, u, w, nf, H) { const HT = H + 2.4, c = u + w / 2, hs = []; for (let k = 0; k < nf; k++) hs.push({ u0: c - .6, u1: c + .6, z0: 2.6 + k * FH, z1: 4 + k * FH, c: 1, rec: .2 }); f.wall(u, u + w, 0, HT, .8, M.white, hs); f.rim(u, u + w, 0, HT, -5, .8, M.white, false); f.front(u, u + w, H - 1, HT, -5, M.white); const t = GF + FH * .7; f.box(u - .05, c - .9, 0, t, .8, .95, M.taupe); f.box(c + .9, u + w + .05, 0, t, .8, .95, M.taupe); f.box(u - .15, u + w + .15, HT - .9, HT - .7, .8, 1.05, M.white); f.box(u - .2, u + w + .2, HT, HT + .16, -5, 1.1, M.white); },
    board(f, u, w, nf, H, p) { const D = 1.4, a = u + .3, b = u + w - .3; f.wall(u, u + w, 0, H, 0, M.white); f.box(a, b, 0, H + .5, 0, D, M.taupe); f.box(a - .1, b + .1, H + .5, H + .68, -.1, D + .15, M.taupe); const m = (a + b) / 2, hh = H - 3.6, ww = hh * .727; f.box(m - ww / 2 - .8, m + ww / 2 + .8, 1.5, H - .5, D, D + .28, M.white); boards.push({ ...p, u: m, z: (H + 1) / 2, d: D + .32, w: ww, h: hh }); },
    admin(f, u, w, nf, H, p, k) { const D = 1.6, a = u + .4, b = u + w - .4, m = (a + b) / 2, zc = H - 3.1, top = H + 1.1, hs = [{ u0: m - 3, u1: m + 3, z0: .15, z1: zc - 1, c: 4, r: 7, rec: .9 }]; for (let q = 0; q < nf; q++) { const z = q ? GF + (q - 1) * FH + .9 : 1; if (z + 1.8 < zc) hs.push({ u0: a + 2.3, u1: m - 5.3, z0: z, z1: z + 1.8, c: 2 }, { u0: m + 5.3, u1: b - 2.3, z0: z, z1: z + 1.8, c: 2 }); }
      f.wall(u, u + w, 0, H, 0, M.white); f.rim(a, b, 0, top, 0, D, M.white, false); f.wall(a, b, 0, top, D, M.white, hs); f.front(a, b, H, top, -.2, M.white); for (const x of [a, m - 5, m + 3.2, b - 1.9]) { f.box(x, x + 1.8, 0, zc, D, D + .5, M.taupe); f.box(x - .1, x + 1.9, zc, zc + .22, D, D + .66, M.white); }
      f.box(a - .1, b + .1, top, top + .16, 0, D + .25, M.white); f.box(a - .05, b + .05, top - .5, top - .34, D, D + .18, M.white); f.box(m - 3, m + 3, 3.2, 3.4, D, D + 2.4, M.metal); signs.push({ ...p, u: m, z: (zc + top) / 2 - .1, d: D + .06, k }); },
  };
  const WIDTH = { strips: 9.6, boxed: 13.4, entrance: 14, sign: 17, bays: 9.6, stair: 6, board: 15, admin: 20 };
  const yard = (x, y) => y > -505 && y < -55 && x > leftEdge(y) + 4 && x < rightEdge(y) - 4;
  // One building of each kind, by its number in buildings.json. Leave a number out and a garden takes its place.
  const STYLE = {
    0: { long: ['stair', 'strips', 'strips', 'stair'], fill: 'strips' },                                              // plain white building at the back
    4: { front: ['bays', 'board', 'bays', 'bays', 'bays'], long: ['bays', 'bays'], fill: 'bays' },                     // billboard building
    6: { front: ['stair', 'bays', 'admin', 'bays', 'bays'], long: ['bays', 'stair'], fill: 'bays' },                   // Administration
    7: { front: ['boxed', 'entrance', 'strips', 'sign'], long: ['strips', 'bays'], fill: 'bays' },                     // the one with the ACM sign
  };
  blocks.forEach((b, k) => { if (!STYLE[k]) return; let pts = []; for (let i = 1; i < b.length; i += 2) pts.push(new THREE.Vector2(b[i], b[i + 1])); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const nf = Math.max(2, Math.round((b[0] - PAR - GF) / FH) + 1), H = GF + (nf - 1) * FH + PAR, box = new THREE.Box2().setFromPoints(pts), mid = box.getCenter(new THREE.Vector2());
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], L = p.distanceTo(q), dir = [(q.x - p.x) / L, (q.y - p.y) / L], n = [dir[1], -dir[0]], f = face([p.x, p.y], dir, n);
      const flex = t => t === 'strips' || t === 'bays', style = STYLE[k], len = l => l.reduce((s, t) => s + WIDTH[t], 0), front = !!style.front && L > 45 && L < 100 && yard((p.x + q.x) / 2 + n[0] * 14, (p.y + q.y) / 2 + n[1] * 14);
      let list = [...(front ? style.front : L > 100 ? style.long : L > 9.6 ? [style.fill] : [])];
      while (list.length && len(list) > L) { const j = Math.max(list.lastIndexOf('strips'), list.lastIndexOf('bays')); list.splice(j < 0 ? list.length - 1 : j, 1); } while (list.length && L - len(list) > 9.6 && !front) list.splice(1, 0, style.fill);
      const strips = list.filter(flex).length, extra = L - len(list), pad = strips ? 0 : extra / 2; let u = pad; if (!list.length) f.wall(0, L, 0, H, 0, M.white); else if (pad) { f.wall(0, pad, 0, H, 0, M.white); f.wall(L - pad, L, 0, H, 0, M.white); }
      list.forEach(t => { const w = WIDTH[t] + (flex(t) ? extra / strips : 0); modules[t](f, u, w, nf, H, { p: [p.x, p.y], dir, n }, k); u += w; });
      f.box(0, L, H - .62, H - .44, 0, .13, M.white);
      f.box(-.08, L + .08, H, H + .14, -.42, .08, M.white); const e = [p.x - n[0] * .38, p.y - n[1] * .38], g = [q.x - n[0] * .38, q.y - n[1] * .38]; quad([g[0], g[1], H - 1.1], [e[0], e[1], H - 1.1], [e[0], e[1], H], [g[0], g[1], H], [-n[0], -n[1], 0], [[L, 0], [0, 0], [0, 1.1], [L, 1.1]], M.white, .85);
      if (front) for (const [a, c] of [[2, L * .30], [L * .42 + 2, L * .58 - 2], [L * .70, L - 2]]) if (c > a) { f.box(a, c, 0, .95, 9, 9.5, M.slate); f.box(a - .06, c + .06, .95, 1.03, 8.94, 9.56, M.slate); } });
    const o = P.length / 3; pts.forEach(p => { P.push(p.x, p.y, H - 1.1); N.push(0, 0, 1); U.push(p.x, p.y); A.push(M.roof, 1, 0); }); for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) I.push(o + t[0], o + t[1], o + t[2]);
    const d0 = pts[1].clone().sub(pts[0]).normalize(), rf = (x, y, w, dd, h, m) => { const dir = [d0.x, d0.y], pp = [mid.x + d0.x * x - d0.y * y, mid.y + d0.y * x + d0.x * y], ff = face(pp, dir, [dir[1], -dir[0]]); ff.box(0, w, H - 1.1, H - 1.1 + h, -dd, 0, m); ff.front(0, 0, 0, 0, 0, m); const nb = face([pp[0] + dir[0] * w - dir[1] * dd, pp[1] + dir[1] * w + dir[0] * dd], [-dir[0], -dir[1]], [-dir[1], dir[0]]); nb.front(0, w, H - 1.1, H - 1.1 + h, 0, m); };
    if (k) { const S = Math.min(1, box.getSize(new THREE.Vector2()).x / 60); rf(-6 * S, -2, 9 * S, 6, 4.2, M.white); for (let i = 0; i < 9 * S; i++) rf((-30 + i * 6.6) * S, 6 + rnd() * 3, 2.4, 1.8, 1.7, M.metal); } });
  // lamp posts
  for (const [x, y] of [[-70, -420], [-74, -370], [18, -392], [14, -340], [10, -290], [-60, -470]]) { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), f = face([x + c * .06 + s * .035, y + s * .06 - c * .035], [-s, c], [c, s]); f.front(0, .07, 0, 5.2, 0, M.frame); } const f = face([x - .9, y], [1, 0], [0, -1]); f.box(0, 1.8, 5.2, 5.28, -.2, .2, M.metal); }

  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I);
  Object.assign(uniforms, { uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uShOn: { value: 0 } });
  const LIGHT = `vec3 S = sunThrough(0., uSunL.z); float up = uSunL.z, dark = 1. - smoothstep(-.16, -.02, up); vec3 skyL = vec3(.10,.15,.23)*smoothstep(-.14, .4, up)*uAir; vec3 bounce = vec3(.34,.29,.22)*.42*S*max(up, 0.);`;
  const END = `vec3 T; vec3 rd = uEnu*v; aim(rd); vec3 L = airLight(rd, 0., d*.001, true, 4, T);`;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    vertexShader: `in vec3 aM; out vec3 vN, vW, vP; out vec2 vU; flat out vec3 vM; void main(){ vN = normal; vU = uv; vM = aM; vP = position; vW = position - cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
    fragmentShader: AIR_GLSL + `in vec3 vN, vW, vP; in vec2 vU; flat in vec3 vM; out vec4 outColor; uniform vec3 uSunL; uniform mat3 uEnu;\n` + NOISE + SHADOW + `
float line(float x, float w, float a){ return smoothstep(w + a, w, abs(fract(x + .5) - .5)); }
void main(){ int m = int(vM.x + .5); float d = length(vW); vec3 v = vW/d, n = vN; vec2 a = fwidth(vU); vec3 alb = vec3(.64,.615,.565); float rough = 1.;
  ${LIGHT}
  if (m == ${M.white}) { float st = n2(vec2(vU.x*1.7, vU.y*.10))*n2(vU*vec2(.5, .3)); alb *= .93 + .07*n2(vU*.6 + 3.) - .07*st*smoothstep(.4, .1, a.x); }                       // painted plaster with faint rain streaks
  else if (m == ${M.taupe}) { vec2 c = vU/vec2(2.4, .8); alb = vec3(.300,.240,.168)*(.95 + .05*h1(floor(c.y)*13.) + .07*(n2(vU*9.) - .5) + .10*(n2(vU*vec2(.5, 1.1)) - .5)); vec2 q = a/vec2(2.4, .8); alb *= 1. - .5*line(c.y, .022, q.y)*smoothstep(.6, .15, q.y); }
  else if (m == ${M.slate}) { float r = floor(vU.y/.2); vec2 c = vec2(vU.x/.55 + h1(r)*1., vU.y/.2), id = floor(c), q = a/vec2(.55, .2); float h = h1(id.x*3.7 + id.y*19.1); alb = mix(vec3(.21,.22,.20), vec3(.36,.35,.31), h); alb = mix(alb, vec3(.34,.25,.17), step(.82, h1(h*91.))*.6); alb *= .8 + .4*n2(vU*11.); alb *= 1. - .45*max(line(c.x, .012, q.x), line(c.y, .03, q.y))*smoothstep(.7, .2, q.y); }
  else if (m == ${M.roof}) alb = vec3(.42,.40,.36)*(.8 + .35*n2(vU*.3)); else if (m == ${M.frame}) alb = vec3(.045,.048,.055); else if (m == ${M.metal}) alb = vec3(.40,.41,.42);
  float ground = m == ${M.roof} ? 1. : mix(.74, 1., smoothstep(0., 3., vP.z)), nl = max(dot(n, uSunL), 0.); if (nl > 0.) nl *= mix(1., inSun(vP, n), smoothstep(.02, .10, nl));
  vec3 c = alb/PI*(S*nl + (skyL*(.55 + .45*n.z) + bounce*(1. - n.z)*.5)*vM.y*ground);
  if (m == ${M.glass}) { vec3 nn = normalize(n + (vec3(h1(vM.z), h1(vM.z + 2.), h1(vM.z + 5.)) - .5)*.035); vec3 r = reflect(v, nn); float fr = .30 + .7*pow(1. - abs(dot(nn, v)), 5.);   // tinted panes, each a hair out of line
    float az = atan(r.y, r.x)*9., tree = .05 + .09*n2(vec2(az, 1.)) + .04*n2(vec2(az*4., 3.)); vec3 skyR = mix(vec3(.13,.19,.27), vec3(.035,.085,.20), smoothstep(0., .8, r.z)), land = r.z < 0. ? vec3(.075,.068,.058)*(.6 + .4*n2(vec2(az*3., r.z*30.))) : mix(vec3(.030,.031,.026), vec3(.012,.015,.010), n2(vec2(az*5., r.z*60.)));
    vec3 refl = mix(land, skyR, smoothstep(tree - .012, tree + .012, r.z))*smoothstep(-.1, .3, up)*(.25 + .75*uAir); float room = .5 + .5*h1(floor(vM.z*.37)); c = refl*fr*vec3(.78,1.0,1.42) + vec3(.004,.005,.006)*S*room*max(up, 0.); c += S*pow(max(dot(r, uSunL), 0.), 900.)*3.*step(.01, dot(n, uSunL)); }
  c = c*uSunE + (m == ${M.glass} ? 0. : 1.)*alb*(.004 + dark*vec3(.13,.09,.05)*(m == ${M.roof} ? .1 : .3 + .7*exp(-vP.z*.2)));
  if (m == ${M.taupe}) c += dark*alb*vec3(1.6, 1.0, .28)*(exp(-vP.z*.42)*1.5 + .12);          // yellow uplights on the piers
  if (m == ${M.glass}) c += dark*vec3(1., .68, .38)*step(.55, h1(floor(vM.z/31.)*3.1 + floor(vP.z/3.9)*7.))*(.30 + .25*h1(vM.z));
  ${END} outColor = vec4(c*T + L, 1.); }` })); mesh.frustumCulled = false; mesh.renderOrder = 2;

  // Courtyard floor: pavers, lawns, a brick road and the concrete launch pad (our own layout)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(450, 440).translate(-30, -295, 0), new THREE.ShaderMaterial({ uniforms, glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
    vertexShader: `out vec3 vW, vP; void main(){ vP = position; vW = position - cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
    fragmentShader: AIR_GLSL + `in vec3 vW, vP; out vec4 outColor; uniform vec3 uSunL; uniform mat3 uEnu;\n` + NOISE + `
float seg(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d*clamp(dot(p - a, d)/dot(d, d), 0., 1.)); }
float box(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return max(q.x, q.y); }
void main(){ vec2 p = vP.xy; float d = length(vW); vec3 v = vW/d; vec2 a = fwidth(p); float w = max(a.x, a.y), eR = 68.5 - .0875*(p.y + 385.) - p.x, eL = p.x + 115. + .135*(p.y + 358.);
  float edge = smoothstep(225., 215., abs(p.x + 30.))*smoothstep(-503., -495., p.y)*smoothstep(-84., -92., p.y); if (edge <= 0.) discard;
  ${LIGHT}
  float macro = .88 + .22*n2(p*.09)*n2(p*.31 + 7.), fine = .93 + .14*n2(p*23.)*smoothstep(.05, .01, w);
  vec2 c = vec2(p.x/.22 + .5*mod(floor(p.y/.11), 2.) + .06*sin(p.y*57.), p.y/.11), id = floor(c), f = abs(fract(c) - .5); float j = smoothstep(.47 - w*1.2, .485, max(f.x - .01, f.y))*smoothstep(.12, .03, w);
  vec2 sc = vec2(p.x/.52 + .37*floor(p.y/.36), p.y/.36), si = floor(sc), sf = abs(fract(sc) - .5); float sh = h1(si.x*7. + si.y*3.1), sj = smoothstep(.46 - w*1.6, .49, max(sf.x, sf.y))*smoothstep(.16, .04, w);
  vec3 alb = mix(vec3(.235,.235,.215), vec3(.365,.340,.285), sh); alb = mix(alb, vec3(.36,.285,.195), step(.86, h1(sh*77.))*.6); alb = mix(vec3(.30,.285,.245), alb, smoothstep(.5, .12, w)); alb *= macro*fine*(1. - .3*sj)*(.86 + .25*n2(p*1.7)*n2(p*.6 + 4.));   // split slate, as on the campus paths
  vec2 A0 = vec2(${FLIGHT.viewer[0] + 5}., -520.), A1 = vec2(${FLIGHT.viewer[0]}., ${FLIGHT.viewer[1]}.), A2 = vec2(${FLIGHT.rocket.map(x => x.toFixed(1)).join(',')});
  float road = min(seg(p, A0, A1), seg(p, A1, A2)) - 8.; road = min(road, box(p, vec2(-20., -335.), vec2(200., 4.)));                        // red interlocking brick
  vec3 brick = mix(vec3(.175,.082,.064), vec3(.245,.128,.100), h1(id.x*3. + id.y*9.))*macro*fine*(1. - .26*j)*(.85 + .3*n2(p*.8)); alb = mix(alb, brick, smoothstep(w, -w, road)); alb = mix(alb, vec3(.42,.40,.36)*macro, smoothstep(w + .02, 0., abs(road - .12) - .12));
  float rp = length(p - vec2(${FLIGHT.rocket.map(x => x.toFixed(1)).join(',')})); float con = smoothstep(w, -w, rp - 24.); vec2 sl = abs(fract(p/6.) - .5); alb = mix(alb, vec3(.40,.385,.36)*macro*fine*(1. - .3*smoothstep(.495 - w*.2, .5, max(sl.x, sl.y)))*(1. - .55*exp(-rp*rp/90.)), con);
  float ring = smoothstep(w + .12, w, abs(rp - 23.)); alb = mix(alb, vec3(.62,.50,.12), ring*.8);
  float e = min(eR, eL), yy = p.y + (eR < eL ? .0 : -22.), row = abs(mod(yy + 385. + 41., 82.) - 41.); float lawn = max(max(10.5 - e, e - 25.), row - 27.); lawn = min(lawn, e - 2.); lawn = max(max(lawn, 30. - rp), -road);      // gardens where no building stands
  float kerb = smoothstep(w + .02, 0., abs(lawn - .1) - .1); alb = mix(alb, vec3(.5,.48,.44), kerb); float gr = smoothstep(w, -w, lawn);
  float blade = n2(p*vec2(31., 17.))*.6 + n2(p*vec2(67., 53.))*.4; vec3 grass = mix(vec3(.060,.080,.028), vec3(.150,.165,.070), mix(.5, blade, smoothstep(.08, .01, w)))*(.75 + .5*n2(p*.4)); alb = mix(alb, grass, gr);
  vec3 col = alb/PI*(S*max(up, 0.) + skyL); col = col*uSunE + alb*(.004 + dark*vec3(.13,.09,.05)*.5);
  ${END} outColor = vec4(col*T + L, edge); }` })); floor.frustumCulled = false; floor.renderOrder = 0;

  // Signs, redrawn from photos of the buildings: name, a simplified drawing of the emblem, and the billboard
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const emblem = (x, X, Y, s) => { x.save(); x.translate(X, Y); x.scale(s, s); const sw = (c, ...p) => { x.fillStyle = c; x.beginPath(); x.moveTo(p[0], p[1]); x.bezierCurveTo(...p.slice(2, 8)); x.bezierCurveTo(...p.slice(8, 14)); x.fill(); };
    sw('#c8343c', -26, -34, -44, -8, -8, 6, -14, 50, 2, 10, -30, -6, -26, -34); sw('#d8483c', -10, -26, -28, 0, 10, 8, -8, 52, 16, 14, -14, 0, -10, -26); sw('#c8343c', 34, -52, 40, -18, 6, -6, 2, 28, 26, 2, 48, -14, 34, -52); sw('#28409a', 20, -30, 24, -8, -2, 4, 0, 40, 16, 12, 34, 0, 20, -30); x.fillStyle = '#28409a'; x.beginPath(); x.arc(4, -40, 9, 0, 7); x.fill(); x.restore(); };
  const name = paint(1024, 320, x => { emblem(x, 190, 160, 2.6); x.fillStyle = '#2c3f94'; x.font = '700 250px Georgia, "Times New Roman", serif'; x.fillText('ACM', 640, 180, 640); });
  const admin = paint(1024, 160, x => { x.fillStyle = '#c4202f'; x.font = '800 118px Figtree, Arial, sans-serif'; x.fillText('ADMINISTRATION', 512, 84, 1000); });
  const poster = paint(640, 880, x => { const g = x.createLinearGradient(0, 0, 640, 880); g.addColorStop(0, '#dfe9ee'); g.addColorStop(.5, '#f7f9fa'); g.addColorStop(1, '#c5d5dd'); x.fillStyle = g; x.fillRect(0, 0, 640, 880); const tri = (c, ...p) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.fill(); };
    tri('#c9d9e2', 60, 0, 420, 190, 640, 60, 640, 0); tri('#b4c8d3', 330, 0, 470, 160, 640, 250, 640, 0); tri('#c3202e', 440, 0, 640, 190, 640, 60); tri('#e04a4f', 520, 0, 640, 60, 640, 0); tri('#c9d9e2', 0, 560, 250, 720, 180, 880, 0, 880); tri('#c3202e', 0, 880, 0, 660, 120, 780, 330, 810, 300, 880); tri('#e04a4f', 0, 660, 60, 640, 190, 790);
    emblem(x, 190, 380, 1.15); x.fillStyle = '#2c3f94'; x.font = '700 118px Georgia, "Times New Roman", serif'; x.fillText('ACM', 390, 385); x.font = '700 44px "Noto Naskh Arabic", "Noto Sans Arabic", Arial, sans-serif'; x.direction = 'rtl'; x.fillText('كلية الشرق الأوسط الأمريكية', 320, 490, 560); });
  const mats = { name, admin, poster }; for (const k in mats) mats[k] = new THREE.MeshStandardMaterial({ map: mats[k], emissiveMap: mats[k], emissive: 0, transparent: k !== 'poster', roughness: .55, depthWrite: false });
  const hang = (s, w, h, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(s.p[0] + s.dir[0] * s.u + s.n[0] * s.d, s.p[1] + s.dir[1] * s.u + s.n[1] * s.d, s.z); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...s.dir, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(...s.n, 0))); o.renderOrder = 3; return o; };
  const letters = [...signs.map(s => s.k === 6 ? hang(s, 13, 2, mats.admin) : hang(s, 11, 3.44, mats.name)), ...boards.map(s => hang(s, s.w, s.h, mats.poster))];
  const nightSigns = dark => { mats.name.emissive.setScalar(dark * 1.6); mats.admin.emissive.setScalar(dark * 1.2); mats.poster.emissive.setScalar(dark * .22); };
  return { mesh, floor, letters, geometry: g, nightSigns };
}

// Clipped hedges, shrubs and red winter flowers along the lawns.
export function makePlants(shadowMat, dress, inSight) {
  let k = 23; const r = () => (k = (k * 16807) % 2147483647) / 2147483647, bush = [], flower = [];
  const leafBall = (n, size, flat) => { const p = [], nn = [], cc = [], idx = []; for (let i = 0; i < n; i++) { const z = 1 - 1.75 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - Math.min(1, z * z)), R = (.62 + r() * .4) * (1 + .16 * Math.sin(a * 3 + z * 5)), tone = (.45 + r() * .75) * (.55 + .45 * Math.min(1, z + .9)) * (R > .8 ? 1.1 : .7), c = new THREE.Vector3(Math.cos(a) * q * R, Math.sin(a) * q * R, (z * R + .75) * flat), N = new THREE.Vector3(Math.cos(a) * q + (r() - .5) * 1.1, Math.sin(a) * q + (r() - .5) * 1.1, z + .35 + (r() - .5) * .8).normalize(), t = new THREE.Vector3(r() - .5, r() - .5, r() - .5).cross(N).normalize(), b = N.clone().cross(t).addScaledVector(N, (r() - .3) * .9).normalize(), s = size * (.7 + r() * .6), o = p.length / 3;
      for (const [u, v] of [[0, -1], [.5, 0], [0, 1], [-.5, 0]]) { p.push(c.x + (t.x * u + b.x * v) * s, c.y + (t.y * u + b.y * v) * s, c.z + (t.z * u + b.z * v) * s); nn.push(N.x, N.y, N.z); cc.push(tone * (.9 + r() * .2), tone, tone * .85); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setIndex(idx); return g; };
  const [rx, ry] = FLIGHT.rocket, clear = (x, y) => Math.hypot(x - rx, y - ry) > 34;
  for (const side of [1, -1]) for (let i = -1; i < 3; i++) { const yc = -385 + i * 82 + (side > 0 ? 0 : 22); for (let y = yc - 26; y <= yc + 26; y += .7) { if (y < -495) continue; const ex = side > 0 ? rightEdge(y) - 24.2 : leftEdge(y) + 24.2; if (clear(ex, y)) flower.push([ex + r() * .5, y + r() * .4, .17 + r() * .10]); }
    for (const e of [-29.5, 29.5]) for (let j = 0; j < 9; j++) { const y = yc + e + (r() - .5) * 2.5, x = (side > 0 ? rightEdge(y) - 10 - j * 1.75 : leftEdge(y) + 10 + j * 1.75); if (y > -495 && clear(x, y) && !inSight(x, y, 9)) bush.push([x, y, .8 + r() * .8]); } }
  const mk = (geo, list, mat, sh) => { const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), C = new THREE.Color(); return [new THREE.InstancedMesh(geo, mat, list.length), ...(sh ? [new THREE.InstancedMesh(geo, shadowMat, list.length)] : [])].map((m, n) => { list.forEach(([x, y, s], i) => { m.setMatrixAt(i, M4.compose(new THREE.Vector3(x, y, 0), q.setFromAxisAngle(Z, i * 1.7), new THREE.Vector3(s, s, s * (.85 + .3 * ((i * .37) % 1))))); if (!n) m.setColorAt(i, C.setScalar(.75 + .5 * ((i * .61) % 1))); }); m.frustumCulled = false; m.renderOrder = n ? 1 : 2; return m; }); };
  const green = new THREE.MeshStandardMaterial({ color: 0x56693a, vertexColors: true, roughness: .8, side: THREE.DoubleSide }), red = new THREE.MeshStandardMaterial({ color: 0xa8182a, vertexColors: true, roughness: .8, side: THREE.DoubleSide }); green.onBeforeCompile = red.onBeforeCompile = dress;
  return [...mk(leafBall(900, .15, 1), bush, green, true), ...mk(leafBall(60, .34, .8), flower, red, false)];
}
