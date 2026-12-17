#!/usr/bin/env python3
"""Lädt die UK Packet Radio Node-Daten und erzeugt data/nodes.csv + www/nodes-data.js.

Datenquelle: https://nodes.ukpacketradio.network/api/nodedata (JSON), dieselbe Quelle,
die https://nodes.ukpacketradio.network/ports.html per fetch() nutzt.

CSV-Format (Semikolon) definitioniert in ../CONTRACT.md:
  callsign;qth;freq;baud;comment;lat;lon;port;type;software;reported;band;mode;modulation;bitrate;usage
"""

import csv
import io
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

API_URL = "https://nodes.ukpacketradio.network/api/nodedata"
ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "data" / "nodes.csv"
JS_PATH = ROOT / "www" / "nodes-data.js"
STAMP_PATH = ROOT / "data" / ".last-update"
REFRESH_SECONDS = 86400
HEADER = [
    "callsign", "qth", "freq", "baud", "comment", "lat", "lon",
    "port", "type", "software", "reported", "band", "mode",
    "modulation", "bitrate", "usage",
]
RETRIES = 3
TIMEOUT = 60

# --- Maidenhead (identisch zu www/nodes.js) ---------------------------------

LON_MIN = -180.0
LAT_MIN = -90.0


def grid_to_lat_lon(locator):
    """Maidenhead-Locator (4/6/8 Zeichen) -> Mittelpunkt des Feldes, oder None."""
    if not locator:
        return None
    s = str(locator).strip().upper()
    if not re.fullmatch(r"[A-R]{2}[0-9]{2}(?:[A-X]{2}(?:[0-9]{2})?)?", s):
        return None
    lon = LON_MIN
    lat = LAT_MIN
    # Feld 1: Buchstabe A-R, 20° Lon
    lon += (ord(s[0]) - ord("A")) * 20.0
    # Feld 2: Buchstabe A-R, 10° Lat
    lat += (ord(s[1]) - ord("A")) * 10.0
    if len(s) >= 3:
        # Feld 3: Ziffer, 2° Lon
        lon += int(s[2]) * 2.0
        # Feld 4: Ziffer, 1° Lat
        lat += int(s[3]) * 1.0
    if len(s) >= 5:
        # Feld 5: Buchstabe A-X, 5' Lon; Feld 6: Buchstabe, 2.5' Lat
        lon += (ord(s[4]) - ord("A")) * (5.0 / 60.0)
        lat += (ord(s[5]) - ord("A")) * (2.5 / 60.0)
    if len(s) >= 7:
        # Feld 7: Ziffer, 30" Lon; Feld 8: Ziffer, 15" Lat
        lon += int(s[6]) * (0.5 / 60.0)
        lat += int(s[7]) * (0.25 / 60.0)
    # Mittelpunkt des kleinsten Feldes
    lat = round(lat + _half_cell(len(s), "lat"), 7)
    lon = round(lon + _half_cell(len(s), "lon"), 7)
    return {"lat": lat, "lon": lon}


def _half_cell(length, axis):
    """Halbe Feinauflösung des Feldes (Mittelpunkt-Konvention)."""
    if length <= 4:
        return 1.0 if axis == "lon" else 0.5   # 2°x1° Feld
    if length <= 6:
        return (5.0 / 120.0) if axis == "lon" else (2.5 / 120.0)  # 5'x2.5'
    return (0.5 / 120.0) if axis == "lon" else (0.25 / 120.0)     # 30"x15"


# --- Kommentar-Parsing -------------------------------------------------------

# Amateurband-Bereichsprüfung für nackte Frequenzen ohne "MHz"-Suffix
BANDS = [(144.0, 148.0), (430.0, 450.0), (420.0, 450.0), (1240.0, 1300.0),
         (2300.0, 2450.0), (3300.0, 3500.0), (5650.0, 5875.0),
         (10100.0, 10500.0), (24000.0, 24050.0)]

RE_FREQ_MHZ = re.compile(r"\b(\d{2,3}\.\d{3,4})\s*MHz", re.IGNORECASE)
RE_FREQ_BARE = re.compile(r"\b(\d{3}\.\d{3,4})\b")
RE_BAUD_UNITS = re.compile(r"\b(\d{3,5})\s*(?:bps|bd|baud)\b", re.IGNORECASE)
RE_BAUD_KXY = re.compile(r"\b(\d)\s*[kK]\s*(\d)\b")


