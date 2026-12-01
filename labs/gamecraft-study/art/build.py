"""Render original Stoneford static concepts and layout studies (Pillow)."""
import argparse
import hashlib
import json
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

INK = '#17192b'
STONE = ('#383851', '#57516b', '#83758a')
WOOD = ('#41303c', '#744956', '#a56a60')
GOLD = '#ffc576'
PEOPLE = [
    ('mage', '#6553a3', '#c5a1ef', 'hat', 'staff'),
    ('knight', '#586f8f', '#c5d8df', 'helm', 'shield'),
    ('ranger', '#3d6e5d', '#a0bd78', 'hood', 'bow'),
    ('healer', '#968267', '#f3dfaa', 'veil', 'lantern'),
    ('guard', '#455773', '#b1a8a3', 'helm', 'spear'),
    ('smith', '#876051', '#e4946b', 'bare', 'hammer'),
    ('herbalist', '#4d6c69', '#a1d69b', 'hood', 'basket'),
    ('ferryman', '#885e47', '#e6bb7a', 'cap', 'oar'),
    ('innkeeper', '#83485a', '#e3a3a4', 'bare', 'mug'),
]
ENEMIES = ['slime', 'wolf', 'skeleton', 'wisp', 'mine-beetle', 'ruin-golem']
STRUCTURES = ['gate', 'inn', 'smithy', 'bridge', 'shrine', 'mine-mouth', 'watchtower', 'keep']
# Letter tiles are editorial topology, not collision or a shipped game map.
MAPS = {
    'town-square': ('######...#####', '#..hh.+.hh...#', '#.....+......#', 'A+++++++++++B#', '#.h...+...h..#', '#.....+......#', '##############'),
    'creek-woods': ('^^^^^^~~~~^^^^', '^^...+~~~~^^^B', 'A+++++====++++', '^^..^^~~~~^+^^', '^^^^^^~~~~^+^^', '^^^^^^~~~~...^', '^^^^^^~~~~^^^^'),
    'woodland-shrine': ('^^^^^..^^^^^^^', '^^...hh...^^^^', 'A++++++...^^^^', '^^...+....^^^^', '^^^^.+...^^^^^', '^^^^.+++++++B^', '^^^^^^^^^^^^^^'),
    'abandoned-mine': ('#####..#######', '##...+++++B###', 'A++++++..#####', '#.~~...+.#####', '#.~~...+....##', '####...++++.##', '##############'),
    'castle-forecourt': ('#######...####', '#....hhhhh..B#', '#......++++++#', 'A+++++++.....#', '#.h.........h#', '#............#', '##############'),
}


def surface(size):
    im = Image.new('RGBA', size)
    return im, ImageDraw.Draw(im)


