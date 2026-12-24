# Caddie Script

Caddie Script (`caddie-script`) is a browser-only, open-source pre-round golf game-plan compiler. Day 0 lays the foundation: a Vite + React + TypeScript PWA that loads a Queens Park Golf Course sample offline, parses OpenStreetMap golf geometry, and draws a clean 2D tee-to-green hole map. Day 2 adds a bag dispersion profile, Open-Meteo hourly tee-time wind, and flat-2D wind physics on that same hole viewer. Day 3 adds a 2D Monte Carlo aim-point optimizer that recommends a club and aim line per hole. Day 4 rebuilds the shell as a mobile-first tee-box app and adds Watch cue export plus a printable pocket yardage card.

There is no backend, no account system, and no API key.

## What Day 0 includes

- Instant offline load of Queens Park Golf Course, Geelong (`way/291588378`)
- OSM parser and local-metre projector in `src/lib/osm/`
- Overpass client that queries **one course bbox at a time**, with mirror fallback and `localStorage` cache
- Hole switcher (1–18), 2D SVG map, computed hole distance, metres/yards toggle
- Optional par and stroke-index fields stored in `localStorage` (Queens Park has no OSM scorecard tags)
- JSON / GeoJSON course-pack export and OSM or pack import

## What Day 2 includes

- Editable bag in `src/lib/bag/`: carry and/or total, longitudinal/lateral SD, optional L/R bias, stored in metres in `localStorage`. Missing carry or total is auto-estimated from a club-category rollout table
- 1σ / 2σ dispersion ellipses and a seeded Gaussian shot sampler for Day 3 Monte Carlo
- Open-Meteo hourly tee-time wind (`wind_speed_10m`, `wind_direction_10m`, `wind_gusts_10m`, `precipitation_probability`) with `localStorage` cache and a manual override
- Flat-2D wind physics in `src/lib/physics/`: meteorological FROM direction decomposed onto the shot bearing, asymmetric carry delta, crosswind drift, and a plays-like distance
- Hole / Bag / Wind tabs, wind arrow on the 2D map, optional selected-club overlay

Wind model assumptions (no elevation DEM yet):

- Wind direction is meteorological FROM, 0° = north, clockwise
- Headwind costs `2.2%` of carry per m/s; tailwind returns `1.1%` of carry per m/s
- Crosswind drift (m) = crosswind (m/s) × carry (m) × `0.012`, signed so wind from the right pushes the ball left
- Plays-like distance = geometric length − carry delta, so into the wind adds metres

## What Day 3 includes

- Pure-TS optimizer in `src/lib/optimizer/`: surface classifier, Broadie-inspired strokes proxy, candidate generator, and seeded Monte Carlo engine
- Surface overlap priority: `water` > `green` > `bunker` > `fairway` > `wood` > `rough`
- Par inference from hole length when OSM and the scorecard have no par: `< 220 m` → 3, `< 430 m` → 4, otherwise 5. User-editable par always wins
- 2,000 deterministic shots per candidate, wind decomposed onto each candidate's actual aim bearing
- Strategy dial (`safe` / `balanced` / `aggressive`) persisted in `localStorage`
- Recommended Play card, map aim line / ellipses / shot cloud, and a 1-line cue string for Day 4 export
- `compileCourse()` helper that scores all 18 holes for later cue / print work

Carry / total assumptions:

- Driver 10% rollout, fairway woods 7%, hybrids 5.5%, long irons 5%, mid irons 3.5%, short irons 2%, wedges 1%, custom 4%
- `total = carry × (1 + rollout)` and `carry = total / (1 + rollout)`
- Wind physics and Monte Carlo always use effective carry, whether entered or estimated from total
- Day 2 `carryMetres` bags migrate as user-entered carry with estimated total

Strokes-proxy assumptions:

- Putting, fairway, rough, and bunker values follow Broadie's distance curve, lifted toward a mid-handicap amateur
- Water adds a +1 penalty and a 40 m recovery; woods add 48 m of recovery plus 0.62 strokes
- Full-shot lies get a +0.38 mid-handicap bump on top of the Broadie-shaped curve
- Blowup is an expected hole score of double bogey or worse, or a water / long wood recovery
- Safe weights blowup, penalty, and water/wood miss rate heavily; aggressive mostly chases expected strokes

## What Day 4 includes

- Mobile-first shell for `390×844` one-handed use: compact top bar, thumb-zone Play / Bag / Wind / Card tabs, and a Course & Data sheet
- Swipeable hole map with Cloud / Club / Clean overlays and a shot-target pill that stays off the scatter
- Compact Bag rows with Carry/Total estimates, Wind tee-time screen, and a 16-day Open-Meteo helper note
- `compileCourse()` powers the Card tab: 1-tap 18-line Apple Watch Notes export and an `@media print` pocket yardage card
- Desktop `≥ 1024px` keeps a centered shell and a 2-column Play split

Watch cues respect the current `m`/`yd` toggle, strategy dial, and tee-time wind header. Print cards include inferred vs user par, plays-like distance, miss/hazard, and OSM ODbL + Open-Meteo CC BY 4.0 attribution.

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

Hourly tee-time forecasts come from [Open-Meteo](https://open-meteo.com/) and are licensed under [Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

Caddie Script source is MIT licensed. See [LICENSE](LICENSE).
