# F-Droid-Einreichung — Packet Radio Nodes (biz.aventer.packetnodes)

Schritt-für-Schritt-Anleitung für die Einreichung bei [F-Droid](https://f-droid.org).
Alle Pfade relativ zum fdroiddata-Checkout bzw. zum Projekt-Repo.

## 1. Voraussetzungen

- Account auf [GitLab F-Droid](https://gitlab.com/fdroid/fdroiddata) (dort wird der Merge Request aufgemacht; GitHub mirrort das Repo, MRs laufen aber über GitLab).
- fdroiddata-Repo klonen:
  `git clone git@gitlab.com:fdroid/fdroiddata.git && cd fdroiddata`
- Der F-Droid-Server baut die App **selbst** in seiner Build-Umgebung. Es gibt keinen Upload einer fertigen APK — nur Quell-Repo + Metadaten.

## 2. Dateien nach fdroiddata übernehmen

Aus diesem Projekt nach fdroiddata kopieren:

| Quelle (Projekt) | Ziel (fdroiddata) |
|---|---|
| `fdroid/appmetadata/biz.aventer.packetnodes.yml` | `metadata/biz.aventer.packetnodes.yml` |
| (neues Build-Repo bzw. Existing-Verzeichnis) | `metadata/biz.aventer.packetnodes.yml` verweist auf `SourceCode` |

Vor dem Commit im Yml ersetzen:

- `AuthorEmail: dc6ap@placeholder.invalid` → echte E-Mail (oder leer lassen).
- `Commit: PLACEHOLDER_SET_RELEASE_COMMIT` → exakter Commit-Tag/Hash des Release-Tags im Quell-Repo. F-Droid erwartet hier einen Git-Tag oder Commit des SourceCode-Repos; für die Ersteinreichung genügt `CurrentVersion` wegzulassen, wenn noch kein Tag existiert — dann vergibt der Maintainer die Felder beim ersten Build.

**Wichtig — Build-Rezept:** Der obige Yml reicht F-Droid standardmäßig *nicht* aus, weil das Projekt gradle-frei baut und die App ein reines WebView-/JS-Asset-Bündel ist. F-Droid führt für solche Apps ein Build-Verzeichnis unter `metadata/<pkg>.yml` + `build.yml` im jeweiligen App-Ordner bzw. einen `BuildVersion`-Eintrag. In der Praxis macht fdroiddata das so:

- `metadata/biz.aventer.packetnodes.yml` enthält pro Version einen Eintrag mit `Commit:`/`Tag:` — das ist unser Yml.
- Da kein Gradle/Ant-Standard-Rezept greift, muss das Build-Skript `fdroid/build.sh` (aus diesem Projekt) im Quell-Repo liegen und im Yml über `BuildVersion: sdk=...` bzw. den lokalen Build-Recipe-Mechanismus von fdroiddata referenziert werden. **Alternative (empfohlen für Ersteinreichung):** Im MR einen Comment an den Maintainer hängen, dass `fdroid/build.sh` das gradle-freie Build dokumentiert; fdroiddata nutzt für solche Sonderfälle ggf. `metadata/<pkg>.yml` + einen `scannet`/`buildsrcs`-Eintrag oder bittet den Maintainer, das Rezept als `fdroid build`-Kompatibles anzulegen.

Konkret: `fdroid/build.sh` ist so geschrieben, dass er **in der F-Droid-Build-Umgebung direkt lauffähig** ist (nutzt nur `$ANDROID_SDK_ROOT`/`$ANDROID_HOME`, `$ANDROID_HOME/build-tools`, `$ANDROID_HOME/platforms`, `javac`, `d8.jar` — alles vorhanden, keine Downloads). Falls F-Droid stattdessen ein `build.gradle`-basiertes Rezept erwartet, kann das Skript 1:1 in einen `fdroid build`-Wrapper eingebettet werden; der Yml-Header `BuildVersion: 1` + `Commit:` bleibt dann die Versionsquelle.

## 3. Merge Request auf GitLab

1. Branch: `git checkout -b add-biz.aventer.packetnodes`
2. Yml ablegen: `cp <projekt>/fdroid/appmetadata/biz.aventer.packetnodes.yml metadata/biz.aventer.packetnodes.yml`
3. `build.sh` landet im **Quell-Repo** (GitHub), nicht in fdroiddata. Sicherstellen, dass das Quell-Repo den Tag/Commit enthält, der im Yml unter `Commit:` steht.
4. `make build` im fdroiddata-Checkout prüftSyntax: `fdroid readconfig` / `fdroid lint` (falls fdroidserver installiert).
5. Push + Merge Request gegen `fdroid/fdroiddata`, Titelvorschlag: `Add: biz.aventer.packetnodes`.

## 4. Signierung durch F-Droid

- Das lokal gebaute APK ist **unsigniert** (`build/packet-nodes-unsigned.apk`). Es wird nicht hochgeladen; F-Droid baut und signiert mit dem F-Droid-Release-Key (v2/v3-Signature-Schema). Ein eigener Release-Key aus `keystore/` ist für die F-Droid-Distribution **nicht** nötig und würde auch nicht die F-Droid-Signatur ersetzen.
- Updates müssen über denselben Paket-Namen (`biz.aventer.packetnodes`) und steigende `versionCode`/`CurrentVersionCode` laufen.

## 5. Lizenzkompatibilität

- App-Lizenz: **EUPL-1.2** (im Yml als `License: EUPL-1.2` deklariert). F-Droid akzeptiert EUPL-1.2 (kommerziell nutzbare, kopierbare Lizenz; steht auf der F-Droid-Liste freigegebener Lizenzen).
- Die App bindet **Leaflet** (BSD-2-Clause) und OpenStreetMap-Kacheln (ODbL für die Daten, nicht der Code) ein. OSM-Kacheln sind eine externe Datenquelle, keine Linked-Library — das ist für F-Droid unproblematisch; im Yml-/MR-Hinweis kurz erwähnen.
- `AI_DECLERATION.md` / `README.md` dokumentieren AI-Unterstützung; für F-Droid irrelevant, aber im MR als Kontext nützlich.

## 6. Reproduzierbarkeit

- `fdroid/build.sh` erzeugt fixe ZIP-Timestamps (1980-01-01), sortierte Einträge, Deflate-Level 9. Zwei aufeinanderfolgende Läufe liefern **byte-identische** APKs (verifiziert via sha256).
- `SOURCE_DATE_EPOCH` wird von Python-Toolchain-Standardmitteln respektiert, sobald es gesetzt ist — das Skript setzt die Timestamps bewusst hart auf 1980, damit F-Droid-Builds deterministisch sind.
- Keine Zufallswerte im APK; keine Netzwerk-Zugriffe during build.
- F-Droid-Builds sind standardmäßig reproduzierbar, wenn `fdroid build` ohne Netzwerk-Downloads auskommt — unser `build.sh` tut das explizit.

## 7. Nächste Schritte (vom Maintainer zu tun)

1. Placeholder `AuthorEmail` und `Commit` im Yml ersetzen.
2. Im Quell-Repo einen Tag (z. B. `v1.0`) setzen, der exakt dem `Commit:`-Wert entspricht.
3. MR auf GitLab fdroiddata aufmachen und die `build.sh`-Details (gradle-frei, unsigned output) im MR-Kommentar beschreiben.
4. Nach Merge: F-Droid baut die App automatisch in der nächsten Build-Session; Screenshots/Kurzbeschreibung sind optional, aber helpful.
