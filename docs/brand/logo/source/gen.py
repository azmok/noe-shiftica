import glob, math, os, random
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FS = os.environ.get("FONTSOURCE_DIR", "node_modules/@fontsource")  # npm i @fontsource/inter @fontsource/cormorant-garamond @fontsource/shippori-mincho-b1
OUT = os.environ.get("OUT_DIR", "out/explorations")
os.makedirs(OUT, exist_ok=True)

INK, PAPER, RED = "#111111", "#F2F0EB", "#E3241B"
VIOLET, VIOLET_D, VIOLET_L = "#5B3DF5", "#3A23B8", "#B9A7FF"
GOLD, TEAL, NIGHT, GREY = "#C9A45C", "#2BB3A3", "#0E0E12", "#9A968E"

_fonts = {}
def font(path):
    if path not in _fonts:
        f = TTFont(path)
        _fonts[path] = (f, f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm, f["hmtx"])
    return _fonts[path]

INTER = lambda w: f"{FS}/inter/files/inter-latin-{w}-normal.woff"
CORM = lambda w: f"{FS}/cormorant-garamond/files/cormorant-garamond-latin-{w}-normal.woff"
SHIPPORI = sorted(glob.glob(f"{FS}/shippori-mincho-b1/files/shippori-mincho-b1-*-500-normal.woff"))

def find_font(ch, path):
    if path != "shippori":
        return path
    for p in SHIPPORI:
        if ord(ch) in font(p)[2]:
            return p
    raise KeyError(ch)

def text(s, path, size, x=0, y=0, track=0.0):
    """Return (svg path d, advance width). track in em."""
    ds, cx = [], x
    for ch in s:
        p = find_font(ch, path)
        f, gs, cmap, upm, hmtx = font(p)
        g = cmap.get(ord(ch))
        sc = size / upm
        if g:
            pen = SVGPathPen(gs)
            gs[g].draw(TransformPen(pen, (sc, 0, 0, -sc, cx, y)))
            d = pen.getCommands()
            if d: ds.append(d)
            cx += hmtx[g][0] * sc
        cx += track * size
    return " ".join(ds), cx - x - track * size

def P(d, fill, extra=""):
    return f'<path d="{d}" fill="{fill}"{extra}/>'

def fmt(v): return f"{v:.2f}".rstrip("0").rstrip(".")

def poly(pts): return "M" + " L".join(f"{fmt(a)} {fmt(b)}" for a, b in pts) + " Z"

N_PTS = [(10,90),(10,10),(30,10),(72,62),(72,10),(90,10),(90,90),(70,90),(28,38),(28,90)]

def in_poly(x, y, pts):
    c = False
    for i in range(len(pts)):
        x1, y1 = pts[i]; x2, y2 = pts[i-1]
        if (y1 > y) != (y2 > y) and x < (x2-x1)*(y-y1)/(y2-y1)+x1:
            c = not c
    return c

# ---------------- symbols (0..100 box) ----------------
def sym01():
    rnd = random.Random(7); out = []
    for r in range(7):
        for c in range(7):
            cx, cy = 8 + c*14, 8 + r*14
            if c in (0, 6) or r == c:
                out.append(f'<circle cx="{cx}" cy="{cy}" r="5.4" fill="{INK}"/>')
            else:
                jx, jy = rnd.uniform(-3.5, 3.5), rnd.uniform(-3.5, 3.5)
                out.append(f'<circle cx="{fmt(cx+jx)}" cy="{fmt(cy+jy)}" r="{fmt(rnd.uniform(.7,2.3))}" fill="{GREY}"/>')
    return "".join(out)

def sym02(p="s02"):
    d = poly(N_PTS)
    return (f'<defs><clipPath id="{p}t"><rect x="0" y="0" width="100" height="50"/></clipPath>'
            f'<clipPath id="{p}b"><rect x="0" y="50" width="100" height="50"/></clipPath></defs>'
            f'<g clip-path="url(#{p}t)" transform="translate(-4 0)">{P(d, INK)}</g>'
            f'<g clip-path="url(#{p}b)" transform="translate(6 0)">{P(d, RED)}</g>')

