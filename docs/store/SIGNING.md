# Signing for Google Play

## Local keys

`keystore/release.keystore` (alias `release`) is the **upload key**. Its password
is in `keystore/release.env` (gitignored). Back up **both** files; without them
you cannot sign future uploads. For external secret storage, set
`RELEASE_STOREPASS`, `RELEASE_KEYPASS`, `RELEASE_ALIAS` and optionally
`RELEASE_KS` in the environment instead.

Upload certificate fingerprint:

```
SHA256: 7F:E9:71:6A:1E:1E:F0:6A:7A:BA:FA:51:46:1C:FE:8D:DF:72:2E:E3:AE:88:93:81:1C:43:F4:F9:42:39:E7:17
Owner:  CN=Packet Radio Nodes Release, O=DC6AP, C=DE
```

To print it locally (password is read from the env file and never echoed):

```sh
cd /data
set -a; . keystore/release.env; set +a
keytool -list -v -keystore keystore/release.keystore -alias release \
  -storepass "$RELEASE_STOREPASS" | grep -E 'Owner:|SHA256:'
```

## Build and verify

```sh
make bundle VERSION_CODE=2 VERSION_NAME=1.0.1
jarsigner -verify build/packet-nodes-release.aab     # -> "jar verified."
java -jar .android-bin/bundletool.jar dump manifest --bundle=build/packet-nodes-release.aab
```

The AAB uses a JAR signature (`jarsigner`), which is what Play expects for
bundles; `apksigner verify` is for APKs only. `make apk` produces a release APK
signed with APK Signature Scheme v2/v3 from the same key.

## Play Console

1. Create the app and fill in the store listing (see `PLAY-STORE.md`).
2. On the first release, enroll in **Play App Signing**. The simplest option is
   **"Let Google create and manage the app signing key"**. Your local
   `release.keystore` then remains the *upload key*; Play re-signs the AAB with
   its own app signing key before distribution.
3. If you instead want to use your existing key as the app signing key, choose
   the upload-existing-key option and use Play's `pepk.jar` to export the key
   as an encrypted upload file. Do **not** send the keystore or its password.
4. Upload `build/packet-nodes-release.aab`, add release notes and roll out.
5. The certificate shown in Play Console after enrolment is the **app signing**
   certificate and will differ from the upload fingerprint above – this is
   expected. Verify the **upload** certificate under
   Setup → App integrity → Upload key certificate.

## Notes

- Increment `VERSION_CODE` for every upload; Play rejects a reused code.
- If the upload key is lost, request a reset from Play support; you must then
  use a new upload key. The app signing key stays with Google.
- F-Droid uses `make unsigned` and signs with its own key – this keystore is
  not used there.
