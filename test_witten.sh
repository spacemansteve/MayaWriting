#!/bin/sh
set -eu
cd "$(dirname "$0")"
export WITTEN_ART="${1:-artwork/witten}"
python -m pytest -q
python witten.py witten "$WITTEN_ART"
python proof_witten.py "$WITTEN_ART"
if [ "$(uname -s)" = Darwin ] && command -v swift >/dev/null; then
    swift -module-cache-path "$PWD/build/swift-cache" native.swift build/witten/MayaWittenPilot.ttf \
      "15504 156f0 15559" "15532 156f1 15532 156f1 15559" "1d2f3 156f1 15550" \
      "15532 156fa" "15504 156f0 15559 15501 156f1 15595" >build/witten/native.txt
    cat build/witten/native.txt
fi
