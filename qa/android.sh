#!/usr/bin/env bash
set -x
nohup node qa/mock-server.mjs qa-build/web > mock.log 2>&1 &
adb wait-for-device
[ "$1" = chrome ] || adb install -r qa-build/app-debug.apk
timeout 2700 node qa/android.mjs "$1"
code=$?
mkdir -p qa/out; adb logcat -d -t 4000 > "qa/out/logcat-$1.txt" || true
exit $code