def api_freq_mhz(value):
    """API-Frequenz in MHz: die Live-API liefert Hz, Tests/Fallbacks oft MHz."""
    try:
        f = float(value)
    except (TypeError, ValueError):
        return 0
    if f <= 0:
        return 0
    return f / 1_000_000.0 if f > 1000 else f


def parse_freq(comment):
    """Frequenz in MHz aus Kommentar, oder None."""
    if not comment:
        return None
    m = RE_FREQ_MHZ.search(comment)
    if m:
        return float(m.group(1))
    m = RE_FREQ_BARE.search(comment)
    if m:
        f = float(m.group(1))
        for lo, hi in BANDS:
            if lo <= f <= hi:
                return f
    return None


def parse_baud(comment):
    """Baudrate aus Kommentar ('1200 bps', '3k6bps', '9k6'), oder None."""
    if not comment:
        return None
    m = RE_BAUD_KXY.search(comment)
    if m:
        return int(m.group(1) + m.group(2)) * 100
    m = RE_BAUD_UNITS.search(comment)
    if m:
        return int(m.group(1))
    return None


def norm_comment(text):
    """Semikolons und Zeilenumbrüche durch Leerzeichen ersetzen, Whitespace glätten."""
    if text is None:
        return ""
    s = str(text).replace(";", " ").replace("\r", " ").replace("\n", " ")
    return re.sub(r"\s+", " ", s).strip()


def fmt_num(v):
    """Zahl als Dezimalzahl mit Punkt, ohne überflüssige Nullen."""
    if v is None or v == "":
        return ""
    try:
        f = float(v)
    except (TypeError, ValueError):
        return str(v)
    if f == int(f) and abs(f) < 1e15:
        return str(int(f))
    return ("%.10g" % f)


# --- Klassifizierung (identisch zu www/nodes.js) --------------------------------

RE_BBS = re.compile(r"bbs|mailbox|bulletin", re.IGNORECASE)
RE_DIGI = re.compile(r"digi|digipeat", re.IGNORECASE)


def classify(*texts):
    blob = " ".join(t for t in texts if t)
    if RE_BBS.search(blob):
        return "bbs"
    if RE_DIGI.search(blob):
        return "digi"
    return "node"


# --- Fetch ---------------------------------------------------------------------

def fetch_json(url):
    last_err = None
    for attempt in range(1, RETRIES + 1):
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent": "packet-radio-nodes-fetcher/1.0"})
            with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
                if resp.status != 200:
                    raise urllib.error.HTTPError(
                        url, resp.status, "HTTP %s" % resp.status, resp.headers, None)
                raw = resp.read()
            data = json.loads(raw.decode("utf-8", errors="replace"))
            if not isinstance(data, dict) or not isinstance(data.get("nodes"), dict) \
                    or not data["nodes"]:
                raise ValueError("API-Antwort enthält keine 'nodes'-Daten")
            return data
        except Exception as e:  # noqa: BLE001 - wir wollen jede Ursache melden
            last_err = e
            if attempt < RETRIES:
                time.sleep(2 * attempt)
    raise SystemExit(
        "FEHLER: Konnte %s nicht laden (nach %d Versuchen): %s\n"
        "Die CSV wird nicht erzeugt (keine leere Datei)." % (url, RETRIES, last_err))


# --- Rows ----------------------------------------------------------------------------

