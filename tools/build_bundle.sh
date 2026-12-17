#!/usr/bin/env bash
# Erzeugt ein signiertes Google-Play-AAB OHNE Gradle.
#
# Ablauf: aapt2 compile/link -> javac + d8 (classes.dex) -> Unpack ->
# bundletool build-bundle -> jarsigner (Release-Keystore).
# Ergebnis: build/packet-nodes-release.aab
#
# Konfigurierbar ueber Umgebungsvariablen:
#   PLATFORM    Android-Plattform unter .android-bin/platforms/ (Default: android-36)
#   BT_VERSION  Build-Tools-Version unter .android-bin/build-tools/ (Default: 36.0.0)
#               Faellt zurueck auf 35.0.0 / android-35, falls die Wunschversion fehlt.
#   BT_URL      bundletool-Download-URL (Default: GitHub-Release 1.18.3)
#
# Signatur-Passwoerter: Umgebungsvariablen RELEASE_STOREPASS/RELEASE_KEYPASS
# haben Vorrang; sonst wird keystore/release.env geladen. Nie im Script hart
# einprogrammiert.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT=$PWD
BIN=$ROOT/.android-bin
BUILD=$ROOT/build
OUT=$BUILD/packet-nodes-release.aab

BT_VERSION=${BT_VERSION:-36.0.0}
PLATFORM=${PLATFORM:-android-36}

# Fallback, falls das gewuenschte SDK noch nicht nachgeladen ist
if [ ! -f "$BIN/build-tools/$BT_VERSION/aapt2" ] && [ -d "$BIN/build-tools/35.0.0" ]; then
  echo "Hinweis: build-tools/$BT_VERSION fehlt — nutze 35.0.0" >&2
  BT_VERSION=35.0.0
fi
if [ ! -f "$BIN/platforms/$PLATFORM/android.jar" ] && [ -d "$BIN/platforms/android-35" ]; then
  echo "Hinweis: platforms/$PLATFORM fehlt — nutze android-35" >&2
  PLATFORM=android-35
fi

BT=$BIN/build-tools/$BT_VERSION
ANDROID_JAR=$BIN/platforms/$PLATFORM/android.jar

# Java-Tools (System-JDK bevorzugt, sonst lokales JDK unter .android-bin/jdk)
JAVA=${JAVA:-java}
if ! command -v "$JAVA" >/dev/null 2>&1; then JAVA=$BIN/jdk/bin/java; fi
if ! command -v "$JAVA" >/dev/null 2>&1 && [ ! -x "$JAVA" ]; then
  echo "FEHLER: java nicht gefunden" >&2; exit 1
fi
JAVAC=${JAVAC:-javac}
if ! command -v "$JAVAC" >/dev/null 2>&1; then JAVAC=$BIN/jdk/bin/javac; fi
JARSIGNER=${JARSIGNER:-jarsigner}
if ! command -v "$JARSIGNER" >/dev/null 2>&1; then JARSIGNER=$BIN/jdk/bin/jarsigner; fi

# --- bundletool lokal nachladen, falls noetig -------------------------------
BT_URL=${BT_URL:-https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar}
if [ ! -f "$BIN/bundletool.jar" ]; then
  echo "Lade bundletool: $BT_URL"
  mkdir -p "$BIN"
  curl -fL -o "$BIN/bundletool.jar.part" "$BT_URL"
  "$JAVA" -jar "$BIN/bundletool.jar.part" version >/dev/null 2>&1 \
    || { echo "FEHLER: bundletool-Download ungueltig" >&2; rm -f "$BIN/bundletool.jar.part"; exit 1; }
  mv "$BIN/bundletool.jar.part" "$BIN/bundletool.jar"
fi

# --- 1) Ressourcen + Manifest -> base.apk --------------------------------
mkdir -p "$BUILD"
rm -rf "$BUILD/bundle-stage" "$BUILD/res-compiled"
mkdir -p "$BUILD/res-compiled"
"$BT/aapt2" compile --dir app/res -o "$BUILD/res.zip"
"$BT/aapt2" link -o "$BUILD/base.apk" \
  -I "$ANDROID_JAR" --manifest app/AndroidManifest.xml \
  --version-code "${VERSION_CODE:-1}" --version-name "${VERSION_NAME:-1.0.0}" --replace-version \
  -A www --auto-add-overlay "$BUILD/res.zip"

