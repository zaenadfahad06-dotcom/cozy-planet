// The planets as real globes: photographs from space missions, true size, true tilt, lit from the real direction of the Sun.
import * as THREE from 'three';
import { LIGHTING } from './config.js';
const VERT = `varying vec3 vP, vW; void main(){ vP = position; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const STYLE = { Mercury: { gain: 1.0, dust: 1 }, Venus: { gain: .66, dust: 0 }, Mars: { gain: 1.05, dust: .8 }, Jupiter: { gain: .78, dust: 0 }, Saturn: { gain: .85, dust: 0 }, Uranus: { gain: .66, dust: 0 }, Neptune: { gain: .82, dust: 0 } };
export function makePlanets(tex) {
  const list = {}, a = new THREE.Vector3(), m3 = new THREE.Matrix3();
  for (const name in STYLE) {
    const S = STYLE[name], ring = name === 'Saturn' ? tex.rings : null, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
    const u = { map: { value: tex[name.toLowerCase()] }, uSun: { value: new THREE.Vector3() }, uSq: { value: 1 }, uE: { value: LIGHTING.sun }, uGain: { value: S.gain }, uDust: { value: S.dust }, uAir: { value: new THREE.Vector3() }, uRing: { value: ring }, uEye: { value: new THREE.Vector3() }, uFade: { value: 1 } };
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 80), new THREE.ShaderMaterial({ uniforms: u, defines: ring ? { RINGS: 1 } : {}, transparent: true, vertexShader: VERT, fragmentShader: `varying vec3 vP, vW; uniform sampler2D map, uRing; uniform vec3 uSun, uAir, uEye; uniform float uSq, uE, uGain, uDust, uFade;
      void main(){ vec3 s = normalize(vP), P = vec3(s.xy, s.z*uSq), n = normalize(vec3(s.xy, s.z/uSq)), v = normalize(uEye - P);
        vec2 uv = vec2(atan(s.y, s.x)/6.2831853 + .5, asin(clamp(s.z, -1., 1.))/3.14159265 + .5), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
        vec3 c = textureGrad(map, uv, dx, dy).rgb; float g = dot(n, uSun), l = max(g, 0.), mv = max(dot(n, v), 0.);
        float dust = 2.*l/(l + mv + .02)*smoothstep(-.01, .08, g), cloud = smoothstep(-.10, .22, g)*pow(max(l, 1e-3), .72)*pow(max(mv, .03), .28)*1.25; float lit = mix(cloud, min(dust, 1.15), uDust);
        #ifdef RINGS
        if (uSun.z*P.z < 0.) { float t = -P.z/uSun.z; float r = length(P.xy + uSun.xy*t)*60268.; if (r > 74000. && r < 141000.) { float al = texture2D(uRing, vec2((r - 74000.)/67000., .5)).a; lit *= 1. - al*.86; } }
        #endif
        c = c*uGain*lit*uE/3.14159; c += uAir*pow(1. - mv, 3.)*smoothstep(-.18, .35, g)*uE*.5; gl_FragColor = vec4(c, uFade); }` }));
    globe.matrixAutoUpdate = false; globe.frustumCulled = false; scene.add(globe); let rings = null;
    if (ring) { const g = new THREE.PlaneGeometry(4.68, 4.68); rings = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `varying vec3 vP, vW; uniform sampler2D uRing; uniform vec3 uSun, uEye; uniform float uSq, uE, uFade;
      void main(){ float r = length(vP.xy)*60268., x = (r - 74000.)/67000.; if (x < 0. || x > 1.) discard; vec4 c = texture2D(uRing, vec2(x, .5));
        vec3 o = vec3(vP.xy, 0.), k = vec3(1., 1., 1./uSq), q = o*k, d = uSun*k; float A = dot(d, d), B = dot(q, d), D = B*B - A*(dot(q, q) - 1.); float shade = B < 0. ? smoothstep(-.012, .012, D/A)*.985 : 0.;        // the planet's shadow falls across the rings
        float same = uEye.z*uSun.z > 0. ? 1. : .28, side = clamp(abs(uSun.z)*3.4 + .35, 0., 1.); gl_FragColor = vec4(c.rgb*c.a*1.05*same*side*(1. - shade)*uE/3.14159, c.a*.97*uFade); gl_FragColor.rgb *= uFade; }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); rings.matrixAutoUpdate = false; rings.frustumCulled = false; rings.renderOrder = 2; scene.add(rings); }
    list[name.toLowerCase()] = { scene, cam, globe, rings, u };
  }
  return { list,
    /** Places one planet relative to the eye. Returns its layer, or null while it is only a point of light. */
    place(p, pos, eye, view, sun, pixel) {
      const o = list[p.id], R = p.R, d = a.copy(p.c).sub(pos).divideScalar(R), l = d.length(), px = 1 / l / pixel; if (px < .7) return null;
      const m = m3.set(p.x.x, p.y.x, p.axis.x, p.x.y, p.y.y, p.axis.y, p.x.z, p.y.z, p.axis.z), sq = p.P / R; o.u.uFade.value = THREE.MathUtils.smoothstep(px, .7, 1.8); o.u.uSq.value = sq; o.u.uAir.value.fromArray(p.air);
      o.globe.matrix.setFromMatrix3(m).scale(new THREE.Vector3(1, 1, sq)).setPosition(d); o.globe.matrixWorldNeedsUpdate = true; if (o.rings) { o.rings.matrix.setFromMatrix3(m).setPosition(d); o.rings.matrixWorldNeedsUpdate = true; }
      const t = m.clone().transpose(); o.u.uEye.value.copy(d).negate().applyMatrix3(t); o.u.uSun.value.copy(sun).sub(p.c).normalize().applyMatrix3(t);
      const c = o.cam; c.fov = view.fov; c.aspect = view.aspect; c.quaternion.copy(eye); c.near = Math.max(.01, (l - 2.5) * .5); c.far = l + 3; c.updateProjectionMatrix(); c.updateMatrixWorld(); return [o.scene, c]; } };
}
