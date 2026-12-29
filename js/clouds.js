// Nebulae and galaxies. A photograph is flat, so its light is spread through real space: seen from Earth's side it matches the photo, from the side it has depth.
import * as THREE from 'three';
import { GAL, MW, M31, LY } from './places.js';
const SS = THREE.MathUtils.smoothstep, V3 = THREE.Vector3;
const starMaterial = (max) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1 }, uGain: { value: 1 } },
  vertexShader: `attribute vec3 aCol; attribute float aF; varying vec3 vC; uniform float uPx, uGain; void main(){ vec4 p = modelViewMatrix*vec4(position, 1.); gl_Position = projectionMatrix*p; float d = length(p.xyz), F = aF/(d*d); gl_PointSize = min(${max.toFixed(1)}, 3.4 + 2.2*pow(F, .36))*uPx; vC = mix(vec3(1.), aCol, .7)*uGain*min(4., .9*pow(F, .5))*smoothstep(.0, .06, d); }`,
  fragmentShader: `varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2. - 1.; float r = dot(p, p); if (r > 1.) discard; gl_FragColor = vec4(vC*(exp(-r*9.) + .05*exp(-r*3.))*(1. - r), 1.); }` });
const HASH = `float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }`;
function pointCloud(pos, col, flux, max) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', col); g.setAttribute('aF', flux); const p = new THREE.Points(g, starMaterial(max)); p.frustumCulled = false; p.renderOrder = 1; return p; }

