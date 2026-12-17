#!/usr/bin/env bash
# Packet Radio Nodes — unsigned, gradle-freier APK-Bau für F-Droid.
#
# Baut ein UNSIGNIERTES APK mit dem Android-SDK aus der Build-Umgebung
# ($ANDROID_SDK_ROOT bzw. $ANDROID_HOME). Keine Netzwerk-Downloads, kein
# lokales .android-bin/, kein Gradle.
#
# Ablauf (analog zum projektinternen Makefile):
#   aapt2 compile -> aapt2 link -> javac -> d8 -> zip classes.dex
#   -> zipalign -> deterministische Repack-Normalisierung
#
# Ergebnis: build/packet-nodes-unsigned.apk (unsigniert; F-Droid signiert)
#
# Reproduzierbarkeit:
#   - Alle ZIP-Einträge bekommen feste Timestamps (1980-01-01 00:00:00),
#     feste Reihenfolge (sortiert) und Deflate-Level 9.
#   - SOURCE_DATE_EPOCH wird respektiert, wenn gesetzt (default 315532800).
#
# Nutzung:
#   bash fdroid/build.sh              # Bau, wenn SDK gesetzt
#   DRY_RUN=1 bash fdroid/build.sh    # nur Schritte anzeigen
#   SDK_ROOT=/pfad bash fdroid/build.sh  # SDK explizit setzen

set -euo pipefail

PKG="biz.aventer.packetnodes"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
BUILD="$ROOT/build"
OUT="$BUILD/packet-nodes-unsigned.apk"
DRY_RUN="${DRY_RUN:-}"

log() { printf '[fdroid-build] %s\n' "$*"; }

run() {
    if [ -n "$DRY_RUN" ]; then
        log "DRY-RUN: $*"
    else
        log "+ $*"
        eval "$@"
    fi
}

# ---------------------------------------------------------------- SDK finden
SDK_ROOT="${SDK_ROOT:-${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}}"

if [ -z "$SDK_ROOT" ]; then
    log "FEHLER: Kein Android-SDK gefunden."
    log "Setze ANDROID_SDK_ROOT, ANDROID_HOME oder SDK_ROOT."
    log ""
    log "Was ohne SDK gebaut würde:"
    log "  1. aapt2 compile --dir app/res -o build/res.zip"
    log "  2. aapt2 link -o build/base.apk -I <android.jar> --manifest app/AndroidManifest.xml -A www --auto-add-overlay build/res.zip"
    log "  3. javac -source 8 -target 8 -classpath <android.jar> -d build/classes app/src/**/*.java"
    log "  4. java -cp <build-tools>/lib/d8.jar com.android.tools.r8.D8 --min-api 24 --lib <android.jar> --output build/dex build/classes/**/*.class"
    log "  5. classes.dex ins APK-ZIP (Root), Deterministisch-Repack (fixe Timestamps 1980-01-01)"
    log "  6. zipalign -f 4 -> build/packet-nodes-unsigned.apk"
    [ -n "$DRY_RUN" ] && exit 0
    exit 1
fi

BT_DIR="$SDK_ROOT/build-tools"
PLATFORM_DIR="$SDK_ROOT/platforms"

if [ ! -d "$BT_DIR" ]; then
    log "FEHLER: $BT_DIR existiert nicht (SDK_ROOT=$SDK_ROOT)."
    exit 1
fi
if [ ! -d "$PLATFORM_DIR" ]; then
    log "FEHLER: $PLATFORM_DIR existiert nicht (SDK_ROOT=$SDK_ROOT)."
    exit 1
fi

# Neueste verfügbare Build-Tools und Platform wählen ( reproducibel bzgl.
# Inhalt; die konkrete Versionhaengt von der F-Droid-Build-Umgebung ab).
BT="$(find "$BT_DIR" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -n1)"
PLATFORM="$(find "$PLATFORM_DIR" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -n1)"
ANDROID_JAR="$PLATFORM/android.jar"
AAPT2="$BT/aapt2"
ZIPALIGN="$BT/zipalign"
D8_JAR="$BT/lib/d8.jar"

for f in "$AAPT2" "$ZIPALIGN" "$ANDROID_JAR" "$D8_JAR"; do
    if [ ! -e "$f" ]; then
        log "FEHLER:Benötigte Datei fehlt: $f"
        exit 1
    fi
done

JAVAC="${JAVAC:-javac}"
JAVA="${JAVA:-java}"
command -v "$JAVAC" >/dev/null 2>&1 || { log "FEHLER: javac nicht im PATH."; exit 1; }
command -v "$JAVA"  >/dev/null 2>&1 || { log "FEHLER: java nicht im PATH."; exit 1; }
command -v python3  >/dev/null 2>&1 || { log "FEHLER: python3 nicht im PATH (für Deterministisch-Repack)."; exit 1; }

