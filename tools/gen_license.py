#!/usr/bin/env python3
"""Erzeugt www/license.js aus der vorhandenen LICENSE (EUPL 1.2)."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LICENSE = ROOT / "LICENSE"
OUT = ROOT / "www" / "license.js"

text = LICENSE.read_text(encoding="utf-8")
if not text.strip():
    raise SystemExit("FEHLER: LICENSE ist leer - license.js wird nicht geschrieben.")
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text("window.LICENSE_TEXT = %s;\n" % json.dumps(text), encoding="utf-8")
print("OK: %s (%d Bytes Lizenztext)" % (OUT, len(text)))
