// Draws the layers back to front into one HDR image, then a subtle glow and film-like tone.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LIGHTING, QUALITY } from './config.js';
export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = LIGHTING.exposure.ground; r.autoClear = false; r.setClearColor(0x000000, 1);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true });
  const copy = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = vec4(min(texture2D(t, v).rgb, 200.), 1.); }' }));
  class SpacePass extends Pass { constructor() { super(); this.layers = []; }
    render(g, write) { g.setRenderTarget(rt); g.clear(); for (const [scene, cam] of this.layers) { g.clearDepth(); g.render(scene, cam); } g.setRenderTarget(this.renderToScreen ? null : write); copy.render(g); } }
  const space = new SpacePass(), composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), LIGHTING.bloom, .5, 1.6);
  composer.addPass(space); composer.addPass(bloom); composer.addPass(new OutputPass());
  let ratio = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? QUALITY.tabletPixelRatio : QUALITY.maxPixelRatio), w = 1, h = 1, acc = 0, n = 0;
  const api = { three: r, get ratio() { return ratio; }, get height() { return h * ratio; }, size() { w = innerWidth; h = innerHeight; r.setPixelRatio(ratio); r.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); rt.setSize(Math.round(w * ratio), Math.round(h * ratio)); return w / h; },
    set exposure(v) { r.toneMappingExposure = v; },
    draw(layers) { space.layers = layers; composer.render(); },
    /** Lowers resolution a little if this device cannot keep up. */
    adapt(ms) { if (ms > 200) return; acc += ms; if (++n < 24) return; const m = acc / n; acc = n = 0; if (m > QUALITY.slowFrameMs && ratio > QUALITY.minPixelRatio) { ratio = Math.max(QUALITY.minPixelRatio, ratio * Math.max(.65, Math.min(.88, Math.sqrt(QUALITY.slowFrameMs / m)))); api.size(); } } };
  return api;
}