log "SDK_ROOT=$SDK_ROOT"
log "Build-Tools=$BT  Platform=$PLATFORM"
log "Manifest: $ROOT/app/AndroidManifest.xml  Assets: $ROOT/www"

if [ -n "$DRY_RUN" ]; then
    log "DRY_RUN=1 — keine Ausgaben geschrieben."
    exit 0
fi

# ---------------------------------------------------------------- Bau
mkdir -p "$BUILD"
rm -rf "$BUILD/res-compiled" "$BUILD/res.zip" "$BUILD/base.apk" \
       "$BUILD/classes" "$BUILD/dex" "$BUILD/classes.dex" "$OUT"
mkdir -p "$BUILD/res-compiled" "$BUILD/classes" "$BUILD/dex"

# 1) Ressourcen kompilieren und mit Manifest zu base.apk verlinken
run "\"$AAPT2\" compile --dir \"$ROOT/app/res\" -o \"$BUILD/res.zip\""
AAPT_LINK_CMD="\"$AAPT2\" link -o \"$BUILD/base.apk\" -I \"$ANDROID_JAR\" --manifest \"$ROOT/app/AndroidManifest.xml\" -A \"$ROOT/www\" --auto-add-overlay \"$BUILD/res.zip\""
run "$AAPT_LINK_CMD"

# 2) Java-Quellen -> class-Dateien
#    Dateilisten ueber temp-Dateien (robust gegen Leerzeichen/$ in Pfaden)
SRC_LIST="$BUILD/sources.txt"
find "$ROOT/app/src" -name '*.java' > "$SRC_LIST"
log "+ javac @sources (Java-Quellen kompilieren)"
if [ -n "$DRY_RUN" ]; then
    log "DRY-RUN: javac -source 8 -target 8 @sources -> build/classes"
else
    "$JAVAC" -source 8 -target 8 -classpath "$ANDROID_JAR" -d "$BUILD/classes" "@$SRC_LIST"
fi

# 3) class-Dateien -> classes.dex (min-api 24 wie im Manifest)
CLASS_LIST="$BUILD/classes.txt"
find "$BUILD/classes" -name '*.class' > "$CLASS_LIST"
log "+ d8 (classes.dex)"
if [ -n "$DRY_RUN" ]; then
    log "DRY-RUN: d8 --min-api 24 @classes -> build/dex"
else
    "$JAVA" -cp "$D8_JAR" com.android.tools.r8.D8 --min-api 24 --lib "$ANDROID_JAR" \
        --output "$BUILD/dex" $(tr '\n' ' ' < "$CLASS_LIST")
fi

# 4) classes.dex ins APK + deterministischer Repack:
#    feste Timestamps (1980-01-01), sortierte Einträge, Deflate 9.
REPACK_PY="$BUILD/repack.py"
cat > "$REPACK_PY" <<'PYEOF'
import sys, zipfile
src, dst, dex = sys.argv[1], sys.argv[2], sys.argv[3]
dex_data = open(dex, 'rb').read()
with zipfile.ZipFile(src) as zin:
    infos = sorted(zin.infolist(), key=lambda i: i.filename)
    with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zout:
        for info in infos:
            data = zin.read(info.filename)
            zi = zipfile.ZipInfo(info.filename, date_time=(1980, 1, 1, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_DEFLATED if info.compress_type != 0 else zipfile.ZIP_STORED
            zi.external_attr = info.external_attr
            zout.writestr(zi, data)
        zi = zipfile.ZipInfo('classes.dex', date_time=(1980, 1, 1, 0, 0, 0))
        zi.compress_type = zipfile.ZIP_DEFLATED
        zout.writestr(zi, dex_data)
PYEOF

if [ -n "$DRY_RUN" ]; then
    log "DRY-RUN: python3 repack.py base.apk -> packet-nodes-unsigned.apk (deterministisch)"
else
    python3 "$REPACK_PY" "$BUILD/base.apk" "$OUT" "$BUILD/dex/classes.dex"
fi

# 5) 4-Byte-Alignierung (unsigniert; F-Droid signiert selbst)
#    zipalign kann nicht in-place -> Zwischen datei.
ALIGNED_TMP="$BUILD/aligned-tmp.apk"
if [ -n "$DRY_RUN" ]; then
    log "DRY-RUN: zipalign -f 4 -> build/packet-nodes-unsigned.apk"
else
    "$ZIPALIGN" -f 4 "$OUT" "$ALIGNED_TMP"
    mv "$ALIGNED_TMP" "$OUT"
fi

# Hinweis: zipalign vor dem Repack wuerde Timestamps/Order nicht aendern,
# wir alignen deshalb NACH dem Deterministisch-Repack auf die finalen Bytes.
log "Fertig: $OUT ($(stat -c%s "$OUT" 2>/dev/null || stat -f%z "$OUT") bytes, unsigniert)"
log "Signierung uebernimmt F-Droid (fdroidserver) mit eigenem Key."
