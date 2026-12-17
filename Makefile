# Packet Radio Nodes — gradle-freier Build
# Alle Android-Tools liegen ausschließlich lokal unter .android-bin/

CURDIR := $(shell pwd)
BIN    := $(CURDIR)/.android-bin
BUILD  := $(CURDIR)/build
APK    := $(BUILD)/packet-nodes.apk
RELEASE_APK := $(BUILD)/packet-nodes-release.apk
PKG    := biz.aventer.packetnodes
VERSION_CODE ?= 1
VERSION_NAME ?= 1.0.0
UNSIGNED_APK := $(BUILD)/packet-nodes-unsigned.apk

CMDLINE_ZIP := commandlinetools-linux-11076708_latest.zip
CMDLINE_URL := https://dl.google.com/android/repository/$(CMDLINE_ZIP)
SDKMANAGER  := $(BIN)/cmdline-tools/latest/bin/sdkmanager
ANDROID_JAR := $(BIN)/platforms/android-36/android.jar
BT          := $(BIN)/build-tools/36.0.0

# Java: lokal nachladen, wenn javac fehlt (sonst System-JDK nutzen)
LOCAL_JDK := $(BIN)/jdk
HAVE_JAVAC := $(shell command -v javac >/dev/null 2>&1 && echo yes)
ifeq ($(HAVE_JAVAC),yes)
JAVAC ?= javac
JAVA  ?= java
KEYTOOL ?= keytool
JDK_HOME := $(abspath $(dir $(dir $(shell readlink -f $(shell command -v javac)))))
JDK_TARGET :=
else
JAVAC := $(LOCAL_JDK)/bin/javac
JAVA  := $(LOCAL_JDK)/bin/java
KEYTOOL := $(LOCAL_JDK)/bin/keytool
JDK_HOME := $(LOCAL_JDK)
JDK_TARGET := $(LOCAL_JDK)/bin/javac
endif

ADB ?= $(BIN)/platform-tools/adb
ifdef DEVICE
ADB_FLAGS := -s $(DEVICE)
else
ADB_FLAGS :=
endif

.PHONY: all data csv license sdk build apk bundle unsigned verify-release install run clean test verify

all: build

## Lizenztext für die App erzeugen
license:
	@python3 tools/gen_license.py

## Nodes-Daten generieren (Skript kommt vom Daten-Agenten)
data:
	@if [ -f tools/fetch_nodes.py ]; then \
		python3 tools/fetch_nodes.py$(if $(FORCE), --force); \
	else \
		echo "tools/fetch_nodes.py fehlt noch — Daten-Generator übersprungen"; \
	fi

## Aktuelle data/nodes.csv in www/nodes-data.js uebernehmen (immer bei Build/Install/APK)
csv:
	@python3 tools/csv_to_js.py

## Android-SDK lokal nach .android-bin/ laden
sdk: $(JDK_TARGET) $(ANDROID_JAR) $(BT)/aapt2 $(BIN)/platform-tools/adb

$(LOCAL_JDK)/bin/javac:
	@mkdir -p $(LOCAL_JDK)
	curl -fL -o $(BIN)/jdk.tar.gz \
		'https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse'
	tar -xzf $(BIN)/jdk.tar.gz -C $(LOCAL_JDK) --strip-components=1
	rm -f $(BIN)/jdk.tar.gz

$(ANDROID_JAR) $(BT)/aapt2 $(BIN)/platform-tools/adb: $(SDKMANAGER)
	@mkdir -p $(BIN)
	yes | JAVA_HOME=$(JDK_HOME) $(SDKMANAGER) --sdk_root=$(BIN) \
		"platforms;android-36" "build-tools;36.0.0" "platform-tools" >/dev/null
	@touch $(BIN)/.sdk-ready

