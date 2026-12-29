// Real stars (HYG catalogue), planets as points, and the Milky Way band (NASA Deep Star Maps).
import * as THREE from 'three';
import { LIGHTING } from './config.js';
const FRAG = `varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2. - 1.; float r = dot(p, p); if (r > 1.) discard; gl_FragColor = vec4(vC*(exp(-r*9.) + .05*exp(-r*3.))*(1. - r), 1.); }`;
export function makeStars(buffer, milky) {
  const f = new Float32Array(buffer), n = f.length / 8, P = 0, pos = new Float32Array((n + P) * 3), col = new Float32Array((n + P) * 3), mag = new Float32Array(n + P);
  for (let i = 0; i < n; i++) { pos.set(f.subarray(i * 8, i * 8 + 3), i * 3); mag[i] = f[i * 8 + 3]; col.set(f.subarray(i * 8 + 4, i * 8 + 7), i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  const uniforms = { uPx: { value: 1 }, uGain: { value: LIGHTING.stars } }, own = { uPx: uniforms.uPx, uGain: { value: LIGHTING.stars } };
  const m = new THREE.ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aMag; varying vec3 vC; uniform float uPx, uGain;
      void main(){ gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position.z = 0.; float F = pow(10., -.4*(aMag - 2.));
        float s = 2.0 + 1.5*pow(F, .32); gl_PointSize = s*2.*uPx; vC = mix(vec3(1.), aCol, .75)*uGain*min(6., 1.15*pow(F, .52)); }`,
    fragmentShader: FRAG });
  const points = new THREE.Points(g, m); points.frustumCulled = false; points.renderOrder = 1;
  const band = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: { map: { value: milky }, k: { value: LIGHTING.milkyWay } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position.z = 0.; }`,
    fragmentShader: `varying vec3 vD; uniform sampler2D map; uniform float k; void main(){ vec3 d = normalize(vD);
      vec2 uv = vec2(.5 - atan(d.y, d.x)/6.2831853, asin(d.z)/3.14159265 + .5), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
      vec3 c = textureGrad(map, uv, dx, dy).rgb; c = pow(max(c - .13, 0.), vec3(1.75)); c = mix(vec3(dot(c, vec3(.3,.55,.15))), c, .5); gl_FragColor = vec4(c*k, 1.); }` }));
  band.frustumCulled = false;
  // moving points: planets, the Moon, Earth and nearby stars while they are too far away to show a disc
  const M = 16, dp = new Float32Array(M * 3), dc = new Float32Array(M * 3), dm = new Float32Array(M), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aCol', new THREE.BufferAttribute(dc, 3)); dg.setAttribute('aMag', new THREE.BufferAttribute(dm, 1));
  const mm = m.clone(); mm.uniforms = own; mm.vertexShader = m.vertexShader.replace('float s = 2.0 + 1.5*pow(F, .32);', 'float s = min(9., 2.0 + 1.5*pow(F, .32));'); const moving = new THREE.Points(dg, mm); moving.frustumCulled = false; moving.renderOrder = 2;
  const scene = new THREE.Scene(); scene.add(band, points, moving); let deep = null, kd = 0;
  return { scene, uniforms,
    /** list of { dir, mag, col } */ setMoving(list) { dm.fill(40); list.forEach((p, i) => { dp.set([p.dir.x, p.dir.y, p.dir.z], i * 3); dm[i] = p.mag; dc.set(p.col, i * 3); }); for (const k of ['position', 'aMag', 'aCol']) dg.attributes[k].needsUpdate = true; },
    /** 104,740 stars at their measured distances. skip: [x, y, z] in parsecs of the ones drawn separately. */
    addDeep(buf, skip) { const dv = new DataView(buf), N = buf.byteLength / 16, p = new Float32Array(N * 3), a = new Float32Array(N), c = new Float32Array(N); for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) p[i * 3 + k] = dv.getFloat32(i * 16 + k * 4, true); a[i] = dv.getInt16(i * 16 + 12, true) / 1000; c[i] = dv.getInt16(i * 16 + 14, true) / 1000; for (const s of skip) if (Math.hypot(p[i * 3] - s.x, p[i * 3 + 1] - s.y, p[i * 3 + 2] - s.z) < 3e-5 * Math.hypot(s.x, s.y, s.z)) a[i] = 90; }
      const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.BufferAttribute(p, 3)); g3.setAttribute('aAbs', new THREE.BufferAttribute(a, 1)); g3.setAttribute('aCi', new THREE.BufferAttribute(c, 1));
      const u = { uPx: uniforms.uPx, uGain: { value: 0 }, uEye: { value: new THREE.Vector3() } }; deep = new THREE.Points(g3, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute float aAbs, aCi; varying vec3 vC; uniform float uPx, uGain; uniform vec3 uEye;
          void main(){ vec3 p = position - uEye; float d = length(p), mag = aAbs + 5.*log2(max(d, 1e-6)/10.)/3.32192809; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(p/d), 1.); gl_Position.z = 0.; if (mag > 7.4) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
            float F = pow(10., -.4*(mag - 2.)), s = min(9., 2. + 1.5*pow(F, .32)), T = 4600.*(1./(.92*aCi + 1.7) + 1./(.92*aCi + .62)); gl_PointSize = s*2.*uPx;
            float t = clamp(T, 2400., 20000.)/6500.; vec3 c = t < 1. ? vec3(1., pow(t, .75), pow(t, 1.9)) : vec3(pow(t, -.55), pow(t, -.28), 1.); vC = mix(vec3(1.), c, .75)*uGain*min(6., 1.15*pow(F, .52))*smoothstep(7.4, 6.4, mag); }`, fragmentShader: FRAG })); deep.frustumCulled = false; deep.renderOrder = 1; deep.visible = false; scene.add(deep); },
    /** eye in parsecs; k: 0 = sky seen from Earth, 1 = stars at true distances; inside: 1 in the Milky Way, 0 far outside */
    travel(eye, k, inside) { if (!deep) k = 0; const G = LIGHTING.stars * inside; uniforms.uGain.value = G * (1 - k); points.visible = k < 1 && inside > 0; if (deep) { deep.material.uniforms.uGain.value = G * k; deep.material.uniforms.uEye.value.copy(eye); deep.visible = k > 0 && inside > 0; } band.material.uniforms.k.value = LIGHTING.milkyWay * inside; band.visible = inside > .001; },
    get ready() { return !!deep; } };
}
