# Howfar

Drop in a Google Timeline export, pick trips, and save a minimal black or white film of your year.
Everything runs in the browser. There is no server and the file is never uploaded.

    npm install
    npm run dev      # http://localhost:5177
    npm test
    npm run build    # static site in dist/, can be hosted anywhere
    npm run deploy   # test, build and publish to Cloudflare (needs wrangler login)

## How it fits together

| File | Job |
| --- | --- |
| `src/parse.ts` | Reads Android, iPhone and older Takeout exports into one shape |
| `src/trips.ts` | Finds home, trips, stops and yearly totals |
| `src/film.ts` | Timing, camera, label placement |
| `src/render.ts` | WebGL2 globe, borders, routes, vehicles |
| `src/overlay.ts` | All type, drawn on a 2D canvas over the globe |
| `src/music.ts` | The score, synthesised in the browser |
| `src/export.ts` | MP4 through WebCodecs (mediabunny) |
| `src/worker.ts` | Reads the file off the main thread |
| `tools/build-data.ts` | Rebuilds the map, border and city files in `public/data` |

`public/data/vehicles.bin` and `src/vehicles.json` hold the vehicle models. They were made separately and have no build script here.

## Privacy

Trips start, end and stop at city centres. Where no city is close, the point is blurred to a grid of about 10 km.
Path points within 2.5 km of home, work and other frequent places are dropped. A place counts as frequent if Google labels it so, or if it was visited on five or more days.
Map and city files cover the whole world, so loading them reveals nothing about the user.
A Content-Security-Policy in `index.html` blocks requests to other sites.

## Before a public launch

- The site address is set once, as `SITE` in `vite.config.ts`. Change it when the domain changes; `public/og.jpg` is the link preview picture.
- Map shapes come from amCharts geodata, whose free licence asks for a visible credit link (see `public/data/AMCHARTS-LICENSE.txt`). The page links to them and the end of every film names them, but a video cannot carry a link. Ask amCharts whether that is enough, or buy a licence.
- City names are from GeoNames (CC BY 4.0), which also needs credit; it is given in the same two places.
- India's own view of its borders is used when home is in India; an international view otherwise.

## License

The code is [MIT](LICENSE). These files are not covered by it:

- `public/data/world.json`, `world-in.json` and `states.json` are made from amCharts geodata and stay under the [amCharts license](public/data/AMCHARTS-LICENSE.txt).
- `public/data/cities.txt` is made from [GeoNames](https://www.geonames.org/) data, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
