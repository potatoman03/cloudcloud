#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
app="$PWD/dist/Cloudcloud Projects.app"
contents="$app/Contents"
mkdir -p "$contents/MacOS" "$contents/Resources/boat"
swiftc -parse-as-library script/Projects.swift script/UsageBrowser.swift -o "$contents/MacOS/Projects"
printf '%s' "$(command -v node)" > "$contents/Resources/node-path"
cp router.mjs "$contents/Resources/"
cp boat/{AGENTS.md,dashboard.js,sandbox.mjs,*-usage.mjs,usage.mjs,usage.js,artifacts.mjs,artifacts.js,context.js,context.mjs,boat.mjs,dispatch.mjs,devin.mjs,rules.mjs,projects.html,projects.mjs,run,t3.json} "$contents/Resources/boat/"
cat > "$contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>Projects</string>
<key>CFBundleIdentifier</key><string>io.github.potatoman03.cloudcloud.projects</string>
<key>CFBundleName</key><string>Cloudcloud Projects</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
codesign --force --sign - "$app"
if [ "${1:-}" != --build-only ]; then open "$app"; fi
