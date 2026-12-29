// Stars seen up close: the Sun, Alpha Centauri A and B, Sirius and Betelgeuse. True size; surface texture is computed, not photographed.
import * as THREE from 'three';
export function makeSuns() {
  const make = () => { const u = { uDir: { value: new THREE.Vector3() }, uE: { value: .004 }, uPix: { value: .001 }, uTan: { value: new THREE.Vector2() }, uTint: { value: new THREE.Vector3() }, uCell: { value: 1 }, uGlow: { value: 1 }, uSee: { value: 1 }, uT: { value: 0 }, uRot: { value: new THREE.Matrix3() } };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 v; uniform vec3 uDir, uTint; uniform vec2 uTan; uniform float uE, uPix, uCell, uGlow, uSee, uT; uniform mat3 uRot;
        float h(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
        float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){ vec3 rd = normalize(vec3(v*uTan, -1.)); float c = dot(rd, uDir), s = length(cross(rd, uDir)), a = c > 0. ? asin(min(1., s)) : 3.14159 - asin(min(1., s)), E = asin(uE);
          float x = clamp(s/uE, 0., 1.), mu = sqrt(max(0., 1. - x*x)), disc = c > 0. ? (1. - smoothstep(E - uPix*.7, E + uPix*.7, a))*uSee : 0.;
          float near = smoothstep(.012, .10, uE); vec3 dark = 1. - vec3(.55, .70, .84)*(1. - mu); vec3 col = mix(uTint, uTint*uTint*uTint, near)*dark;
          if (disc > 0. && near > 0.) { float k = 1./uE, b = c*k, q = sqrt(max(0., 1. - s*s*k*k)); vec3 P = uRot*normalize(rd*(b - q) - uDir*k);          // the point on its surface
            float w = 1.; if (uCell > .5) { float g1 = n3(P*95. + n3(P*30.)*2. + uT*.1), g2 = n3(P*240. - uT*.2), big = n3(P*9.), spot = 0.; for (int i = 0; i < 9; i++) { float f = float(i), lo = f*2.4 + sin(f*5.)*.5, la = (mod(f, 2.) < .5 ? 1. : -1.)*(.14 + .22*fract(f*.618)), r = .016 + .034*fract(f*.387 + .2); vec3 C = vec3(cos(la)*cos(lo), cos(la)*sin(lo), sin(la)); float q = length(P - C)/r + (n3(P*60. + f) - .5)*.7 + (n3(P*170.) - .5)*.35; spot = max(spot, .42*smoothstep(1.15, .95, q) + .58*smoothstep(.55, .40, q)); } w = .66 + .32*g1 + .20*g2 + .18*big; w *= 1. - .82*spot; w += .16*smoothstep(.62, .8, n3(P*11. + 3.))*(1. - mu); }
            else { float g1 = n3(P*3.1 + n3(P*7. + uT*.03)*.9), g2 = n3(P*9. + g1*2.), g3 = n3(P*30.); w = .38 + .85*g1*g1 + .42*g2*g1 + .14*g3; col *= mix(vec3(1.05, .72, .55), vec3(1., 1.08, 1.2), g1); }
            col *= mix(1., w, near); }
          col *= mix(60., uCell > .5 ? 1.75 : 1.15, near)*disc;
          float out1 = max(0., a - E), size = max(E, .0047); vec3 glow = uTint*uGlow*(.55*exp(-out1*mix(55., 9./size, near))*mix(1., .30, near) + .05*exp(-out1*9.)*mix(1., .35, near))*step(0., c + .999);
          gl_FragColor = vec4(col + glow*(1. - disc*near), disc); }` }));
    mesh.frustumCulled = false; const scene = new THREE.Scene(); scene.add(mesh); return { scene, u }; };
  const pool = [make(), make()], one = new THREE.Camera(), q = new THREE.Quaternion(), d = new THREE.Vector3(), AU = 149597870.7;
  return { layers(stars, pos, view, uTan, pix, time) {          // the two that matter most right now
      const near = stars.map(s => ({ s, l: pos.distanceTo(s.c) })).map(o => ({ ...o, glow: Math.pow(Math.pow(AU / o.l, 2) * Math.pow(10, .4 * (4.83 - o.s.M)), .22) })).filter(o => o.glow > .004 || o.s.R / o.l > pix * .4).sort((a, b) => b.glow - a.glow).slice(0, 2).sort((a, b) => b.l - a.l), out = [];
      near.forEach(({ s, l, glow }, i) => { const u = pool[i].u; q.copy(view).invert(); u.uDir.value.copy(d.copy(s.c).sub(pos).divideScalar(l).applyQuaternion(q)); u.uE.value = Math.min(.98, s.R / l); u.uPix.value = pix; u.uTan.value.copy(uTan); u.uTint.value.fromArray(s.tint); u.uCell.value = s.id === 'betelgeuse' ? 0 : 1; u.uGlow.value = Math.min(1, glow) * THREE.MathUtils.smoothstep(glow, .004, .02); u.uSee.value = THREE.MathUtils.smoothstep(s.R / l / pix, .4, 1.6); u.uT.value = time;
        u.uRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(view)); out.push([pool[i].scene, one]); }); return out; } };
}
