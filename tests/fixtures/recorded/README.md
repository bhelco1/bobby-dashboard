Real responses from the external services the pages call, served to the tests by `tests/support/offline.js` (see `tests/support/recordings.js` for which URL each came from). Re-record with `node scripts/record-fixtures.js` (or name files to record only those), then run `npm test`.

- `official-joke-random.json` was recorded on 2026-11-29 from the Wayback Machine's raw capture of the live endpoint (`https://web.archive.org/web/20261022071842id_/https://official-joke-api.appspot.com/jokes/random`) because the API returned 503 that day; the script records it from the live API.
- `chart.umd.min.js` is Chart.js 4.4.1 (MIT licence, Chart.js contributors), as served by cdnjs to `testing.html`.
