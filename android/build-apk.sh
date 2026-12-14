#!/usr/bin/env bash
set -euo pipefail

SDK="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
BT="$SDK/build-tools/35.0.0"
PLAT="$SDK/platforms/android-35/android.jar"
OUT="/tmp/ttso-android-build"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

rm -rf "$OUT"
mkdir -p "$OUT/res_flat" "$OUT/gen" "$OUT/classes" "$OUT/dex"

"$BT/aapt2" compile --dir "$ROOT/android/app/src/main/res" -o "$OUT/res_flat/resources.zip"
"$BT/aapt2" link \
  -I "$PLAT" \
  --manifest "$ROOT/android/app/src/main/AndroidManifest.xml" \
  --java "$OUT/gen" \
  --min-sdk-version 26 \
  --target-sdk-version 35 \
  -o "$OUT/base.apk" \
  "$OUT/res_flat/resources.zip"

javac --release 11 -cp "$PLAT" -d "$OUT/classes" \
  "$OUT/gen/so/talktalk/app/R.java" \
  "$ROOT/android/app/src/main/java/so/talktalk/app/MainActivity.java"

"$BT/d8" --lib "$PLAT" --min-api 26 --output "$OUT/dex" $(find "$OUT/classes" -name "*.class")

cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -u "$OUT/unsigned.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

KEYSTORE="$HOME/.android/debug.keystore"
mkdir -p "$HOME/.android"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v -keystore "$KEYSTORE" -storepass android -alias androiddebugkey \
    -keypass android -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=talktalk.so,C=KR" >/dev/null 2>&1
fi

"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias androiddebugkey --out "$OUT/TalkTalk-debug.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify "$OUT/TalkTalk-debug.apk"
echo "Built & signed: $OUT/TalkTalk-debug.apk"
