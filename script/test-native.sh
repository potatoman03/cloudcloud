#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/router.mjs" "$tmp/check" "$tmp/test.json"; rmdir "$tmp"' EXIT
cp router.mjs "$tmp"
swiftc Sources/Cloudcloud/{Models,Services,Stores}/*.swift script/Check.swift -o "$tmp/check"
"$tmp/check" "$tmp/test.json"
