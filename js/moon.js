// The Moon: NASA LRO colour + relief, true size, distance, phase and orientation.
import * as THREE from 'three';
import { AIR_GLSL, air } from './atmosphere.js';
import { MOON_R } from './config.js';
export function makeMoon(color, normal) {
  const uniforms = { ...air, uMap: { value: color }, uNor: { value: normal }, uToEarth: { value: new THREE.Matrix3() }, uSunM: { value: new THREE.Vector3() }, uEarthM: { value: new THREE.Vector3() } };
  const mat = new THREE.ShaderMaterial({ uniforms, glslVersion: THREE.GLSL3,
    vertexShader: `out vec3 vN, vW; void main(){ vN = normalize(position); vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz - cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: AIR_GLSL + `in vec3 vN, vW; out vec4 outColor; uniform sampler2D uMap, uNor; uniform mat3 uToEarth; uniform vec3 uSunM, uEarthM;
void main(){ vec3 rd = normalize(uToEarth*vW); aim(rd); float mu = dot(rd, uUp); float far = length(vW), gh = groundHit(mu); if (gh > 0. && gh < far) discard;
  vec3 n = normalize(vN); vec2 uv = vec2(atan(n.y, n.x)/(2.*PI) + .5, asin(clamp(n.z, -1., 1.))/PI + .5), dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
  vec3 alb = textureGrad(uMap, uv, dx, dy).rgb, tn = textureGrad(uNor, uv, dx, dy).rgb*2. - 1.;
  vec3 E = normalize(vec3(-n.y, n.x, 1e-6)), N = cross(n, E); vec3 b = normalize(E*tn.x*1.5 + N*tn.y*1.5 + n*tn.z);
  float g = dot(n, uSunM), l = max(dot(b, uSunM), 0.)*smoothstep(-.02, .06, g);
  float shade = 2.*l/(l + .75 + .25*l);                          // lunar dust reflects flatly, unlike a smooth ball
  vec3 c = pow(alb, vec3(1.45))*1.12*(shade*uSunE/PI + vec3(.010, .013, .018)*max(dot(n, uEarthM), 0.));
  float t0, t1; vec3 T; if (airSpan(mu, t0, t1) && t0 < far) { vec3 L = airLight(rd, t0, t1, false, uSteps, T); c = c*T + L; }
  outColor = vec4(c, 1.); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(MOON_R, 160, 96), mat); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(mesh);
  return { scene, mesh, uniforms };
}
