# Internal interface (binding for all files)

Project: Android app "Packet Radio Nodes", WebView shell + HTML/JS UI.

## Data (CSV)

`data/nodes.csv`, semicolon-separated, header (exactly this order):

```
callsign;qth;freq;baud;comment;lat;lon;port;type;software;reported;band;mode;modulation;bitrate;usage
```

- `callsign`: node name (e.g. `KC4NWK-7`)
- `qth`: Maidenhead locator or `lat, lon`
- `freq`: frequency in MHz as a decimal number with dot (empty if unknown), e.g. `144.95`
- `baud`: baud rate as a number (empty if unknown), e.g. `1200`
- `comment`: comment (semicolons and line breaks replaced by spaces)
- `lat`, `lon`: decimal degrees with dot or empty
- `type`: `node`, `digi` or `bbs`
- `software`, `reported`, `band`, `mode`, `modulation`, `bitrate`, `usage`: additional info

Generated from `https://nodes.ukpacketradio.network/api/nodedata` (the data source of
`https://nodes.ukpacketradio.network/ports.html`). The API provides per node
`location.coords` (also for locator entries) and `ports[]` with `id`, `freq`, `baud`,
`comment`, `mode` etc.
If `freq`/`baud` are 0, supplement from the comment (e.g. "145.030 MHz 1200 bps").

Additionally generated: `www/nodes-data.js` with

```js
window.NODES_CSV = "..."; // JSON.stringify(csvText)
```

## JS module `www/nodes.js` (classic script, no ES module)

Attaches everything under `window.Nodes`:

- `parseCsv(text)` → array of row objects with the CSV columns above; `lat`/`lon` numbers or `null`; empty fields → `""`.
- `gridToLatLon(locator)` → `{lat, lon}` or `null` (Maidenhead 4/6/8 chars, upper/lower case).
- `distanceKm(lat1, lon1, lat2, lon2)` → number (Haversine, km).
- `classify(rowOrPort)` → `"node" | "digi" | "bbs"`; BBS on `bbs|mailbox|bulletin`, digi on `digi|digipeat`, otherwise `node`.
- `rowsFromApi(json)` → rows in the same format as `parseCsv` (for live refresh).
- `sortByDistance(rows, lat, lon)` → new array, ascending distance; rows without coordinates last, otherwise stable.
- `formatFreq(row)` → e.g. `"144.95 MHz"` or `"—"`.

## Native bridge `window.AndroidBridge` (Java, package `biz.aventer.packetnodes`)

- `getLastLocation()` → JSON string `{"lat":number|null,"lon":number|null,"accuracy":number|null,"source":"gps|network|none"}` (synchronous).
- `refreshLocation()` → void; fresh native location (runtime permission `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION`), then callback `window.onLocation(JSON string)` on the UI thread. On error/denial `{"lat":null,"lon":null,"error":"..."}`.
- `request(id, method, url, headersJson, body)` → void; HTTP in the background, callback `window.bridgeCallback(id, ok, status, responseText)` on the UI thread.
- `getAppVersion()` → string.

The UI defines `window.onLocation` and `window.bridgeCallback` globally and handles
manual locator (`localStorage["packetnodes.qth"]`) as a fallback.

## UI

`www/index.html`, `www/styles.css`, `www/app.js`; German-language, dark ham radio design.
Display per entry: name, QTH, distance, frequency, baud, comment; filter chips
All/Nodes/Digipeaters/BBS, search, refresh button, QTH input, detail expand.

## Grouping / radio service (extension)

- `Nodes.serviceForFreq(value)` → `"cb" | "ham" | "other"`; input MHz (number or string).
  CB: 26.5–27.99 MHz. Amateur radio: 1.8/3.5/5/5.33/7/10/14/18/21/24.89/28 MHz,
  50/144/430/1240/2300/3400/5650/10000/24000 MHz with the usual bandwidths.
- `Nodes.groupStations(rows)` → array of stations:
  `{callsign, qth, lat, lon, type, software, reported, ports:[{freq, baud, comment, port,
  band, mode, modulation, bitrate, usage, service}]}`.
  Only ports with `freq > 0` are taken over; stations without frequency are dropped entirely.
  Station `type`: `bbs` > `digi` > `node`, computed across **all** rows of the callsign
  (including frequency-less ports), while `ports[]` contains only frequency-bearing rows.
- UI: second filter `state.service` (`all|ham|cb`) next to `state.filter` (`all|node|digi|bbs`).
  The service filter applies to ports (only show matching frequency/baud pairs), the type filter
  applies to stations. An entry without a frequency is never displayed.
- Frequency and baud belong together as a pair and are displayed together per port.

## 24h refresh lockout

- `tools/fetch_nodes.py`: before fetching, it checks `data/.last-update` (Unix seconds).
  If the file is younger than 86400 s, **nothing** is downloaded and the existing
  CSV/JS stays untouched; output `SKIP: ...`. With `--force` (Makefile:
  `make data FORCE=1`) it fetches anyway. After a successful fetch the
  timestamp file is written; on errors it stays unchanged.