def person(coat, trim, head, tool, *, pose='idle', stride=0):
    im, d = surface((64, 64))
    p, b, e, l = d.polygon, d.rectangle, d.ellipse, d.line
    e((16, 54, 49, 61), fill='#252039')
    if stride:
        p([(24, 43), (32, 44), (28 - stride, 57), (18 - stride, 57), (23, 52)], fill=INK)
        p([(32, 44), (41, 44), (40 + stride, 56), (33 + stride, 57), (34, 51)], fill=INK)
        boot = '#a59a89' if stride > 0 else '#777287'
        l([(25 - stride, 52), (20 - stride, 57), (16 - stride, 57)], fill=boot, width=2)
        l([(37 + stride, 51), (39 + stride, 56), (44 + stride, 56)], fill='#6f7288', width=2)
    else:
        p([(24, 43), (41, 44), (43, 57), (35, 58), (32, 51), (30, 58), (20, 57)], fill=INK)
    p([(23, 28), (34, 24), (43, 31), (47, 51), (31, 52), (19, 46)], fill=INK)
    p([(24, 29), (35, 27), (41, 32), (43, 48), (31, 50), (21, 45)], fill=coat)
    p([(25, 30), (34, 28), (35, 37), (28, 43), (22, 43)], fill=trim)
    l([(24, 43), (33, 46), (42, 43)], fill=INK, width=3)
    b((33, 43, 36, 46), fill=GOLD)
    e((23, 12, 41, 32), fill=INK)
    p([(27, 17), (37, 17), (42, 23), (38, 29), (30, 29), (26, 25)], fill='#ce947c')
    b((37, 22, 39, 23), fill=INK)
    if head == 'hat':
        p([(17, 20), (24, 16), (29, 5), (35, 4), (36, 12), (42, 16), (47, 21), (37, 24)], fill=INK)
        p([(19, 20), (27, 17), (31, 7), (34, 6), (35, 15), (43, 19), (36, 21)], fill=coat)
        l([(25, 18), (34, 19), (40, 18)], fill=trim, width=2)
    elif head == 'helm':
        p([(22, 22), (23, 13), (29, 9), (38, 10), (42, 15), (43, 24), (34, 25)], fill=trim, outline=INK)
        b((32, 18, 41, 20), fill=INK)
        l([(25, 16), (28, 12), (35, 12)], fill='#eef1dd', width=2)
    elif head in ('hood', 'veil'):
        p([(22, 29), (20, 20), (24, 11), (34, 7), (42, 12), (44, 19), (35, 16), (30, 20), (28, 31)], fill=trim, outline=INK)
        if head == 'veil':
            l([(23, 18), (20, 38), (24, 41)], fill=trim, width=4)
    elif head == 'cap':
        p([(20, 18), (25, 11), (36, 10), (41, 16), (45, 19), (32, 21)], fill=trim, outline=INK)
    else:
        l([(24, 21), (25, 16), (31, 13), (38, 15)], fill='#543443', width=4)
    if tool == 'staff' and pose != 'idle':
        hand, tip, tail = {
            'raise': ((41, 25), (47, 6), (35, 43)),
            'release': ((46, 32), (59, 26), (26, 42)),
            'recover': ((43, 36), (56, 23), (30, 52)),
        }[pose]
        l([(35, 32), hand], fill=INK, width=7)
        l([(36, 32), hand], fill=coat, width=5)
        l([tail, tip], fill=INK, width=5)
        l([tail, tip], fill='#bd8260', width=3)
        e((hand[0] - 2, hand[1] - 2, hand[0] + 2, hand[1] + 2), fill='#ce947c')
        x, y = tip
        p([(x, y - 4), (x + 4, y), (x, y + 4), (x - 4, y)], fill='#86f4e3', outline=INK)
        b((x - 1, y - 1, x + 1, y + 1), fill='#f6fff4')
        return im
    b((40, 36, 45, 40), fill='#ce947c')
    if tool in ('staff', 'spear', 'oar', 'hammer'):
        l([(44, 53), (51, 13)], fill=INK, width=4)
        l([(44, 53), (51, 13)], fill='#bd8260', width=2)
        if tool == 'staff':
            p([(51, 8), (56, 13), (52, 20), (47, 15)], fill='#7bdbd7', outline=INK)
        elif tool == 'spear':
            p([(53, 3), (56, 11), (51, 17), (49, 12)], fill=trim, outline=INK)
        elif tool == 'oar':
            p([(46, 10), (50, 4), (55, 6), (56, 11), (51, 19)], fill=trim, outline=INK)
        else:
            b((45, 10, 57, 18), fill=trim, outline=INK)
    elif tool == 'shield':
        p([(39, 28), (52, 26), (58, 31), (55, 46), (47, 52), (39, 44)], fill=trim, outline=INK)
        p([(43, 31), (51, 29), (55, 32), (52, 44), (47, 48), (42, 43)], fill=coat)
        l([(47, 34), (51, 34), (49, 40)], fill=GOLD, width=2)
    elif tool == 'bow':
        l([(48, 19), (55, 27), (56, 39), (49, 52)], fill=trim, width=3)
        l([(48, 19), (49, 52)], fill='#c5b7ae')
    elif tool == 'lantern':
        l([(45, 37), (50, 34), (55, 40)], fill='#9d7455', width=2)
        b((48, 40, 57, 51), fill=INK)
        b((50, 42, 55, 49), fill=GOLD)
    else:
        b((45, 37, 55, 46), fill=trim, outline=INK)
        l([(46, 40), (54, 40)], fill=GOLD)
        if tool == 'basket':
            d.arc((44, 31, 56, 43), 180, 360, fill=trim, width=2)
        else:
            b((55, 38, 58, 43), outline=trim)
    return im


