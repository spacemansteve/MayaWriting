#!/bin/sh
set -eu
cd "$(dirname "$0")"
export WITTEN_ART="${1:-../../../AncientMayaApp/assets/images/glyphs/Witten}"
python -m pytest -q
python -m mot syllabary "$WITTEN_ART"
python verify_syllabary.py "$WITTEN_ART"
python proof_syllabary.py "$WITTEN_ART"
if [ "$(uname -s)" = Darwin ] && command -v swift >/dev/null; then
  swift -module-cache-path "$PWD/build/swift-cache" native.swift build/syllabary/study/MayaWittenStudy.ttf \
    "15534 156f0 1554c" "e000 156f1 15559" "e001 156f0 e002" "1d2f3 156f1 15529" > build/syllabary/native.txt
  cat build/syllabary/native.txt
fi
