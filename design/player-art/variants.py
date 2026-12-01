"""
The player's six variants for review (owner, 29 Nov and 1 Dec 2026): A-C from the
white robot in the Lab picture, D-F improving today's player. Nothing here is in
the game until the owner picks one. Drawn by Claude at the owner's request,
2026-12-01.

Every variant keeps today's poses, taken from design/sprites/player.sprite, so they
all move the same way and compare fairly. The head sits in the same 15 x 9 block in
every pose (only moved), so a variant's head is drawn once and placed by the pose's
head offset; the old head is cleared by its exact shape, because in the slide the
block overlaps his arm.

    python3 design/player-art/variants.py <out-dir>

writes design/player-art/variants/player-<a-f>.sprite and, in <out-dir>, the
previews the canvas shows.
"""
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
POSES = ['idle 1', 'run 2', 'run 6', 'jumpApex 1', 'slide 3']
SHOWN = ['idle', 'run', 'run', 'jump', 'slide']   # the clip each pose belongs to


def load(path):
    pal, frames, cur = {}, {}, None
    for line in open(path):
        line = line.rstrip('\n')
        if line.startswith('palette'):
            _, key, hexv, *name = line.split()
            pal[key] = (hexv, ' '.join(name))
        elif line.startswith('['):
            cur = line[1:line.index(']')]
            frames[cur] = []
        elif cur and len(frames[cur]) < 24 and line and set(line) <= set('.0123456789abcdef'):
            frames[cur].append(line)
    return pal, {k: [list(r) for r in v] for k, v in frames.items()}


PAL, FRAMES = load(os.path.join(REPO, 'design/sprites/player.sprite'))

# Where each pose's head block (idle's rows 1-9, columns 4-18) sits.
HEAD_AT = {'idle 1': (4, 1), 'run 2': (4, 1), 'run 6': (4, 1), 'jumpApex 1': (4, 0), 'slide 3': (0, 14)}
OLD_HEAD = [r[4:19] for r in FRAMES['idle 1'][1:10]]

# ── The heads, 15 x 9, facing right ──────────────────────────────────
ROBOT_A = [   # a white dome, a dark visor across the face, one cyan eye
    '....00000000...',
    '...0311111130..',
    '..031133333330.',
    '..0233333cccc0.',
    '..023330cc98c0.',
    '..042330ccccc0.',
    '...04223333330.',
    '....042222230..',
    '.....0000000...',
]
ROBOT_B = [   # A with the robot's round ear cap in blue
    '....00000000...',
    '...0311111130..',
    '..031133333330.',
    '..0dd3333cccc0.',
    '..0de330cc98c0.',
    '..0dd330ccccc0.',
    '...04223333330.',
    '....042222230..',
    '.....0000000...',
]
ROBOT_C = [   # a taller dome and a visor that glows the whole way across
    '....00000000...',
    '...0311111130..',
    '..031133333330.',
    '..033333333330.',
    '..02333098889a0',
    '..04233099999a0',
    '...0422333330..',
    '....04222220...',
    '.....0000000...',
]
TALL_FIN = [  # today's head, its fin raised into a crest
    '080.00000000...',
    '0890233111330..',
    '0899233313330..',
    '0a9943333333000',
    '000023a99988900',
    '...043a99999a00',
    '...04222222300.',
    '...0442233330..',
    '....00000000...',
]

EXTRA = {   # up to three colours on top of today's twelve (15 is the most a sprite may have)
    'robot': {'c': ('#151B33', 'visor glass'), 'd': ('#3A6CC8', 'robot blue'), 'e': ('#1E3C80', 'robot blue dark')},
    'selout': {'c': ('#2B3350', 'soft outline')},
    'glow': {'d': ('#2F64C8', 'joint glow'), 'e': ('#1C3A80', 'joint glow dark')},
    'fin': {},
}


def place_head(f, pose, head):
    hx, hy = HEAD_AT[pose]
    for y, row in enumerate(OLD_HEAD):          # clear the old head by its own shape
        for x, k in enumerate(row):
            if k != '.' and 0 <= hy + y < 24 and 0 <= hx + x < 24:
                f[hy + y][hx + x] = '.'
    for y, row in enumerate(head):
        for x, k in enumerate(row):
            if k != '.' and 0 <= hy + y < 24 and 0 <= hx + x < 24:
                f[hy + y][hx + x] = k


def recolour(f, swap):
    for row in f:
        for x, k in enumerate(row):
            row[x] = swap.get(k, k)