def sym03():
    top = f"M10 50 A40 40 0 0 1 90 50 Z"
    bot = f"M20 50 A40 40 0 0 0 100 50 Z"
    return (P(top, INK) + P(bot, VIOLET) + f'<circle cx="55" cy="50" r="4.2" fill="{GOLD}"/>')

def sym04(bg=True):
    out = [f'<rect width="100" height="100" fill="{NIGHT}"/>'] if bg else []
    rings = [(17, 12, 2.6, 0), (28, 18, 1.8, 7), (39, 26, 1.1, 3)]
    for R, n, r, off in rings:
        for i in range(n):
            a = math.radians(off + i*360/n)
            col = TEAL if (R == 39 and i == 5) else GOLD
            out.append(f'<circle cx="{fmt(50+R*math.cos(a))}" cy="{fmt(50+R*math.sin(a))}" r="{r}" fill="{col}"/>')
    out.append(f'<circle cx="50" cy="50" r="7.5" fill="{GOLD}"/>')
    return "".join(out)

def sym05(p="s05"):
    offs = [0, -4, 3, -2, 4, -3, 2, -4, 3, 0]
    d = poly([(x*0.8+10, y*0.8+10) for x, y in N_PTS])
    g = (f'<defs><linearGradient id="{p}g" x1="0" y1="0" x2="1" y2="1">'
         f'<stop offset="0" stop-color="{VIOLET_L}"/><stop offset=".55" stop-color="{VIOLET}"/>'
         f'<stop offset="1" stop-color="{TEAL}"/></linearGradient>')
    for i in range(10):
        g += f'<clipPath id="{p}c{i}"><rect x="{18+i*6.4}" y="0" width="6.4" height="100"/></clipPath>'
    g += "</defs>"
    g += f'<rect width="100" height="100" rx="22" fill="#15131C"/>'
    for i, o in enumerate(offs):
        g += f'<g clip-path="url(#{p}c{i})"><path d="{d}" fill="url(#{p}g)" transform="translate(0 {o})"/></g>'
    for i in range(1, 10):
        x = 18 + i*6.4
        g += f'<line x1="{fmt(x)}" y1="14" x2="{fmt(x)}" y2="86" stroke="#FFFFFF" stroke-opacity=".10" stroke-width=".5"/>'
    return g

def iso(x, y, z, s=40, cx=46, cy=48):
    return (cx + (x - y)*math.cos(math.radians(30))*s, cy + (x + y)*0.5*s - z*s)

def box(x0, x1, y0, y1, z0, z1, top, right, left):
    t = poly([iso(x0,y0,z1), iso(x1,y0,z1), iso(x1,y1,z1), iso(x0,y1,z1)])
    r = poly([iso(x1,y0,z1), iso(x1,y1,z1), iso(x1,y1,z0), iso(x1,y0,z0)])
    l = poly([iso(x0,y1,z1), iso(x1,y1,z1), iso(x1,y1,z0), iso(x0,y1,z0)])
    return P(t, top) + P(r, right) + P(l, left)

def sym06():
    return (box(0, 1, 0, 1, 0, .62, "#4A4A50", "#2A2A2E", "#18181B") +
            box(.22, 1.22, 0, 1, .72, .98, "#F0675F", "#B81B13", RED))

def sym07():
    arrow = poly([(50,18),(78,48),(61,48),(61,80),(39,80),(39,48),(22,48)])
    return (f'<rect x="4" y="4" width="92" height="92" rx="20" fill="{RED}"/>'
            f'<path d="{arrow}" fill="none" stroke="{PAPER}" stroke-width="6" stroke-linejoin="miter"/>'
            '')