$(SDKMANAGER):
	@mkdir -p $(BIN)/cmdline-tools/latest
	curl -fL -o $(BIN)/$(CMDLINE_ZIP) $(CMDLINE_URL)
	unzip -q -o $(BIN)/$(CMDLINE_ZIP) -d $(BIN)/cmdline-tools/tmp
	mv $(BIN)/cmdline-tools/tmp/cmdline-tools/* $(BIN)/cmdline-tools/latest/
	rm -rf $(BIN)/cmdline-tools/tmp $(BIN)/$(CMDLINE_ZIP)

keystore/debug.keystore: $(JDK_TARGET)
	@mkdir -p $(CURDIR)/keystore
	$(KEYTOOL) -genkeypair -keystore keystore/debug.keystore \
		-storepass android -keypass android -alias androiddebugkey \
		-keyalg RSA -keysize 2048 -validity 10000 \
		-dname "CN=Android Debug,O=Android,C=US"

## APK bauen: aapt2 → javac → d8 → zip → zipalign → apksigner
build: license sdk $(BUILD)/$(shell basename $(APK))

$(APK): $(BUILD)/classes.dex $(ANDROID_JAR) keystore/debug.keystore csv $(wildcard www/*)
	@mkdir -p $(BUILD)
	rm -f $(BUILD)/base.apk $(BUILD)/aligned.apk $(APK)
	# Resources + Assets
	rm -rf $(BUILD)/res-compiled $(BUILD)/res.zip
	mkdir -p $(BUILD)/res-compiled
	$(BT)/aapt2 compile --dir app/res -o $(BUILD)/res.zip
	$(BT)/aapt2 link -o $(BUILD)/base.apk \
		-I $(ANDROID_JAR) --manifest app/AndroidManifest.xml \
		--version-code $(VERSION_CODE) --version-name $(VERSION_NAME) --replace-version \
		-A www --auto-add-overlay $(BUILD)/res.zip
	# classes.dex muss im APK-Root liegen
	cd $(BUILD) && zip -q base.apk classes.dex
	$(BT)/zipalign -f 4 $(BUILD)/base.apk $(BUILD)/aligned.apk
	$(BT)/apksigner sign --ks keystore/debug.keystore \
		--ks-pass pass:android --key-pass pass:android \
		--out $(APK) $(BUILD)/aligned.apk
	@echo "APK: $(APK) ($$(stat -c%s $(APK)) bytes)"

$(BUILD)/classes.dex: $(shell find app/src -name '*.java') $(ANDROID_JAR)
	@mkdir -p $(BUILD)/classes $(BUILD)/dex
	$(JAVAC) -source 8 -target 8 -classpath $(ANDROID_JAR) \
		-d $(BUILD)/classes $$(find app/src -name '*.java')
	$(JAVA) -cp $(BT)/lib/d8.jar com.android.tools.r8.D8 \
		--min-api 24 --lib $(ANDROID_JAR) \
		--output $(BUILD)/dex $$(find $(BUILD)/classes -name '*.class')
	cp $(BUILD)/dex/classes.dex $(BUILD)/classes.dex

install: $(APK)
	$(ADB) $(ADB_FLAGS) install -r $(APK)

run: build
	$(ADB) $(ADB_FLAGS) shell am start -n $(PKG)/.MainActivity

# jsdom liegt ggf. in einem lokalen scratch-Verzeichnis (nie systemweit installieren)
JSDOM_DIR ?= $(HOME)/.hermes/cache/scratch/uismoke-deps/node_modules
NODE_PATH := $(strip $(NODE_PATH)$(if $(NODE_PATH),:)$(if $(wildcard $(JSDOM_DIR)/jsdom),$(JSDOM_DIR),))

test:
	@if [ -z "$(NODE_PATH)" ]; then \
		echo "Hinweis: jsdom fehlt - UI-Smoke-Test braucht lokales jsdom (npm install --prefix <dir> jsdom)."; \
	fi
	@NODE_PATH="$(NODE_PATH)" node --test tests/*.js

verify: $(APK)
	@echo "== aapt dump badging =="
	$(BT)/aapt dump badging $(APK) | head -20
	@echo "== classes.dex im Root =="
	@unzip -Z1 $(APK) | grep -qx classes.dex && echo "OK: classes.dex" || { echo "FEHLER: classes.dex fehlt"; exit 1; }
	@echo "== Startseite im APK =="
	@unzip -Z1 $(APK) | grep -qx assets/index.html && echo "OK: assets/index.html" || { echo "FEHLER: assets/index.html fehlt"; exit 1; }
	@echo "== apksigner verify =="
	$(BT)/apksigner verify --verbose $(APK)
	@echo "== assets =="
	@unzip -l $(APK) | grep 'assets/'

# Release-Signatur: eigener Schluessel unter keystore/ (gitignore).
# Passwoerter koennen aus der Umgebung kommen (RELEASE_STOREPASS/RELEASE_KEYPASS)
# oder werden beim ersten Lauf zufaellig erzeugt und lokal in keystore/release.env abgelegt.
RELEASE_KS ?= keystore/release.keystore
RELEASE_ALIAS ?= release

$(RELEASE_KS):
	@mkdir -p keystore
	@if [ -z "$${RELEASE_STOREPASS:-}" ]; then \
		P=$$(python3 -c 'import secrets; print(secrets.token_urlsafe(24))'); \
		printf 'RELEASE_STOREPASS=%s\nRELEASE_KEYPASS=%s\nRELEASE_ALIAS=%s\n' \
			"$$P" "$$P" "$(RELEASE_ALIAS)" > keystore/release.env; \
		export RELEASE_STOREPASS="$$P" RELEASE_KEYPASS="$$P"; \
	else \
		: "$${RELEASE_KEYPASS:?RELEASE_KEYPASS muss gesetzt sein, wenn RELEASE_STOREPASS aus der Umgebung kommt}"; \
	fi; \
	$(KEYTOOL) -genkeypair -keystore $(RELEASE_KS) \
		-storepass "$$RELEASE_STOREPASS" -keypass "$$RELEASE_KEYPASS" \
		-alias "$(RELEASE_ALIAS)" -keyalg RSA -keysize 2048 -validity 10000 \
		-dname "CN=Packet Radio Nodes Release,O=DC6AP,C=DE" >/dev/null 2>&1

## Signiertes Release-APK erzeugen
apk: $(APK) $(BUILD)/aligned.apk $(RELEASE_KS)
	@if [ -z "$${RELEASE_STOREPASS:-}" ] && [ -f keystore/release.env ]; then \
		. keystore/release.env; \
	fi; \
	export RELEASE_STOREPASS RELEASE_KEYPASS; \
	$(BT)/apksigner sign --ks $(RELEASE_KS) \
		--ks-pass env:RELEASE_STOREPASS --key-pass env:RELEASE_KEYPASS \
		--out $(RELEASE_APK) $(BUILD)/aligned.apk
	@$(BT)/apksigner verify --verbose $(RELEASE_APK) | grep -E 'Verifies|v2 scheme|v3 scheme'
	@echo "Release APK: $(RELEASE_APK) ($$(stat -c%s $(RELEASE_APK)) bytes)"

## Signiertes Google-Play-App-Bundle (AAB). VERSION_CODE/VERSION_NAME werden uebernommen.
bundle: license csv sdk $(RELEASE_KS)
	@VERSION_CODE=$(VERSION_CODE) VERSION_NAME=$(VERSION_NAME) bash tools/build_bundle.sh

## Unsigned, reproduzierbares APK für F-Droid (Signierung erfolgt dort)
unsigned: license csv sdk
	@SDK_ROOT=$(BIN) bash fdroid/build.sh

verify-release: $(RELEASE_APK)
	@$(BT)/apksigner verify --verbose $(RELEASE_APK)
	@$(BT)/apksigner verify --print-certs $(RELEASE_APK)

clean:
	rm -rf $(BUILD)
