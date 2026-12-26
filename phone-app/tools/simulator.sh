#!/bin/sh
# Runs the self-test build on an iPhone simulator (Mac only; GitHub does it, see .github/workflows/phone-app.yml).
# Start 1: empty phone. Start 2: the app's web storage was wiped, the history must come back from the safety copy.
set -eu
APP_ID=io.github.tsurhach.workouttracker
OUT=${1:-simulator}
mkdir -p "$OUT"
ID=$(xcrun simctl list devices available -j | node -e '
  const d = Object.entries(JSON.parse(require("fs").readFileSync(0)).devices).filter(([k]) => /iOS/.test(k)).sort(([a], [b]) => b.localeCompare(a, "en", { numeric: true }));
  console.log(d.flatMap(([, l]) => l).find((x) => /^iPhone/.test(x.name)).udid)')
xcrun simctl bootstatus "$ID" -b
xcrun simctl status_bar "$ID" override --time 9:41 || true
xcrun simctl install "$ID" build/Build/Products/Debug-iphonesimulator/App.app
HOME_DIR=$(xcrun simctl get_app_container "$ID" $APP_ID data)
RESULT="$HOME_DIR/Documents/smoke.json"

# The picture also goes into the log as text, for whoever can read the log but not the uploaded files.
picture() {
  xcrun simctl io "$ID" screenshot "$OUT/$1.png"
  sips -s format jpeg -s formatOptions 50 -Z 900 "$OUT/$1.png" --out "$OUT/$1.jpg" >/dev/null
  echo "PICTURE $1 $(base64 -i "$OUT/$1.jpg" | tr -d '\n')"
}

start() {
  rm -f "$RESULT"
  xcrun simctl launch --stdout="$PWD/$OUT/$1.log" --stderr="$PWD/$OUT/$1.log" --terminate-running-process "$ID" $APP_ID
  i=0
  while [ ! -s "$RESULT" ]; do
    i=$((i + 1))
    if [ $i -gt 120 ]; then
      picture "$1"
      cut -c1-300 "$OUT/$1.log" | tail -80
      echo "No answer from start $1"
      exit 1
    fi
    sleep 1
  done
  sleep 3
  cp "$RESULT" "$OUT/$1.json"
  picture "$1"
  xcrun simctl terminate "$ID" $APP_ID
  sleep 2
}

start first
ls -la "$HOME_DIR/Library" "$HOME_DIR/Library/Application Support"
rm -rf "$HOME_DIR/Library/WebKit"
start wiped
cat "$OUT/first.json" "$OUT/wiped.json"
node -e '
  const read = (n) => JSON.parse(require("fs").readFileSync(`${process.argv[1]}/${n}.json`, "utf8"));
  const bad = [];
  for (const n of ["first", "wiped"]) {
    const r = read(n);
    const want = { sessions: 1, safetyCopySessions: 1, screens: "ok", thisPhonePanel: true, homeScreenHintHidden: true, picture: true, alarmSet: "1 then 0", exportFile: "hellohello", keepAwake: "ok", mediaStore: true, lastError: null };
    for (const k in want) if (r[k] !== want[k]) bad.push(`${n}: ${k} = ${JSON.stringify(r[k])}, want ${JSON.stringify(want[k])}`);
    for (const k of ["secure", "crypto"]) if (!r.browser[k]) bad.push(`${n}: ${k} missing`);
  }
  if (read("wiped").startedFrom !== "phone") bad.push("wiped: the history did not come from the safety copy");
  console.log(bad.length ? bad.join("\n") : "Self-test passed");
  process.exit(bad.length ? 1 : 0)' "$OUT"
