// Compares this project's sky with NASA JPL Horizons, seen from ACM. Usage: node --import ./tools/hook.mjs tools/check_sky.mjs
import * as THREE from 'three'; import * as A from 'astronomy-engine'; import fs from 'fs';
import { skyAt, jplPosition } from '../js/astro.js'; import { PLACE, EARTH_R } from '../js/config.js'; import { execFileSync } from 'child_process';
const when = new Date('2026-12-28T09:00:00Z'), sky = skyAt(when), toLocal = sky.enuToSky.clone().transpose(), eye = new THREE.Vector3(0, 0, EARTH_R).applyMatrix3(sky.enuToSky);
const azalt = d => { const v = d.clone().normalize().applyMatrix3(toLocal); return [(Math.atan2(v.x, v.y) * 180 / Math.PI + 360) % 360, Math.asin(v.z) * 180 / Math.PI]; };
const sep = (a, b) => { const r = Math.PI / 180; return Math.acos(Math.min(1, Math.sin(a[1] * r) * Math.sin(b[1] * r) + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.cos((a[0] - b[0]) * r))) / r; };
const hz = id => { const u = `https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND='${id}'&OBJ_DATA='NO'&EPHEM_TYPE='OBSERVER'&CENTER='coord@399'&COORD_TYPE='GEODETIC'&SITE_COORD='${PLACE.lon},${PLACE.lat},0'&START_TIME='2026-12-28%2009:00'&STOP_TIME='2026-12-28%2009:01'&STEP_SIZE='1m'&QUANTITIES='4,20'&CSV_FORMAT='YES'`;
  const r = execFileSync('curl', ['-sS', '-m', '40', u]).toString().split('$$SOE')[1].trim().split('\n')[0].split(',').map(s => s.trim()); return [[+r[3], +r[4]], +r[5]]; };
const show = (n, mine, id, dist) => { const [h, d] = hz(id); console.log(n.padEnd(8), 'mine', mine.map(x => x.toFixed(2)).join(' / '), ' Horizons', h.map(x => x.toFixed(2)).join(' / '), ' error', sep(mine, h).toFixed(3) + ' deg', ' distance error', ((dist / A.KM_PER_AU / d - 1) * 100).toFixed(3) + ' %'); };
show('Sun', azalt(sky.sun.clone().sub(eye)), 10, sky.sun.clone().sub(eye).length()); show('Moon', azalt(sky.moon.clone().sub(eye)), 301, sky.moon.clone().sub(eye).length());
[['Venus', 299], ['Mars', 499], ['Jupiter', 599], ['Saturn', 699], ['Uranus', 799], ['Mercury', 199], ['Neptune', 899]].forEach(([n, id]) => { const p = sky.planets.find(p => p.name === n); show(n, azalt(p.dir), id, p.distance); });
// Stars from our file against an independent alt/az routine, using catalogue coordinates
const f = new Float32Array(Uint8Array.from(Buffer.from(JSON.parse(fs.readFileSync(new URL('../assets/stars.json', import.meta.url), 'utf8')), 'base64')).buffer); let worst = 0, n = 0;
for (let i = 0; i < f.length; i += 8) if (f[i + 3] < 2.5) { const d = new THREE.Vector3(f[i], f[i + 1], f[i + 2]), v = new A.Vector(d.x, d.y, d.z, when), e = A.EquatorFromVector(A.RotateVector(A.Rotation_EQJ_EQD(when), v)), o = A.Horizon(when, new A.Observer(PLACE.lat, PLACE.lon, 0), e.ra, e.dec, null); worst = Math.max(worst, sep(azalt(d), [o.azimuth, o.altitude])); n++; }
console.log(`${n} brightest stars: worst difference ${worst.toFixed(4)} deg`);