const DEPTH = { orion: [.42, .16, .55], carina: [.45, .15, .5], lagoon: [.42, .17, .5], eagle: [.42, .15, .55], helix: [.30, .10, .0], bubble: [.45, .15, .45], ring: [.30, .10, .0], soul: [.36, .13, .5] };     // half depth, softness, relief (artistic)
export function makeNebulae(tex, data) {
  const list = {}, rel = new V3(), m3 = new THREE.Matrix3();
  for (const id in DEPTH) {
    const place = data.place[id], tall = place.h / place.w, [dz, th, relief] = DEPTH[id], shell = id === 'helix' || id === 'ring', u = { map: { value: tex[id] }, uEye: { value: new V3() }, uTall: { value: tall }, uD: { value: new V3(dz, th, relief) }, uGain: { value: 0 }, uPix: { value: .001 }, uN: { value: 18 } };
    const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2 * tall, 2 * dz), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, defines: shell ? { SHELL: 1 } : {},
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; uniform sampler2D map; uniform vec3 uEye, uD; uniform float uTall, uGain, uPix; uniform int uN; ${HASH}
        // how far in front of or behind the middle the gas sits. Bright parts bulge towards us; a guess, not a measurement.
        float depthAt(vec2 uv, int side, vec3 k){
          #ifdef SHELL
          vec2 p = (uv*2. - 1.)*vec2(1., uTall); float r = length(p)*2.4; return (side == 0 ? 1. : -1.)*uD.x*.6*sqrt(max(0., 1. - r*r*.6));        // a hollow shell of gas around a dead star
          #else
          float big = sqrt(dot(textureLod(map, uv, 7.).rgb, k)), mid = sqrt(dot(textureLod(map, uv, 5.).rgb, k)); return (big - .35)*uD.z*.75 + (mid - big)*uD.z*.45 + (side == 0 ? .02 : -.02);
          #endif
        }
        void main(){ vec3 rd = normalize(vP - uEye), B = vec3(1., uTall, uD.x), iv = 1./(rd + vec3(1e-6)), a = (-B - uEye)*iv, b = (B - uEye)*iv; float t0 = max(0., max(max(min(a.x, b.x), min(a.y, b.y)), min(a.z, b.z))), t1 = min(min(max(a.x, b.x), max(a.y, b.y)), max(a.z, b.z)); if (t1 <= t0) discard;
          vec3 k = vec3(.3, .55, .15), sum = vec3(0.); float j = ign(gl_FragCoord.xy), slant = abs(rd.z), iz = 1./(rd.z + (rd.z < 0. ? -1e-4 : 1e-4));
          // 1. the glowing face of the cloud: a curved sheet that carries every detail of the photo
          float face = smoothstep(.12, .45, slant); if (face > 0.) for (int s = 0; s < 2; s++) {
            float q = -uEye.z*iz; vec3 p; vec2 uv; for (int i = 0; i < 4; i++) { p = uEye + rd*q; uv = clamp(vec2(p.x, p.y/uTall)*.5 + .5, 0., 1.); q = mix(q, (depthAt(uv, s, k) - uEye.z)*iz, .8); }
            p = uEye + rd*q; uv = vec2(p.x, p.y/uTall)*.5 + .5; if (q > 0. && uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) sum += textureLod(map, uv, log2(max(1., uPix*q*768.))).rgb*smoothstep(0., .10, q)*.375*face; }
          // 2. a soft haze in front of it and behind it
          float N = float(uN), dt = (t1 - t0)/N; vec3 fog = vec3(0.);
          for (int i = 0; i < 20; i++) { if (i >= uN) break; float q = t0 + (float(i) + j)*dt; vec3 p = uEye + rd*q; vec2 uv = vec2(p.x, p.y/uTall)*.5 + .5; float z = (p.z - depthAt(uv, i - (i/2)*2, k))/uD.y; fog += textureLod(map, uv, 4.2).rgb*exp(-z*z)*smoothstep(.0, .12, q); }
          gl_FragColor = vec4((sum + fog*dt/(uD.y*1.7725)*mix(1., .25, face))*uGain, 1.); }` }));
    const S = data.stars[id], n = S.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), fl = new Float32Array(n); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    S.forEach((s, i) => { pos[i * 3] = s[0]; pos[i * 3 + 1] = s[1] * tall; pos[i * 3 + 2] = (rnd() + rnd() + rnd() - 1.5) * dz * 1.1; col.set([(s[3] / 255) ** 2.2, (s[4] / 255) ** 2.2, (s[5] / 255) ** 2.2], i * 3); fl[i] = Math.min(60, s[2]) * .12; });
    const points = pointCloud(pos, new THREE.BufferAttribute(col, 3), new THREE.BufferAttribute(fl, 1), 26), group = new THREE.Group(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); group.matrixAutoUpdate = false; group.add(box, points); scene.add(group); box.frustumCulled = false; list[id] = { scene, cam, group, points, u };
  }
  return { list, shown(p, pos) { return SS(p.R / pos.distanceTo(p.c), .035, .32); },
    place(p, pos, eye, view, pixel, steps) { const k = this.shown(p, pos); if (k <= .002) return null; const o = list[p.id], back = rel.copy(p.f).negate(); m3.set(p.right.x, p.up.x, back.x, p.right.y, p.up.y, back.y, p.right.z, p.up.z, back.z); const d = p.c.clone().sub(pos).divideScalar(p.half);
      o.group.matrix.setFromMatrix3(m3).setPosition(d); o.group.matrixWorldNeedsUpdate = true; o.u.uEye.value.copy(d).negate().applyMatrix3(m3.transpose()); o.u.uGain.value = 1.7 * k; o.u.uPix.value = pixel; o.u.uN.value = steps; o.points.material.uniforms.uGain.value = k; o.points.material.uniforms.uPx.value = view.px;
      const c = o.cam; c.fov = view.fov; c.aspect = view.aspect; c.near = .002; c.far = d.length() + 4; c.quaternion.copy(eye); c.updateProjectionMatrix(); c.updateMatrixWorld(); return [o.scene, c]; } };
}

function disc(map, u, thick) { return new THREE.Mesh((() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; })(), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: Object.assign(u, { map: { value: map }, uEye: { value: new V3() }, uCam: { value: new THREE.Matrix3() }, uTan: { value: new THREE.Vector2() }, uGain: { value: 0 }, uPix: { value: .001 }, uTh: { value: thick } }),
  vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `${HASH} varying vec2 v; uniform sampler2D map, uBulge; uniform mat3 uCam; uniform vec3 uEye, uX, uY, uOff, uB; uniform vec2 uTan; uniform float uGain, uPix, uTh;
    void main(){ vec3 rd = normalize(uCam*vec3(v*uTan, -1.)), sum = vec3(0.); float lodK = 0.;
      for (int i = 0; i < 5; i++) { float k = float(i) - 2.5 + ign(gl_FragCoord.xy), z = k*uTh*.8, t = (z - uEye.z)/(rd.z + (abs(rd.z) < 1e-5 ? 1e-5 : 0.)); if (t <= 0.) continue; vec3 p = uEye + rd*t; if (dot(p.xy, p.xy) > 4.) continue; vec3 q = p - uOff; vec2 uv = vec2(dot(q, uX), dot(q, uY))*.5 + .5; if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) continue;
        float lod = log2(max(1., uPix*t*1024.)); sum += textureLod(map, uv, lod).rgb*exp(-k*k*.5)/2.44*smoothstep(0., .02, t)*smoothstep(.015, .09, abs(rd.z)); }
      float s = uB.y; vec3 o = vec3(uEye.xy, uEye.z/s), d = vec3(rd.xy, rd.z/s); float tc = -dot(o, d)/dot(d, d); if (tc > 0.) { float r = length(o + d*tc)/uB.x; if (r < 1.) sum += pow(texture2D(uBulge, vec2(r, .5)).rgb, vec3(2.2))*uB.z; }          // the central bulge is a ball of stars, not a flat disc
      gl_FragColor = vec4(sum*uGain, 1.); }` })); }
const strip = a => { const n = a.length / 3, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, Math.max(0, a[i * 3 + k]) * 255); d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, n, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
export function makeGalaxies(tex, cloud, m31) {
  const one = new THREE.Camera(), tmp = new V3(), build = (map, axes, centre, half, thick, extra) => { const u = extra, mesh = disc(map, u, thick); mesh.frustumCulled = false; const scene = new THREE.Scene(); scene.add(mesh); const M = new THREE.Matrix3().set(axes[0].x, axes[1].x, axes[2].x, axes[0].y, axes[1].y, axes[2].y, axes[0].z, axes[1].z, axes[2].z); return { scene, u, M, T: M.clone().transpose(), centre, half }; };
  // Milky Way: NASA's drawing lies in the real plane of the galaxy, with the Sun at its true place in it
  const glow = []; for (let i = 0; i < 64; i++) { const k = Math.exp(-Math.pow(i / 63 * 2.3, 2)) * (1 - i / 63); glow.push(.62 * k, .50 * k, .36 * k); }
  const mw = build(tex.milkyway_disc, [GAL.y.clone().negate(), GAL.x, GAL.z], MW.centre, MW.half, .0045, { uX: { value: new V3(1, 0, 0) }, uY: { value: new V3(0, 1, 0) }, uOff: { value: new V3() }, uBulge: { value: strip(glow) }, uB: { value: new V3(.13, .55, .55) } });
  const dv = new DataView(cloud), n = cloud.byteLength / 12, pos = new Float32Array(n * 3), col = new Uint8Array(n * 3), fl = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = dv.getInt16(i * 12 + k * 2, true) / 32000; col[i * 3 + k] = dv.getUint8(i * 12 + 8 + k); } fl[i] = .02 + .16 * (dv.getUint8(i * 12 + 11) / 255) * ((i * 7919 % 97) / 97) ** 3; }
  const points = pointCloud(pos, new THREE.BufferAttribute(col, 3, true), new THREE.BufferAttribute(fl, 1), 5), ps = new THREE.Scene(), group = new THREE.Group(), pc = new THREE.PerspectiveCamera(); group.matrixAutoUpdate = false; group.add(points); ps.add(group);
  // Andromeda: the photo is laid back onto its tilted disc, exactly as it lines up from Earth
  const ax = [M31.major, M31.normal.clone().cross(M31.major).normalize(), M31.normal], A = build(tex.andromeda, ax, M31.centre, M31.half, .0012, { uX: { value: new V3() }, uY: { value: new V3() }, uOff: { value: new V3() }, uBulge: { value: strip(m31.bulge) }, uB: { value: new V3(m31.reach, .72, .12) } });
  const tall = 517 / 2048; A.u.uX.value.copy(M31.right).applyMatrix3(A.T); A.u.uY.value.copy(M31.up).applyMatrix3(A.T).divideScalar(tall);
  A.centre = M31.photo.clone().addScaledVector(M31.right, m31.centre[0] * M31.half).addScaledVector(M31.up, m31.centre[1] * tall * M31.half); A.u.uOff.value.copy(M31.photo).sub(A.centre).divideScalar(M31.half).applyMatrix3(A.T);
  const set = (g, pos, cam, uTan, pix, gain) => { g.u.uEye.value.copy(tmp.copy(pos).sub(g.centre).divideScalar(g.half)).applyMatrix3(g.T); g.u.uCam.value.setFromMatrix4(cam.matrixWorld).premultiply(g.T); g.u.uTan.value.copy(uTan); g.u.uPix.value = pix; g.u.uGain.value = gain; return [g.scene, one]; };
  return { /** 0 inside the disc, 1 once the whole spiral lies below */ outside(pos) { const r = tmp.copy(pos).sub(MW.centre), z = Math.abs(r.dot(GAL.z)), R = r.length(); return Math.max(SS(Math.log(Math.max(1, z / LY)), Math.log(700), Math.log(7000)), SS(R / LY, 55000, 80000)); },
    layers(pos, cam, uTan, pix, view) { const k = this.outside(pos), out = []; if (k > .002) { out.push(set(mw, pos, cam, uTan, pix, 1.4 * k)); const d = MW.centre.clone().sub(pos).divideScalar(MW.half); if (d.length() < 12) { group.matrix.setFromMatrix3(mw.M).setPosition(d); group.matrixWorldNeedsUpdate = true; points.material.uniforms.uGain.value = k * .75 * (1 - SS(d.length(), 4, 12)); points.material.uniforms.uPx.value = view.px; pc.fov = view.fov; pc.aspect = view.aspect; pc.near = .001; pc.far = 20; pc.quaternion.copy(cam.quaternion); pc.updateProjectionMatrix(); pc.updateMatrixWorld(); out.push([ps, pc]); } }
      const a = k * THREE.MathUtils.lerp(.5, 3.0, SS(M31.half / pos.distanceTo(A.centre), .03, .22)); if (a > .002) out.unshift(set(A, pos, cam, uTan, pix, a)); return out; } };
}
