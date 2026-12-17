#!/usr/bin/env python3
"""Konvertiert data/nodes.csv in www/nodes-data.js (window.NODES_CSV).

Wird von `make csv` sowie automatisch vor `make build`/`make apk`/`make install`
aufgerufen, damit eine manuell geaenderte CSV sofort ins APK gelangt.
"""
import csv
import io
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "data" / "nodes.csv"
JS_PATH = ROOT / "www" / "nodes-data.js"
HEADER = [
    "callsign", "qth", "freq", "baud", "comment", "lat", "lon",
    "port", "type", "software", "reported", "band", "mode",
    "modulation", "bitrate", "usage",
]


def main():
    text = CSV_PATH.read_text(encoding="utf-8")
    if not text.strip():
        raise SystemExit("FEHLER: data/nodes.csv ist leer - nodes-data.js bleibt unveraendert.")
    rows = list(csv.reader(io.StringIO(text), delimiter=";"))
    if not rows or rows[0] != HEADER:
        raise SystemExit("FEHLER: unerwarteter CSV-Header - nodes-data.js bleibt unveraendert.")
    JS_PATH.parent.mkdir(parents=True, exist_ok=True)
    JS_PATH.write_text("window.NODES_CSV = %s;\n" % json.dumps(text), encoding="utf-8")
    print("OK: %d Datenzeilen aus %s -> %s" % (len(rows) - 1, CSV_PATH, JS_PATH))


if __name__ == "__main__":
    main()