def selective_outline(f):
    """Light from the top left: his outline along top and left edges goes soft slate,
    and the white pixel just inside it catches the light."""
    out = [r[:] for r in f]
    at = lambda y, x: f[y][x] if 0 <= y < 24 and 0 <= x < 24 else '.'
    for y in range(24):
        for x in range(24):
            if f[y][x] != '0':
                continue
            for (oy, ox), (iy, ix) in (((-1, 0), (1, 0)), ((0, -1), (0, 1))):
                if at(y + oy, x + ox) == '.' and at(y + iy, x + ix) in '123':
                    out[y][x] = 'c'
                    if at(y + iy, x + ix) in '23':
                        out[y + iy][x + ix] = '1' if at(y + iy, x + ix) == '3' else '3'
    f[:] = out


def variant(letter, pose):
    f = [r[:] for r in FRAMES[pose]]
    if letter in 'abc':
        place_head(f, pose, {'a': ROBOT_A, 'b': ROBOT_B, 'c': ROBOT_C}[letter])
        recolour(f, {'6': 'd', '7': 'e'})
    elif letter == 'd':
        selective_outline(f)
    elif letter == 'e':
        recolour(f, {'6': 'd', '7': 'e'})
        hx, hy = HEAD_AT[pose]                   # the visor glows brighter
        for y in range(hy + 4, hy + 6):
            for x in range(hx, hx + 15):
                if 0 <= y < 24 and 0 <= x < 24 and f[y][x] == '9':
                    f[y][x] = '8'
    elif letter == 'f':
        place_head(f, pose, TALL_FIN)
    return f


KIND = {'a': 'robot', 'b': 'robot', 'c': 'robot', 'd': 'selout', 'e': 'glow', 'f': 'fin'}
NAMES = {
    'a': 'A: robot dome, dark visor, one cyan eye',
    'b': "B: A with the robot's round blue ear cap",
    'c': 'C: taller robot dome, visor glowing the whole way across',
    'd': "D: today's player lit from the top left: soft slate edges and brighter white just inside them",
    'e': "D: today's player, glowing blue joints and a brighter visor".replace('D:', 'E:'),
    'f': "F: today's player, the fin raised into a crest",
}


def palette_of(letter):
    pal = {k: v for k, v in PAL.items()}
    pal.update(EXTRA[KIND[letter]])
    return pal


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def image(f, pal):
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
    for y, row in enumerate(f):
        for x, k in enumerate(row):
            if k != '.':
                im.putpixel((x, y), rgb(pal[k][0]) + (255,))
    return im


def write_sprite(letter, frames, pal):
    lines = ['# player-variant-' + letter, 'grid      24x24']
    lines += [f'palette   {k} {v[0]} {v[1]}' for k, v in sorted(pal.items())]
    lines.append(f"note      VARIANT FOR REVIEW, not in the game. {NAMES[letter]}. "
                 "Drawn by Claude at the owner's request, 2026-12-01.")
    lines.append('')
    count = {}
    for pose, f in zip(POSES, frames):
        clip = SHOWN[POSES.index(pose)]
        count[clip] = count.get(clip, 0) + 1
        lines.append(f'[{clip} {count[clip]}] status=draft hold=5')
        lines += [''.join(r) for r in f]
        lines.append('')
    os.makedirs(os.path.join(HERE, 'variants'), exist_ok=True)
    open(os.path.join(HERE, 'variants', f'player-{letter}.sprite'), 'w').write('\n'.join(lines))


def main(out):
    os.makedirs(out, exist_ok=True)
    # Backgrounds at game pixel size, floor along the bottom: a dark room, a bright busy
    # room and the menu grid (argv 2-4, cut from the game's own screenshots).
    rooms = {n: Image.open(a).convert('RGBA') for n, a in zip(('dark', 'bright', 'grid'), sys.argv[2:5])}
    for letter in 'abcdef':
        pal = palette_of(letter)
        frames = [variant(letter, p) for p in POSES]
        write_sprite(letter, frames, pal)
        ims = [image(f, pal) for f in frames]
        strip = Image.new('RGBA', (24 * 5 + 4 * 4, 24), (0, 0, 0, 0))
        for i, im in enumerate(ims):
            strip.paste(im, (i * 28, 0))
        strip.save(os.path.join(out, f'player-{letter}-poses.png'))
        # On the rooms and the menu grid: idle and run at true size, standing on the floor.
        for name, room in rooms.items():
            scene = room.copy()
            for i, im in enumerate(ims[:4]):
                scene.alpha_composite(im, (20 + i * 34, scene.height - 23))
            scene.save(os.path.join(out, f'player-{letter}-on-{name}.png'))


if __name__ == '__main__':
    main(sys.argv[1])