def sym08():
    d, w = text("n", INTER(700), 78, 0, 0, 0)
    return (f'<rect width="100" height="100" fill="{RED}"/>'
            f'<path d="{d}" fill="{PAPER}" transform="translate(12 88)"/>')

def sym09():
    out = [f'<rect width="100" height="100" fill="{VIOLET}"/>']
    n = 13; st = 100/n
    for r in range(n):
        for c in range(n):
            x, y = st*(c+.5), st*(r+.5)
            ins = in_poly(x, y, N_PTS)
            rad = 3.25 if ins else .45 + 1.25*(x/100)
            out.append(f'<circle cx="{fmt(x)}" cy="{fmt(y)}" r="{fmt(rad)}" fill="{PAPER}"/>')
    return "".join(out)

def sliced(d, cut, dx, p, fill, extent=(-10, -200, 1000, 400)):
    x0, y0, w, h = extent
    return (f'<defs><clipPath id="{p}t"><rect x="{x0}" y="{y0}" width="{w}" height="{cut-y0}"/></clipPath>'
            f'<clipPath id="{p}b"><rect x="{x0}" y="{cut}" width="{w}" height="{h}"/></clipPath></defs>'
            f'<g clip-path="url(#{p}t)">{P(d, fill)}</g>'
            f'<g clip-path="url(#{p}b)" transform="translate({dx} 0)">{P(d, fill)}</g>')

def sym10(p="s10"):
    d, w = text("N", CORM(500), 92, 0, 0)
    x = (100 - w)/2
    d, _ = text("N", CORM(500), 92, x, 82)
    return f'<rect width="100" height="100" fill="{NIGHT}"/>' + sliced(d, 52, 9, p, GOLD, (0, 0, 100, 100))

SYMBOLS = {"01": sym01, "02": sym02, "03": sym03, "04": sym04, "05": sym05,
           "06": sym06, "07": sym07, "08": sym08, "09": sym09, "10": sym10}

# ---------------- lockups ----------------
def svg(w, h, inner, bg=None):
    b = f'<rect width="{fmt(w)}" height="{fmt(h)}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(w)} {fmt(h)}" '
            f'width="{fmt(w)}" height="{fmt(h)}">{b}{inner}</svg>')

def horiz(sym, word_font, color, bg, size=64, track=-0.02, gap=36, symsz=120, pad=48, sub=None):
    d, w = text("Noe Shiftica", word_font, size, 0, 0, track)
    W = pad*2 + symsz + gap + w
    H = pad*2 + symsz
    base = pad + symsz/2 + size*0.36
    inner = f'<g transform="translate({pad} {pad}) scale({symsz/100})">{sym}</g>'
    inner += f'<path d="{d}" fill="{color}" transform="translate({fmt(pad+symsz+gap)} {fmt(base)})"/>'
    return svg(W, H, inner, bg)

def L01():
    return horiz(sym01(), INTER(500), INK, PAPER)

def L02():
    return horiz(sym02("l02"), INTER(700), INK, PAPER, track=-0.035)

def L03():
    return horiz(sym03(), CORM(500), INK, PAPER, size=78, track=0.0)

def L04():
    W, H = 760, 470
    dW, wW = text("NOE  SHIFTICA", CORM(400), 54, 0, 0, 0.18)
    dJ, wJ = text("ノイズの中に、答えはもうある。", "shippori", 20, 0, 0, 0.12)
    inner = f'<g transform="translate({(W-170)/2} 56) scale(1.7)">{sym04(False)}</g>'
    inner += f'<path d="{dW}" fill="{PAPER}" transform="translate({fmt((W-wW)/2)} 318)"/>'
    inner += f'<rect x="{W/2-16}" y="352" width="32" height="1" fill="{GOLD}"/>'
    inner += f'<path d="{dJ}" fill="{GOLD}" transform="translate({fmt((W-wJ)/2)} 396)"/>'
    return svg(W, H, inner, NIGHT)

def L05():
    return horiz(sym05("l05"), INTER(500), PAPER, NIGHT, track=-0.02)

