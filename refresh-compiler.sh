#!/bin/sh
set -eu
cd "$(dirname "$0")"
revision=$(cat compiler-revision.txt)
test "$(git -C ../MayaOpenType rev-parse --verify "$revision^{commit}")" = "$revision"
mkdir -p vendor/MayaOpenType
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
git -C ../MayaOpenType archive "$revision" -- mot pyproject.toml spec/control-profile.json MICROSOFT-LICENSE.txt > "$tmp"
tar -xf "$tmp" -C vendor/MayaOpenType