- App: `localStorage['packetnodes.lastUpdate']` (epoch ms) is set on every successful
  live refresh. The **Refresh** button calls the API at earliest
  24 h later again; before that a message with the remaining time appears. The live cache
  (`packetnodes.live`) is likewise valid for 24 h. Only then is the embedded
  CSV used as the basis again.
- i18n: new key `refreshWait` with placeholder `{wait}` (e.g. "23h 30min").
- `make csv` converts the current `data/nodes.csv` into `www/nodes-data.js` without any
  network access. It is a prerequisite of `$(APK)`, therefore `make build`,
  `make install` and `make apk` always bundle the latest CSV contents.
- API rows are merged, not substituted: `mergeRows(base, incoming)` drops base rows
  whose callsign occurs in `incoming` (case-insensitive), keeps all other base rows and
  appends all incoming rows. A `bbs`/`digi` type set in the base rows is copied onto
  incoming rows of the same callsign so manual classification survives a refresh.
  `bridgeCallback('nodes-*')` stores the merged rows in `state.rows` and in `packetnodes.live`.

## Language / theme (system settings)

- `AndroidBridge.getSystemPrefs()` → JSON string
  `{"language":"de-DE","dark":true}`; `language` from `Locale.getDefault().toLanguageTag()`,
  `dark` from `Configuration.UI_MODE_NIGHT_MASK == UI_MODE_NIGHT_YES`.
- JS reads the settings at startup and on `focus`/`visibilitychange`; without bridge,
  fallback to `navigator.language` and `matchMedia('(prefers-color-scheme: dark)')`.
- Supported languages: `de`, `en`, `fr`, `es`, `it`, `nl` (prefix mapping to
  `navigator.language`/language tag). Unknown languages → `en`.
  `document.documentElement.lang` is set; **all** strings including status,
  badges and detail fields are re-translated when the language changes.
- Theme: `document.documentElement.dataset.theme = 'dark' | 'light'`. CSS default
  stays dark; `[data-theme="light"]` overrides the color variables. No
  manual toggles in the UI. Status bar color is adapted natively to the theme.
- A change of the system setting while the app is open is picked up at the next
  focus/resume; Android recreates the activity on language/theme change,
  which makes the UI reload anyway.

## Map (OpenStreetMap / Leaflet)

- Leaflet is bundled locally under `www/vendor/leaflet.js` and `www/vendor/leaflet.css`
  (no CDN); tiles from `https://tile.openstreetmap.org/{z}/{x}/{y}.png`
  with attribution "© OpenStreetMap contributors". Markers are `L.circleMarker`
  (no image icons needed), color per type: node=`--cyan`, digi=`--amber`, bbs=violet.
- DOM (hard-wired IDs): `#btn-map` (visible only in portrait), `#map-pane`,
  `#map`, `#btn-map-back` (portrait map view only), `#map-offline`.
  `#list`, `#empty`, `#btn-more` remain unchanged. Leaflet is loaded before `app.js`.
- `isLandscape()` = `matchMedia('(orientation: landscape) and (min-width: 700px)')`.
  Landscape: list left, map right (`#app`/`main` as row layout via CSS).
  Portrait: `#map-pane` hidden by default; `#btn-map` opens the map view,
  `#btn-map-back` closes it. A click on a node must **not** trigger any
  selection/highlight in portrait (detail expand remains allowed).
- Selection in landscape: `state.selected` (callsign). Click on map or list sets
  the selection; the map (`.selected` class on the node's map marker) and the
  list row (`.selected`) are highlighted with color, map `panTo` if needed.
- Offline: `navigator.onLine === false` or missing `window.L` → no map,
  `#map-pane` and `#btn-map` hidden, no tile request. `online`/`offline` events
  and `focus`/`visibilitychange` re-evaluate; when going offline the map instance
  is removed. i18n key `mapOffline` with explanatory text.
- New i18n keys in **all** languages: `map`, `mapBack`, `mapOffline`.

## Menu and external links

- Header button `#btn-menu` (icon-only SVG) opens `#menu` with `#btn-menu-close`,
  `#license-text` (from `window.LICENSE_TEXT`, generated by `make license` from `LICENSE`),
  `#link-repo` and `#link-donate`. URLs: repository
  `https://github.com/AI-Slopware/packetradio-node-list-android`, donation
  `https://www.paypal.com/donate/?hosted_button_id=ZDB5ZSNJNK9XQ`.
- `AndroidBridge.openUrl(url)` launches `Intent.ACTION_VIEW` with
  `FLAG_ACTIVITY_NEW_TASK`; browser preview falls back to `window.open`.
- In portrait, opening the map hides `#btn-map` and shows icon-only `#btn-list`, which
  closes the map view; `#btn-map-back` stays in the DOM but is hidden in portrait.
  New i18n keys in all languages: `menu`, `menuTitle`, `license`, `repo`, `donate`, `close`, `list`.

## Build

Gradle-free: `aapt2 compile` → `aapt2 link` (with `-A www`) → `javac` → `d8` → `zip classes.dex` →
`zipalign` → `apksigner`. All tools under `.android-bin/` in the project directory, automatically
downloaded when missing. No `ANDROID_HOME`, no `/opt`, no system/Nix installation.