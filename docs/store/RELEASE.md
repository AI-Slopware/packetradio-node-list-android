# Release Checklist (Google Play)

1. **Version.** Set a unique, increasing version code:
   `make apk VERSION_CODE=2 VERSION_NAME=1.0.1`
   (the same variables apply to `make bundle` / AAB builds).
2. **Data.** `make data FORCE=1` only if the bundled CSV really needs an API refresh;
   `make build`, `make apk` and `make bundle` always regenerate `nodes-data.js`
   from the current `data/nodes.csv`.
3. **Tests.** `make test` must be green; `make verify` and `make verify-release`
   must pass.
4. **AAB.** Build the signed App Bundle (`make bundle`, see `AAB.md`) and upload it
   in Play Console → Release → App bundles. New apps require an AAB, not an APK.
5. **Signing.** Enrol in Play App Signing (see `SIGNING.md`). The local
   `keystore/release.keystore` is the **upload key**; back it up together with
   `keystore/release.env`. If you lose it you cannot sign future uploads.
6. **Store listing.** Use `PLAY-STORE.md`, `icon-512.png`, `feature-graphic.png`
   and the screenshots from `screenshots/`.
7. **Privacy policy.** Use the published page
   https://www.aventer.biz/datenschutz/ (source draft: `docs/store/PRIVACY.md`).
8. **Data safety.** Declare that approximate/precise location is used in-app only
   and is not collected or shared; no other data is collected.
9. **Target API.** The app targets API 36, which Play requires for new apps and
   updates since 31 Aug 2026.
10. **Devices.** Test install/update on a real device. Changing the signing key
    requires uninstalling the previous build first.
11. **Rollout.** Start with a small staged rollout, then expand after crash-free
    sessions look healthy.
