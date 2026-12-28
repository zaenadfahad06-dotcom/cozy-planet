// Buildings around ACM: real outlines, estimated heights, drawn in metres (x east, y north, z up).
import * as THREE from 'three';
import { AIR_GLSL, air } from './atmosphere.js';
export function makeGround(list) {
  const P = [], N = [], U = [], I = [], S = [];
  const add = (v, n, u, s) => { P.push(...v); N.push(...n); U.push(...u); S.push(...s); return P.length / 3 - 1; };
  list.forEach((b, k) => {
    const h = b[0], pts = []; for (let i = 1; i < b.length; i += 2) pts.push(new THREE.Vector2(b[i], b[i + 1]));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse(); const s = [k, h]; let run = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], d = q.clone().sub(p), L = d.length(); if (L < .3) return; const n = [d.y / L, -d.x / L, 0];
      const a = add([p.x, p.y, 0], n, [run, 0], s); add([q.x, q.y, 0], n, [run + L, 0], s); add([q.x, q.y, h], n, [run + L, h], s); add([p.x, p.y, h], n, [run, h], s);
      I.push(a, a + 1, a + 2, a, a + 2, a + 3); run += L; });
    const o = P.length / 3; pts.forEach(p => add([p.x, p.y, h - .9], [0, 0, 1], [p.x, p.y], s));
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) I.push(o + t[0], o + t[1], o + t[2]);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2)); g.setIndex(I);
  const uniforms = { ...air, uSunL: { value: new THREE.Vector3() }, uEnu: { value: new THREE.Matrix3() } };
  const mat = new THREE.ShaderMaterial({ uniforms, glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    vertexShader: `in vec2 aS; out vec3 vN, vW; out vec2 vU; flat out vec2 vS; void main(){ vN = normal; vU = uv; vS = aS; vW = position - cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
    fragmentShader: AIR_GLSL + `in vec3 vN, vW; in vec2 vU; flat in vec2 vS; out vec4 outColor; uniform vec3 uSunL; uniform mat3 uEnu;
float h1(float x){ return fract(sin(x*12.9898)*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); float a = h1(i.x + i.y*57.), b = h1(i.x + 1. + i.y*57.), c = h1(i.x + i.y*57. + 57.), d = h1(i.x + i.y*57. + 58.); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
void main(){ float id = vS.x, H = vS.y, d = length(vW); vec3 v = vW/d, n = vN; bool roof = n.z > .5; bool campus = id < 9.5;
  vec3 plaster = mix(vec3(.50,.43,.33), vec3(.62,.58,.51), h1(id + 3.)); if (campus) plaster = vec3(.55,.45,.32);
  float px = d*.0012; vec3 alb = plaster*vec3(.88,.82,.74)*(.92 + .16*n2(vU*.35 + id)*n2(vU*2.1)); float spec = 0.;
  if (roof) alb = vec3(.52,.49,.44)*(.75 + .4*n2(vU*.25)); else {
    vec2 a = fwidth(vU)*.8;
    if (campus) {                              // sandstone college block: arcade below, tall paired windows above, cornice
      float bay = 5.2, u = fract(vU.x/bay)*bay - bay*.5, au = abs(u); float gf = 4.8, up1 = (vU.y - gf)/((H - gf - 1.4)/max(1., floor((H - gf - 1.4)/3.9))), fy = fract(up1)*3.9;
      float arch = smoothstep(a.x, -a.x, au - 1.65)*smoothstep(a.y, -a.y, vU.y - 2.7 - sqrt(max(0., 2.72 - u*u))*.95)*step(.3, vU.y);
      float w = abs(au - .85); float tall = smoothstep(a.x, -a.x, w - .52)*smoothstep(a.y, -a.y, abs(fy - 1.95) - 1.18)*step(gf + .2, vU.y)*step(vU.y, H - 1.5);
      float frame = smoothstep(a.x, -a.x, w - .68)*smoothstep(a.y, -a.y, abs(fy - 1.95) - 1.36)*step(gf + .2, vU.y)*step(vU.y, H - 1.5);
      alb *= 1. + .12*frame*(1. - tall); alb *= 1. - .10*smoothstep(.35 + a.x, .35 - a.x, bay*.5 - au);
      alb *= 1. - .28*smoothstep(.16 + a.y, 0., abs(vU.y - gf - .1)) - .25*smoothstep(.12 + a.y, 0., abs(vU.y - H + 1.35));
      vec2 st = vec2(vU.x/1.1 + .5*mod(floor(vU.y/.45), 2.), vU.y/.45); alb *= 1. + (h1(floor(st.x)*3.1 + floor(st.y)*17.7) - .5)*.09*smoothstep(.5, .1, a.y);
      float shade = smoothstep(.0, .5, vU.y - 2.1 - sqrt(max(0., 2.72 - u*u))*.95 + .45);
      alb = mix(alb, vec3(.09,.075,.055)*(1.2 - .8*shade), arch); alb = mix(alb, vec3(.03,.036,.042)*(1.5 - smoothstep(.6, 1.2, fy - 1.95)), tall); spec = tall;
    } else {
      float fl = 3.4, bay = 3.1 + h1(id)*1.6; vec2 c = vec2(vU.x/bay, (vU.y - .5)/fl), f = fract(c), q = a/vec2(bay, fl);
      float ww = .17 + .09*h1(id + 9.), win = smoothstep(ww + q.x, ww - q.x, abs(f.x - .5))*smoothstep(.22 + q.y, .22 - q.y, abs(f.y - .52))*step(.5, vU.y)*step(vU.y, H - 1.6)*step(.3, h1(floor(c.x)*7.1 + floor(c.y)*3.7 + id));
      alb = mix(alb, vec3(.035,.045,.055), win); spec = win; alb *= 1. - .2*smoothstep(.1 + a.y, 0., abs(vU.y - H + .9));
    }
    alb *= mix(.62, 1., smoothstep(0., 2.5, vU.y));                                               // dust and shade near the ground
  }
  float up = uSunL.z; vec3 S = sunThrough(0., up); vec3 sky = vec3(.10,.15,.23)*smoothstep(-.14, .4, up)*uAir*(.55 + .45*n.z);
  vec3 bounce = vec3(.34,.29,.22)*.35*S*max(up, 0.)*(1. - n.z)*.5;
  float nl = max(dot(n, uSunL), 0.); vec3 c = alb/PI*(S*nl + sky + bounce);
  vec3 r = reflect(v, n); c += spec*(.04 + .6*pow(1. - abs(dot(n, v)), 5.))*mix(vec3(.05,.045,.035), vec3(.045,.075,.13), smoothstep(-.1, .2, r.z))*smoothstep(-.1, .3, up)*(.3 + .7*uAir);
  float dark = 1. - smoothstep(-.16, -.02, up); c = c*uSunE + alb*(.004 + dark*vec3(.13,.09,.05)*(roof ? .15 : .35 + .65*exp(-vU.y*.22)));
  if (spec > 0.) { vec2 w = floor(vU/vec2(campus ? 2.6 : 3.1, campus ? 3.9 : 3.4)); float on = step(campus ? .62 : .70, h1(w.x*5.3 + w.y*11.9 + id)); c += spec*on*dark*vec3(1., .66, .34)*(.25 + .35*h1(w.x + id)); } vec3 T; vec3 rd = uEnu*v; aim(rd); vec3 L = airLight(rd, 0., d*.001, true, 4, T); outColor = vec4(c*T + L, 1.); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 2;
  const shadowU = { uSunL: uniforms.uSunL, uK: { value: .7 }, uShade: { value: 1 }, uBase: { value: new THREE.Vector3() } };
  const shadowMat = new THREE.ShaderMaterial({ uniforms: shadowU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp,
    vertexShader: `uniform vec3 uSunL; void main(){ vec4 p = modelMatrix*vec4(position, 1.); p.xy -= uSunL.xy/max(uSunL.z, .06)*max(p.z, 0.); p.z = .04; gl_Position = projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float uK; void main(){ gl_FragColor = vec4(0., 0., 0., uK); }` });
  const shadow = new THREE.Mesh(g, shadowMat); shadow.frustumCulled = false; shadow.renderOrder = 1;
  const scene = new THREE.Scene(), trees = palms(shadowMat); scene.add(shadow, mesh, ...trees);
  return { scene, uniforms, shadowMat, setVisible(v) { mesh.visible = shadow.visible = v; for (const t of trees) t.visible = v; } };
}

// Date palms in the courtyard (placed by eye, for scale and shade).
function palms(shadowMat) {
  let k = 11; const r = () => (k = (k * 16807) % 2147483647) / 2147483647, at = [];
  for (let i = 0; i < 9; i++) for (const x of [-92, 40]) at.push([x + r() * 5 - i * -2.2 - 14, -452 + i * 21 + r() * 5]);
  for (let i = 0; i < 9; i++) at.push([-78 + i * 18 + r() * 5, -64 - r() * 10]);
  at.push([-47, -428], [-6, -421], [-66, -441], [12, -436]);
  const pos = [], nor = [], uv = [], idx = [], tp = [], ti = [];
  at.forEach(([x, y]) => { const h = 6.5 + r() * 4, lx = (r() - .5) * .8, ly = (r() - .5) * .8, n0 = tp.length / 3;
    for (let j = 0; j <= 10; j++) for (let i = 0; i <= 9; i++) { const t = j / 10, a = i / 9 * 6.283, R = (.24 - .06 * t) * (1 + .13 * (j % 2)); tp.push(x + lx * t * t + Math.cos(a) * R, y + ly * t * t + Math.sin(a) * R, h * t); if (i < 9 && j < 10) { const q = n0 + j * 10 + i; ti.push(q, q + 1, q + 11, q, q + 11, q + 10); } }
    const N = 46; for (let f = 0; f < N; f++) { const az = f * 2.39996 + r() * .3, el = 1.35 - 1.75 * (f / N) + r() * .15, len = 3.1 + r() * .9, c = Math.cos(az), s = Math.sin(az); let d = 0, z = 0;
      const o = pos.length / 3, S = 7; for (let j = 0; j <= S; j++) { const t = j / S, e = el - t * t * 1.5; if (j) { d += Math.cos(e) * len / S; z += Math.sin(e) * len / S; } const w = .48 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .86 + .12)), .6), X = x + lx + c * d, Y = y + ly + s * d;
        for (const g of [-1, 0, 1]) { pos.push(X - s * w * g, Y + c * w * g, h + z - Math.abs(g) * w * .55); nor.push(c * -Math.sin(e) * .4 - s * g * .5, s * -Math.sin(e) * .4 + c * g * .5, .8); uv.push(g, t); }
        if (j < S) for (const g of [0, 1]) { const q = o + j * 3 + g; idx.push(q, q + 1, q + 4, q, q + 4, q + 3); } } } });
  const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); leaf.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaf.setIndex(idx);
  const lm = new THREE.MeshStandardMaterial({ color: 0x59683a, roughness: .7, side: THREE.DoubleSide });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: 1, side: THREE.DoubleSide }), shade = s => { s.uniforms.uShade = shadowMat.uniforms.uShade; s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform float uShade;\n#include <common>').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= uShade; reflectedLight.directSpecular *= uShade;'); }; // low sun is blocked by the buildings
  wood.onBeforeCompile = shade;
  lm.onBeforeCompile = s => { shade(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;').replace('#include <color_fragment>', `float lf = fract((vLeaf.y - abs(vLeaf.x)*.10)*34.); float lw = fwidth(vLeaf.y*34.); if (lw < .8 && abs(vLeaf.x) > .06 && lf > .60) discard; diffuseColor.rgb *= .7 + .6*vLeaf.y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36,.30,.17), step(abs(vLeaf.x), .05));`); };
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setIndex(ti); tg.computeVertexNormals();
  const m = [new THREE.Mesh(leaf, lm), new THREE.Mesh(tg, wood), new THREE.Mesh(leaf, shadowMat), new THREE.Mesh(tg, shadowMat)];
  m.forEach((x, i) => { x.frustumCulled = false; x.renderOrder = i > 1 ? 1 : 2; }); return m;
}
