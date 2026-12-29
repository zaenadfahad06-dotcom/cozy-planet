// Connects the parts. Each part can be changed in its own file.
import * as THREE from 'three';
import { LOOK, PLACE, EARTH_R, MOON_R, FLIGHT, LIGHTING } from './config.js';
import { kuwaitTime, skyAt } from './astro.js';
import { air } from './atmosphere.js';
import { makeEarth } from './earth.js';
import { makeStars } from './stars.js';
import { makeMoon } from './moon.js';
import { makeGround } from './ground.js';
import { makeRocket } from './rocket.js';
import { makeRoute, stageAt, T } from './route.js';
import { makeJourney, placeName } from './journey.js';
import { makePlanets } from './planets.js';
import { makeSuns } from './suns.js';
import { makeNebulae, makeGalaxies } from './clouds.js';
import { H, STARS, PC, LY } from './places.js';
import { pick } from './pick.js';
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
  const bytes = async f => Uint8Array.from(atob(await (await get(f)).json()), c => c.charCodeAt(0)).buffer;          // numbers stored as text, so every visitor may load them
  const [stars, buildings] = await Promise.all([bytes('stars.json').then(tick), get('buildings.json').then(r => r.json()).then(tick),
    ...images.map(n => loader.loadAsync(asset(n + '.jpg')).then(t => { t.colorSpace = ['moon_normal', 'earth_clouds'].includes(n) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = n.startsWith('kuwait') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = aniso; if (n === 'earth_clouds') t.format = THREE.RedFormat; // a quarter of the memory
      tex[n] = t; tick(); }))]);

  let shadow; const cam = new THREE.PerspectiveCamera(LOOK.fov, 1, 10, 3e6), near = new THREE.PerspectiveCamera(LOOK.fov, 1, .4, 60000), one = new THREE.Camera();
  const earth = makeEarth(tex), sky = makeStars(stars, tex.milkyway), moon = makeMoon(tex.moon_color, tex.moon_normal), ground = makeGround(buildings), rocket = makeRocket(ground.scene);
  ground.scene.add(rocketShadow()); ground.scene.environment = studio(view.three);
  const speed = makeSpeed(), sound = makeSound(), card = makeCard($('card'));
  let bodies, starsNear, planets, nebulae, galaxies, names = [], starPos = null, clock = 0; const suns = makeSuns();
  let now, route, hour = 12, airOn = true, last = performance.now(), wasSpeed = 1, arrived = false, hidden = false, stage = 1;
  const look = makeLook($('view'), tap), flight = makeFlight(() => route, () => now, look);
  function setHour(h) { hour = h; now = skyAt(kuwaitTime(h)); route = makeJourney(now, makeRoute(now)); bodies = Object.values(route.places).filter(p => p.kind === 'planet' || p.kind === 'moon' || p.kind === 'star'); starsNear = bodies.filter(p => p.kind === 'star'); }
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
    const d = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).applyMatrix4(cam.projectionMatrixInverse).normalize().applyQuaternion(flight.view);
    const hit = pick(d, flight.pos, route.places, { nebulae, galaxies, names, starPos, faint: airOn && flight.altitude() < 60 && now.up.dot(now.sunDir) > -.1 }); if (!hit) return card.hide();
    card.show(hit, { onGround: flight.altitude() < .012, below: flight.altitude() }); sound.card();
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
    const pix = 2 * th / view.height, scr = { fov: LOOK.fov, aspect: cam.aspect, px: sky.uniforms.uPx.value }, far = flight.pos.length(), deep = far > 9e5; clock += dt;
    cam.near = Math.max(1, (md - MOON_R) * .3); cam.far = md + MOON_R * 2; cam.updateProjectionMatrix();
    // everything beyond Earth, back to front
    const k = THREE.MathUtils.smoothstep(Math.log10(far), 6.3, 8), out = galaxies ? galaxies.outside(flight.pos) : 0, layers = [[sky.scene, cam]];
    sky.travel(v.copy(flight.pos).divideScalar(PC), k, 1 - out); sky.setMoving(points(pix, far));
    if (galaxies && out > 0) layers.push(...galaxies.layers(flight.pos, cam, e.uTan.value, pix, scr));
    if (nebulae && deep) for (const p of Object.values(route.places).filter(p => p.kind === 'nebula').sort((a, b) => b.c.distanceTo(flight.pos) - a.c.distanceTo(flight.pos))) { const l = nebulae.place(p, flight.pos, flight.view, scr, pix, view.ratio < .9 ? 12 : 18); if (l) layers.push(l); }
    e.uDisc.value = alt > 3000 ? 0 : 1; if (alt > 3000) layers.push(...suns.layers(starsNear, flight.pos, flight.view, e.uTan.value, pix, clock));
    if (planets && deep) for (const p of bodies.filter(p => p.axis).sort((a, b) => b.c.distanceTo(flight.pos) - a.c.distanceTo(flight.pos))) { const l = planets.place(p, flight.pos, flight.view, scr, now.sun, pix); if (l) layers.push(l); }
    if (far < 4e6) layers.push([earth.scene, one]); if (MOON_R / md > pix * .5) layers.push([moon.scene, cam]);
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
    const [n, name] = far < 1.2e6 ? stageAt(alt, md) : placeName(route.places, flight.pos); if (n !== stage) { if (n > stage && n > 3) sound.arrive(); stage = n; }
    ui.update({ mode: flight.mode, stage: n, name, alt: far > 1.2e6 ? far : Math.max(0, alt), speed, canRoam: flight.canRoam, wandering: flight.mode === 'free' || (moving && look.offset > .12), ended: flight.ended, airOn, note: noteFor(n) });
  }
  const on = (a, b) => flight.mode === 'route' && flight.s > a && flight.s < b, stopS = id => route.stops.find(s => s.id === id)?.s0 ?? 1e9;
  function noteFor(n) {
    if (flight.mode === 'route' && !ready && flight.s > T.arrive + 3) return failed || 'Preparing deep space';
    if (on(56, 65)) return 'True scale from here to the Moon. Only our speed is exaggerated.';
    if (on(T.arrive + 7, T.arrive + 14)) return 'Planets have their true sizes and distances for today. Only our speed is exaggerated: we now fly far faster than light.';
    const a = stopS('neptune') + 9; if (on(a, a + 8)) return 'True scale, and a new sense of speed: every second now crosses more space than the whole solar system.';
    const b = stopS('orion') - 8; if (on(b, b + 8)) return 'Nebulae glow as in long photographs. To the eye they would look far fainter. Their depth is an artistic interpretation.';
    const c = stopS('milkyway') - 13; if (on(c, c + 8)) return 'Rising out of our own galaxy';
    return '';
  }
  const TINT = { Mars: [1, .55, .3], Jupiter: [1, .9, .75], Saturn: [1, .88, .65], Venus: [1, .97, .9], Earth: [.62, .78, 1] };
  /** Planets and near stars as points of light, with the brightness they have from here. */
  function points(pix, far) { const list = []; for (const p of bodies) { const rel = v.copy(p.c).sub(flight.pos), l = rel.length(), px = p.R / l / pix, big = p.kind === 'star' ? 1.6 : 1.8; if (px > big || (p.id === 'earth' && far < 4e6) || (p.id === 'moon' && px > .5) || (p.id === 'sun' && far < 1e8)) continue; const dir = rel.clone().divideScalar(l); let mag;
      if (p.kind === 'star') mag = p.M + 5 * Math.log10(l / PC / 10); else { const s = p.c.distanceTo(now.sun), ph = (1 - dir.dot(now.sun.clone().sub(p.c).normalize())) / 2; mag = H[p.id === 'moon' ? 'Moon' : p.name] + 5 * Math.log10(l * s / 149597870.7 ** 2) - 2.5 * Math.log10(Math.max(.002, ph)); if (far < 1e6) mag = now.planets.find(q => q.name === p.name)?.mag ?? mag; }
      if (mag < 8) list.push({ dir, mag: mag + 3 * Math.max(0, px / big - .5), col: p.tint || TINT[p.name] || [.9, .95, 1] }); } return list; }
  // helpers
  function rocketShadow() { shadow = new THREE.Mesh(rocket.group.children[0].geometry, ground.shadowMat); shadow.frustumCulled = false; shadow.renderOrder = 1; shadow.onBeforeRender = () => {}; const g = new THREE.Group(); g.add(shadow); shadow.matrixAutoUpdate = false; const up = shadow.updateMatrixWorld.bind(shadow); shadow.updateMatrixWorld = () => { shadow.matrix.copy(rocket.group.matrix); up(true); }; return g; }
  function studio(r) { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec3 d; void main(){ float z = normalize(d).z; vec3 c = z > 0. ? mix(vec3(.62,.74,.9), vec3(.13,.24,.52), pow(z, .5)) : mix(vec3(.6,.52,.4), vec3(.42,.36,.27), -z); gl_FragColor = vec4(c, 1.); }' }))); const p = new THREE.PMREMGenerator(r), t = p.fromScene(s).texture; p.dispose(); return t; }

  // used by the automatic tests
  window.__journey = { get ready() { return ready; }, get stage() { return stage; }, tap, flight, speed, look, step, setHour, sound, view, card, T, get now() { return now; }, get route() { return route; }, skyAt, kuwaitTime, PLACE, THREE, setAir(v) { airOn = v; air.uAir.value = v ? 1 : 0; }, hold(v) { hidden = v; last = performance.now(); } };
  let ready = false, failed = ''; flight.limit = T.arrive + 5.9;
  /** The rest of the journey loads while you stand on the ground and climb. */
  async function loadDeep() {
    const t2 = {}, ids = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'orion', 'carina', 'lagoon', 'eagle', 'helix', 'bubble', 'ring', 'soul', 'milkyway_disc', 'andromeda'];
    const [star, cloud, neb, m31, nm] = await Promise.all([bytes('deep/stars3d.json'), bytes('deep/milkyway_points.json'), get('deep/nebulae.json').then(r => r.json()), get('deep/andromeda.json').then(r => r.json()), get('deep/star_names.json').then(r => r.json()),
      loader.loadAsync(asset('deep/rings.png')).then(t => { t2.rings = t; t.colorSpace = THREE.SRGBColorSpace; }), ...ids.map(n => loader.loadAsync(asset('deep/' + n + '.jpg')).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (route.places[n]?.kind === 'planet') t.wrapS = THREE.RepeatWrapping; t2[n] = t; }))]);
    const rest = () => new Promise(r => setTimeout(r, 30)); for (const n in t2) { view.three.initTexture(t2[n]); await rest(); }                     // one at a time, so nothing stutters
    sky.addDeep(star, starsNear.filter(s => s.id !== 'sun').map(s => s.c.clone().divideScalar(PC))); const dv = new DataView(star); names = nm; starPos = nm.map(q => new THREE.Vector3(0, 4, 8).set(dv.getFloat32(q[0] * 16, true), dv.getFloat32(q[0] * 16 + 4, true), dv.getFloat32(q[0] * 16 + 8, true)).multiplyScalar(PC));
    const P = makePlanets(t2), N = makeNebulae(t2, neb), G = makeGalaxies(t2, cloud, m31); for (const o of [...Object.values(P.list), ...Object.values(N.list)]) { await view.three.compileAsync(o.scene, o.cam); await rest(); } planets = P; nebulae = N; galaxies = G; ready = true; flight.limit = Infinity;
  }
  loadDeep().catch(e => { console.error(e); failed = 'The next part could not load. Please check the connection and reload the page.'; });
  step(0); view.three.setAnimationLoop(frame); $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 1200);
}
start().catch(e => { console.error(e); $('msg').textContent = 'The journey could not start: ' + e.message + '. Please reload the page.'; });
