# Space journey

An interactive 3D flight through space with real positions, built with Three.js. All eight stages: launch from Kuwait, the atmosphere, Earth and the Moon, the planets, nearby stars, nebulae, the Milky Way from outside, and Andromeda.

Run it: `python3 -m http.server` in this folder, then open the address it prints. No build step.

## Where to change things

| Part | File |
|---|---|
| All the main numbers (speeds, place, brightness, timing) | `js/config.js` |
| Guided route to the Moon | `js/route.js` |
| Order of the visits after the Moon, how close, how long | `VISITS` in `js/journey.js` |
| Positions, sizes and distances of everything | `js/places.js` |
| Planets, near stars, nebulae and galaxies | `js/planets.js`, `js/suns.js`, `js/clouds.js` |
| What a tap finds | `js/pick.js` |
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
| Stars | HYG v4.1, David Nash (astronexus) | CC BY-SA 4.0; `assets/stars.json` is under the same licence |
| Building outlines | © OpenStreetMap contributors, via Overture Maps 2026-12-16 | ODbL; `assets/buildings.json` is under the same licence |
| ACM location | Overture Maps places: 29.167495 N, 48.099609 E | open data |
| Planets | JPL Approximate Positions of the Planets, Table 1 | NASA/JPL |
| Sun, Moon, Earth rotation | Astronomy Engine (Don Cross) | MIT |
| Mercury, Venus, Jupiter, Saturn and rings, Uranus, Neptune | NASA/JPL Photojournal PIA17386, PIA23791, PIA07782, PIA11141, PIA11142, PIA18182, PIA01492 | NASA/JPL, free with credit |
| Mars | Viking MDIM 2.1 colour mosaic, NASA/JPL/USGS | public domain |
| Orion, Ring | NASA/ESA Hubble (full credits on the cards) | free with credit |
| Soul | PIA13014, NASA/JPL-Caltech/UCLA (WISE, infrared) | free with credit |
| Carina, Lagoon, Eagle, Helix, Bubble, Andromeda | NOIRLab (full credits on the cards) | CC BY 4.0; ours are adapted: stars removed, edges faded, resized |
| Milky Way from outside | PIA10748, NASA/JPL-Caltech/R. Hurt (SSC), an illustration | free with credit |
| 104,740 stars with distances | HYG v4.1 | CC BY-SA 4.0; `assets/deep/stars3d.json` and `star_names.json` are under the same licence |
| 3D engine | Three.js | MIT |

## Approximate or invented

- Building heights are estimates, because the source has none. The campus blocks were traced from a 10 m satellite image. Their style follows photos of the campus and the video on the college's website (used only as a reference, not copied into this project). Only one building of each kind is shown (`STYLE` in `js/campus.js`), with gardens in place of the others. Where each one stands, the courtyard, gardens and palms are our arrangement, and the signs are redrawn with a simplified emblem.
- Clouds near the poles and over northern Russia are continued from nearby, because the satellites have a gap there.
- The rocket, its stand and all the sounds are original. Real space is silent.
- The flight ends with the Sun behind you, so the Moon looks full whatever its phase from Earth.
- Open water in the wide Gulf view is Blue Marble, because Sentinel-2 scenes from different days do not match at sea.
- Earth is drawn as a sphere. Moon relief is strengthened 1.5 times so it can be seen.

- Scale is true everywhere; only the speed is exaggerated. The planets and stars are far apart, so the camera crosses the gaps very fast.
- Planet photos that show one side are continued around the back. Details are on each card.
- Nebula photos are flat. Their place, distance and width are real; the depth is an artistic interpretation. Distances marked "about" on the cards have a wide published range.
- The Soul Nebula's place in its photo was solved from four known objects, good to a few arcminutes. The Ring's size and angle were fitted to published values.
- Star surfaces are computed. Betelgeuse's radius (764 Suns) and distance (498 light-years) are uncertain.
- Between the nebulae the Milky Way band stays as seen from Earth.
- Star catalogues with distances thin out beyond a few thousand light-years, so the sky looks emptier there than it really is.

## Checks

- `node --import ./tools/hook.mjs tools/check_journey.mjs 6`: stages 4 to 8 on six dates, for collisions and sudden moves
- `node tools/check_deep.cjs http://localhost:8000/ 1` (then 2, 3, 4): touch, cards, free flight and speed in stages 4 to 8
- `tools/make_deep.py` shows how the images in `assets/deep/` were made. Its `.bin` output is then stored as base64 text in `.json` files

- `node --import ./tools/hook.mjs tools/check_sky.mjs`: our sky against NASA JPL Horizons
- `node --import ./tools/hook.mjs tools/check_route.mjs`: 144 flights over a year, for collisions and sudden moves
- `node tools/check_touch.cjs http://localhost:8000/`: touch, speed, cards, sound (needs Playwright)
