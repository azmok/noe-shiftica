import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen import *

OUT2 = os.environ.get("OUT_DIR", "out/09-halftone-n-colors")
os.makedirs(OUT2, exist_ok=True)

def lin(id_, stops, x1=0, y1=0, x2=100, y2=100, user=True):
    u = ' gradientUnits="userSpaceOnUse"' if user else ""
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="{id_}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"{u}>{s}</linearGradient>'

def rad(id_, stops):
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<radialGradient id="{id_}" cx="50" cy="50" r="72" gradientUnits="userSpaceOnUse">{s}</radialGradient>'

def halftone(bg, ndot, bgdot, bgop=1.0, defs=""):
    out = [f"<defs>{defs}</defs>" if defs else "", f'<rect width="100" height="100" fill="{bg}"/>']
    n = 13; st = 100/n
    for r in range(n):
        for c in range(n):
            x, y = st*(c+.5), st*(r+.5)
            if in_poly(x, y, N_PTS):
                out.append(f'<circle cx="{fmt(x)}" cy="{fmt(y)}" r="3.25" fill="{ndot}"/>')
            else:
                rr = .45 + 1.25*(x/100)
                op = f' fill-opacity="{bgop}"' if bgop < 1 else ""
                out.append(f'<circle cx="{fmt(x)}" cy="{fmt(y)}" r="{fmt(rr)}" fill="{bgdot}"{op}/>')
    return "".join(out)

# key, name, symbol(), stage bg, word fill, word defs, colors note
def V(p):
    return [
     ("a", "Original Violet", halftone(VIOLET, PAPER, PAPER), PAPER, VIOLET, "", "#5B3DF5 / #F2F0EB"),
     ("b", "Violet → Teal", halftone(f"url(#{p}b)", PAPER, PAPER, defs=lin(f"{p}b", [(0, "#6B4BFF"), (1, "#2BB3A3")])),
           PAPER, "url(#wb)", lin("wb", [(0, "#6B4BFF"), (1, "#2BB3A3")], 0, 0, 1, 0, False), "#6B4BFF → #2BB3A3"),
     ("c", "Dusk", halftone(f"url(#{p}c)", PAPER, PAPER, defs=lin(f"{p}c", [(0, "#5B3DF5"), (.55, "#B0309A"), (1, "#E3241B")])),
           PAPER, "url(#wc)", lin("wc", [(0, "#5B3DF5"), (.55, "#B0309A"), (1, "#E3241B")], 0, 0, 1, 0, False), "#5B3DF5 → #B0309A → #E3241B"),
     ("d", "Night Gold", halftone(NIGHT, f"url(#{p}d)", GOLD, .38, defs=lin(f"{p}d", [(0, "#EBD39A"), (1, "#A57F3A")])),
           NIGHT, GOLD, "", "#0E0E12 / #EBD39A → #A57F3A"),
     ("e", "Paper Gradient", halftone(PAPER, f"url(#{p}e)", f"url(#{p}e)", defs=lin(f"{p}e", [(0, "#6B4BFF"), (1, "#2BB3A3")])),
           PAPER, "url(#we)", lin("we", [(0, "#6B4BFF"), (1, "#2BB3A3")], 0, 0, 1, 0, False), "#F2F0EB / #6B4BFF → #2BB3A3"),
     ("f", "Aurora", halftone(NIGHT, f"url(#{p}f)", f"url(#{p}f)", .55, defs=lin(f"{p}f", [(0, "#B9A7FF"), (.5, "#2BB3A3"), (1, "#C9A45C")])),
           NIGHT, "url(#wf)", lin("wf", [(0, "#B9A7FF"), (.5, "#2BB3A3"), (1, "#C9A45C")], 0, 0, 1, 0, False), "#B9A7FF → #2BB3A3 → #C9A45C"),
     ("g", "Swiss Red", halftone(RED, PAPER, PAPER), PAPER, RED, "", "#E3241B / #F2F0EB"),
     ("h", "Ink Mono", halftone(INK, PAPER, PAPER), PAPER, INK, "", "#111111 / #F2F0EB"),
     ("i", "Frost", halftone(f"url(#{p}i)", "#3A23B8", "#FFFFFF", defs=lin(f"{p}i", [(0, "#DCD3FF"), (1, "#C8EEE8")])),
           PAPER, "#3A23B8", "", "#DCD3FF → #C8EEE8 / #3A23B8"),
     ("j", "Radial Core", halftone(f"url(#{p}j)", PAPER, PAPER, .5, defs=rad(f"{p}j", [(0, "#8A6BFF"), (.6, "#3A23B8"), (1, "#140C33")])),
           NIGHT, "#B9A7FF", "", "#8A6BFF → #3A23B8 → #140C33"),
    ]

def lockup(sym, stage, word, wdefs):
    W, H = 680, 420
    d, w = text("NOE SHIFTICA", INTER(700), 44, 0, 0, 0.08)
    inner = (f"<defs>{wdefs}</defs>" if wdefs else "")
    inner += f'<g transform="translate({(W-200)/2} 40)"><g transform="scale(2)">{sym}</g></g>'
    inner += f'<path d="{d}" fill="{word}" transform="translate({fmt((W-w)/2)} 350)"/>'
    return svg(W, H, inner, stage)

if __name__ == "__main__":
    syms = {k: s for k, _, s, *_ in V("s")}
    for k, name, s, stage, word, wdefs, note in V("l"):
        slug = name.lower().replace(" → ", "-").replace(" ", "-")
        open(f"{OUT2}/09{k}-{slug}-symbol.svg", "w").write(svg(100, 100, syms[k]))
        open(f"{OUT2}/09{k}-{slug}-lockup.svg", "w").write(lockup(s, stage, word, wdefs))
    print(sorted(os.listdir(OUT2)))
