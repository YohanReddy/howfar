# Howfar

Drop in a Google Timeline export, pick trips, and save a minimal black or white film of your year.
Everything runs in the browser. There is no server and the file is never uploaded.

    npm install
    npm run dev      # http://localhost:5177
    npm test
    npm run build    # static site in dist/, can be hosted anywhere
    npm run deploy   # build and publish to Cloudflare (needs wrangler login)

## How it fits together

| File | Job |
| --- | --- |
| `src/parse.js` | Reads Android, iPhone and older Takeout exports into one shape |
| `src/trips.js` | Finds home, trips, stops and yearly totals |
| `src/film.js` | Timing, camera, label placement |
| `src/render.js` | WebGL2 globe, borders, routes, vehicles |
| `src/overlay.js` | All type, drawn on a 2D canvas over the globe |
| `src/music.js` | The score, synthesised in the browser |
| `src/export.js` | MP4 through WebCodecs (mediabunny) |
| `src/worker.js` | Reads the file off the main thread |
| `tools/build-data.mjs` | Rebuilds the map, border and city files in `public/data` |

`public/data/vehicles.bin` and `src/vehicles.json` hold the vehicle models. They were made separately and have no build script here.

## Privacy

Trips start, end and stop at city centres. Path points within 2.5 km of home, work and other frequent places are dropped.
Map and city files cover the whole world, so loading them reveals nothing about the user.
A Content-Security-Policy in `index.html` blocks requests to other sites.

## Before a public launch

- Map shapes come from amCharts geodata, whose free licence asks for a visible credit link (see `public/data/AMCHARTS-LICENSE.txt`). Check whether that covers videos people save, or buy a licence.
- City names are from GeoNames (CC BY 4.0), which also needs credit.
- India's own view of its borders is used when home is in India; an international view otherwise.
