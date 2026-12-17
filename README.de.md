# Packet Radio Node List (AI Generated)

Kleine Offline-fähige Android-App, die Packet-Radio-Nodes, Digipeater und BBS-Kanäle
nach Entfernung vom aktuellen Standort auflistet. Gleiche Rufzeichen werden zu einer
Station zusammengefasst; pro Port werden **Frequenz und Baud als Paar** mit dem
zugehörigen Kommentar angezeigt. Einträge ohne Frequenz werden ausgeblendet. Zusätzlich
kann nach **Amateurfunk** und **CB-Funk** (anhand der Frequenz) gefiltert werden.

## Datenquelle

Die Seite <https://nodes.ukpacketradio.network/ports.html> ist eine JavaScript-Seite;
die eigentlichen Daten kommen von <https://nodes.ukpacketradio.network/api/nodedata>.
Dieser Endpunkt ist in der Swagger-Dokumentation unter
<https://nodes.ukpacketradio.network/swagger/index.html> beschrieben. `make data` lädt
diese Daten und erzeugt daraus:

- `data/nodes.csv` – Semikolon-getrennte Tabelle
  (`callsign;qth;freq;baud;comment;lat;lon;port;type;software;reported;band;mode;modulation;bitrate;usage`)
- `www/nodes-data.js` – dieselbe CSV als eingebetteter JS-String für die App

`make data` lädt die Daten höchstens alle **24 Stunden**; das letzte Datum steht in
`data/.last-update`. Ein weiterer Aufruf innerhalb der Sperre lädt nichts und lässt
die vorhandene CSV unverändert. Mit `make data FORCE=1` kann die Sperre bewusst
umgangen werden.

Die CSV wird ins APK übernommen; die App funktioniert damit ohne Netzwerk. Der Button
**Aktualisieren** holt live Daten von der API, ebenfalls frühestens alle 24 Stunden;
vorher zeigt er die verbleibende Zeit. Die Live-Daten werden 24 Stunden im lokalen
Speicher gehalten.

## Standort

- Beim Start wird – sofern erlaubt – der letzte bekannte Android-Standort verwendet.
- **⌖** holt einen frischen Fix (GPS oder Netzwerk; Runtime-Berechtigung nötig).
- Alternativ kann ein Maidenhead-Locator (z. B. `JO30au`) oder `lat, lon` manuell
  gesetzt werden. Manuelle Eingabe hat Vorrang vor GPS.
- Ohne Standort wird alphabetisch sortiert; die Sortierung ist stabil und Einträge
  ohne Koordinaten stehen am Ende.

## Sprache & Theme

Sprache und Hell/Dunkel-Theme kommen aus den Android-Systemeinstellungen – es gibt
keine Umschalter in der App. Unterstützt werden Deutsch, Englisch, Französisch,
Spanisch, Italienisch und Niederländisch; bei unbekannter Systemsprache wird Englisch
verwendet. Ein Wechsel der Systemeinstellung wird beim nächsten App-Start bzw. beim
Zurückkehren in die App übernommen; die Statusleiste passt sich dem Theme an.

## Karte

Im Querformat (ab 700 px Breite, z. B. Tablet) steht die Node-Liste links und eine
OpenStreetMap-Karte rechts. Ein Klick auf einen Node hebt ihn in Liste **und** Karte
farblich hervor; dasselbe gilt für einen Klick auf einen Marker. Im Hochformat hat der
Node-Klick keine Auswahlwirkung – die Karte wird dort über den Button **Karte**
geöffnet und über **Zurück** geschlossen. Ohne Internetverbindung wird gar keine Karte
angezeigt und auch keine Karte heruntergeladen. Leaflet ist lokal im APK enthalten;
nur die Kacheln kommen von `tile.openstreetmap.org`.

## Filter

- Typ: Alle / Nodes / Digipeater / BBS
- Funkdienst: Alle / Amateurfunk / CB-Funk (CB 26,5–27,99 MHz, sonst klassische
  Amateurfunkbänder); beide Filter kombinieren sich.
- Ein Port ohne Frequenz erscheint gar nicht; jede angezeigte Frequenz steht mit der
  Baudrate desselben Ports und dessen Kommentar.

## Build / Install

Voraussetzungen: `make`, `curl`, `unzip`, `zip`, `python3` und Java 17 (`javac`).
Fehlt das Android SDK oder Java, lädt das Makefile alles **lokal** unter
`.android-bin/` im Projektverzeichnis nach – es werden keine System- oder Nix-Pakete
installiert und `ANDROID_HOME` wird nicht verwendet.

```sh
make data      # CSV + nodes-data.js erzeugen
make sdk       # SDK/JDK lokal nachladen (passiert bei make build automatisch)
make build     # APK bauen
make verify    # APK prüfen (Package, dex, Assets, Signatur)
make install   # APK per adb installieren (Gerät muss per USB/WLAN erreichbar sein)
make run       # build + install
make test      # Parser-/Sortier-Tests (node --test)
make clean
```

Mit mehreren Geräten: `make install DEVICE=<serial>`.
Das APK liegt unter `build/packet-nodes.apk` (Name und Pfad werden in der Makefile
über `APK` bzw. `PACKAGE` festgelegt).

## Aufbau

- `tools/fetch_nodes.py` – lädt die API und schreibt CSV + `nodes-data.js`
- `www/` – UI (klassische Scripte, keine ES-Module; funktioniert unter `file:///android_asset`)
- `app/src/.../MainActivity.java` – WebView-Shell und JS-Brücke
- `app/res/` – Manifest-Ressourcen und Launcher-Icon
- `tests/` – Node-Tests für Parser, Maidenhead, Distanz und Sortierung

## Hinweise

- Die App sortiert, sie funkt nicht selbst: Frequenz/Baud kommen aus den gemeldeten
  Daten; wo die API 0 meldet, werden sie wenn möglich aus dem Kommentar ergänzt.
- Live-Aktualisierung benötigt Internet; die eingebettete CSV bleibt offline nutzbar.
- "BBS"/"Digipeater" werden aus Kommentar/Mode klassifiziert; die Quelle selbst
  liefert keine feste Kategorie.
