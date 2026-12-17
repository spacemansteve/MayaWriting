import argparse
import json
from dataclasses import asdict
from pathlib import Path

from . import layout, parse_for_font, svg
from .sample import scalars


def main():
    ap = argparse.ArgumentParser(description="MayaOpenType R4 experiment")
    cmd = ap.add_subparsers(dest="cmd", required=True)
    demo = cmd.add_parser("demo")
    demo.add_argument("folder", type=Path, nargs="?", default=Path("build"))
    build = cmd.add_parser("build")
    for key in ["source", "metadata", "output"]:
        build.add_argument(key, type=Path)
    ref = cmd.add_parser("reference")
    ref.add_argument(
        "text", help="Unicode text, or use --tokens for hex and fixture labels"
    )
    ref.add_argument("--tokens", action="store_true")
    ref.add_argument("--metadata", type=Path, default=Path("build/sample.json"))
    ref.add_argument("--svg", type=Path)
    a = ap.parse_args()
    try:
        if a.cmd == "reference":
            text = scalars(a.text) if a.tokens else a.text
            data = json.loads(a.metadata.read_text())
            print(
                json.dumps(
                    dict(
                        text=text,
                        blocks=[asdict(n) for n in parse_for_font(text, data)],
                        placements=layout(text, data),
                    ),
                    indent=2,
                )
            )
            if a.svg:
                a.svg.write_text(svg(text, data))
        else:
            from .font import compile_font, source

            if a.cmd == "demo":
                source(a.folder)
                compile_font(
                    a.folder / "source.ttf",
                    a.folder / "sample.json",
                    a.folder / "maya.ttf",
                )
            else:
                if a.output.resolve() in (a.source.resolve(), a.metadata.resolve()):
                    ap.error("output must be a separate file")
                compile_font(a.source, a.metadata, a.output)
    except (ValueError, KeyError, TypeError, OSError) as e:
        ap.error(str(e))


if __name__ == "__main__":
    main()
