import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen import text, font, INTER, fmt, svg, INK, PAPER, RED, VIOLET, TEAL, NIGHT

OUT3 = os.environ.get("OUT_DIR", "out/08-swiss-stack-variations")
os.makedirs(OUT3, exist_ok=True)
CREDIT = "<!-- Noe Shiftica logo 08 variations / クラやん（Claude・claude.ai チャット）2026-12-07 -->\n"
LIME = "#CCDD00"
W700 = INTER(700)
TR = -0.045


def adv(s, size, track=TR):
    if not s:
        return 0
    return text(s, W700, size, 0, 0, track)[1] + track * size


def word(s, size, x, y, idx, track=TR):
    """s を描き、idx 番目の i を点の無い ı にする。点の代わりの四角の位置も返す。"""
    chars = list(s)
    chars[idx] = "ı"
    d, w = text("".join(chars), W700, size, x, y, track)
    f, gs, cmap, upm, hm = font(W700)
    sc = size / upm
    ox = x + adv(s[:idx], size, track)
    # dotless i の縦棒：x 128..428、高さ 1118（Inter Bold）
    stem_l, stem_r, xh = 128 * sc, 428 * sc, 1118 * sc
    sq = (stem_r - stem_l) * 1.25
    cx = ox + (stem_l + stem_r) / 2
    gap = 0.12 * size
    return d, w, (cx - sq / 2, y - xh - gap - sq, sq)


def rect(r, fill):
    x, y, s = r
    return f'<rect x="{fmt(x)}" y="{fmt(y)}" width="{fmt(s)}" height="{fmt(s)}" fill="{fill}"/>'


def stacked(bg, fg, dot, rule=True, tag=True, dot_defs=""):
    size = 132
    pad = 56
    _, w2 = text("shiftica", W700, size, 0, 0, TR)
    W = pad * 2 + w2
    H = 430 if tag else 340
    b1 = pad + 20 + size * 0.74
    b2 = b1 + size * 0.92
    d1, _ = text("noe", W700, size, pad - 6, b1, TR)
    d2, _, sq = word("shiftica", size, pad - 6, b2, 5)
    inner = f"<defs>{dot_defs}</defs>" if dot_defs else ""
    if rule:
        inner += f'<rect x="{pad}" y="{pad}" width="{fmt(W - 2 * pad)}" height="2" fill="{fg}"/>'
    inner += f'<path d="{d1}" fill="{fg}"/><path d="{d2}" fill="{fg}"/>' + rect(sq, dot)
    if tag:
        dt, _ = text("Design the Shift.", INTER(500), 20, pad, H - pad - 8, 0)
        inner += f'<rect x="{pad}" y="{H - pad - 44}" width="{fmt(W - 2 * pad)}" height="1" fill="{fg}"/>'
        inner += f'<path d="{dt}" fill="{fg}"/>'
    return svg(W, H, inner, bg)


def oneline(bg, fg, dot, dot_defs=""):
    size = 120
    pad = 64
    d, w, sq = word("noe shiftica", size, pad, 0, 9)
    W = pad * 2 + w
    H = 280
    base = 186
    d, w, sq = word("noe shiftica", size, pad, base, 9)
    inner = (f"<defs>{dot_defs}</defs>" if dot_defs else "") + f'<path d="{d}" fill="{fg}"/>' + rect(sq, dot)
    return svg(W, H, inner, bg)


def grid(bg, fg, dot):
    size = 112
    pad = 56
    _, w2 = text("shiftica", W700, size, 0, 0, TR)
    col = 200
    W = pad * 2 + col + w2 + 24
    H = 420
    x0 = pad + col
    inner = f'<rect x="{pad + col - 24}" y="{pad}" width="1" height="{H - 2 * pad}" fill="{fg}"/>'
    for i, (s, y) in enumerate([("Design", pad + 16), ("the Shift.", pad + 40)]):
        d, _ = text(s, INTER(500), 18, pad, y, 0)
        inner += f'<path d="{d}" fill="{fg}"/>'
    d, _ = text("noe-shiftica.com", INTER(500), 14, pad, H - pad, 0)
    inner += f'<path d="{d}" fill="{fg}"/>'
    b1 = pad + size * 0.74 + 6
    b2 = b1 + size * 0.92
    d1, _ = text("noe", W700, size, x0, b1, TR)
    d2, _, sq = word("shiftica", size, x0, b2, 5)
    inner += f'<path d="{d1}" fill="{fg}"/><path d="{d2}" fill="{fg}"/>' + rect(sq, dot)
    return svg(W, H, inner, bg)


def icon(bg, fg, dot, dot_defs="", rx=0):
    """シンボル：点の無い ı と四角の点だけ"""
    size = 90
    f, gs, cmap, upm, hm = font(W700)
    sc = size / upm
    total = 1118 * sc + 0.12 * size + 300 * sc * 1.25  # 縦棒＋すき間＋四角
    base = (100 - total) / 2 + total
    x = 50 - (128 + 150) * sc  # 縦棒の中心を 50 に
    d, w, sq = word("i", size, x, base, 0, 0)
    inner = (f"<defs>{dot_defs}</defs>" if dot_defs else "")
    inner += f'<rect width="100" height="100" rx="{rx}" fill="{bg}"/>'
    inner += f'<path d="{d}" fill="{fg}"/>' + rect(sq, dot)
    return svg(100, 100, inner)


GRAD = '<linearGradient id="g08" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6B4BFF"/><stop offset="1" stop-color="#2BB3A3"/></linearGradient>'

VARIANTS = [
    ("a", "stack-ink", "Stack Ink", lambda: stacked(PAPER, INK, RED), lambda: icon(PAPER, INK, RED)),
    ("b", "stack-night", "Stack Night", lambda: stacked(INK, PAPER, RED), lambda: icon(INK, PAPER, RED)),
    ("c", "stack-red", "Stack Red", lambda: stacked(RED, PAPER, INK), lambda: icon(RED, PAPER, INK)),
    ("d", "oneline-ink", "One Line Ink", lambda: oneline(PAPER, INK, RED), lambda: icon(PAPER, INK, RED)),
    ("e", "oneline-violet-dot", "One Line Violet Dot", lambda: oneline(PAPER, INK, VIOLET), lambda: icon(PAPER, INK, VIOLET)),
    ("f", "swiss-grid", "Swiss Grid", lambda: grid(PAPER, INK, RED), lambda: icon(PAPER, INK, RED)),
    ("g", "mono", "Mono", lambda: stacked(PAPER, INK, INK), lambda: icon(PAPER, INK, INK)),
    ("h", "gradient-dot", "Gradient Dot", lambda: stacked(PAPER, INK, "url(#g08)", dot_defs=GRAD), lambda: icon(PAPER, INK, "url(#g08)", dot_defs=GRAD)),
    ("i", "night-lime", "Night Lime", lambda: stacked(NIGHT, PAPER, LIME), lambda: icon(NIGHT, PAPER, LIME)),
    ("j", "violet-lime", "Violet Lime", lambda: stacked(VIOLET, PAPER, LIME), lambda: icon(VIOLET, PAPER, LIME)),
]

if __name__ == "__main__":
    for k, slug, name, L, S in VARIANTS:
        open(f"{OUT3}/08{k}-{slug}-lockup.svg", "w").write(CREDIT + L())
        open(f"{OUT3}/08{k}-{slug}-symbol.svg", "w").write(CREDIT + S())
    print(sorted(os.listdir(OUT3)))
