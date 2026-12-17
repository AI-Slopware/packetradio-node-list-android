# Google Play Store – Listing (Draft)

**App name:** Packet Radio Nodes  
**Package:** `biz.aventer.packetnodes`  
**Category:** Communication / Tools  
**Tags:** packet radio, amateur radio, APRS, AX.25, BBS, digipeater

## Short description (<= 80 chars)

Packet radio nodes, digipeaters & BBS by distance, offline CSV and OSM map.

## Full description

Packet Radio Nodes lists packet radio nodes, digipeaters and BBS stations from the
UK Packet Radio network, sorted by distance from your current location.

- Stations with the same callsign are grouped into one card.
- Each port shows frequency and baud rate as a pair with its original comment.
- Entries without a frequency are hidden.
- Filter by station type (node / digipeater / BBS) and by radio service
  (amateur radio / CB) – both filters combine.
- Use Android location or enter a Maidenhead locator manually (e.g. JO30au).
- Landscape tablets show the list and an OpenStreetMap map side by side; in
  portrait the map opens via an icon. Selection highlights both list and map.
- Works offline with the bundled CSV; refresh fetches the current API data
  (at most once every 24 hours) and merges it with your local data.
- Six UI languages follow the system setting: German, English, French, Spanish,
  Italian, Dutch. Light/dark theme follows the system setting.

No account, no ads, no analytics. The map tiles come from OpenStreetMap.

Privacy policy: https://www.aventer.biz/datenschutz/

## What's new

Initial release.

## Screenshots

Use the files in `docs/store/screenshots/` in this order:

1. `01-phone-list.png` – station list in portrait
2. `02-phone-map.png` – map view in portrait
3. `03-tablet-list-map.png` – list and map side by side on tablet
4. `04-offline.png` – offline mode (no map)

Also upload `icon-512.png` as the store icon and `feature-graphic.png` as the
1024 x 500 feature graphic.

## Privacy policy

Public privacy-policy URL for the Play Console:

**https://www.aventer.biz/datenschutz/**

It returns HTTP 200 in a live check. The source text we prepared is kept in
`docs/store/PRIVACY.md`; use the hosted page above in Play Console → Store
presence → Privacy policy.

## Data safety / permissions

- `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`: used **only on the device**
  to sort stations by distance. Location is never uploaded or shared.
- `INTERNET`: fetches the public node API and OpenStreetMap tiles.
- No advertising SDKs, no analytics, no user accounts, no personal data collection.

In Play Console's Data safety form declare: location is used in-app only and is
not collected or shared; no other data categories are collected.

## Build for upload

See `docs/store/RELEASE.md`. Play requires an Android App Bundle (AAB) and a
target SDK of 36 (as of August 2026).
