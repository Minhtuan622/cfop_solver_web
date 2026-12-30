#!/usr/bin/env bash
# Disposable branch-only diagnostic. Must run in a fresh network namespace.
set -euo pipefail
: "${PROFILE_BUILD_ROOT:?}" "${V2_FIXTURE_FILE:?}" "${DIAGNOSTIC_OUTPUT:?}" "${PLAYWRIGHT_BROWSERS_PATH:?}"
# Fail closed if caller did not isolate the network. The sole permitted interface
# and routes are loopback; this process cannot reach WCA or production services.
test "$(ip -o link show | wc -l)" -eq 1
ip -o link show lo | grep -q '<LOOPBACK,UP'
test -z "$(ip route show default)"
test -z "$(ip -6 route show default)"
mkdir -p "$DIAGNOSTIC_OUTPUT"
base="$PROFILE_BUILD_ROOT/baseline"
profile="$PROFILE_BUILD_ROOT/instrumented"
cd "$base"
export BASELINE_WASM_SHA="$(sha256sum packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm | cut -d' ' -f1)"
export PROFILE_WASM_SHA="$(sha256sum "$profile/packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm" | cut -d' ' -f1)"
test "$BASELINE_WASM_SHA" != "$PROFILE_WASM_SHA"
printf 'baseline %s\nprofile %s\n' "$BASELINE_WASM_SHA" "$PROFILE_WASM_SHA" > "$DIAGNOSTIC_OUTPUT/generated-wasm-shas.txt"
node -v
lscpu | sed -n '1,30p'
# Must precede server launch/browser measurement; exact JSON/sticker/replay
# parity and callback guards run six fresh processes, not performance tests.
node --import tsx scripts/diagnostics/profile-fixture-parity.mts | tee "$DIAGNOSTIC_OUTPUT/fixture-parity.log"
test ! -e "$base/.env" && test ! -e "$base/.env.local"
test ! -e "$profile/.env" && test ! -e "$profile/.env.local"
# Direct Node invocation is exactly the pnpm-start production entry point, with
# explicit NODE_ENV. Both processes inherit only the cleared diagnostic env.
(cd "$base" && exec env PORT=43197 NODE_ENV=production node dist/index.js) > "$DIAGNOSTIC_OUTPUT/baseline-server.log" 2>&1 &
base_pid=$!
(cd "$profile" && exec env PORT=43198 NODE_ENV=production node dist/index.js) > "$DIAGNOSTIC_OUTPUT/profile-server.log" 2>&1 &
profile_pid=$!
cleanup() { kill "$base_pid" "$profile_pid" 2>/dev/null || true; wait "$base_pid" "$profile_pid" 2>/dev/null || true; }
trap cleanup EXIT
for port in 43197 43198; do
  for i in $(seq 1 40); do
    if curl -fsS "http://127.0.0.1:$port/learn/solve" >/dev/null; then break; fi
    sleep 1
  done
  curl -fsS "http://127.0.0.1:$port/learn/solve" >/dev/null
done
kill -0 "$base_pid" "$profile_pid"
export OUTPUT="$DIAGNOSTIC_OUTPUT/browser.jsonl"
# No overlapping build or tests. One browser process per context, paired
# variant order, no warm-up. No automatic rerun after failure or missing data.
timeout --kill-after=10s 16m node --import tsx scripts/diagnostics/solver-stage-profile.mts
node scripts/diagnostics/analyze-stage-overhead.mjs "$OUTPUT" "$V2_FIXTURE_FILE" | tee "$DIAGNOSTIC_OUTPUT/analysis.json"
