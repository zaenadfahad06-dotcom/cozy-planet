// The few things on screen: stage, distance, buttons.
export function makeUI(on) {
  const $ = id => document.getElementById(id), tap = (id, f) => $(id).addEventListener('click', f);
  const clock = h => { const m = Math.round(h * 60) % 1440, H = Math.floor(m / 60); return `${(H + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
  tap('launch', on.launch); tap('faster', on.faster); tap('slower', on.slower); tap('pause', on.toggle); tap('fly', on.fly); tap('back', on.back); tap('again', on.restart);
  tap('air', () => { on.air(); }); tap('sound', () => { const v = on.sound(); $('sound').setAttribute('aria-pressed', v); $('sound').setAttribute('aria-label', v ? 'Turn sound off' : 'Turn sound on'); $('soundText').textContent = v ? 'Sound on' : 'Sound off'; });
  const time = $('time'); time.addEventListener('input', () => { $('clock').textContent = clock(+time.value); on.hour(+time.value); });
  const cache = {}, text = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }, show = (id, v) => { if (cache['_' + id] !== v) { cache['_' + id] = v; $(id).classList.toggle('off', !v); $(id).inert = !v; } };
  const LY = 9.4607304725808e12, sig = (v, u) => `${v < 10 ? v.toFixed(1) : Math.round(v < 1e4 ? v : Math.round(v / 100) * 100).toLocaleString('en-US')} ${u}`;
  const dist = a => a > 1e6 * LY ? `${(a / LY / 1e6).toFixed(2)} million light-years` : a > .1 * LY ? sig(a / LY, 'light-years') : a > 1e9 ? sig(a / 1e9, 'billion km') : a > 1e6 ? sig(a / 1e6, 'million km') : a < .012 ? '0 km' : a < 1 ? `${Math.round(a * 1000)} m` : a < 100 ? `${a.toFixed(1)} km` : `${Math.round(a < 10000 ? a : Math.round(a / 100) * 100).toLocaleString('en-US')} km`;
  return { lost() { cache.note = null; $('note').textContent = 'The tablet ran out of graphics memory. Please reload the page.'; $('note').classList.remove('off'); }, update(s) {
    text('stage', s.name); text('num', `Stage ${s.stage} of 8`); text('distance', dist(s.alt));
    const g = s.mode === 'ground'; show('groundbar', g); show('flightbar', !g); show('fly', s.canRoam && s.mode !== 'return' && !s.ended || s.mode === 'free'); show('back', s.wandering); show('end', s.ended && s.mode === 'route');
    text('air', s.airOn ? 'Remove atmosphere' : 'Restore atmosphere'); text('rate', s.speed.stopped ? 'Stopped' : s.speed.chosen + '×');
    if (cache.st !== s.speed.stopped) { cache.st = s.speed.stopped; $('pause').classList.toggle('stopped', s.speed.stopped); $('pause').setAttribute('aria-label', s.speed.stopped ? 'Continue' : 'Stop'); }
    $('faster').disabled = s.speed.atMax && !s.speed.stopped; $('slower').disabled = s.speed.atMin && !s.speed.stopped;
    show('illus', s.stage === 7);
    if (s.note) text('note', s.note); show('note', !!s.note); } };
}
