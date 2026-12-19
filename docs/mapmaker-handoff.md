# Moons of Ganthia ↔ MapMaker: hand-off

Written 2026-12-18 for a MapMaker session picking up this work. It records what was built in both
repositories, the data passed between them, and what is still open. Read it, then
`docs/ley-power.md` in wonderdraft-pipeline for the MapMaker side in full.

## The two repositories

| | Path | Branch and state (2026-12-18) |
|---|---|---|
| Moons of Ganthia viewer | `/Users/conley/dev/moons-of-ganthia` | `main` at `5428ada`, pushed. Pushing `main` redeploys the public site |
| MapMaker (wonderdraft-pipeline) | `/Users/conley/dev/wonderdraft-pipeline` | `integrate-1203c`; the ley-power work is the two newest commits, `8ed7c1484` (code) and `2f3deba76` (`master_data/ley_lines.geojson`). **Not pushed.** That branch carries other work too |

The viewer simulates Ganthia's ten moons (eight still in the sky) and their ley lines. A ley line is
the ground track under a moon from noon on the 18th to noon on the 23rd of its month, and the tracks
repeat every year. The viewer runs at https://moons.dragonlampart.com (player edition, no Amber Moon);
the DM edition is a private claude.ai artifact. The design record is the doc "Moons of Ganthia: Engine
and Design Record", https://claude.ai/artifact/Aj6wfniLdqVCmP8ubkDWZ9 (decision log, rows 1–38).

## Rules both sides keep

- **MapMaker's coordinates are the source of truth.** CRS84 degrees, Rega at longitude 0 (the
  `georef_anchor`). Dirole is at 41.474664°N, 4.215117°E, its point in
  `master_data/settlements.geojson`. Rega is at 41.541151°N, 0.048233°W.
- **One sphere.** The viewer's planet radius is MapMaker's world sphere: 69 miles to a degree
  (`pipeline/earth/frame.py` `WORLD_R_MI`, 3,953.36 mi, 6,362.4 km). In the viewer this is `R_PLANET`
  in `src/core.js`.
- **Ley power is MapMaker's job.** The viewer only exports the lines (the user's decision).
- Inside the viewer, longitudes count from Dirole's meridian (`lst()` is Dirole's sidereal time).
  `toMapLon()` / `fromMapLon()` in `src/core.js` convert to and from MapMaker's longitudes.

## Data passed between them

### Viewer → MapMaker: the ley lines

`node tools/export_ley.js [out]` in the viewer writes `exports/ley_lines.geojson` (gitignored there,
about 249 KB). MapMaker keeps a tracked copy at `master_data/ley_lines.geojson`; today the two are
byte-identical. A FeatureCollection in CRS84; `metadata` gives the CRS, Dirole's position, the radius
and the time convention. Features, told apart by `properties.kind`:

- `ley_line` (8): one MultiLineString per moon, split at ±180°. `properties.parts[i]` holds per-point
  arrays `t` (day of the 400-day year; 0 = midnight starting the 1st of Blackmoon at Dirole),
  `width_mi` (1 to about 1.9) and `alpha` (0–1, the fade at each end of the five-day window). Also
  `moon`, `key`, `month`, `color`, `t_start`, `t_end`, `t_closest`, `width_max_mi`.
- `ley_closest` (8): the ground point under each moon at closest approach (MapMaker does not use it yet).
- `ley_crossing` (141): one point per place where two lines cross: `moons`, `keys`, `t` (when each
  line passes), `width_mi`, `alpha`, `nearest_place`, `nearest_place_mi`. The Black–Red crossing is
  0.1 mi from Dirole.

Every point matches the viewer's own track to within 0.0000005°.

### MapMaker → viewer: the places

`node tools/import_places.js [settlements.geojson]` in the viewer copies MapMaker's settlements
(category `settlement`: 3 capitals, 8 cities, 19 towns, 61 villages = 91) from
`../wonderdraft-pipeline/master_data/settlements.geojson` into `src/places.js`, which is committed and
built into both editions. Inns, mines, ruins, landmarks and landforms are left out on purpose: the
player site is public and some may be DM secrets.

## What was built

### In the viewer (moons-of-ganthia)

- **Place picker** (`99c28ee`): a Place control beside Lat. Picking a settlement sets the observer's
  latitude and longitude (`frame(t, lat, lon)`); the moon list, sky and the ley map's marker follow.
  The clock stays on Dirole time; the Sky caption adds local time, e.g. "1:34 AM at Fairwinds
  (12:00 AM Dirole)". Dragging Lat switches Place to Custom and keeps the longitude.