def monster(name):
    im, d = surface((64, 64))
    p, b, e, l = d.polygon, d.rectangle, d.ellipse, d.line
    e((9, 54, 55, 61), fill='#252039')
    if name == 'slime':
        p([(10, 55), (15, 45), (22, 37), (33, 34), (43, 38), (53, 51), (55, 55)], fill='#357e77', outline=INK)
        p([(16, 49), (22, 39), (33, 36), (41, 39), (45, 44), (26, 44)], fill='#78c9a9')
        b((31, 46, 34, 49), fill=INK)
        b((42, 46, 45, 49), fill=INK)
    elif name == 'wolf':
        p([(7, 31), (18, 34), (23, 38), (39, 34), (45, 22), (50, 32), (55, 27), (53, 39), (60, 44), (55, 50), (47, 48), (44, 57), (39, 57), (39, 49), (25, 48), (21, 57), (15, 57), (17, 45)], fill='#66667f', outline=INK)
        p([(13, 36), (24, 40), (39, 36), (44, 29), (48, 39), (42, 43), (24, 45)], fill='#9d8fa1')
        b((50, 39, 52, 40), fill=GOLD)
    elif name == 'skeleton':
        e((22, 10, 43, 29), fill='#d9c4a4', outline=INK)
        b((30, 23, 41, 30), fill='#af9c92', outline=INK)
        b((33, 18, 36, 21), fill=INK)
        b((40, 18, 42, 21), fill=INK)
        for start, end in [((31, 26), (31, 45)), ((29, 44), (23, 57)), ((33, 44), (39, 57)), ((25, 33), (17, 44)), ((38, 33), (47, 41))]:
            l([start, end], fill='#c2ad9e', width=4)
        for y in (32, 36, 40):
            l([(23, y), (39, y + 1)], fill='#ebd7b2', width=2)
        l([(45, 45), (54, 20)], fill='#849299', width=4)
    elif name == 'wisp':
        p([(21, 49), (13, 42), (13, 32), (26, 22), (35, 7), (39, 20), (51, 27), (54, 39), (44, 50), (34, 47), (29, 54)], fill='#425493', outline=INK)
        p([(22, 44), (19, 36), (31, 25), (35, 16), (39, 29), (47, 34), (42, 44)], fill='#8faded')
        p([(27, 39), (34, 31), (42, 38), (36, 44)], fill='#d6f1e4')
    elif name == 'mine-beetle':
        for x in (17, 26, 38, 46):
            l([(x, 43), (x - 6, 48), (x - 7, 56)], fill='#b38977', width=3)
        e((10, 30, 49, 52), fill='#773d57', outline=INK)
        e((16, 31, 43, 43), fill='#bb6574')
        e((38, 40, 56, 53), fill='#542f49', outline=INK)
        l([(49, 45), (56, 38), (59, 38)], fill=GOLD, width=2)
        l([(17, 43), (38, 45)], fill=INK)
    else:
        p([(10, 27), (18, 20), (24, 21), (25, 9), (40, 11), (45, 20), (54, 24), (57, 42), (48, 47), (45, 57), (35, 58), (31, 47), (27, 55), (14, 57), (16, 43), (8, 40)], fill=STONE[1], outline=INK)
        p([(12, 29), (20, 23), (34, 24), (44, 20), (51, 24), (45, 31), (22, 34)], fill=STONE[2])
        l([(29, 34), (34, 41), (41, 33)], fill='#99c490', width=3)
        b((34, 17, 39, 19), fill=GOLD)
    return im


