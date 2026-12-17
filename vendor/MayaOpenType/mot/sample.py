"""Original geometric specimens. No manuscript artwork."""

from . import CP, PROFILE


def scalars(s):
    ids = {c: PROFILE["ranges"][0][0] + i for i, c in enumerate("ABCDEFGHIJ")}
    return "".join(chr(CP.get(k) or ids.get(k) or int(k, 16)) for k in s.split())


def sample(extra=0):
    a, critical, num = [r[0] for r in PROFILE["ranges"]]
    codes = list(range(a, a + 10)) + [
        int(k, 16)
        for k in [
            "156BF",
            "15681",
            "156BD",
            "156BC",
            "155DE",
            "15569",
            "15559",
            "15674",
            "15561",
            "15671",
            "155FF",
            "15532",
            "156CD",
            "1562A",
        ]
    ]
    codes += list(range(critical, critical + 4)) + list(range(num, num + 20))
    codes += [c for c in range(a, PROFILE["ranges"][0][1] + 1) if c not in codes][
        :extra
    ]

    def shape(i, name):
        t = 0.19 + (i % 5) * 0.045
        paths = [
            [(0, 0), (0, 1), (t, 1), (t, 0.2), (1, 0.2), (1, 0)],
            [(0.44, 0.73), (0.56, 0.73), (0.56, 0.96 - i % 3 * 0.06)],
            [(0.69, 0.36), (0.69, 0.47 + i % 4 * 0.08), (0.98, 0.36)],
        ]
        if name in ("A", "u15674"):
            paths = [
                [
                    (0, 0),
                    (0, 1),
                    (0.8, 1),
                    (0.8, 0.84),
                    (0.15, 0.84),
                    (0.15, 0.15),
                    (1, 0.15),
                    (1, 0),
                ]
            ]
        # Distinct silhouettes make transpositions and sign identity visible.
        if name in ("B", "u15681", "u15559"):
            paths = [
                [
                    (0, 1),
                    (1, 1),
                    (1, 0.8),
                    (0.25, 0.8),
                    (0.25, 0.58),
                    (0.75, 0.58),
                    (0.75, 0.4),
                    (0.25, 0.4),
                    (0.25, 0),
                    (0, 0),
                ]
            ]
        if name in ("C", "u156BD", "u156CD"):
            paths = [[(0, 1), (1, 1), (0.65, 0), (0.4, 0), (0.72, 0.78), (0, 0.78)]]
        if name in ("D", "u15532"):
            paths = [
                [(0, 0), (0.85, 0), (1, 0.17), (0.22, 0.17), (0.22, 1), (0, 1)],
                [(0.4, 0.48), (0.4, 0.95), (0.9, 0.7)],
            ]
        if name in ("E", "u156BF"):
            paths = [
                [(0, 0.45), (0.32, 1), (0.6, 1), (0.29, 0.51), (1, 0.14), (0.88, 0)]
            ]
        if name == "F":
            paths = [[(0, 0), (1, 0), (1, 0.2), (0.33, 0.2), (0.75, 1), (0.49, 1)]]
        if name.startswith("lig"):
            paths = [[(0, 1), (1, 1), (0.4, 0.5), (1, 0), (0, 0), (0.26, 0.5)]]
        return dict(
            id=name,
            glyph=name,
            join_variants=i < 48,
            weights=[1, 3] if name == "J" else [3, 3],
            anchor=[0.2, 0.3],
            size=[[6, 4], [4, 6], [6, 6]][i % 3],
            paths=paths,
        )

    signs = [
        dict(shape(i, chr(65 + i) if i < 10 else f"u{c:X}"), cp=c)
        for i, c in enumerate(codes)
    ]
    return dict(
        version=1,
        profile=PROFILE["revision"],
        provenance="MOT synthetic test shapes",
        signs=signs,
        insertions={
            k: [0.22, 0.22, 0.54, 0.54] for k in ("A/B", "A/ligBC", "u15674/u15561")
        },
        ligatures={
            k: shape(0, v)
            for k, v in [("A/B", "ligAB"), ("B/C", "ligBC"), ("u15671/u155FF", "ligPQ")]
        },
    )
