"""Alle Pixel-Grafiken von Telemu, selbst gezeichnet. Aufruf: python3 tools/pixelart.py (braucht Pillow)."""
from PIL import Image, ImageDraw
from pathlib import Path
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'pixel'
OUT.mkdir(parents=True, exist_ok=True)

# Markenpalette: Nachtasphalt, Telemu-Mint, Kerb-Rot, Signalgelb
P = dict(ink='#05070c', asphalt='#151b28', steel='#2b3550', steel2='#46557a', grey='#8894b0', white='#eef3fb',
         mint='#3df0c2', mintd='#149c80', red='#ff4d5e', redd='#a81f3b', yellow='#ffd23f', yellowd='#c8860a',
         blue='#4ea8ff', blued='#1f5fb8', skin='#f2b58a', green='#62d96b', greend='#25823d', purple='#a98bff')

class S:
    def __init__(s, w, h):
        s.im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def r(s, x, y, w, h, c): s.d.rectangle([x, y, x + w - 1, y + h - 1], fill=P[c]); return s
    def p(s, pts, c): s.d.polygon(pts, fill=P[c]); return s
    def o(s, cx, cy, rad, c): s.d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=P[c]); return s
    def l(s, pts, c, w=1): s.d.line(pts, fill=P[c], width=w); return s
    def outline(s, c='ink'):
        src = s.im.load(); w, h = s.im.size; out = s.im.copy(); q = out.load()
        col = tuple(int(P[c][i:i + 2], 16) for i in (1, 3, 5)) + (255,)
        for y in range(h):
            for x in range(w):
                if src[x, y][3] == 0 and any(0 <= x + a < w and 0 <= y + b < h and src[x + a, y + b][3] > 0 for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    q[x, y] = col
        s.im = out; s.d = ImageDraw.Draw(out); return s
    def save(s, name): s.im.save(OUT / f'{name}.png')

def wheel(s, cx, cy, rad, turn=0):
    s.o(cx, cy, rad, 'ink').o(cx, cy, rad - 3, 'steel2').o(cx, cy, rad - 5, 'grey')
    for dx, dy in ((rad - 4, 0), (-(rad - 4), 0), (0, rad - 4), (0, -(rad - 4))) if not turn else ((3, 3), (-3, 3), (3, -3), (-3, -3)):
        s.l([(cx, cy), (cx + dx, cy + dy)], 'steel')
    s.o(cx, cy, 1, 'white')

# Rennwagen (Seitenansicht, eigener Entwurf), zwei Bilder für drehende Räder
for frame in (0, 1):
    c = S(96, 36)
    c.p([(3, 25), (4, 18), (20, 16), (33, 9), (54, 8), (66, 15), (86, 19), (93, 24), (92, 29), (4, 29)], 'mint')
    c.p([(5, 27), (92, 27), (92, 29), (5, 29)], 'mintd').r(3, 29, 90, 2, 'steel')
    c.p([(35, 11), (52, 10), (61, 16), (29, 17)], 'ink').p([(37, 12), (45, 12), (43, 16), (32, 16)], 'blued').l([(39, 13), (35, 16)], 'blue')
    c.r(46, 11, 2, 6, 'mint')
    c.r(2, 9, 17, 3, 'red').r(2, 12, 17, 1, 'redd').r(5, 13, 2, 6, 'steel2').r(13, 13, 2, 5, 'steel2')
    c.p([(22, 22), (70, 22), (74, 25), (24, 25)], 'white').p([(46, 22), (52, 22), (47, 27), (41, 27)], 'red')
    c.r(86, 22, 6, 2, 'yellow').r(3, 21, 3, 3, 'red')
    c.r(12, 23, 20, 7, 'ink').r(66, 23, 20, 7, 'ink')
    wheel(c, 22, 28, 7, frame); wheel(c, 76, 28, 7, frame)
    c.outline().save(f'car{frame}')

# Menü-Icons 16x16
def icon(name, fn):
    s = S(18, 18); fn(s); s.outline().save('nav_' + name)
icon('a_home', lambda s: (s.p([(1, 8), (8, 2), (9, 2), (16, 8)], 'red'), s.r(3, 8, 12, 8, 'white'), s.r(7, 11, 4, 5, 'mintd'), s.r(4, 10, 2, 2, 'blue'), s.r(12, 10, 2, 2, 'blue')))
icon('a_show', lambda s: (s.r(1, 2, 16, 11, 'steel2'), s.r(3, 4, 12, 7, 'ink'), s.r(4, 9, 2, 2, 'mint'), s.r(7, 7, 2, 4, 'mint'), s.r(10, 5, 2, 6, 'yellow'), s.r(13, 8, 1, 3, 'red'), s.r(7, 13, 4, 2, 'grey'), s.r(4, 15, 10, 1, 'grey')))
icon('a_help', lambda s: (s.o(9, 9, 7, 'purple'), s.r(2, 9, 15, 9, 'asphalt'), s.o(9, 9, 4, 'asphalt'), s.r(1, 8, 4, 7, 'white'), s.r(13, 8, 4, 7, 'white'), s.r(6, 15, 6, 1, 'grey'), s.r(11, 14, 3, 3, 'red')))
icon('a_learn', lambda s: (s.r(4, 1, 10, 6, 'yellow'), s.p([(4, 7), (14, 7), (11, 10), (7, 10)], 'yellow'), s.r(1, 2, 3, 2, 'yellowd'), s.r(1, 4, 2, 3, 'yellowd'), s.r(14, 2, 3, 2, 'yellowd'), s.r(15, 4, 2, 3, 'yellowd'), s.r(8, 10, 2, 4, 'yellowd'), s.r(5, 14, 8, 3, 'steel2'), s.r(6, 2, 2, 4, 'white')))
def flag(s):
    s.r(2, 1, 2, 16, 'grey')
    for i in range(4):
        for j in range(3): s.r(4 + i * 3, 2 + j * 3, 3, 3, 'white' if (i + j) % 2 == 0 else 'steel')
icon('a_race', flag)
icon('a_video', lambda s: (s.r(1, 5, 11, 10, 'steel2'), s.r(3, 7, 5, 5, 'blue'), s.r(3, 7, 2, 2, 'white'), s.p([(12, 9), (17, 5), (17, 14), (12, 11)], 'grey'), s.r(2, 2, 4, 3, 'red'), s.r(9, 8, 2, 2, 'red')))
icon('a_create', lambda s: (s.r(5, 6, 8, 11, 'red'), s.r(5, 9, 8, 4, 'white'), s.r(5, 15, 8, 2, 'redd'), s.r(6, 3, 6, 3, 'grey'), s.r(8, 1, 3, 2, 'white'), s.r(13, 1, 2, 2, 'yellow'), s.r(15, 4, 2, 2, 'mint'), s.r(14, 7, 2, 2, 'blue')))
def helmet(s, x, y, c, k=1):
    s.o(x + 6 * k, y + 6 * k, 6 * k, c).r(x, y + 6 * k, 12 * k + 1, 5 * k, c).r(x + 4 * k, y + 4 * k, 9 * k, 4 * k, 'ink').r(x + 6 * k, y + 5 * k, 3 * k, 1 * k, 'blue').r(x + 1 * k, y + 9 * k, 11 * k, 1 * k, 'white')
icon('a_friends', lambda s: (helmet(s, 1, 1, 'blue'), helmet(s, 4, 6, 'red')))
def gear(s):
    s.o(9, 9, 6, 'grey')
    for x, y in ((8, 1), (8, 14), (1, 8), (14, 8), (3, 3), (12, 3), (3, 12), (12, 12)): s.r(x, y, 3, 3, 'grey')
    s.o(9, 9, 2, 'asphalt')
icon('a_settings', gear)
icon('search', lambda s: (s.o(7, 7, 6, 'white'), s.o(7, 7, 3, 'blued'), s.l([(11, 11), (16, 16)], 'yellow', 3)))

# Große Szenen für die Startseite (64x44)
def scene(name, fn):
    s = S(66, 46); fn(s); s.outline().save('art_' + name)
def a_show(s):
    s.r(2, 3, 62, 34, 'steel2').r(5, 6, 56, 28, 'ink')
    for i, c in enumerate(['greend', 'green', 'green', 'green', 'yellow', 'yellow', 'red', 'red']): s.r(9 + i * 6, 8, 4, 3, c)
    s.r(27, 14, 12, 3, 'white').r(36, 14, 3, 9, 'white').r(27, 20, 12, 3, 'white').r(36, 20, 3, 10, 'white').r(27, 28, 12, 3, 'white')
    for i, h in enumerate([6, 9, 7, 13, 11]): s.r(8 + i * 3, 31 - h, 2, h, 'mint')
    for i, h in enumerate([12, 8, 14, 6, 10]): s.r(44 + i * 3, 31 - h, 2, h, 'blue')
    s.r(28, 37, 10, 4, 'grey').r(18, 41, 30, 3, 'steel')
scene('a_show', a_show)
def a_help(s):
    helmet(s, 6, 2, 'purple', 3)
    s.r(5, 22, 7, 12, 'white').l([(10, 33), (20, 39), (28, 38)], 'grey', 2).r(27, 36, 6, 4, 'red')
    for i, (x, h) in enumerate([(48, 8), (53, 18), (58, 12), (63, 5)]): s.r(x, 20 - h // 2, 3, h, 'mint')
scene('a_help', a_help)
def a_learn(s):
    s.o(24, 25, 18, 'grey').o(24, 25, 15, 'white').r(21, 2, 7, 4, 'grey').r(23, 5, 3, 3, 'grey').l([(36, 11), (40, 7)], 'grey', 3)
    for x, y in ((23, 12), (23, 36), (11, 24), (35, 24)): s.r(x, y, 3, 2, 'steel')
    s.p([(24, 25), (24, 13), (34, 17)], 'mint').l([(24, 25), (33, 17)], 'red', 2).o(24, 25, 2, 'ink')
    for i, h in enumerate([10, 17, 27]): s.r(46 + i * 7, 43 - h, 5, h, ['redd', 'yellow', 'green'][i])
    s.l([(46, 24), (53, 18), (62, 8)], 'mint', 2).r(59, 6, 6, 2, 'mint').r(63, 6, 2, 6, 'mint')
scene('a_learn', a_learn)
def a_race(s):
    s.r(4, 10, 24, 32, 'red').r(4, 37, 24, 5, 'redd').r(7, 5, 12, 5, 'red').r(10, 8, 6, 2, 'ink').p([(22, 10), (30, 2), (34, 6), (26, 14)], 'grey')
    s.l([(8, 16), (24, 34)], 'white', 3).l([(24, 16), (8, 34)], 'white', 3)
    s.o(47, 29, 15, 'ink').o(47, 29, 12, 'steel').o(47, 29, 9, 'yellow').o(47, 29, 7, 'steel').o(47, 29, 5, 'grey').o(47, 29, 1, 'ink')
    for x, y in ((47, 23), (53, 29), (47, 35), (41, 29)): s.r(x, y, 2, 2, 'ink')
scene('a_race', a_race)
def a_video(s):
    s.r(4, 14, 38, 28, 'steel2').r(8, 18, 30, 20, 'ink').o(23, 28, 8, 'blued').o(23, 28, 4, 'blue').r(19, 23, 3, 3, 'white')
    s.p([(42, 24), (62, 14), (62, 42), (42, 32)], 'grey').o(14, 8, 6, 'steel').o(30, 8, 6, 'steel').o(14, 8, 2, 'ink').o(30, 8, 2, 'ink').r(33, 16, 6, 3, 'red')
scene('a_video', a_video)
def a_create(s):
    s.p([(2, 36), (6, 28), (18, 26), (28, 18), (44, 18), (52, 27), (63, 30), (63, 38), (2, 38)], 'mint')
    s.p([(2, 36), (6, 28), (18, 26), (22, 22), (30, 38), (2, 38)], 'red').p([(22, 22), (27, 19), (38, 38), (30, 38)], 'yellow')
    s.p([(30, 21), (42, 21), (48, 27), (25, 27)], 'ink')
    wheel(s, 15, 38, 7); wheel(s, 50, 38, 7)
    s.r(48, 2, 10, 14, 'white').r(48, 6, 10, 5, 'red').r(50, 0, 5, 2, 'grey')
    for x, y, c in ((43, 4, 'yellow'), (40, 9, 'red'), (36, 5, 'mint'), (33, 11, 'blue'), (42, 13, 'mint')): s.r(x, y, 2, 2, c)
scene('a_create', a_create)
def a_friends(s):
    helmet(s, 2, 12, 'blue', 2); helmet(s, 37, 12, 'red', 2); helmet(s, 20, 3, 'yellow', 2)
    s.r(2, 37, 62, 3, 'mintd').r(8, 41, 50, 3, 'steel')
scene('a_friends', a_friends)
def a_settings(s):
    s.o(24, 23, 17, 'grey')
    for x, y in ((20, 1), (20, 37), (2, 19), (38, 19), (7, 6), (33, 6), (7, 32), (33, 32)): s.r(x, y, 9, 9, 'grey')
    s.o(24, 23, 7, 'asphalt').l([(42, 40), (60, 14)], 'yellow', 6).o(60, 12, 5, 'yellow').r(59, 5, 4, 6, 'asphalt')
scene('a_settings', a_settings)

# Leere Seiten: geparkter Reifenstapel mit Pylon
e = S(72, 48)
for i in range(3):
    y = 34 - i * 11
    e.r(6, y, 34, 11, 'steel').r(8, y + 1, 30, 2, 'steel2').r(10, y + 5, 26, 3, 'ink')
e.r(6, 23, 34, 3, 'white')
e.p([(52, 10), (56, 10), (64, 40), (44, 40)], 'red').r(49, 22, 10, 5, 'white').r(46, 32, 16, 4, 'white').r(40, 40, 28, 5, 'redd')
e.outline().save('empty')

# Rahmen (9-Slice, 24x24, Rand 8): abgestufte Ecken statt runder
def frame(name, edge, fill, light, shade, lip=2):
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    def notch(x0, y0, x1, y1, col):
        d.rectangle([x0 + 4, y0, x1 - 4, y1], fill=col); d.rectangle([x0, y0 + 4, x1, y1 - 4], fill=col); d.rectangle([x0 + 2, y0 + 2, x1 - 2, y1 - 2], fill=col)
    notch(0, 0, 23, 23, edge); notch(2, 2, 21, 21, fill)
    d.rectangle([4, 2, 19, 3], fill=light); d.rectangle([4, 22 - lip, 19, 21], fill=shade)
    im.save(OUT / f'{name}.png')
frame('panel', '#2b3550', '#121826', '#1c2538', '#0c111c')
frame('panel_on', '#3df0c2', '#122a2c', '#1a3c3c', '#0d2022')
frame('btn', '#46557a', '#222c44', '#33405f', '#141b2c', 4)
frame('btn_hot', '#3df0c2', '#263352', '#3a4a70', '#141b2c', 4)
frame('btn_main', '#05070c', '#3df0c2', '#a8ffe8', '#149c80', 4)
frame('btn_sel', '#05070c', '#ffd23f', '#fff0b0', '#c8860a', 4)
frame('field', '#46557a', '#0a0e17', '#05070c', '#0a0e17', 2)
# Kerb-Streifen (Markenzeichen unter Überschriften) und Zielflagge
k = Image.new('RGBA', (16, 4), P['white']); ImageDraw.Draw(k).rectangle([0, 0, 7, 3], fill=P['red']); k.save(OUT / 'kerb.png')
c = Image.new('RGBA', (8, 8), P['asphalt']); d = ImageDraw.Draw(c); d.rectangle([0, 0, 3, 3], fill=P['white']); d.rectangle([4, 4, 7, 7], fill=P['white']); c.save(OUT / 'checker.png')
