// Text for the info cards. Distances marked live are computed for the date on screen.
const km = n => Math.round(n).toLocaleString('en-US') + ' km';
const time = s => s < 1 ? 'less than a second' : s < 120 ? `about ${s.toFixed(1)} seconds` : `about ${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
export const CARDS = {
  earth: { name: 'Earth', type: 'Rocky planet, and our home', distance: (d, onGround) => onGround ? 'You are standing on it' : `${km(d)} below you now`, light: (s, onGround) => onGround ? 'The light around you left the ground a tiny fraction of a second ago' : s < .1 ? `This light left ${(s * 1000).toFixed(1)} milliseconds ago` : `This light left ${time(s)} ago`,
    facts: ['It is about 12,742 km across, and 71% of its surface is water.', 'The blue sky is the atmosphere itself. Air scatters blue light far more than red, so the whole sky glows blue in sunlight.', 'There is no sharp edge to space. The air just gets thinner. 100 km, the Kármán line, is a widely used convention.'],
    how: 'Its size was first estimated over 2,200 years ago from shadows. Today satellites and GPS measure it to within centimetres.',
    source: 'NASA Blue Marble Next Generation (Reto Stöckli, NASA Earth Observatory) and Black Marble 2016. Clouds: NOAA satellite mosaic, 28 December 2026, 09:00 UTC. Kuwait close up: contains modified Copernicus Sentinel data 2026. Building outlines: © OpenStreetMap contributors, Overture Maps Foundation. Stars behind it: HYG catalogue v4.1, David Nash (CC BY-SA 4.0). Milky Way: NASA/Goddard Scientific Visualization Studio, Gaia DR2, ESA/Gaia/DPAC.',
    note: 'Completed parts: the cloud satellites do not see the poles or a strip of northern Russia, so clouds there are continued from nearby. Building heights, the ACM blocks (traced from the satellite photo), are approximate. Their look follows real photos and the college’s video, but only one building of each kind is shown, and where each stands, the gardens, the palms and the paving are our arrangement. The rocket is an original design.' },
  moon: { name: 'The Moon', type: 'Earth’s only natural satellite', distance: d => `${km(d)} from Earth’s centre at this moment`, light: s => `Its light takes ${time(s)} to reach Earth`,
    facts: ['It is about 3,475 km across, a little over a quarter of Earth’s width.', 'It turns once for every orbit, so the same side always faces Earth.', 'The dark patches are plains of old lava, not seas. Most are more than 3 billion years old.'],
    how: 'Astronauts and landers left mirrors there. Timing laser pulses that bounce back gives the distance to within centimetres or better.',
    source: 'NASA’s Scientific Visualization Studio, CGI Moon Kit: Lunar Reconnaissance Orbiter camera (LROC) and laser altimeter (LOLA). Relief is slightly strengthened to be visible.', note: 'You arrive with the Sun behind you, so the round face is fully lit. It is not quite the side we see from Earth, and tonight’s phase there can be different.' },
  sun: { name: 'The Sun', type: 'Star (yellow dwarf, type G2V)', distance: d => `${(d / 1e6).toFixed(1)} million km from Earth today`, light: s => `This light left ${time(s)} ago`,
    facts: ['It is about 109 times as wide as Earth.', 'It holds about 99.8% of all the mass in the solar system.', 'Seen from space it is white. Air makes it look yellow or red.'],
    how: 'Radar echoes from planets and spacecraft tracking give the scale of the solar system very precisely.', source: 'Drawn from its real size, position and colour. No photograph is used here.' },
};
export function makeCard(root) {
  root.querySelector('.close').addEventListener('click', () => api.hide());
  const set = (k, t) => { root.querySelector(`[data-f="${k}"]`).textContent = t; };
  const api = { open: null, hide() { root.classList.remove('on'); root.inert = true; api.open = null; },
    show(id, live) { const c = CARDS[id]; api.open = id; set('name', c.name); set('type', c.type); set('distance', c.distance(live.distance, live.onGround)); set('light', c.light(live.light, live.onGround)); set('how', c.how); set('source', c.source); set('note', c.note || ''); root.querySelector('[data-f="note"]').hidden = !c.note;
      const u = root.querySelector('ul'); u.replaceChildren(...c.facts.map(f => Object.assign(document.createElement('li'), { textContent: f }))); root.querySelector('details').open = false; root.scrollTop = 0; root.inert = false; root.classList.add('on'); } };
  api.hide(); return api;
}
