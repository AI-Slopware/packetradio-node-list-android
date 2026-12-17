# F-Droid schnell veröffentlichen – die 3 Wege

## 1. Eigener F-Droid-Repo (schnellster Weg, keine Prüfung)

Du hostest einen kleinen statischen Repo z. B. über GitHub Pages. Benutzer fügen
die URL in F-Droid unter **Einstellungen → Repositories → +** hinzu.

```sh
# fdroidserver lokal installieren (kein System-/Nix-Paket)
python3 -m venv ~/.venvs/fdroidserver
~/.venvs/fdroidserver/bin/pip install fdroidserver

# EIGENES Repo (nicht das App-Repo!) anlegen
mkdir -p ~/fdroid-repo/fdroid
cd ~/fdroid-repo/fdroid
~/.venvs/fdroidserver/bin/fdroid init
```

`fdroid init` erzeugt `config.yml` **und einen Repo-Signierungsschlüssel**. Diesen
Key getrennt sichern und **niemals** ins öffentliche App-Repo legen – er ist
unabhängig von `keystore/release.keystore`.

```sh
# config.yml anpassen: repo_name, repo_description, repo_url
cp /data/build/packet-nodes-release.apk repo/
~/.venvs/fdroidserver/bin/fdroid update -c
git init -b main && git add . && git commit -m "Initial F-Droid repo"
# GitHub: leeres Repo anlegen, pushen, Pages auf main/root aktivieren
```

Repo-URL ist dann z. B. `https://<user>.github.io/<repo>/`. Für Updates: neue
APK mit höherer `versionCode` nach `repo/` kopieren, `fdroid update -c`, committen,
pushen. Optional macht ein GitHub Action das automatisch bei jedem Release.

## 2. IzzyOnDroid (empfohlen für Reichweite, kurze Prüfung)

IzzyOnDroid ist ein großer F-Droid-kompatibler Repo, den viele Nutzer bereits
aktiviert haben. Das Fastlane-Metadatenpaket liegt jetzt fertig unter
`fastlane/metadata/android/{en-US,de-DE}/`.

1. App auf einen öffentlichen Git-Server pushen (GitHub-Repo aus `PLAY-STORE.md`).
2. Ein Release mit Tag `v1.0.0` anlegen und die signierte APK
   (`make apk`) als Asset anhängen.
3. Issue öffnen: <https://codeberg.org/IzzyOnDroid/repodata/issues/new>,
   Template **App Inclusion Request**, Titel `[AppRequest] Packet Radio Nodes`.
4. Angeben: Source-URL, Build-Befehl (`make apk`), Hinweis auf `fastlane/`,
   Datenschutz-URL `https://www.aventer.biz/datenschutz/`, Lizenz EUPL-1.2.
5. Prüfung abwarten (in der Regel deutlich schneller als offizielles F-Droid).

## 3. Offizielles F-Droid (gründlich, aber langsam)

Vorbereitung liegt bereits bereit:

- `fdroid/appmetadata/biz.aventer.packetnodes.yml`
- `fdroid/build.sh` (SDK aus der Buildumgebung, reproduzierbar, unsigned)
- `docs/fdroid/SUBMISSION.md` (MR gegen `fdroiddata`)

Rechne mit Wochen bis Monaten Review-Zeit. Für „schnell und einfach“ nimm
Weg 1 oder 2.

## Wichtig

- F-Droid baut aus Quellen und signiert mit **seinem eigenen** Key; unser
  `keystore/release.keystore` wird dafür nicht benötigt.
- Bei einer neuen Version immer `VERSION_CODE` erhöhen (`make apk VERSION_CODE=2 …`).
- Repo-Signierungsschlüssel, App-Keystore und Passwörter gehören nie ins
  öffentliche App-Repo.
