# Caddie Script

Caddie Script (`caddie-script`) is a browser-only, open-source pre-round golf game-plan compiler. Day 0 lays the foundation: a Vite + React + TypeScript PWA that loads a Queens Park Golf Course sample offline, parses OpenStreetMap golf geometry, and draws a clean 2D tee-to-green hole map.

There is no backend, no account system, and no API key.

## What Day 0 includes

- Instant offline load of Queens Park Golf Course, Geelong (`way/291588378`)
- OSM parser and local-metre projector in `src/lib/osm/`
- Overpass client that queries **one course bbox at a time**, with mirror fallback and `localStorage` cache
- Hole switcher (1–18), 2D SVG map, computed hole distance, metres/yards toggle
- Optional par and stroke-index fields stored in `localStorage` (Queens Park has no OSM scorecard tags)
- JSON / GeoJSON course-pack export and OSM or pack import

Later days plug into the same course-pack schema:

- Day 2: bag dispersion + Open-Meteo hourly wind
- Day 3: Monte Carlo aim optimizer
- Day 4: mobile swipe card, 1-line Apple Watch cue export, print-CSS pocket card

## Local development

```bash
npm install
npm run dev
```

Other commands:

```bash
npm test
npm run typecheck
npm run build
npm run build:sample
```

`npm run build:sample` regenerates `src/data/queens-park-pack.json` from `fixtures/queens-park-osm.json`.

## Data notes from the Queens Park snapshot

The bundled fixture is a live Overpass capture from 24 Dec 2026 (360 elements). The parser handles the quirks in that file:

- Duplicate Hole 15: keep the longest valid polyline (`way/988017971`, ~430 m), drop the 38 m stray
- No `par`, `handicap`, or `dist` tags: length comes from tee-to-green geometry
- Fairways, greens, bunkers, and tees have no `ref` / `hole` tags: features are matched spatially
- One extra unpinned practice green (`way/988017946`) stays unassigned
- No `golf=water_hazard` tags: `natural=water` river polygons are treated as penalty areas and clipped to the padded course bbox
- Tee tags are bare `golf=tee`

## Attribution

Golf geometry is derived from [OpenStreetMap](https://www.openstreetmap.org/copyright) and is available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). If you redistribute a derived course pack or map, keep the OSM attribution and ODbL terms.

Weather is not fetched in Day 0. When Open-Meteo is added, forecasts come from [Open-Meteo](https://open-meteo.com/) and are licensed under [Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

Caddie Script source is MIT licensed. See [LICENSE](LICENSE).
