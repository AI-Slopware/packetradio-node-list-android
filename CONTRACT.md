# Interne Schnittstelle (verbindlich für alle Dateien)

Projekt: Android-App „Packet Radio Nodes", WebView-Shell + HTML/JS-UI.

## Daten (CSV)

`data/nodes.csv`, Semikolon-getrennt, Header (exakt diese Reihenfolge):

```
callsign;qth;freq;baud;comment;lat;lon;port;type;software;reported;band;mode;modulation;bitrate;usage
```

- `callsign`: Node-Name (z. B. `KC4NWK-7`)
- `qth`: Maidenhead-Locator oder `lat, lon`
- `freq`: Frequenz in MHz als Dezimalzahl mit Punkt (leer wenn unbekannt), z. B. `144.95`
- `baud`: Baudrate als Zahl (leer wenn unbekannt), z. B. `1200`
- `comment`: Kommentar (Semikolons und Zeilenumbrüche durch Leerzeichen ersetzt)
- `lat`, `lon`: Dezimalgrad mit Punkt oder leer
- `type`: `node`, `digi` oder `bbs`
- `software`, `reported`, `band`, `mode`, `modulation`, `bitrate`, `usage`: Zusatzinfos

Generiert aus `https://nodes.ukpacketradio.network/api/nodedata` (die Datenquelle von
`https://nodes.ukpacketradio.network/ports.html`). Die API liefert pro Node `location.coords`
(auch bei Locator-Angabe) und `ports[]` mit `id`, `freq`, `baud`, `comment`, `mode` usw.
Wenn `freq`/`baud` 0 sind, aus dem Kommentar ergänzen (z. B. „145.030 MHz 1200 bps").

Zusätzlich generiert: `www/nodes-data.js` mit

```js
window.NODES_CSV = "..."; // JSON.stringify(csvText)
```

## JS-Modul `www/nodes.js` (classic Script, kein ES-Modul)

Hängt alles unter `window.Nodes`:

- `parseCsv(text)` → Array von Row-Objekten mit den oben genannten CSV-Spalten; `lat`/`lon` Zahlen oder `null`; leere Felder → `""`.
- `gridToLatLon(locator)` → `{lat, lon}` oder `null` (Maidenhead 4/6/8 Zeichen, Groß/Klein).
- `distanceKm(lat1, lon1, lat2, lon2)` → Zahl (Haversine, km).
- `classify(rowOrPort)` → `"node" | "digi" | "bbs"`; BBS bei `bbs|mailbox|bulletin`, Digi bei `digi|digipeat`, sonst `node`.
- `rowsFromApi(json)` → Rows im gleichen Format wie `parseCsv` (für Live-Aktualisierung).
- `sortByDistance(rows, lat, lon)` → neues Array, aufsteigende Entfernung; Rows ohne Koordinaten am Ende, sonst stabil.
- `formatFreq(row)` → z. B. `"144.95 MHz"` oder `"—"`.

## Native Bridge `window.AndroidBridge` (Java, Paket `biz.aventer.packetnodes`)

- `getLastLocation()` → JSON-String `{"lat":zahl|null,"lon":zahl|null,"accuracy":zahl|null,"source":"gps|network|none"}` (synchron).
- `refreshLocation()` → void; native frische Location (Runtime-Permission `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION`), danach Callback `window.onLocation(JSON-String)` auf dem UI-Thread. Bei Fehler/Verweigerung `{"lat":null,"lon":null,"error":"..."}`.
- `request(id, method, url, headersJson, body)` → void; HTTP im Hintergrund, Callback `window.bridgeCallback(id, ok, status, responseText)` auf dem UI-Thread.
- `getAppVersion()` → String.

Die UI definiert `window.onLocation` und `window.bridgeCallback` global und kümmert sich um
manuellen Locator (`localStorage["packetnodes.qth"]`) als Fallback.

## UI

`www/index.html`, `www/styles.css`, `www/app.js`; deutschsprachig, dunkles Ham-Radio-Design.
Anzeige pro Eintrag: Name, QTH, Entfernung, Frequenz, Baud, Kommentar; Filterchips
Alle/Nodes/Digipeater/BBS, Suche, Aktualisieren-Button, QTH-Eingabe, Detailaufklappen.

## Gruppierung / Funkdienst (Erweiterung)

- `Nodes.serviceForFreq(value)` → `"cb" | "ham" | "other"`; Eingabe MHz (Zahl oder String).
  CB: 26,5–27,99 MHz. Amateurfunk: 1,8/3,5/5/5,33/7/10/14/18/21/24,89/28 MHz,
  50/144/430/1240/2300/3400/5650/10000/24000 MHz mit den üblichen Bandbreiten.
- `Nodes.groupStations(rows)` → Array von Stationen:
  `{callsign, qth, lat, lon, type, software, reported, ports:[{freq, baud, comment, port,
  band, mode, modulation, bitrate, usage, service}]}`.
  Nur Ports mit `freq > 0` werden übernommen; Stationen ohne Frequenz entfallen ganz.
  `type` der Station: `bbs` > `digi` > `node` (über die übernommenen Ports).
- UI: zweiter Filter `state.service` (`all|ham|cb`) neben `state.filter` (`all|node|digi|bbs`).
  Der Dienstfilter wirkt auf Ports (nur passende Frequenz/Baud-Paare zeigen), der Typfilter
  auf Stationen. Ein Eintrag ohne Frequenz wird nie angezeigt.
- Frequenz und Baud gehören paarweise zusammen und werden gemeinsam pro Port dargestellt.

## 24h-Aktualisierungssperre

- `tools/fetch_nodes.py`: vor dem Laden prüft es `data/.last-update` (Unix-Sekunden).
  Ist die Datei jünger als 86400 s, wird **nichts** heruntergeladen und die vorhandene
  CSV/JS bleibt unangetastet; Ausgabe `SKIP: ...`. Mit `--force` (Makefile:
  `make data FORCE=1`) wird trotzdem geladen. Nach erfolgreichem Laden wird die
  Timestamp-Datei geschrieben; bei Fehlern bleibt sie unverändert.
- App: `localStorage['packetnodes.lastUpdate']` (epoch ms) wird bei jeder erfolgreichen
  Live-Aktualisierung gesetzt. Der Button **Aktualisieren** ruft die API frühestens
  24 h danach erneut auf; vorher erscheint eine Meldung mit der Restzeit. Der Live-Cache
  (`packetnodes.live`) ist ebenfalls 24 h gültig. Dann erst wird wieder die eingebettete
  CSV als Basis verwendet.
- i18n: neuer Schlüssel `refreshWait` mit Platzhalter `{wait}` (z. B. "23h 30min").

## Sprache / Theme (Systemeinstellungen)

- `AndroidBridge.getSystemPrefs()` → JSON-String
  `{"language":"de-DE","dark":true}`; `language` aus `Locale.getDefault().toLanguageTag()`,
  `dark` aus `Configuration.UI_MODE_NIGHT_MASK == UI_MODE_NIGHT_YES`.
- JS liest die Einstellungen beim Start und bei `focus`/`visibilitychange`; ohne Bridge
  Fallback auf `navigator.language` und `matchMedia('(prefers-color-scheme: dark)')`.
- Unterstützte Sprachen: `de`, `en`, `fr`, `es`, `it`, `nl` (Präfix-Mapping auf
  `navigator.language`/Language-Tag). Unbekannte Sprachen → `en`.
  `document.documentElement.lang` wird gesetzt; **alle** Strings inklusive Status,
  Badges und Detailfelder werden neu übersetzt, wenn die Sprache wechselt.
- Theme: `document.documentElement.dataset.theme = 'dark' | 'light'`. CSS-Standard
  bleibt dunkel; `[data-theme="light"]` überschreibt die Farbvariablen. Keine
  manuellen Umschalter in der UI. Statusbar-Farbe wird nativ an das Theme angepasst.
- Ein Wechsel der Systemeinstellung während offener App wird beim nächsten
  Fokus/Resume übernommen; Android recreatet die Activity bei Sprach-/Theme-Änderung,
  wodurch die UI ohnehin neu lädt.

## Karte (OpenStreetMap / Leaflet)

- Leaflet wird lokal unter `www/vendor/leaflet.js` und `www/vendor/leaflet.css`
  mitgeliefert (kein CDN); Kacheln von `https://tile.openstreetmap.org/{z}/{x}/{y}.png`
  mit Attribution „© OpenStreetMap contributors". Marker sind `L.circleMarker`
  (keine Bild-Icons nötig), Farbe je Typ: node=`--cyan`, digi=`--amber`, bbs=violett.
- DOM (fest verdrahtete IDs): `#btn-map` (nur Hochformat sichtbar), `#map-pane`,
  `#map`, `#btn-map-back` (nur Hochformat-Kartenansicht), `#map-offline`.
  `#list`, `#empty`, `#btn-more` bleiben unverändert. Geladen wird Leaflet vor `app.js`.
- `isLandscape()` = `matchMedia('(orientation: landscape) and (min-width: 700px)')`.
  Querformat: Liste links, Karte rechts (`#app`/`main` per CSS als Zeilen-Layout).
  Hochformat: `#map-pane` standardmäßig verborgen; `#btn-map` öffnet die Kartenansicht,
  `#btn-map-back` schließt sie. Ein Klick auf einen Node darf im Hochformat **keine**
  Auswahl/Hervorhebung auslösen (Detailaufklappen bleibt erlaubt).
- Auswahl im Querformat: `state.selected` (callsign). Klick auf Karte oder Liste setzt
  die Auswahl; die Karte (`.selected`-Klasse auf der Karte des Nodes) und die
  Listenkarte (`.selected`) werden farblich hervorgehoben, Karte ggf. `panTo`.
- Offline: `navigator.onLine === false` oder fehlendes `window.L` → keine Karte,
  `#map-pane` und `#btn-map` verborgen, kein Tile-Request. `online`/`offline`-Events
  und `focus`/`visibilitychange` reevaluieren; beim Offlinegehen wird die Map-Instanz
  entfernt. i18n-Key `mapOffline` mit erklärendem Text.
- Neue i18n-Keys in **allen** Sprachen: `map`, `mapBack`, `mapOffline`.

## Build

Gradle-frei: `aapt2 compile` → `aapt2 link` (mit `-A www`) → `javac` → `d8` → `zip classes.dex` →
`zipalign` → `apksigner`. Alle Tools unter `.android-bin/` im Projektverzeichnis, automatisch
nachgeladen wenn fehlend. Kein `ANDROID_HOME`, kein `/opt`, keine System-/Nix-Installation.
