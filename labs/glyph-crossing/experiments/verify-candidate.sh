#!/usr/bin/env bash
# Replay the selected game revision in a disposable copy, keeping its evidence.
set -euo pipefail
: "${CHROME:?Set CHROME to the Chromium executable}"
if [[ $# != 1 ]]; then
  echo 'Usage: bash experiments/verify-candidate.sh GAME_COMMIT' >&2
  exit 2
fi
cd "$(dirname "$0")/.."
repo=$(git rev-parse --show-toplevel)
revision=$(git rev-parse --verify --end-of-options "$1^{commit}")
run=$(mktemp -d "${TMPDIR:-/tmp}/glyph-candidate.XXXXXXXX")
echo "Game commit $revision. Results in $run"
git -C "$repo" archive "$revision" labs/glyph-crossing | tar -x -C "$run"
mkdir "$run/node_modules"
for package in playwright-core puppeteer-core; do
  manifest=$(node -p 'require.resolve(process.argv[1]+"/package.json", {paths:[process.cwd(), "../glyph-optics"]})' "$package")
  ln -s "$(dirname "$manifest")" "$run/node_modules/$package"
done
cd "$run/labs/glyph-crossing"
# Use only pages and artifacts from this revision when verifying the candidate.
unset HARBOUR_PAGE HUD_SHOT TOUCH_SHOT FERRY_SHOT DRAFT_SHOT BOARD_SHOT BEACON_EXIT_SHOT CARGO_ACTION_SHOT CASTOFF_SHOT
checks=(rules.test.mjs verify.mjs experiments/verify-{action-button,context,fallback,held-keys,plank,voyage,castoff}.mjs
  experiments/verify-{bell,controls,motion,touch,boarding,ferryman,draft,whistle}.cjs)
for check in "${checks[@]}"; do
  echo "RUN $check"
  browser=$CHROME
  if [[ $check == experiments/verify-motion.cjs ]]; then
    browser=${MOTION_CHROME:-$CHROME}
  fi
  log="$run/$(basename "$check").log"
  CHROME="$browser" node "$check" > "$log" 2>&1 || {
    cat "$log" >&2
    exit 1
  }
  echo "PASS $check" | tee -a "$run/checks.txt"
done