def L06():
    W, H = 680, 420
    d, w = text("Noe Shiftica", INTER(600), 54, 0, 0, -0.03)
    inner = f'<g transform="translate({(W-210)/2} 30) scale(2.1)">{sym06()}</g>'
    inner += f'<path d="{d}" fill="{INK}" transform="translate({fmt((W-w)/2)} 350)"/>'
    return svg(W, H, inner, PAPER)

def L07():
    return horiz(sym07(), INTER(600), INK, PAPER, track=-0.03)

def L08():
    size = 132
    d1, w1 = text("noe", INTER(700), size, 0, 0, -0.045)
    d2, w2 = text("shiftica", INTER(700), size, 0, 0, -0.045)
    dt, wt = text("Design the Shift.", INTER(500), 20, 0, 0, 0)
    pad = 56; W = pad*2 + w2 + 10; H = 430
    lh = size*0.92
    inner = f'<rect x="{pad}" y="{pad}" width="{fmt(W-2*pad)}" height="2" fill="{INK}"/>'
    inner += f'<path d="{d1}" fill="{INK}" transform="translate({pad-6} {fmt(pad+20+size*0.74)})"/>'
    sq = size*0.40
    inner += f'<rect x="{fmt(pad-6+w1+18)}" y="{fmt(pad+20+size*0.74-sq)}" width="{fmt(sq)}" height="{fmt(sq)}" fill="{RED}"/>'
    inner += f'<path d="{d2}" fill="{INK}" transform="translate({pad-6} {fmt(pad+20+size*0.74+lh)})"/>'
    inner += f'<rect x="{pad}" y="{H-pad-44}" width="{fmt(W-2*pad)}" height="1" fill="{INK}"/>'
    inner += f'<path d="{dt}" fill="{INK}" transform="translate({pad} {H-pad-8})"/>'
    return svg(W, H, inner, PAPER)

def L09():
    W, H = 680, 420
    d, w = text("NOE SHIFTICA", INTER(700), 44, 0, 0, 0.08)
    inner = f'<g transform="translate({(W-200)/2} 40)"><g transform="scale(2)">{sym09()}</g></g>'
    inner += f'<path d="{d}" fill="{VIOLET}" transform="translate({fmt((W-w)/2)} 350)"/>'
    return svg(W, H, inner, PAPER)

def L10():
    size = 120
    a, wa = text("Noe ", CORM(500), size, 0, 0)
    b, wb = text("Shift", CORM(500), size, 0, 0)
    c, wc = text("ica", CORM(500), size, 0, 0)
    pad = 64; W = pad*2 + wa + wb + wc + 8; H = 300
    base = 190
    da, _ = text("Noe ", CORM(500), size, pad, base)
    db, _ = text("Shift", CORM(500), size, pad+wa, base)
    dc, _ = text("ica", CORM(500), size, pad+wa+wb+8, base)
    inner = P(da, GOLD) + sliced(db, base-size*0.30, 14, "l10", GOLD) + P(dc, GOLD)
    return svg(W, H, inner, NIGHT)

LOCKUPS = {"01": L01, "02": L02, "03": L03, "04": L04, "05": L05,
           "06": L06, "07": L07, "08": L08, "09": L09, "10": L10}

NAMES = {"01": "latent-n", "02": "shift-slice", "03": "noesis-aperture", "04": "converge",
         "05": "reeded-n", "06": "shift-tile", "07": "shift-key", "08": "swiss-stack",
         "09": "halftone-n", "10": "serif-shift"}

if __name__ == "__main__":
    for k in SYMBOLS:
        n = NAMES[k]
        open(f"{OUT}/{k}-{n}-lockup.svg", "w").write(LOCKUPS[k]())
        s = SYMBOLS[k]()
        open(f"{OUT}/{k}-{n}-symbol.svg", "w").write(svg(100, 100, s))
    print(sorted(os.listdir(OUT)))
