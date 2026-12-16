#!/bin/sh
set -eu
cd "$(dirname "$0")"
export WITTEN_ART="${1:-../../../AncientMayaApp/assets/images/glyphs/Witten}"
python -m pytest -q
python -m mot witten "$WITTEN_ART"
python proof_witten.py "$WITTEN_ART"
if [ -f ../../AncientMayaIntegration/results/raster.csv ] && [ -f ../../../AncientMayaApp/infix_regions.json ]; then
    python hints.py ../../AncientMayaIntegration/results/raster.csv ../../../AncientMayaApp
fi
if [ "$(uname -s)" = Darwin ] && command -v swift >/dev/null; then
    swift -module-cache-path "$PWD/build/swift-cache" native.swift build/witten/MayaWitten.ttf \
      "15504 156f0 15559" "15532 156f1 15532 156f1 15559" "1d2f3 156f1 15550" \
      "15532 156fa" "15504 156f0 15559 15501 156f1 15595" >build/witten/native.txt
    cat build/witten/native.txt
fi
