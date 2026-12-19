"""Rebuild the isolated lab alongside the standard editions."""

import os
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
os.chdir(root)
from assembly.assemble import build
from assembly.check import check
from assembly.examples import examples
from proof_syllabary import generate

if __name__ == "__main__":
    study = root / "build/syllabary/study"
    out = root / "build/assembly"
    font = out / "MayaWittenAssembly.ttf"
    build(study, font)
    check(study, font, examples)
    generate(root / "artwork/witten", lab=True)
