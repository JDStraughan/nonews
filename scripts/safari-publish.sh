#!/usr/bin/env bash
# Archive the Safari app and upload it to App Store Connect.
# Needs ~/.config/nonews/asc.env with ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH (see store/safari.md).
# Usage: scripts/safari-publish.sh [--bump]   (--bump raises the build number first; each upload needs a new one)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
proj="$root/safari/NoNews/NoNews.xcodeproj"
spec="$proj/project.xcproj"
out="$root/safari/build/release"
team=7F7RK42Q28

set -a; source "$HOME/.config/nonews/asc.env"; set +a
auth=(-allowProvisioningUpdates -authenticationKeyPath "$ASC_KEY_PATH" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID")

if [[ "${1:-}" == "--bump" ]]; then
  n=$(grep -o '"CURRENT_PROJECT_VERSION": "[0-9]*"' "$spec" | head -1 | grep -o '[0-9]*$')
  sed -i '' "s/\"CURRENT_PROJECT_VERSION\": \"$n\"/\"CURRENT_PROJECT_VERSION\": \"$((n + 1))\"/g" "$spec"
  echo "build number $n -> $((n + 1))"
fi

python3 "$root/scripts/package.py" >/dev/null
rm -rf "$out"; mkdir -p "$out"

xcodebuild -project "$proj" -scheme NoNews -configuration Release \
  -archivePath "$out/NoNews.xcarchive" DEVELOPMENT_TEAM="$team" "${auth[@]}" archive | grep -E "error|ARCHIVE (SUCCEEDED|FAILED)"

cat > "$out/ExportOptions.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$team</string>
  <key>signingStyle</key><string>automatic</string>
</dict>
</plist>
EOF

xcodebuild -exportArchive -archivePath "$out/NoNews.xcarchive" -exportOptionsPlist "$out/ExportOptions.plist" \
  -exportPath "$out/export" "${auth[@]}" | grep -E "error|Upload|EXPORT (SUCCEEDED|FAILED)"
echo "Uploaded. It shows up under TestFlight → Builds in App Store Connect after processing (about 15 minutes)."
