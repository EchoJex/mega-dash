"""
The Lab's robot redrawn as pixel art, three variants for review (owner, 1 Dec 2026:
"Redrawn by hand", from the owner's picture design/lab-art/robot-reference.jpg).
Nothing here is in the game until the owner picks one; the pick replaces
public/lab/robot.png. Drawn by Claude at the owner's request, 2026-12-01.

All three share one drawing, built from shaded shapes: the white shell on the left
half, the see-through insides on the right (brain and chip, glowing eye, ribs, core,
spine, wiring, arm bones), cut off at the thighs, with the four pointer lines leaving
the right edge where the Lab puts its labels (HEAD 16, CORE 66, ARMS 86, LEGS 130).
They differ in how it is painted:
  1  faithful  crisp bands of shade, a one-pixel outline
  2  bold      fewer, flatter shades and a two-pixel outline
  3  dithered  more shades blended with ordered dithering, and a cool rim light

    python3 design/lab-art/robot.py <out-dir>
"""
import math, os, sys
from PIL import Image

W, H = 109, 160
MID = 54                                   # the split between shell and insides
B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
bayer = lambda x, y: (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16

def hexrgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

RAMPS = {   # dark to light
    'shell': ['#565E78', '#8990A9', '#C3CAD7', '#EDF1F7', '#FFFFFF'],
    'band':  ['#10285C', '#1E3C80', '#2E5AA8', '#4A7CD0'],
    'visor': ['#0A0E1C', '#151B33', '#222B4A'],
    'eye':   ['#1C74C8', '#3CBCFC', '#B4ECFF', '#FFFFFF'],
    'joint': ['#23283A', '#363D52', '#4A5268'],
    'cavity': ['#0C0F1A', '#141826', '#1C2132'],
    'bone':  ['#4A5064', '#7A8296', '#A8AFC0', '#D0D5E0'],
    'brain': ['#7A2E3E', '#B44A5C', '#E07A88', '#F4A8B0'],
    'chip':  ['#0E3A1C', '#1F6E34', '#3AA852', '#8BE08F'],
    'yeye':  ['#B88A10', '#F5D328', '#FFF2A0', '#FFFFFF'],
    'core':  ['#0C1018', '#1A2230', '#2A3A50'],
    'wireR': ['#8A1A1A', '#D83030'],
    'wireB': ['#1A3A8A', '#3A6CE0'],
}
OUTLINE = '#0A0A12'
BG, GRID, GRID2 = '#080D20', '#0E1426', '#141B30'

def blank():
    return [[None] * W for _ in range(H)], [[0.5] * W for _ in range(H)]

def put(M, S, x, y, mat, shade):
    if 0 <= x < W and 0 <= y < H:
        M[y][x] = mat; S[y][x] = max(0.0, min(1.0, shade))

def ellipse(M, S, cx, cy, rx, ry, mat, side=None, light=(-0.55, -0.75), lift=0.0):
    """A shaded ball. `side` keeps only the left ('L') or right ('R') of the split."""
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            nx, ny = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
            d = nx * nx + ny * ny
            if d > 1 or (side == 'L' and x >= MID) or (side == 'R' and x < MID):
                continue
            nz = math.sqrt(max(0, 1 - d))
            lam = -light[0] * nx - light[1] * ny + 0.6 * nz
            put(M, S, x, y, mat, 0.3 + 0.7 * max(0, min(1, lam)) + lift)

def rect(M, S, x0, y0, x1, y1, mat, side=None, round_=True, lift=0.0, flat=False):
    """A shaded limb or block: rounder across its width, lit from the left."""
    for y in range(y0, y1):
        for x in range(x0, x1):
            if (side == 'L' and x >= MID) or (side == 'R' and x < MID):
                continue
            u = (x + 0.5 - x0) / max(1, x1 - x0) * 2 - 1
            shade = 0.5 if flat else (0.95 - 0.55 * (u + 1) / 2 if round_ else 0.6)
            put(M, S, x, y, mat, shade + lift)

def line(M, S, x0, y0, x1, y1, mat, w=1, shade=0.6):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for i in range(n):
        t = i / max(1, n - 1)
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        for dx in range(w):
            for dy in range(w):
                put(M, S, int(x) + dx, int(y) + dy, mat, shade)

def trapezoid(M, S, y0, y1, xl0, xr0, xl1, xr1, mat, side=None):
    for y in range(y0, y1):
        t = (y - y0) / max(1, y1 - y0 - 1)
        xl, xr = xl0 + (xl1 - xl0) * t, xr0 + (xr1 - xr0) * t
        for x in range(int(xl), int(xr)):
            if (side == 'L' and x >= MID) or (side == 'R' and x < MID):
                continue
            u = (x - xl) / max(1, xr - xl)
            v = (y - y0) / max(1, y1 - y0)
            put(M, S, x, y, mat, 0.95 - 0.5 * u - 0.25 * v)


def draw():
    M, S = blank()
    # ── the shell half, left ───────────────────────────────────────────
    # left arm: shoulder ball, upper arm, elbow, forearm, hand at the bottom edge
    rect(M, S, 10, 84, 27, 118, 'shell')
    ellipse(M, S, 19, 120, 8, 5, 'joint')
    rect(M, S, 9, 124, 27, 150, 'shell')
    rect(M, S, 9, 136, 27, 139, 'shell', lift=-0.35)          # a panel seam
    ellipse(M, S, 18, 154, 9, 7, 'shell')
    ellipse(M, S, 22, 80, 12, 10, 'shell')
    # torso, hips and thigh
    trapezoid(M, S, 70, 104, 26, MID, 33, MID, 'shell', side='L')
    rect(M, S, 33, 104, MID, 110, 'band', side='L', round_=False)
    rect(M, S, 33, 110, MID, 113, 'joint', side='L', round_=False)
    rect(M, S, 33, 113, MID, 120, 'band', side='L', round_=False, lift=-0.15)
    trapezoid(M, S, 120, 132, 33, MID, 31, MID, 'shell', side='L')
    rect(M, S, 33, 132, 52, 160, 'shell')
    rect(M, S, 30, 92, 50, 94, 'shell', lift=-0.3)             # chest panel line
    # neck
    rect(M, S, 44, 62, MID, 71, 'joint', round_=False)
    # head: the dome, the visor band, the cyan eye, the ear cap
    ellipse(M, S, MID, 34, 27, 29, 'shell', side='L')
    ellipse(M, S, 28, 36, 5, 8, 'joint')
    for y in range(28, 43):                                      # the visor: a rounded band
        for x in range(30, MID):
            cap = (x + 0.5 - 37) / 7, (y + 0.5 - 35.5) / 7.5
            if x < 37 and cap[0] ** 2 + cap[1] ** 2 > 1:
                continue
            put(M, S, x, y, 'visor', 0.85 if y == 29 else 0.45 if y < 32 else 0.2)
    ellipse(M, S, 42, 36, 4, 4, 'eye', lift=0.2)
    rect(M, S, 40, 50, MID, 52, 'shell', lift=-0.35)          # mouth line
    rect(M, S, 52, 6, MID, 62, 'shell', lift=-0.25)           # the centre seam
    # ── the insides, right ─────────────────────────────────────────────
    ellipse(M, S, MID, 34, 27, 29, 'bone', side='R')          # the skull's rim
    ellipse(M, S, MID, 34, 23, 25, 'cavity', side='R')
    ellipse(M, S, 64, 19, 13, 11, 'brain', side='R')
    for i in range(5):                                         # the brain's folds
        line(M, S, 56 + i * 3, 11, 58 + i * 3, 27, 'brain', shade=0.25)
    rect(M, S, 56, 12, 66, 22, 'chip', round_=False, lift=0.1)
    for i in range(3):
        rect(M, S, 57 + i * 3, 10, 58 + i * 3, 12, 'bone'); rect(M, S, 57 + i * 3, 22, 58 + i * 3, 24, 'bone')
    ellipse(M, S, 67, 37, 6, 6, 'yeye', lift=0.35)
    ellipse(M, S, 67, 37, 9, 9, 'bone', side='R', lift=-0.2)
    ellipse(M, S, 67, 37, 6, 6, 'yeye', lift=0.35)
    rect(M, S, 56, 48, 74, 56, 'bone', round_=False, lift=-0.1)  # jaw
    for x in range(57, 74, 3):
        rect(M, S, x, 49, x + 2, 52, 'bone', lift=0.3)          # teeth
    line(M, S, 58, 56, 58, 70, 'wireR'); line(M, S, 61, 56, 62, 70, 'wireB')
    # torso: spine, ribs, the core, wiring
    trapezoid(M, S, 70, 120, MID, 82, MID, 75, 'cavity', side='R')
    rect(M, S, MID, 70, MID + 4, 132, 'bone', round_=False)
    for i in range(7):
        y = 74 + i * 6
        for x in range(MID + 4, 80 - i):
            put(M, S, x, y + int(0.08 * (x - MID) ** 1.2 * 0.6), 'bone', 0.75)
            put(M, S, x, y + 1 + int(0.08 * (x - MID) ** 1.2 * 0.6), 'bone', 0.45)
    ellipse(M, S, 66, 92, 9, 9, 'core', side='R')
    for (x, y) in ((63, 89), (68, 90), (65, 94), (70, 95), (62, 96)):
        put(M, S, x, y, 'chip', 0.9)
    line(M, S, 60, 98, 66, 128, 'wireR'); line(M, S, 63, 98, 70, 128, 'wireB')
    trapezoid(M, S, 120, 132, MID, 77, MID, 75, 'cavity', side='R')
    ellipse(M, S, 66, 126, 10, 6, 'bone', side='R', lift=-0.1)  # the pelvis
    rect(M, S, 61, 130, 69, 160, 'bone')                         # thigh bone
    # right arm: shoulder ball, bones, elbow, wiring, hand bones
    ellipse(M, S, 86, 80, 8, 8, 'bone')
    line(M, S, 83, 86, 87, 118, 'bone', w=7, shade=0.75)
    ellipse(M, S, 90, 121, 6, 5, 'bone', lift=0.1)
    line(M, S, 85, 125, 87, 152, 'bone', w=5, shade=0.7)
    line(M, S, 92, 125, 95, 152, 'bone', w=4, shade=0.5)
    line(M, S, 84, 88, 88, 118, 'wireR'); line(M, S, 93, 90, 95, 118, 'wireB')
    for i in range(4):
        line(M, S, 88 + i * 2, 153, 87 + i * 3, 160, 'bone', shade=0.6)
    return M, S


POINTERS = [  # (label, y, where it starts on the robot, colour) -- the Lab's ZONES
    ('HEAD', 16, (64, 16), '#E04848'),
    ('CORE', 66, (70, 88), '#A8B0BC'),
    ('ARMS', 86, (88, 100), '#E04848'),
    ('LEGS', 130, (66, 140), '#F5D328'),
]

STYLES = {
    'faithful': dict(levels=None, outline=1, dither=False, rim=False),
    'bold':     dict(levels=3, outline=2, dither=False, rim=False),
    'dithered': dict(levels=None, outline=1, dither=True, rim=True),
}


def render(style):
    M, S = draw()
    st = STYLES[style]
    img = Image.new('RGB', (W, H))
    px = img.load()
    for y in range(H):                                          # the background: the menu grid
        for x in range(W):
            g = GRID2 if (x - MID) % 14 == 0 or (y - 80) % 14 == 0 else GRID if (x - MID) % 7 == 0 or (y - 80) % 7 == 0 else BG
            px[x, y] = hexrgb(g)
    for y in range(H):
        for x in range(W):
            mat = M[y][x]
            if not mat:
                continue
            ramp = RAMPS[mat]
            if st['levels']:
                ramp = [ramp[0], ramp[len(ramp) // 2], ramp[-1]][:st['levels']]
            v = S[y][x] * (len(ramp) - 1)
            i = int(v)
            if st['dither']:
                if v - i > bayer(x, y):
                    i += 1
            else:
                i = int(round(v))
            px[x, y] = hexrgb(ramp[min(len(ramp) - 1, i)])
    # The outline: round the silhouette, and between the big parts.
    edge = set()
    for y in range(H):
        for x in range(W):
            if not M[y][x]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if not (0 <= nx < W and 0 <= ny < H):
                    continue
                if M[ny][nx] is None:
                    for k in range(st['outline']):
                        edge.add((x - dx * k, y - dy * k))
    for (x, y) in edge:
        if 0 <= x < W and 0 <= y < H:
            px[x, y] = hexrgb(OUTLINE)
    if st['rim']:                                               # a cool rim light on the shell's left edges
        for y in range(H):
            for x in range(1, W):
                if M[y][x] == 'shell' and M[y][x - 1] is None and (x, y) not in edge:
                    px[x, y] = hexrgb('#B4ECFF')
                elif M[y][x] == 'shell' and x > 1 and M[y][x - 2] is None and (x - 1, y) in edge:
                    px[x, y] = hexrgb('#DFF6FF')
    for _, y, (sx, sy), col in POINTERS:                        # the four pointer lines
        c = hexrgb(col)
        for x in range(sx, W):
            px[x, y] = c
        if sy != y:
            for yy in range(min(sy, y), max(sy, y) + 1):
                px[sx, yy] = c
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if 0 <= sx + dx < W and 0 <= sy + dy < H:
                    px[sx + dx, sy + dy] = c
    return img


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for i, style in enumerate(STYLES, 1):
        render(style).save(os.path.join(out, f'robot-{i}-{style}.png'))
