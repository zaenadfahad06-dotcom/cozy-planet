// Real stars (HYG catalogue), planets as points, and the Milky Way band (NASA Deep Star Maps).
import * as THREE from 'three';
import { LIGHTING } from './config.js';
export function makeStars(buffer, milky) {
  const f = new Float32Array(buffer), n = f.length / 8, P = 7, pos = new Float32Array((n + P) * 3), col = new Float32Array((n + P) * 3), mag = new Float32Array(n + P);
  for (let i = 0; i < n; i++) { pos.set(f.subarray(i * 8, i * 8 + 3), i * 3); mag[i] = f[i * 8 + 3]; col.set(f.subarray(i * 8 + 4, i * 8 + 7), i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  const uniforms = { uPx: { value: 1 }, uGain: { value: LIGHTING.stars } };
  const m = new THREE.ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aMag; varying vec3 vC; uniform float uPx, uGain;
      void main(){ gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position.z = 0.; float F = pow(10., -.4*(aMag - 2.));
        float s = 2.0 + 1.5*pow(F, .32); gl_PointSize = s*2.*uPx; vC = mix(vec3(1.), aCol, .75)*uGain*min(6., 1.15*pow(F, .52)); }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2. - 1.; float r = dot(p, p); if (r > 1.) discard; gl_FragColor = vec4(vC*(exp(-r*9.) + .05*exp(-r*3.))*(1. - r), 1.); }` });
  const points = new THREE.Points(g, m); points.frustumCulled = false; points.renderOrder = 1;
  const band = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: { map: { value: milky }, k: { value: LIGHTING.milkyWay } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); gl_Position.z = 0.; }`,
    fragmentShader: `varying vec3 vD; uniform sampler2D map; uniform float k; void main(){ vec3 d = normalize(vD);
      vec2 uv = vec2(.5 - atan(d.y, d.x)/6.2831853, asin(d.z)/3.14159265 + .5), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
      vec3 c = textureGrad(map, uv, dx, dy).rgb; c = pow(max(c - .13, 0.), vec3(1.75)); c = mix(vec3(dot(c, vec3(.3,.55,.15))), c, .5); gl_FragColor = vec4(c*k, 1.); }` }));
  band.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(band, points);
  return { scene, uniforms, setPlanets(list) {
    list.forEach((p, i) => { pos.set(p.dir.toArray(), (n + i) * 3); mag[n + i] = p.mag; col.set({ Mars: [1, .55, .3], Jupiter: [1, .9, .75], Saturn: [1, .88, .65], Venus: [1, .97, .9] }[p.name] || [.9, .95, 1], (n + i) * 3); });
    for (const k of ['position', 'aMag', 'aCol']) g.attributes[k].needsUpdate = true; } };
}
