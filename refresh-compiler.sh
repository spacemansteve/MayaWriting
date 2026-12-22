#!/bin/sh
set -eu
cd "$(dirname "$0")"
revision=$(cat compiler-revision.txt)
test "$(git -C ../MayaOpenType rev-parse --verify "$revision^{commit}")" = "$revision"
mkdir -p vendor/MayaOpenType
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
# The first pinned revision predates the standalone MIT file.
set -- mot pyproject.toml spec/control-profile.json MICROSOFT-LICENSE.txt
if git -C ../MayaOpenType cat-file -e "$revision:LICENSE" 2>/dev/null; then
    set -- "$@" LICENSE
fi
git -C ../MayaOpenType archive "$revision" -- "$@" > "$tmp"
tar -xf "$tmp" -C vendor/MayaOpenType
