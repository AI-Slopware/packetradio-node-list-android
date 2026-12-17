# Packet Radio Node List (AI Generated)
![Packet Radio Nodes](prappicon.png)

A small offline-capable Android app that lists packet radio nodes, digipeaters and BBS
channels by distance from the current location. Identical callsigns are merged into one
station; per port, **frequency and baud are shown as a pair** with the corresponding
comment. Entries without a frequency are hidden. Additionally, filtering by **amateur
radio** and **CB radio** (based on frequency) is possible.

## Data source

The page <https://nodes.ukpacketradio.network/ports.html> is a JavaScript page;
the actual data comes from <https://nodes.ukpacketradio.network/api/nodedata>.
This endpoint is documented in the Swagger documentation at
<https://nodes.ukpacketradio.network/swagger/index.html>. `make data` fetches
this data and generates from it:

- `data/nodes.csv` – semicolon-separated table
  (`callsign;qth;freq;baud;comment;lat;lon;port;type;software;reported;band;mode;modulation;bitrate;usage`)
- `www/nodes-data.js` – the same CSV as an embedded JS string for the app

`make data` loads the data at most every **24 hours**; the last date is stored in
`data/.last-update`. Another call within the lockout period loads nothing and leaves
the existing CSV unchanged. `make data FORCE=1` can deliberately bypass the lockout.

The CSV is bundled into the APK; the app therefore works without a network. The
**Refresh** button fetches live data from the API, also at earliest every 24 hours;
before that it shows the remaining time. The live data is kept in local storage for
24 hours.

## Location

- On startup – if permitted – the last known Android location is used.
- **⌖** fetches a fresh fix (GPS or network; runtime permission required).
- Alternatively, a Maidenhead locator (e.g. `JO30au`) or `lat, lon` can be set
  manually. Manual input takes precedence over GPS.
- Without a location, sorting is alphabetical; the sort is stable and entries
  without coordinates come last.

## Language & theme

Language and light/dark theme come from the Android system settings – there are
no toggles in the app. Supported are German, English, French, Spanish, Italian and
Dutch; for an unknown system language, English is used. A change of the system
setting is picked up at the next app start or when returning to the app; the status
bar adapts to the theme.

## Map

In landscape orientation (from 700 px width, e.g. tablet) the node list is on the
left and an OpenStreetMap map on the right. Clicking a node highlights it in the list
**and** on the map with color; the same applies to clicking a marker. In portrait, the
node click has no selection effect – the map is opened there via the **Map** button
and closed via **Back**. Without an internet connection no map is shown at all and no
map is downloaded. Leaflet is included locally in the APK;
only the tiles come from `tile.openstreetmap.org`.

## Filters

- Type: All / Nodes / Digipeaters / BBS
- Radio service: All / Amateur radio / CB radio (CB 26.5–27.99 MHz, otherwise
  classic amateur radio bands); the two filters combine.
- A port without a frequency does not appear at all; each displayed frequency is shown
  with the baud rate of the same port and its comment.

## Build / Install

Prerequisites: `make`, `curl`, `unzip`, `zip`, `python3` and Java 17 (`javac`).
If the Android SDK or Java is missing, the Makefile downloads everything **locally**
under `.android-bin/` in the project directory – no system or Nix packages
are installed and `ANDROID_HOME` is not used.

```sh
make data      # generate CSV + nodes-data.js
make sdk       # download SDK/JDK locally (happens automatically on make build)
make build     # build APK
make verify    # verify APK (package, dex, assets, signature)
make install   # install APK via adb (device must be reachable via USB/Wi-Fi)
make run       # build + install
make test      # parser/sorting tests (node --test)
make clean
```

With multiple devices: `make install DEVICE=<serial>`.
The APK is located at `build/packet-nodes.apk` (name and path are defined in the
Makefile via `APK` and `PACKAGE`).

## Structure

- `tools/fetch_nodes.py` – fetches the API and writes CSV + `nodes-data.js`
- `www/` – UI (classic scripts, no ES modules; works under `file:///android_asset`)
- `app/src/.../MainActivity.java` – WebView shell and JS bridge
- `app/res/` – manifest resources and launcher icon
- `tests/` – node tests for parser, Maidenhead, distance and sorting

## Screenshots

The following screenshots are headless renders of the real UI with a mocked native
bridge (no device connected); the data shown is representative.

![List and map in landscape](docs/screenshots/landscape-map.png)
![Station list in portrait](docs/screenshots/portrait-list.png)
![Map view in portrait](docs/screenshots/portrait-map.png)
![Offline mode](docs/screenshots/offline.png)

## Notes

- The app sorts, it does not transmit itself: frequency/baud come from the reported
  data; where the API reports 0, they are supplemented from the comment if possible.
- Live refresh requires internet; the embedded CSV remains usable offline.
- "BBS"/"digipeater" are classified from comment/mode; the source itself
  does not provide a fixed category.