#!/bin/bash
# Run on a disposable iPhone simulator. All instrumentation stays in a temporary copy.
set -euo pipefail
unset GIT_DIR GIT_WORK_TREE
repo="$PWD"
work=$(mktemp -d)
cleanup() {
  if [[ -n "${device:-}" && -n "${bundle:-}" ]]; then
    xcrun simctl uninstall "$device" "$bundle" || true
  fi
  rm -rf "$work"
}
trap cleanup EXIT
cp -R ios capacitor.config.json package.json "$work/"
ln -s "$PWD/node_modules" "$work/node_modules"
mkdir "$work/dist"
expected="Home Harbor QA 49/49"
if [[ -n "${HH_STAGING:-}" ]]; then
  HH_QA_OUTPUT="$work/dist/index.html" node tests/hosted-browser.mjs
  unset HH_STAGING
  expected="Hosted PASS"
else
  HH_QA_OUTPUT="$work/dist/index.html" node tests/screen-build.mjs
fi
cd "$work"
node_modules/.bin/cap sync ios
python3 - <<'PY'
from pathlib import Path
p=Path('ios/App/App/SceneDelegate.swift')
s=p.read_text()
marker='window?.makeKeyAndVisible()'
assert marker in s
p.write_text('import WebKit\n'+s.replace(marker,marker+'''
        Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] timer in
            guard let bridge = self?.window?.rootViewController as? CAPBridgeViewController else { return }
            bridge.webView?.evaluateJavaScript("document.getElementById('results')?.textContent") { value, _ in
                guard let text = value as? String, (text.contains("/49") || text.contains("Hosted ")) else { return }
                let file = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("qa.txt")
                try? text.write(to: file, atomically: true, encoding: .utf8)
                timer.invalidate()
            }
        }
'''))
PY
export SWIFTPM_MODULECACHE_OVERRIDE="$work/cache" CLANG_MODULE_CACHE_PATH="$work/cache"
mkdir -p "$work/cache"
args=(-configuration Debug)
if [[ -n "${HH_SPM_CACHE:-}" ]]; then
  cp -R "$HH_SPM_CACHE" "$work/SourcePackages"
  args+=(-clonedSourcePackagesDirPath "$work/SourcePackages" -skipPackageUpdates -disableAutomaticPackageResolution)
fi
bundle="com.khumbo012.homeharbor.qa.t$$"
xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'generic/platform=iOS Simulator' -derivedDataPath "$work/build" "${args[@]}" PRODUCT_BUNDLE_IDENTIFIER="$bundle" CODE_SIGNING_ALLOWED=NO build
device=$(xcrun simctl list devices available -j | python3 -c 'import json,sys; print(next(d["udid"] for k,v in sorted(json.load(sys.stdin)["devices"].items(),reverse=True) if "iOS" in k for d in v if d["name"].startswith("iPhone")))')
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$work/build/Build/Products/Debug-iphonesimulator/App.app"

xcrun simctl launch "$device" "$bundle"
report="$(xcrun simctl get_app_container "$device" "$bundle" data)/Documents/qa.txt"
for i in {1..420}; do
  if [[ -s "$report" ]]; then
    cat "$report"
    node "$repo/tests/verify-qa-report.mjs" "$report" "$expected" "$repo/docs/ui-review/HomeHarbor-QA.md"
    exit 0
  fi
  sleep 1
done
echo "No native QA result" >&2
exit 1
