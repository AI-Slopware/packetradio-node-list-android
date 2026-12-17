# AAB-Build ohne Gradle (Google Play)

Google Play verlangt seit 2026 für neue Apps ausschließlich **Android App Bundles (AAB)** — APKs werden nicht mehr akzeptiert. Dieses Projekt baut das AAB komplett lokal und ohne Gradle: `aapt2` + `d8` + `bundletool` + `jarsigner`.

## Build

```bash
make bundle                                   # empfohlen: SDK-Pruefung + CSV Sync + Signatur
make bundle VERSION_CODE=2 VERSION_NAME=1.0.1  # Version fuer Play erhoehen
# oder direkt: tools/build_bundle.sh
# Ergebnis: build/packet-nodes-release.aab
```

Das Skript:
1. lädt `bundletool` (1.18.3) automatisch nach `.android-bin/bundletool.jar`, falls noch nicht vorhanden (URL per `BT_URL` überschreibbar),
2. kompiliert Ressourcen (`aapt2 compile`) und linked im **Protobuf-Format** (`aapt2 link --proto-format`) — das ist die von bundletool geforderte Ressourcen-Kodierung,
3. baut `classes.dex` (javac → d8, min-api 24),
4. packt ein Modul-Zip (bundletool-Format: `manifest/AndroidManifest.xml` = protobuf, `dex/`, `res/`, `resources.pb`, `assets/`),
5. erzeugt das AAB mit `bundletool build-bundle --modules=... --output=...`,
6. signiert es mit `jarsigner` (JAR-Signatur, SHA256) using den Release-Keystore `keystore/release.keystore`.

## Konfiguration

| Variable | Default | Zweck |
|---|---|---|
| `PLATFORM` | `android-36` | SDK-Plattform unter `.android-bin/platforms/` |
| `BT_VERSION` | `36.0.0` | Build-Tools-Version unter `.android-bin/build-tools/` |
| `BT_URL` | bundletool 1.18.3 (GitHub) | Download-URL für bundletool |
| `RELEASE_STOREPASS` / `RELEASE_KEYPASS` | aus `keystore/release.env` | Signatur-Passwörter (Umgebung hat Vorrang) |
| `RELEASE_ALIAS` | `release` | Key-Alias |
| `VERSION_CODE` / `VERSION_NAME` | `1` / `1.0.0` | Version im AAB (auch per `make bundle VERSION_CODE=…` setzbar) |

Fehlende SDK-Versionen fallen automatisch auf `35.0.0`/`android-35` zurück (mit Hinweis).

## Verifikation

Das Skript verifiziert selbst (`bundletool dump manifest`, `jarsigner -verify`). Manuell:

```bash
java -jar .android-bin/bundletool.jar dump manifest --bundle=build/packet-nodes-release.aab
jarsigner -verify -certs build/packet-nodes-release.aab   # "jar verified."
unzip -l build/packet-nodes-release.aab                    # BundleConfig.pb, base/dex/classes.dex, ...
```

Hinweis: `apksigner verify` funktioniert **nicht** auf AABs (es erwartet ein APK-Format mit AndroidManifest.xml im Root) — das ist normal.

## Stand / Einschränkungen

- Erste Verifikation (2026-12-17): `bundletool dump manifest` zeigt `targetSdkVersion=36`/`compileSdkVersion=36`, `jarsigner -verify` → "jar verified.". Skript nutzt `PLATFORM=android-36`/`BT_VERSION=36.0.0` automatisch, fällt aber auf 35 zurück, falls das SDK fehlt.
- Signatur: JAR-Signatur (v1). Google Play akzeptiert das; Play re-signiert das Bundle beim Upload ohnehin mit dem App-Signing-Key. Ein v2/v3-Signing ist für Uploads nicht nötig.
- Passwörter stehen nie im Skript: `keystore/release.env` (gitignored) oder Umgebung.