# --- 2) Java-Quellen -> classes.dex ---------------------------------------
rm -rf "$BUILD/classes" "$BUILD/dex"
mkdir -p "$BUILD/classes" "$BUILD/dex"
"$JAVAC" -source 8 -target 8 -classpath "$ANDROID_JAR" \
  -d "$BUILD/classes" $(find app/src -name '*.java')
"$JAVA" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 \
  --min-api 24 --lib "$ANDROID_JAR" \
  --output "$BUILD/dex" $(find "$BUILD/classes" -name '*.class')
cp "$BUILD/dex/classes.dex" "$BUILD/classes.dex"

# --- 3) Modul-Zip im bundletool-Format bauen --------------------------------
# bundletool erwartet protobuf-formatierte Ressourcen (aapt2 --proto-format):
#   manifest/AndroidManifest.xml  (protobuf/flat), dex/classes.dex,
#   res/**.pb, resources.pb, assets/**, lib/**
rm -rf "$BUILD/module-stage" "$BUILD/module-base.zip"
mkdir -p "$BUILD/module-stage/manifest" "$BUILD/module-stage/dex" "$BUILD/module-stage/res" "$BUILD/module-stage/assets" "$BUILD/module-stage/lib"
# aapt2 link im Protobuf-Format: Manifest + Ressourcen als .pb
"$BT/aapt2" link --proto-format -o "$BUILD/proto.apk" \
  -I "$ANDROID_JAR" --manifest app/AndroidManifest.xml \
  --version-code "${VERSION_CODE:-1}" --version-name "${VERSION_NAME:-1.0.0}" --replace-version \
  -A www --auto-add-overlay "$BUILD/res.zip"
# Entpacken: Manifest (protobuf), resources.pb, res/*.pb
unzip -q -o "$BUILD/proto.apk" -d "$BUILD/module-stage" \
  AndroidManifest.xml resources.pb 'res/*' 2>/dev/null || true
mv "$BUILD/module-stage/AndroidManifest.xml" "$BUILD/module-stage/manifest/AndroidManifest.xml" 2>/dev/null || true
mv "$BUILD/module-stage/resources.pb" "$BUILD/module-stage/resources.pb" 2>/dev/null || true
# Dex-Dateien ins dex/-Verzeichnis
cp "$BUILD/classes.dex" "$BUILD/module-stage/dex/classes.dex"
# Assets aus www
cp -r www/. "$BUILD/module-stage/assets/"
# alles zu einem Modul-Zip packen
(cd "$BUILD/module-stage" && zip -q -r "$BUILD/module-base.zip" .)

# --- 4) Signatur-Zugang: Umgebung > keystore/release.env -------------------
if [ -z "${RELEASE_STOREPASS:-}" ] && [ -f "$ROOT/keystore/release.env" ]; then
  # shellcheck disable=SC1091
  . "$ROOT/keystore/release.env"
fi
: "${RELEASE_STOREPASS:?RELEASE_STOREPASS nicht gesetzt und keystore/release.env fehlt}"
export RELEASE_STOREPASS RELEASE_KEYPASS
RELEASE_KEYPASS=${RELEASE_KEYPASS:-$RELEASE_STOREPASS}
RELEASE_ALIAS=${RELEASE_ALIAS:-release}
KS=$ROOT/keystore/release.keystore

# --- 5) AAB bauen (ungesignert) und mit JAR-Signatur signieren -------------
# So signiert auch Gradle AABs (JAR-Signatur Scheme v2/v3; Play akzeptiert das).
rm -f "$OUT"
"$JAVA" -jar "$BIN/bundletool.jar" build-bundle \
  --modules="$BUILD/module-base.zip" --output="$OUT"
"$JARSIGNER" -keystore "$KS" \
  -storepass:env RELEASE_STOREPASS \
  -sigalg SHA256withRSA -digestalg SHA-256 \
  "$OUT" "$RELEASE_ALIAS" >/dev/null

# --- 6) Verifikation -----------------------------------------------------
echo "== bundletool dump manifest =="
"$JAVA" -jar "$BIN/bundletool.jar" dump manifest --bundle="$OUT"
echo "== Signatur (jarsigner -verify) =="
"$JARSIGNER" -verify "$OUT" | tail -1
echo "AAB: $OUT ($(stat -c%s "$OUT") bytes)"
