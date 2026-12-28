# Space journey

An interactive 3D flight through space with real positions, built with Three.js. This sample covers stages 1 to 3: the launch from Kuwait, the atmosphere, Earth from space and the Moon.

Run it: `python3 -m http.server` in this folder, then open the address it prints. No build step.

## Where to change things

| Part | File |
|---|---|
| All the main numbers (speeds, place, brightness, timing) | `js/config.js` |
| Guided route | `js/route.js` |
| Moving, "Fly this way", "Back to route" | `js/flight.js` |
| Speed buttons | `js/speed.js` |
| Looking around and tapping | `js/look.js` |
| Info card texts and sources | `js/cards.js` |
| Sound | `js/sound.js` |
| Sky positions | `js/astro.js` |
| Atmosphere, Earth, Moon, stars | `js/atmosphere.js`, `js/earth.js`, `js/moon.js`, `js/stars.js` |
| ACM buildings, courtyard, plants | `js/campus.js` |
| Neighbourhood, palms, rocket | `js/ground.js`, `js/rocket.js` |
| Buttons and look of the page | `js/ui.js`, `index.html`, `style.css` |

## Sources

| What | Source | Terms |
|---|---|---|
| Earth by day | NASA Blue Marble Next Generation, December (Reto Stöckli, NASA Earth Observatory) | NASA, free to use with credit |
| Earth by night | NASA Black Marble 2016 (NASA Earth Observatory) | same |
| Moon colour and relief | NASA SVS CGI Moon Kit (LRO: LROC, LOLA) | same |
| Milky Way band | NASA/Goddard SVS, Deep Star Maps 2020. Gaia DR2: ESA/Gaia/DPAC | same |
| Clouds | NOAA GMGSI long-wave infrared, 28 Dec 2026 09:00 UTC | US public domain |
| Kuwait close up | Contains modified Copernicus Sentinel data 2026 (Sentinel-2) | free with credit |
| Stars | HYG v4.1, David Nash (astronexus) | CC BY-SA 4.0; `assets/stars.bin` is under the same licence |
| Building outlines | © OpenStreetMap contributors, via Overture Maps 2026-12-16 | ODbL; `assets/buildings.json` is under the same licence |
| ACM location | Overture Maps places: 29.167495 N, 48.099609 E | open data |
| Planets | JPL Approximate Positions of the Planets, Table 1 | NASA/JPL |
| Sun, Moon, Earth rotation | Astronomy Engine (Don Cross) | MIT |
| 3D engine | Three.js | MIT |

## Approximate or invented

- Building heights are estimates, because the source has none. The campus blocks were traced from a 10 m satellite image. Their style follows photos of the campus and the video on the college's website (used only as a reference, not copied into this project). Only one building of each kind is shown (`STYLE` in `js/campus.js`), with gardens in place of the others. Where each one stands, the courtyard, gardens and palms are our arrangement, and the signs are redrawn with a simplified emblem.
- Clouds near the poles and over northern Russia are continued from nearby, because the satellites have a gap there.
- The rocket, its stand and all the sounds are original. Real space is silent.
- The flight ends with the Sun behind you, so the Moon looks full whatever its phase from Earth.
- Open water in the wide Gulf view is Blue Marble, because Sentinel-2 scenes from different days do not match at sea.
- Earth is drawn as a sphere. Moon relief is strengthened 1.5 times so it can be seen.

## Checks

- `node --import ./tools/hook.mjs tools/check_sky.mjs`: our sky against NASA JPL Horizons
- `node --import ./tools/hook.mjs tools/check_route.mjs`: 144 flights over a year, for collisions and sudden moves
- `node tools/check_touch.cjs http://localhost:8000/`: touch, speed, cards, sound (needs Playwright)
