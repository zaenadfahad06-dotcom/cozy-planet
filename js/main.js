// Connects the parts. Each part can be changed in its own file.
import * as THREE from 'three';
import { LOOK, PLACE, EARTH_R, MOON_R, LIGHT, FLIGHT, LIGHTING } from './config.js';
import { kuwaitTime, skyAt } from './astro.js';
import { air } from './atmosphere.js';
import { makeEarth } from './earth.js';
import { makeStars } from './stars.js';
import { makeMoon } from './moon.js';
import { makeGround } from './ground.js';
import { makeRocket } from './rocket.js';
import { makeRoute, stageAt, T } from './route.js';
import { makeSpeed } from './speed.js';
import { makeLook } from './look.js';
import { makeFlight } from './flight.js';
import { makeCard } from './cards.js';
import { makeSound } from './sound.js';
import { makeRenderer } from './render.js';
import { makeUI } from './ui.js';

const $ = id => document.getElementById(id), asset = f => new URL('../assets/' + f, import.meta.url).href;
async function start() {
  const view = makeRenderer($('view')), aniso = Math.min(8, view.three.capabilities.getMaxAnisotropy());
  const images = ['earth_day', 'earth_night', 'earth_clouds', 'kuwait_region', 'kuwait_wide', 'kuwait_area', 'kuwait_city', 'moon_color', 'moon_normal', 'milkyway'], total = images.length + 2; let done = 0;
  const tick = v => { $('bar').style.width = ++done / total * 100 + '%'; return v; };
  const loader = new THREE.TextureLoader(), tex = {};
  const get = async f => { const r = await fetch(asset(f)); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
  const [stars, buildings] = await Promise.all([get('stars.bin').then(r => r.arrayBuffer()).then(tick), get('buildings.json').then(r => r.json()).then(tick),
    ...images.map(n => loader.loadAsync(asset(n + '.jpg')).then(t => { t.colorSpace = ['moon_normal', 'earth_clouds'].includes(n) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = n.startsWith('kuwait') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = aniso; if (n === 'earth_clouds') t.format = THREE.RedFormat; // a quarter of the memory
      tex[n] = t; tick(); }))]);

  let shadow; const cam = new THREE.PerspectiveCamera(LOOK.fov, 1, 10, 3e6), near = new THREE.PerspectiveCamera(LOOK.fov, 1, .4, 60000), one = new THREE.Camera();
  const earth = makeEarth(tex), sky = makeStars(stars, tex.milkyway), moon = makeMoon(tex.moon_color, tex.moon_normal), ground = makeGround(buildings), rocket = makeRocket(ground.scene);
  ground.scene.add(rocketShadow()); ground.scene.environment = studio(view.three);
  const speed = makeSpeed(), sound = makeSound(), card = makeCard($('card'));
  let now, route, hour = 12, airOn = true, last = performance.now(), wasSpeed = 1, arrived = false, hidden = false;
  const look = makeLook($('view'), tap), flight = makeFlight(() => route, () => now, look);
  function setHour(h) { hour = h; now = skyAt(kuwaitTime(h)); route = makeRoute(now); sky.setPlanets(now.planets); }
  setHour(12);

  const ui = makeUI({
    launch() { airOn = true; card.hide(); flight.launch(); sound.whoosh(); }, air() { airOn = !airOn; sound.airOff(); return airOn; }, hour: setHour,
    faster() { speed.faster(); sound.whoosh(true); }, slower() { speed.slower(); sound.whoosh(false); }, toggle() { speed.toggle(); sound.tick(); },
    fly() { if (flight.flyThisWay()) { if (speed.stopped) speed.toggle(); sound.whoosh(true); } }, back() { flight.backToRoute(); if (speed.stopped) speed.toggle(); sound.whoosh(false); },
    sound() { const on = sound.toggle(); if (on) sound.click(); return on; }, restart() { card.hide(); airOn = true; arrived = false; speed.reset(); rocket.reset(); flight.restart(); setHour(hour); sound.click(); },
  });
  addEventListener('pointerdown', () => sound.unlock(), { capture: true }); addEventListener('keydown', () => sound.unlock(), { capture: true });
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; sound.pause(hidden); last = performance.now(); });
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); ui.lost(); });
  const size = () => { cam.aspect = near.aspect = view.size(); cam.updateProjectionMatrix(); near.updateProjectionMatrix(); }; addEventListener('resize', size); size();

  // What is under the finger?
  function tap(px, py) {
    const d = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).applyMatrix4(cam.projectionMatrixInverse).normalize().applyQuaternion(flight.view), p = flight.pos, deg = Math.PI / 180;
    const behind = (dir, dist) => { const b = p.dot(dir), q = b * b - (p.lengthSq() - EARTH_R * EARTH_R); return q > 0 && b < 0 && -b - Math.sqrt(q) < dist; };
    const near1 = (c, r, min) => { const v = c.clone().sub(p), l = v.length(); v.divideScalar(l); return d.angleTo(v) < Math.max(Math.asin(Math.min(1, r / l)), min) && !behind(v, l); };
    let id = null; if (near1(now.moon, MOON_R, 2.4 * deg)) id = 'moon'; else if (near1(now.sun, 696000, 2.4 * deg)) id = 'sun';
    else if (behind(d, Infinity) || (flight.altitude() > 100 && d.angleTo(p.clone().negate()) < Math.max(Math.asin(Math.min(1, EARTH_R / p.length())) * 1.06, 3 * deg))) id = 'earth';
    if (!id) return card.hide();
    const onGround = flight.altitude() < .012, distance = id === 'earth' ? flight.altitude() : (id === 'moon' ? now.moon : now.sun).length();
    card.show(id, { distance, light: distance / LIGHT, onGround }); sound.card();
  }

  const m3 = new THREE.Matrix3(), toEarth = new THREE.Matrix3(), toLocal = new THREE.Matrix3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sunL = new THREE.Vector3(), col = new THREE.Color();
  function frame() {
    const t = performance.now(), ms = t - last, dt = Math.min(.1, ms / 1000); last = t; if (hidden) return; step(dt); view.adapt(ms);
  }
  function step(dt) {
    const sp = speed.update(dt); flight.update(dt, sp);
    const alt = flight.altitude(), md = flight.moonDistance(), moving = flight.mode !== 'ground';
    air.uAir.value += ((airOn ? 1 : 0) - air.uAir.value) * (1 - Math.exp(-dt * 2.2)); if (Math.abs(air.uAir.value - (airOn ? 1 : 0)) < .001) air.uAir.value = airOn ? 1 : 0;
    // directions in Earth-fixed axes
    toEarth.copy(now.earthToSky).transpose(); toLocal.copy(now.enuToSky).transpose(); const e = earth.uniforms;
    air.uUp.value.copy(flight.pos).normalize().applyMatrix3(toEarth); air.uAlt.value = Math.max(.0016, alt); air.uSun.value.copy(now.sunDir).applyMatrix3(toEarth);
    cam.quaternion.copy(flight.view); cam.updateMatrixWorld(); e.uCam.value.copy(toEarth).multiply(m3.setFromMatrix4(cam.matrixWorld)); e.uEnu.value.copy(now.enuToEarth);
    const th = Math.tan(LOOK.fov * Math.PI / 360); e.uTan.value.set(th * cam.aspect, th); e.uPix.value = 2 * th / view.height; e.uPad.value.z = Math.min(1, Math.max(0, flight.s - 1) / 4);
    air.uSteps.value = alt > 20000 ? 10 : view.ratio < .9 ? 12 : 16;
    sky.uniforms.uPx.value = Math.max(.8, view.height / 1000);
    // Moon, placed relative to the eye for precision
    v.copy(now.moon).sub(flight.pos); moon.mesh.matrix.setFromMatrix3(now.moonToSky).setPosition(v); moon.mesh.matrixWorldNeedsUpdate = true;
    moon.uniforms.uToEarth.value.copy(toEarth); m3.copy(now.moonToSky).transpose(); moon.uniforms.uSunM.value.copy(now.sun).sub(now.moon).normalize().applyMatrix3(m3); moon.uniforms.uEarthM.value.copy(now.moon).negate().normalize().applyMatrix3(m3);
    cam.near = Math.max(1, (md - MOON_R) * .3); cam.far = md + MOON_R * 2; cam.updateProjectionMatrix();
    const layers = [[sky.scene, cam], [earth.scene, one], [moon.scene, cam]];
    // ground layer, in metres
    sunL.copy(now.sunDir).applyMatrix3(toLocal);
    if (flight.local && alt < FLIGHT.fade[1] + 5) {
      near.position.copy(flight.local); near.quaternion.setFromRotationMatrix(m4.setFromMatrix3(toLocal)).multiply(flight.view); near.updateMatrixWorld(); e.uLocal.value.set(flight.local.x, flight.local.y);
      ground.uniforms.uSunL.value.copy(sunL); ground.uniforms.uEnu.value.copy(now.enuToEarth); ground.setVisible(alt < 25); ground.shadowMat.uniforms.uK.value = .72 * THREE.MathUtils.smoothstep(sunL.z, .0, .12); ground.shadowMat.uniforms.uShade.value = THREE.MathUtils.smoothstep(sunL.z, .04, .3);
      if (alt < 25) ground.sunShadow(view.three, sunL);
      shadow.visible = flight.rocket < 400 && sunL.z > 0;
      const h = alt, air1 = Math.exp(-h / 8) * air.uAir.value, am = 1 / Math.max(.03, sunL.z + .02), lit = THREE.MathUtils.smoothstep(sunL.z, -.01 - Math.sqrt(2 * h / EARTH_R), .02 - Math.sqrt(2 * h / EARTH_R));
      col.setRGB(...[.0464 + .006, .1085 + .02, .265 + .006].map(k => Math.exp(-k * am * air1))); const day = THREE.MathUtils.smoothstep(sunL.z, -.14, .4);
      rocket.setLight(sunL, lit, col, day * (.3 + .7 * air1)); ground.scene.environmentIntensity = .9 * day * (.35 + .65 * air1) + .004;
      v.copy(sunL).applyQuaternion(q.copy(near.quaternion).invert()); layers.push([ground.scene, near]);
    }
    rocket.update(dt * (moving ? sp : 1), moving && flight.mode === 'route' ? flight.s : 0, moving ? flight.rocket : 0, view.height / (2 * th), v);
    view.exposure = THREE.MathUtils.lerp(LIGHTING.exposure.ground, LIGHTING.exposure.space, Math.max(1 - air.uAir.value, THREE.MathUtils.smoothstep(Math.log10(Math.max(1, alt)), .2, 1.5))) * (1 + .7 * (alt < 60 ? (1 - THREE.MathUtils.smoothstep(sunL.z, -.1, .12)) * Math.exp(-alt / 12) : 0));
    view.draw(layers);
    const power = flight.mode === 'route' ? THREE.MathUtils.smoothstep(flight.s, 1, 3.2) * (1 - THREE.MathUtils.smoothstep(flight.rocket / 1000, ...FLIGHT.fade)) : 0;
    sound.update(power, Math.max(0, alt), sp, moving && !flight.ended);
    if (flight.ended && !arrived) { arrived = true; sound.arrive(); } if (!flight.ended) arrived = false;
    const [n, name] = stageAt(alt, md);
    ui.update({ mode: flight.mode, stage: n, name, alt: Math.max(0, alt), speed, canRoam: flight.canRoam, wandering: flight.mode === 'free' || (moving && look.offset > .12), ended: flight.ended, airOn, note: flight.mode === 'route' && flight.s > 56 && flight.s < 65 ? 'True scale from here to the Moon. Only our speed is exaggerated.' : '' });
  }
  // helpers
  function rocketShadow() { shadow = new THREE.Mesh(rocket.group.children[0].geometry, ground.shadowMat); shadow.frustumCulled = false; shadow.renderOrder = 1; shadow.onBeforeRender = () => {}; const g = new THREE.Group(); g.add(shadow); shadow.matrixAutoUpdate = false; const up = shadow.updateMatrixWorld.bind(shadow); shadow.updateMatrixWorld = () => { shadow.matrix.copy(rocket.group.matrix); up(true); }; return g; }
  function studio(r) { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec3 d; void main(){ float z = normalize(d).z; vec3 c = z > 0. ? mix(vec3(.62,.74,.9), vec3(.13,.24,.52), pow(z, .5)) : mix(vec3(.6,.52,.4), vec3(.42,.36,.27), -z); gl_FragColor = vec4(c, 1.); }' }))); const p = new THREE.PMREMGenerator(r), t = p.fromScene(s).texture; p.dispose(); return t; }

  // used by the automatic tests
  window.__journey = { flight, speed, look, step, setHour, sound, view, card, T, get now() { return now; }, get route() { return route; }, skyAt, kuwaitTime, PLACE, THREE, setAir(v) { airOn = v; air.uAir.value = v ? 1 : 0; }, hold(v) { hidden = v; last = performance.now(); } };
  step(0); view.three.setAnimationLoop(frame); $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 1200);
}
start().catch(e => { console.error(e); $('msg').textContent = 'The journey could not start: ' + e.message + '. Please reload the page.'; });