def build_rows(nodes):
    rows = []
    for cs in sorted(nodes):
        node = nodes[cs] or {}
        loc = node.get("location") or {}
        locator = str(loc.get("locator") or "").strip()
        coords = loc.get("coords") or {}
        lat = coords.get("lat")
        lon = coords.get("lon")
        if (lat is None or lon is None) and locator:
            c = grid_to_lat_lon(locator)
            if c:
                lat, lon = c["lat"], c["lon"]
        if locator:
            qth = locator
        elif lat is not None and lon is not None:
            qth = "%s, %s" % (fmt_num(lat), fmt_num(lon))
        else:
            qth = ""
        software = node.get("software") or {}
        sw_name = str(software.get("name") or "").strip()
        sw_ver = str(software.get("version") or "").strip()
        software_field = (sw_name + (" " + sw_ver if sw_ver else "")).strip()
        reported = str(node.get("received") or "").strip()
        ports = node.get("ports") or []
        if not ports:
            # Knoten ohne Ports trotzdem als eine Zeile führen
            ports = [{"id": "", "freq": 0, "baud": 0, "comment": "", "mode": "",
                      "modulation": "", "bitrate": "", "usage": "", "band": ""}]
        for port in ports:
            port = port or {}
            comment = norm_comment(port.get("comment"))
            freq = api_freq_mhz(port.get("freq"))
            baud = port.get("baud") or 0
            if not freq:
                freq = parse_freq(comment)
            if not baud:
                baud = parse_baud(comment)
            row = {
                "callsign": str(node.get("callsign") or cs).strip(),
                "qth": qth,
                "freq": fmt_num(freq) if freq else "",
                "baud": str(int(baud)) if baud else "",
                "comment": comment,
                "lat": fmt_num(lat) if lat is not None else "",
                "lon": fmt_num(lon) if lon is not None else "",
                "port": str(port.get("id") or "").strip(),
                "type": classify(comment, str(port.get("mode") or ""),
                                 str(port.get("usage") or ""), software_field),
                "software": software_field,
                "reported": reported,
                "band": str(port.get("band") or "").strip(),
                "mode": str(port.get("mode") or "").strip(),
                "modulation": str(port.get("modulation") or "").strip(),
                "bitrate": str(port.get("bitrate") or 0) if port.get("bitrate") else "",
                "usage": str(port.get("usage") or "").strip(),
            }
            rows.append(row)
    return rows


def read_last_update():
    """Timestamp (Unix-Sekunden) aus data/.last-update, oder None."""
    try:
        return int(float(STAMP_PATH.read_text(encoding="utf-8").strip()))
    except (OSError, ValueError):
        return None


def human_age(seconds):
    """Sekunden als 'Xd Yh Zmin'-Text."""
    seconds = max(0, int(seconds))
    d, rem = divmod(seconds, 86400)
    h, sec = divmod(rem, 3600)
    m = sec // 60
    parts = []
    if d:
        parts.append("%dd" % d)
    if d or h:
        parts.append("%dh" % h)
    parts.append("%dmin" % m)
    return " ".join(parts)


def main():
    force = "--force" in sys.argv[1:]

    # 24h-Aktualisierungssperre (CONTRACT.md): vor dem Netzwerkzugriff prüfen.
    last = read_last_update()
    if not force and last is not None:
        age = time.time() - last
        if age < REFRESH_SECONDS:
            remaining = REFRESH_SECONDS - age
            print("SKIP: letzte Aktualisierung vor %s - "
                  "erneut mit --force (in %s wieder faellig)"
                  % (human_age(age), human_age(remaining)))
            return

    data = fetch_json(API_URL)
    rows = build_rows(data["nodes"])
    if not rows:
        raise SystemExit("FEHLER: 0 Zeilen aus API erzeugbar – CSV wird nicht geschrieben.")

    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";", lineterminator="\n", quoting=csv.QUOTE_MINIMAL)
    w.writerow(HEADER)
    for row in rows:
        w.writerow([row[h] for h in HEADER])
    csv_text = buf.getvalue()

    CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
    CSV_PATH.write_text(csv_text, encoding="utf-8")

    js = "window.NODES_CSV = %s;\n" % json.dumps(csv_text)
    JS_PATH.write_text(js, encoding="utf-8")

    print("OK: %d Datenzeilen (+1 Header) -> %s" % (len(rows), CSV_PATH))
    print("OK: %s (%d Bytes)" % (JS_PATH, JS_PATH.stat().st_size))

    # Timestamp erst nach erfolgreichem Schreiben setzen (bei Fehlern unverändert).
    STAMP_PATH.parent.mkdir(parents=True, exist_ok=True)
    STAMP_PATH.write_text("%d\n" % int(time.time()), encoding="utf-8")


if __name__ == "__main__":
    main()