def building(name):
    im, d = surface((128, 104))
    p, b, l = d.polygon, d.rectangle, d.line
    d.ellipse((7, 80, 120, 100), fill='#252039')

    def block(x, y, w, h, colours=STONE, depth=13):
        dark, mid, light = colours
        p([(x, y), (x + depth, y - 8), (x + w + depth, y - 8), (x + w, y)], fill=light, outline=INK)
        p([(x + w, y), (x + w + depth, y - 8), (x + w + depth, y + h - 8), (x + w, y + h)], fill=dark, outline=INK)
        b((x, y, x + w, y + h), fill=mid, outline=INK)
        if colours == STONE:
            for yy in range(y + 9, y + h - 3, 9):
                l([(x + 1, yy), (x + w - 1, yy)], fill=dark)
                xx = x + w // 2 + ((yy // 9 % 2) * min(5, w // 4))
                l([(xx, yy - 5), (xx, yy)], fill=dark)

    def arch(x, y, w, h, colour=INK):
        p([(x, y + h), (x, y + 8), (x + 5, y + 2), (x + w // 2, y), (x + w - 5, y + 2), (x + w, y + 8), (x + w, y + h)], fill=colour)

    def roof(x, y, w):
        p([(x - 4, y + 22), (x + w // 2, y), (x + w + 6, y + 22)], fill='#694455', outline=INK)
        p([(x + w // 2, y), (x + w // 2 + 14, y - 8), (x + w + 18, y + 14), (x + w + 6, y + 22)], fill='#46344d', outline=INK)
        l([(x + 10, y + 17), (x + w - 9, y + 17)], fill='#996579')

    def torch(x, y):
        b((x - 2, y, x + 2, y + 13), fill=INK)
        d.ellipse((x - 4, y - 4, x + 4, y + 5), fill='#e78160')
        b((x - 2, y - 2, x + 1, y + 2), fill=GOLD)

    if name in ('gate', 'watchtower', 'keep'):
        if name != 'watchtower':
            block(27, 48 if name == 'gate' else 30, 65, 43 if name == 'gate' else 61)
            arch(43, 57 if name == 'gate' else 62, 32, 34 if name == 'gate' else 29)
        towers = [(42, 22, 34)] if name == 'watchtower' else [(14, 32, 22), (87, 32, 22)]
        for x, y, w in towers:
            block(x, y, w, 92 - y)
            for xx in range(x, x + w - 3, 7):
                b((xx, y - 6, xx + 4, y + 1), fill=STONE[2], outline=INK)
            arch(w // 2 + x - 3, y + 13, 7, 13)
        if name == 'gate':
            torch(25, 66)
            torch(98, 66)
        else:
            l([(60, 4), (60, 27)], fill=WOOD[2], width=2)
            p([(61, 5), (79, 9), (61, 16)], fill='#ab6267')
    elif name in ('inn', 'smithy', 'shrine'):
        colours = STONE if name == 'shrine' else WOOD
        block(24, 55, 72, 36, colours)
        roof(21, 34, 74)
        arch(52, 67, 19, 24)
        if name == 'inn':
            for xx in (33, 78):
                b((xx, 65, xx + 9, 74), fill=GOLD, outline=INK)
                l([(xx + 5, 65), (xx + 5, 74)], fill=WOOD[0])
            b((84, 77, 103, 84), fill=STONE[2], outline=INK)
        elif name == 'smithy':
            block(79, 29, 12, 23, STONE, depth=4)
            b((29, 72, 44, 83), fill='#dc785c', outline=INK)
            p([(76, 82), (92, 82), (86, 86), (86, 91), (80, 91)], fill='#b1abb0')
        else:
            d.ellipse((56, 45, 67, 56), fill='#80c7b6', outline=INK)
            for xx in (38, 81):
                torch(xx, 72)
    elif name == 'bridge':
        p([(6, 83), (32, 65), (83, 65), (117, 82), (97, 94), (32, 94)], fill=STONE[1], outline=INK)
        p([(32, 80), (50, 69), (81, 69), (98, 80), (81, 86), (52, 86)], fill=STONE[2], outline=INK)
        arch(48, 79, 33, 16)
        for xx in range(22, 113, 13):
            l([(xx, 73 if 33 < xx < 87 else 80), (xx, 83)], fill=STONE[2], width=3)
    else:
        p([(13, 89), (22, 57), (37, 43), (69, 40), (100, 49), (115, 82), (95, 93)], fill=STONE[0], outline=INK)
        p([(20, 77), (37, 43), (69, 40), (83, 45), (46, 52)], fill=STONE[2])
        arch(33, 57, 62, 35)
        l([(37, 90), (41, 58), (82, 55), (91, 89)], fill=WOOD[2], width=5)
        l([(42, 90), (61, 69), (82, 90)], fill=STONE[2], width=2)
        torch(84, 65)
    return im


def map_image(grid):
    im, d = surface((224, 112))
    palette = {'#':'#403950','^':'#2d4745','~':'#356a80','+':'#b59574','=':'#b59574','h':'#785267','.':'#4c5a5a','A':'#9ab482','B':'#edb476',' ':'#242537'}
    for y, row in enumerate(grid):
        for x, tile in enumerate(row):
            px, py = x * 16, y * 16
            d.rectangle((px, py, px + 15, py + 15), fill=palette[tile], outline='#282837')
            if tile in 'AB':
                d.text((px + 4, py + 2), tile, fill=INK)
    return im


def sheet(items, cols, cell, subtitle):
    cw, ch = cell
    im = Image.new('RGBA', (cols * cw, 40 + ((len(items) + cols - 1) // cols) * ch), '#17192b')
    d = ImageDraw.Draw(im)
    font = ImageFont.load_default(size=14)
    d.text((12, 12), subtitle, font=font, fill=GOLD)
    for i, (name, sprite) in enumerate(items.items()):
        x, y = i % cols * cw, i // cols * ch + 40
        d.rectangle((x + 3, y, x + cw - 4, y + ch - 5), fill='#25283c')
        im.alpha_composite(sprite, (x + (cw - sprite.width) // 2, y + 4))
        d.text((x + cw // 2, y + ch - 24), name, font=font, fill='#e1d5ca', anchor='mt')
    return im


def night(actors, structures):
    im = Image.new('RGBA', (480, 270), '#202238')
    d = ImageDraw.Draw(im)
    rng = random.Random(1315)
    d.ellipse((55, 24, 79, 48), fill='#d2c6bb')
    for _ in range(45):
        x, y = rng.randrange(480), rng.randrange(92)
        d.point((x, y), fill='#78728e')
    for n, colour in enumerate(('#282b45', '#283441', '#263d42')):
        roofline = [(x, 68 + n * 20 + rng.randrange(27)) for x in range(-20, 521, 27)]
        d.polygon([*roofline, (500, 270), (0, 270)], fill=colour)
    for x in range(13, 470, 27):
        y = rng.randrange(100, 137)
        d.polygon([(x, y - 18), (x - 11, y + 14), (x + 12, y + 14)], fill='#1c3038')
    d.polygon([(0, 188), (134, 159), (317, 150), (480, 160), (480, 205), (309, 189), (147, 208), (0, 247)], fill='#575463')
    for _ in range(67):
        x, y = rng.randrange(480), rng.randrange(169, 188)
        if x > 102 or y > 185:
            d.line((x, y, x + rng.randrange(2, 8), y), fill='#666170')
    for art, xy in [('inn', (20, 68)), ('gate', (181, 65)), ('watchtower', (325, 52))]:
        im.alpha_composite(structures[art], xy)
    # Compare actors at gameplay display size, with their 64px source foot
    # anchors aligned to points on the same road as the architecture.
    for art, (x, y) in [('guard', (263, 164)), ('mage', (149, 182)), ('slime', (359, 176))]:
        actor = actors[art].resize((48, 48), Image.Resampling.NEAREST)
        im.alpha_composite(actor, (x - 24, y - 44))
    d.text((14, 245), 'STONEFORD / NIGHT WATCH     SCALE STUDY', font=ImageFont.load_default(size=12), fill=GOLD)
    return im


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    out = args.output
    out.mkdir(parents=True, exist_ok=True)
    actors = {key: person(*options) for key, *options in PEOPLE}
    actors.update({key: monster(key) for key in ENEMIES})
    structures = {key: building(key) for key in STRUCTURES}
    maps = {key: map_image(grid) for key, grid in MAPS.items()}
    manifest = {'schema': 1, 'actors': {}, 'structures': {}, 'maps': {}}
    for group, items, anchor in [('actors', actors, [32, 58]), ('structures', structures, [64, 92]), ('maps', maps, None)]:
        (out / group).mkdir(exist_ok=True)
        for name, image in items.items():
            path = out / group / (name + '.png')
            image.save(path)
            entry = {'image': path.relative_to(out).as_posix(), 'size': image.size, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
            if anchor:
                entry['anchor'] = anchor
            else:
                entry['grid'] = MAPS[name]
            manifest[group][name] = entry
    (out / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    sheet(actors, 5, (152, 103), '01  /  CLASSES, TOWN NPCs & ENEMY SILHOUETTES').save(out / 'actors.png')
    sheet(structures, 4, (190, 142), '02  /  STONE, TIMBER & WARM LIGHT').save(out / 'structures.png')
    named_maps = {f'{i:02d}  {name}': img for i, (name, img) in enumerate(maps.items(), 1)}
    sheet(named_maps, 3, (252, 149), '03  /  ROUTE STUDY     A: ARRIVAL   B: ONWARD').save(out / 'route.png')
    night(actors, structures).resize((960, 540), Image.Resampling.NEAREST).save(out / 'night-watch.png')


if __name__ == '__main__':
    main()