- **Whole model in `src/core.js`** (`5428ada`): the Amber Moon (DM only, between `/*@dm*/` markers)
  and brightness (`moonMag`, `ALBEDO`) moved out of `app.js`. The Amber functions take the year and
  Moon Lure total as arguments. Node can `require('./src/core.js')` for everything.
- **Crossings in the export** and **MapMaker's radius** (`5428ada`). Changing the radius moved no
  ley line, crossing or check; only the Moon Lure contact distance changed (7,177 → 7,168 km).
- Earlier the same day (`690ae07`): the move to MapMaker's coordinates, Black and Red tilts re-tuned
  to 43.6471° and 58.0807° so both lines still cross Dirole, the Amber Moon pass re-solved to 3:54 PM
  on the 40th of Violetmoon over Dirole's new zenith.

### In MapMaker (wonderdraft-pipeline, `8ed7c1484`, `2f3deba76`)

**View ▸ World Overlays ▸ Ley Power.** Full write-up: `docs/ley-power.md`. In short:

- Power = Σ over lines of strength ÷ max(d, half the line's width)², d the great-circle distance on
  MapMaker's sphere; strength = width × alpha at the line's nearest point. Unit: 1.0 is the power one
  mile from a one-mile-wide line at full strength. Numbers in `config/ley_power.json`.
- A world heat picture at 0.1° per cell, plus a 0.02° picture over [-20, 5, 65, 80] (every
  settlement); all 141 crossings labelled; a panel of the 12 strongest crossings and settlements.
- Today's results: strongest crossing Blue × Red, 6.90, at 38.3503°N, 75.7072°W; Black × Red at
  Dirole 5.44; Dirole is the strongest settlement (5.44), next Regalion (0.43).
- Code: `pipeline/mapmaker/ley_power.py`, `tools/build_ley_power.py`, `tools/mapmaker.py`
  (`/api/ley_info`, `/ley_power.png`, `/ley_power_detail.png`), `tools/mapmaker/js/ley.js`, menu
  entries in `mapmaker-app/src-tauri/src/main.rs`, `view.js`, `shell.js`, `help.js`.
- Checks: `tests/test_mapmaker_ley_power.py`, browser check `tools/mapmaker_ley_check.js`
  (`tools/mapmaker_checks/run.py --only ley`). The session that built it reported the suite and
  checks passing, apart from failures it attributed to machine load that passed on re-run.

## Refreshing after a change

- **Ley lines changed** (any orbital constant, tilt or pass day in the viewer's `src/core.js`):
  1. In moons-of-ganthia: `node tools/export_ley.js`
  2. In wonderdraft-pipeline:
     `python3 tools/build_ley_power.py --src ~/dev/moons-of-ganthia/exports/ley_lines.geojson`
     (or set `ley_lines_src` in `config/local.json` and drop `--src`). It copies the export into
     `master_data/ley_lines.geojson` and redraws the pictures (about 17 s).
  3. Commit `master_data/ley_lines.geojson` on its own (code and `master_data/` never share a commit).
  4. In a running MapMaker, toggle the layer off and on.
- **Settlements changed in MapMaker**: in moons-of-ganthia run `node tools/import_places.js`, then
  `python3 build.py`, and commit `src/places.js` and `site/index.html`. Settlement power in MapMaker is
  recomputed from the store each time the layer is turned on.
- **Dirole moved in MapMaker**: update `DIROLE_LAT` / `DIROLE_LON` in the viewer's `src/core.js`, then
  re-run `tools/tune2.js` / `tools/fine2.js` (Black and Red) and `tools/solve.js` (Amber Moon) and paste
  the new values in; see the viewer's README.

## Open items

- **MapMaker.app not rebuilt.** The menu item works in the browser editor (`tools/mapmaker.py`); the
  Tauri app needs `cargo tauri build --debug --bundles app` (see MAPMAKER.md "Build number").
- **`integrate-1203c` not pushed**, and it carries other work besides ley power. Push or cherry-pick
  only on the user's say-so.
- **The MapMaker MCP server** failed to connect from the viewer's session (CONNECTION_CLOSED); the
  work went through the repo and the local editor.
- **DM artifact behind**: the private DM edition on claude.ai predates the Place picker; republish
  `dm/moons-of-ganthia.html` from the viewer when wanted.
- Ideas not started (none requested yet):
  - Ley power at a given date: today's layer sums every line all year round; the export's `t` arrays
    would let MapMaker show power only for lines whose window is open on a chosen day.
  - Show `ley_closest` points in MapMaker.
  - Offer landmarks in the viewer's Place picker for the DM edition only.
