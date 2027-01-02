# Via San Sisto, Vasto, June in the 1990s

Four places on one 12 km map: the lane and No. 2, Punta Aderci, the old town and the marina. The buttons jump between them; flying gets you there too.
A walkable 3D scene drawn with the painterly renderer from `../highlands` (copied, not linked).

    npm install
    npm run dev      # http://127.0.0.1:5181

Online at https://fevangelista.github.io/vasto-1994/ (about 30 MB to load; best on a computer, since walking uses the keyboard). Every push to `main` publishes it again.

## Map mode

The View / Map switch at the top (or N) turns the whole view into a map: the 1994 aerial photo the ground itself is drawn from. The world goes on underneath.
W, A, S and D walk you up, left, down and right on it, and the map follows until you drag it. Click a spot, then "Go here", to be taken there: on foot inside
the four detailed places, in the air elsewhere. The small map in the corner opens it too.

The photo is black and white, 0.75 m a pixel over the city, San Sisto and Punta Aderci, 2 m elsewhere. The open sea is evened out and, where nobody
photographed it, filled in. Street names are today's, from OpenStreetMap; they are written only where a street shows in the 1994 photo or runs between houses that stood then.

## What is measured and what is imagined

| Measured | Source |
|---|---|
| Fields, olive positions, which houses stood | 1994 aerial photo, Geoportale Nazionale (Ministero dell'Ambiente) |
| House footprints, roads | © OpenStreetMap contributors, ODbL |
| Terrain, sea, skyline of the Maiella | Terrain tiles (AWS open data, Terrarium) |
| No. 2: bays, vaults, fins, front, steps, gate, firs, roses, paving | Family photographs (2003) and 2025 street and aerial views, in `references/` |
| The casa abbandonata | Its front is two 2004 photographs, straightened by `tools/casa.py`; size from the 1994 photo |
| Red lamp poles, cypress hedges, cane, brambles, ruin | 2004 photographs |
| Dalmatian, grey cat | 2002 photograph |
| Punta Aderci, old town, marina | Positions from the map and the 1994 photo; shapes and colours from photographs of 2015 to 2024, listed in `PHOTOS.md` |
| Downtown: houses, windows, doors, balconies, roofs | Footprints from the map, fronts read off ten oblique aerial photos lined up with it (to about 1 to 2 m, 2 to 4 m at the south end) |

Downtown, about 120 fronts are read from those photos, and some 55 more are written by hand to match them where the view was poor. The others (most west fronts, many south ones, the alleys and the far north) are made up in the same style, and ground floors the photos hide are too. Heights come from counting floors. Wall and roof colours are today's.
Left out as newer: solar panels, café tents, cars, the roundabout, the bike lane. The east one of the twin palazzi on Corso Italia is missing from the map and was placed from the photos.

Guessed in the new places: the exact ornament of the pink palazzo, umbrella colours in the 1990s
(the 1994 photo shows the rows, not the colours), the shape of the headland and valley at Punta Aderci (the elevation data misses them), and the
log railing there, which may be newer: the nature reserve dates from 1998. At No. 2: the line of the netted fence.

From memory: the side yard south of No. 2, about 5 m deep, with a cone-shaped conifer, a mandarin, a fig and a lemon from the lane back, then open space. Recent street photos set the size of the paved front (the grass starts where it ends), the south wall's windows and the old villa straight across the lane; the villa's two far sides and its ground floor are guesses.

Imagined: the back and north side of No. 2, the kitchen garden and where it lay (it was moved off the drive that shows in the 1994 photo), the crop in the field to the east,
what the long building and the white rows to the south were (drawn as a shed and plastic tunnels), the red cat, neighbours' house colours and windows,
the exact spot of the ruin (placed on a pale mark in the 1994 photo). The Vespa comes from an older photo, the Fiesta from 2004.
Fava beans are near the end of their season in June, so the lower pods are already black.

`tools/map.py <sources> public/data` cuts the map from the same photo tiles (run `prep.py` first); `src/map.js` draws it.
`tools/casa.py references public/data/casa.jpg` rebuilds the casa's front.
`tools/prep.py <sources> public/data` rebuilds the data; it needs numpy, scipy and Pillow, and in `<sources>` the folders `ortho/` (1994 photo tiles), `dem/` (terrain tiles) and `osm/` (`big.json` covers the wide map, `courts.json` the buildings around a courtyard).
`src/centro.js` builds downtown from `public/data/centro.json`: one entry a house, each front written as storeys from the ground up, bays left to right (`gDg|wbw`; the letters are in `front()`). The castle, Santa Maria Maggiore, Palazzo d'Avalos, the piazza church and the Loggia Amblingh wall are modelled there by hand.
`src/shape.js` corrects the ground by hand (harbour, dunes, the drop below the Loggia).
`src/places.js` holds Punta Aderci, the old town's pink palazzo and squares, and the marina, `src/horse.js` the horse.
`src/around.js` corrects the modern map close to No. 2 from the 1994 photo: the clearing and track, the drive, open fields, the unfinished road, the nursery.
R gets on and off the red Vespa parked outside the fence of No. 2 (W go, S brake, A and D steer); `src/ride.js` is how it rides. It can go anywhere on the map.
`src/porto.js` is the harbour at Punta Penna, laid out from the 1994 photo; `src/lido.js` is Lido Fernando.
Space jumps (about 1.1 m) and E climbs what is in front of you, up to 4.2 m: fences, walls, cars, tables, the terrace, and olives, oaks, figs and firs up to the fork.
`src/collide.js` holds everything solid, each shape with the height of its top; people step over 0.42 m, animals go round anything above a kerb.
`src/no2.js` is the house, `src/place.js` lays out the yard and lane, `src/animals.js` has the dog and cats (`COATS` sets their colours).
