// The rocket, its launch stand, flame and smoke. Metres, z up. An original design, not a model of a real vehicle.
import * as THREE from 'three';
import { FLIGHT, LIGHTING } from './config.js';
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; }
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

function bodyMaterial() {
  const W = 1024, H = 2048, Y = m => H - m / 62 * H;                      // m = metres above the engines
  const colour = canvas(W, H, x => {
    x.fillStyle = '#c3c1ba'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 26000; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '90,82,70' : '255,255,255'},${rnd() * .05})`; x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 2 + rnd() * 26); }
    for (let m = 1.9; m < 47; m += 1.85) { x.fillStyle = 'rgba(70,68,64,.30)'; x.fillRect(0, Y(m), W, 1.6); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, Y(m) + 2, W, 1.2); }
    x.fillStyle = '#1c1d1f'; x.fillRect(0, Y(36.6), W, Y(30.8) - Y(36.6));      // carbon-fibre interstage
    for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * .035})`; x.fillRect(rnd() * W, Y(36.6) + rnd() * (Y(30.8) - Y(36.6)), 8, 1); }
    const s = x.createLinearGradient(0, Y(15), 0, Y(0)); s.addColorStop(0, 'rgba(40,34,28,0)'); s.addColorStop(1, 'rgba(30,26,22,.55)'); x.fillStyle = s; x.fillRect(0, Y(15), W, H);
    for (let i = 0; i < 260; i++) { const px = rnd() * W, l = 60 + rnd() * 330; const g = x.createLinearGradient(0, H - l, 0, H); g.addColorStop(0, 'rgba(35,30,26,0)'); g.addColorStop(1, `rgba(35,30,26,${.1 + rnd() * .16})`); x.fillStyle = g; x.fillRect(px, H - l, 2 + rnd() * 9, l); }
    for (let i = 0; i < 160; i++) { const y0 = Y(29 - rnd() * 14), l = 30 + rnd() * 160; const g = x.createLinearGradient(0, y0, 0, y0 + l); g.addColorStop(0, 'rgba(110,100,86,.14)'); g.addColorStop(1, 'rgba(110,100,86,0)'); x.fillStyle = g; x.fillRect(rnd() * W, y0, 1 + rnd() * 5, l); }
  });
  const rough = canvas(256, 1024, x => { x.fillStyle = 'rgb(0,96,0)'; x.fillRect(0, 0, 256, 1024); for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(0,${80 + rnd() * 90 | 0},0,.25)`; x.fillRect(rnd() * 256, rnd() * 1024, 1 + rnd() * 6, 2 + rnd() * 30); } });
  const bump = canvas(1024, 2048, x => { x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); for (let m = 1.9; m < 47; m += 1.85) { x.fillStyle = '#5a5a5a'; x.fillRect(0, Y(m) - 1, W, 3); } x.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 8; i++) x.fillRect(i * W / 8, Y(47), 2, Y(37) - Y(47)); });
  return new THREE.MeshStandardMaterial({ map: tex(colour, true), roughnessMap: tex(rough), bumpMap: tex(bump), bumpScale: 1.2, roughness: 1, metalness: .05, transparent: true });
}
export function makeRocket(scene) {
  const group = new THREE.Group(), r = 1.85, prof = [[1.75, 0], [r, .5], [r, 44], [r + .02, 44.6], [2.6, 47], [2.62, 47.4], [2.62, 53.5]];
  for (let i = 1; i <= 40; i++) { const t = Math.sin(i / 40 * Math.PI / 2); prof.push([2.62 * Math.pow(Math.max(0, 1 - t * t), .62), 53.5 + 8.2 * t]); }
  const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 96); const u = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < u.count; i++) u.setY(i, p.getY(i) / 62); g.rotateX(Math.PI / 2);
  const paint = bodyMaterial(), dark = new THREE.MeshStandardMaterial({ color: 0x232426, roughness: .55, metalness: .6, transparent: true }), steel = new THREE.MeshStandardMaterial({ color: 0x8d8983, roughness: .38, metalness: .9, transparent: true });
  const add = (geo, mat, parent = group) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };
  add(g, paint);
  const box = (w, d, h, x, y, z, a, mat) => { const m = add(new THREE.BoxGeometry(w, d, h), mat); m.position.set(x, y, z); m.rotation.z = a; return m; };
  box(.34, .28, 40, 0, -r - .08, 22, 0, paint.clone()).material.map = null; box(.22, .2, 30, r + .06, 0, 16, 0, dark);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    const gf = new THREE.Group(); gf.position.set(c * (r + .75), s * (r + .75), 35.6); gf.rotation.z = a; group.add(gf);
    for (let k = -2; k <= 2; k++) { const m = add(new THREE.BoxGeometry(1.3, .05, .22), steel, gf); m.position.y = k * .28; const q = add(new THREE.BoxGeometry(.05, 1.17, .22), steel, gf); q.position.x = k * .3; }
    const leg = add(new THREE.CylinderGeometry(.32, .75, 9.5, 14, 1, false, 0, Math.PI), dark); leg.rotation.set(Math.PI / 2, 0, 0); const lg = new THREE.Group(); lg.add(leg); leg.rotation.y = Math.PI; lg.position.set(c * (r - .1), s * (r - .1), 5.6); lg.rotation.z = a - Math.PI / 2; group.add(lg); }
  const bell = new THREE.LatheGeometry([[.17, 0], [.2, -.2], [.34, -.55], [.46, -1], [.53, -1.5]].map(v => new THREE.Vector2(...v)), 28); bell.rotateX(Math.PI / 2); const bm = steel.clone(); bm.side = THREE.DoubleSide; bm.color.set(0x5a5049);
  for (let i = 0; i < 9; i++) { const a = i * Math.PI / 4, m = add(bell, bm); if (i < 8) m.position.set(Math.cos(a) * 1.22, Math.sin(a) * 1.22, .1); }
  const base = add(new THREE.CircleGeometry(1.75, 40), dark); base.material = dark.clone(); base.material.side = THREE.DoubleSide; base.position.z = .02;
  scene.add(group);
  // launch stand
  const stand = new THREE.Group(), con = new THREE.MeshStandardMaterial({ color: 0x8c877d, roughness: .95 }), iron = new THREE.MeshStandardMaterial({ color: 0x4c4a47, roughness: .7, metalness: .5 });
  const pc = (geo, mat, x, y, z) => { const m = add(geo, mat, stand); m.position.set(x, y, z); return m; };
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; pc(new THREE.BoxGeometry(1.3, 1.3, 4), con, Math.cos(a) * 4, Math.sin(a) * 4, 2); const b = pc(new THREE.BoxGeometry(3.4, .5, .5), iron, Math.cos(a) * 2.8, Math.sin(a) * 2.8, 4.1); b.rotation.z = a; }
  const ring = pc(new THREE.TorusGeometry(2.7, .3, 10, 48), iron, 0, 0, 4.1); ring.scale.z = 1.4;
  const tower = new THREE.Group(); tower.position.set(9, 3, 0); stand.add(tower); const TH = 58;                // lattice service tower
  const bar = (a, b, w = .16) => { const d = new THREE.Vector3().subVectors(b, a), m = add(new THREE.BoxGeometry(w, w, d.length()), iron, tower); m.position.copy(a).addScaledVector(d, .5); m.lookAt(tower.localToWorld(b.clone())); return m; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), cs = [[-2, -2], [2, -2], [2, 2], [-2, 2]]; const segs = [];
  for (let i = 0; i < 4; i++) { const [x, y] = cs[i], [X, Y] = cs[(i + 1) % 4]; segs.push([V(x, y, 0), V(x, y, TH), .34]); for (let z = 0; z < TH; z += 5.8) { segs.push([V(x, y, z + 5.8), V(X, Y, z + 5.8), .2]); segs.push(i % 2 ? [V(x, y, z), V(X, Y, z + 5.8), .14] : [V(X, Y, z), V(x, y, z + 5.8), .14]); } }
  const lat = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), iron, segs.length), q = new THREE.Quaternion(), M = new THREE.Matrix4();
  segs.forEach(([a, b, w], i) => { const d = b.clone().sub(a), L = d.length(); q.setFromUnitVectors(V(0, 0, 1), d.normalize()); M.compose(a.clone().lerp(b, .5), q, V(w, w, L)); lat.setMatrixAt(i, M); }); lat.frustumCulled = false; tower.add(lat);
  for (const z of [30, 48]) { const m = pc(new THREE.BoxGeometry(5, .9, .9), iron, 4.6, 1.5, z); m.rotation.z = .3; }
  stand.position.set(...FLIGHT.rocket, 0); scene.add(stand);
  // light
  const sun = new THREE.DirectionalLight(0xffffff, LIGHTING.sun), hemi = new THREE.HemisphereLight(0x9dbbe8, 0x8f7f66, 2.4); scene.add(sun, sun.target, hemi);
  const glow = new THREE.PointLight(0xff9a45, 0, 260, 1.6); scene.add(glow);
  // flame
  const fu = { uT: { value: 0 }, uP: { value: 0 }, uThin: { value: 0 } };
  const flameMat = new THREE.ShaderMaterial({ uniforms: fu, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying float vZ; varying vec2 vU; varying vec3 vN, vV; uniform float uThin, uP, uT; void main(){ vU = uv; float k = 1. - uv.y; float w = mix(mix(1.35, 2.5, sqrt(k))*(1. - k*k*.75), 1.3 + 34.*pow(k, .75), uThin); vec3 p = vec3(position.xy*w*(1. + .04*sin(uT*41. + k*20.)), -k*mix(30., 120., uThin)*uP);
      vN = normalize(normalMatrix*vec3(position.xy, 0.)); vZ = (modelMatrix*vec4(p, 1.)).z; vec4 v = modelViewMatrix*vec4(p, 1.); vV = -normalize(v.xyz); gl_Position = projectionMatrix*v; }`,
    fragmentShader: `varying float vZ; varying vec2 vU; varying vec3 vN, vV; uniform float uT, uP, uThin; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + 1.), f.x), f.y); }
      void main(){ if (vZ < 0.) discard; float k = 1. - vU.y, e = pow(abs(dot(normalize(vN), vV)), mix(1.3, 2.4, uThin)); float t = .6 + .4*n(vec2(abs(vU.x - .5)*44., k*9. - uT*26.)); float d = .8 + .2*cos(k*62.)*exp(-k*5.);
      vec3 c = mix(vec3(9., 6.2, 3.4), vec3(3.6, 1.15, .28), smoothstep(0., .55, k)); c = mix(c, vec3(1.5, 1.1, 1.25), uThin*smoothstep(.0, .2, k)); float a = e*t*d*pow(1. - k, mix(1.3, 2.6, uThin))*uP; gl_FragColor = vec4(c*a*mix(1., .55, uThin), 1.); }` });
  const fg = new THREE.CylinderGeometry(1, 1, 1, 48, 40, true); fg.rotateX(Math.PI / 2); const flame = new THREE.Mesh(fg, flameMat); flame.frustumCulled = false; flame.renderOrder = 6; flame.position.z = -1.2; group.add(flame);
  // smoke and dust
  const MAX = 520, sp = new Float32Array(MAX * 3), sd = new Float32Array(MAX * 4), parts = []; const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aD', new THREE.BufferAttribute(sd, 4));
  const puff = canvas(128, 128, x => { for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, d = rnd() * 34, R = 12 + rnd() * 20, X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } });
  const su = { map: { value: tex(puff) }, uPx: { value: 800 }, uL: { value: new THREE.Color() }, uFire: { value: new THREE.Vector3() }, uSunV: { value: new THREE.Vector2() } };
  const smoke = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aD; varying vec4 vD; varying float vF; uniform float uPx; uniform vec3 uFire; void main(){ vD = aD; vec4 v = modelViewMatrix*vec4(position, 1.); vF = exp(-length(position - uFire)/16.); gl_Position = projectionMatrix*v; gl_PointSize = min(900., aD.x*uPx/max(1., -v.z)); if (aD.y <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec4 vD; varying float vF; uniform sampler2D map; uniform vec3 uL; uniform vec2 uSunV; void main(){ vec2 p = gl_PointCoord - .5; float c = cos(vD.z), s = sin(vD.z); vec2 q = vec2(c*p.x - s*p.y, s*p.x + c*p.y); if (max(abs(q.x), abs(q.y)) > .5) discard; float a = texture2D(map, q + .5).a*vD.y; float l = .72 + .7*dot(vec2(p.x, -p.y), uSunV); vec3 col = mix(vec3(.86,.84,.80), vec3(.74,.62,.46), vD.w)*uL*l + vec3(5., 2.1, .7)*vF; gl_FragColor = vec4(col, a); }` }));
  smoke.frustumCulled = false; smoke.renderOrder = 5; scene.add(smoke);
  let emit = 0, time = 0; const fades = [paint, dark, steel, bm, base.material, ...group.children.map(m => m.material).filter(Boolean)];
  return {
    group, stand,
    reset() { parts.length = 0; emit = 0; sd.fill(0); sg.attributes.aD.needsUpdate = true; },
    setLight(dir, strength, colour, sky) { sun.position.copy(dir).multiplyScalar(100).add(group.position); sun.target.position.copy(group.position); sun.target.updateMatrixWorld(); sun.intensity = LIGHTING.sun * strength; sun.color.copy(colour); hemi.intensity = 1.1 * sky + .03; hemi.position.set(0, 0, 1); su.uL.value.copy(colour).multiplyScalar(strength * .95).addScalar(.22 * sky + .012); },
    update(dt, s, alt, pxPerRad, view) {
      time += dt; group.position.set(FLIGHT.rocket[0], FLIGHT.rocket[1], 4.3 + alt); const km = alt / 1000;
      const op = 1 - THREE.MathUtils.smoothstep(km, ...FLIGHT.fade), power = THREE.MathUtils.smoothstep(s, 1, FLIGHT.liftOff) * op;
      group.visible = op > .001; for (const m of fades) { m.opacity = op; m.depthWrite = op > .5; }
      stand.visible = smoke.visible = alt < 30000; flame.visible = power > .01; fu.uT.value = time; fu.uP.value = power; fu.uThin.value = THREE.MathUtils.smoothstep(km, 12, 70);
      glow.position.copy(group.position); glow.position.z -= 9; glow.intensity = alt < 1200 ? power * 9000 * (.9 + .1 * Math.sin(time * 47)) : 0; su.uFire.value.copy(group.position); su.uFire.value.z -= 12; if (power < .01) su.uFire.value.z = -1e4; su.uPx.value = pxPerRad;
      if (view) su.uSunV.value.set(view.x, view.y);
      if (power > .05 && alt < 2600) { emit += dt * (alt < 200 ? 95 : 60); while (emit > 1) { emit--; if (parts.length >= MAX) parts.shift(); const a = rnd() * 6.283, low = alt < 130, v = low ? 14 + rnd() * 24 : 2 + rnd() * 3; const z = Math.max(1.5, group.position.z - 24 - rnd() * 12);
        parts.push({ x: group.position.x + Math.cos(a) * 3, y: group.position.y + Math.sin(a) * 3, z: low ? 1.5 + rnd() * 3 : z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: low ? 1 + rnd() * 3.5 : -5, r: low ? 7 : 6, g: low ? 4.2 + rnd() * 3 : 3.2, age: 0, life: 15 + rnd() * 9, rot: rnd() * 6.28, dust: low ? .25 + rnd() * .6 : 0 }); } } else emit = 0;
      if (dt > 0 && (parts.length || sd[1] > 0)) { const drag = Math.exp(-dt * .75);
        for (let i = 0; i < MAX; i++) { const p = parts[i]; if (!p) { sd[i * 4 + 1] = 0; continue; } p.age += dt; p.vx *= drag; p.vy *= drag; p.vz = p.vz * drag + dt * .9; p.x += (p.vx + 1.4) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += dt * .06; const k = p.age / p.life;
          sp[i * 3] = p.x; sp[i * 3 + 1] = p.y; sp[i * 3 + 2] = p.z; sd[i * 4] = p.r + p.g * p.age; sd[i * 4 + 1] = Math.max(0, Math.min(1, p.age * 3) * (1 - k) * .62); sd[i * 4 + 2] = p.rot; sd[i * 4 + 3] = p.dust; }
        for (let i = parts.length; i--;) if (parts[i].age > parts[i].life) parts.splice(i, 1); sg.attributes.position.needsUpdate = sg.attributes.aD.needsUpdate = true; }
    } };
}
