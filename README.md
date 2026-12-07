# Hex Mirror Atlas

Interactive historical map and information hub for the Hex Mirror Galaxy.
Pick a historical event and the 2D galaxy map shows how the galaxy looked at that
moment. Each marker opens more information.

> **Status: first prototype** (plan §12, "First Development Goal").
> All content in `src/data/` is **temporary sample data** for testing and is not
> official lore. Real names used so far (Hex Mirror, Black Eye Matter) only have
> placeholder descriptions.

## Running it

Requires **Node.js 22.12 or newer** (`node --version`). With an older Node, npm fails or the build
cannot find its native bundler binding.

```bash
npm install
npm run dev        # local site at http://localhost:5173
npm test           # timeline, history replay and data checks
npm run build      # static site in dist/ (works from any sub-path)
```

## What works now

| Area | In this prototype |
| --- | --- |
| Map | SVG galaxy map with zoom and pan (mouse, touch, + / − / reset buttons), orbital paths, coordinate grid, image slots for objects |
| Calendar | Year / Month / Day display in the header, timeline and panels (placeholder rules) |
| Timeline | First / Previous / Next / Latest, playback, date track, searchable event list |
| Historical states | The map is rebuilt from the initial state plus every change up to the selected date |
| Markers | Event, location, character, log and project markers; overlapping markers open a chooser |
| Information panel | Title, date, category, text, images, map changes, history, related entries, links |
| URLs | Shareable: `#/map?event=sample-evt-003&entry=planet-a` |
| Keyboard | ← / → previous or next event, Home / End first or latest event, Esc closes |

Database, Projects and About are placeholder pages for later phases.

## Images: flexible containers, no generated art

The atlas never generates images. Every place an image can go is an **image slot**.
An empty slot shows a dashed frame. Once a file is added, the frame and its
container take the image's real aspect ratio, so artwork is never cropped or stretched.

**Adding an image**

1. Put the file in `public/images/`, in any sub-folder (for example
   `public/images/planets/planet-a.png`).
2. Set the path in the JSON without `public/`, for example `"image": "images/planets/planet-a.png"`.
   Full `https://` URLs also work.

**How containers adapt**

| Main image shape | Information panel layout |
| --- | --- |
| Panoramic (≥ 2:1) | Image on top, wider panel (580px) |
| Landscape | Image on top (460px) |
| Square | Image on top, height capped (460px) |
| Portrait | Image beside the text, wider panel (700px) |
| Very tall (< 3:5) | Narrow image column beside the text (640px) |
| No image yet | Empty slot on top (440px) |

Images stay uncropped: when the height must be capped, the width shrinks to match.
Gallery images (every image after the first) form rows where each tile's width follows its image's shape.
On phones the panel becomes a bottom sheet with the image on top.

**Images on the map.** Planets, the pre-Shatter Hex Mirror object, Black Eye Matter
and other celestial objects are images too (`bodies.json` → `map.image`). `map.size` is a
square box in map units; the image is fitted inside it, so a wide or tall object keeps its shape
and its labels and rings follow the real outline. An object can have a different image per
status (`map.statusImages`, e.g. infected / recovered). If an object has no `images` of its own,
its map artwork is also shown as the main image in its information panel.

**Trying an image without editing JSON.** Every empty slot has a **Try an image…** button.
It shows a local file in that slot (and on the map, for an object's artwork). Nothing is uploaded or saved,
and reloading the page clears it. Use it to check how a piece of art fits before adding it.

**Before launch**, set `"showImagePlaceholders": false` in `src/data/site.json`. This hides empty
slots and the preview button from visitors. A header logo can be set with `"logo"` in the same file;
it keeps its own aspect ratio.

## Editing content

All lore lives in JSON files in `src/data/`. No code changes are needed to add content.

| File | Contents |
| --- | --- |
| `site.json` | Title, map size, playback speed, status colours, image-slot switch |
| `calendar.json` | Calendar rules: months and days per month (**placeholder**) |
| `initial-state.json` | What is on the map before the first recorded event |
| `events.json` | Historical events and the map changes each one makes |
| `bodies.json` | Planets and celestial objects (drawn as images on the map) |
| `locations.json` | Countries, cities, facilities (shown as markers) |
| `characters.json`, `logs.json`, `projects.json` | Other entry types |

Every entry has an `id` that is **unique across all files**. Entries link to each other with
`related: ["id", …]`. Common fields: `title`, `summary`, `body` (list of paragraphs),
`images` (`[{ "src", "alt", "caption", "credit" }]`), `links` (`[{ "label", "url" }]`).

### Events and map changes

```json
{
  "id": "sample-evt-005",
  "title": "Sample Planet B forms",
  "date": { "year": 3, "month": 2, "day": 20 },
  "summary": "Short description.",
  "at": { "on": "planet-b" },
  "changes": [
    { "op": "appear", "target": "planet-b", "at": { "around": "hex-mirror-remains", "radius": 520, "angle": 200, "path": true } },
    { "op": "disappear", "target": "fragment-b" },
    { "op": "move", "target": "fragment-c", "at": { "x": 300, "y": -120 } },
    { "op": "status", "target": "planet-a", "status": "infected" }
  ]
}
```

- `at` on the event is where its own marker appears while its date is selected.
- **Placements:** `{ "x", "y" }` are absolute map coordinates, with (0, 0) at the centre and y increasing downward.
  `{ "around", "radius", "angle", "path" }` positions relative to another object; the angle is in
  degrees, 0 = east, 90 = south, and `"path": true` draws the orbit. `{ "on": "id" }` pins a marker to an object.
- **Change types:** `appear`, `disappear`, `move`, `status` (use `"status": null` to clear).
  Statuses need a style in `site.json` → `statuses`.
- The map depends only on the **date**: all changes up to and including that date are applied.
  Events that share a date share one map state; switching between them only changes the information shown.
- Things stay on the map until an event removes them, so permanent locations stay visible.

### Checking your edits

`npm test` validates the data: duplicate IDs, broken references, dates outside the calendar, unknown
statuses, and that every event replays without problems. While `npm run dev` is running, problems are
also shown in a red banner at the top of the page and in the browser console.

## Project structure

```
src/
  data/         JSON content (lore) and its loader
  lib/          Logic with no UI: calendar, timeline, history replay, map model, validation, images, routing
  components/   React components: map, timeline, event list, information panel, image slots
  styles/       Design tokens (colours, fonts)
  test/         Vitest tests
public/images/  Your artwork (referenced from the JSON)
```

Historical data is kept separate from the visual components, so the map design can change
without touching the lore files.

## Roadmap (from the development plan)

- [x] Phase 1: Foundation (project, page layout, navigation, visual style)
- [x] Phase 2: Galaxy map (objects, orbital paths, zoom and pan)
- [x] Phase 3: Timeline (date display, event navigation, event list, sorting)
- [x] Phase 4: Historical states (prototype level)
- [~] Phase 5: Markers and entries (prototype level; Database page still to come)
- [~] Phase 6: Search and links (event search and shareable URLs work; full-entry search, Projects page still to come)
- [ ] Phase 7: Final polish (mobile, accessibility, performance, visual details)

## Open questions

- Calendar rules: how many months there are, the days in each, month names, and any era or negative-year convention.
- Real events, dates and map positions to replace the sample data.
- Where the official GEEDRO project links should point.
