"""Windfall: a skipping dance over the skerries. D major with its fourth raised, six to a bar, 48 bars a minute, 64 bars.
The tune tumbles down a fourth here and a fifth there, like washing let go, and is scooped up again at the top. Four sixteens: the
tumble; between the islands, in B minor, three against two; the tumble with company; and out over open sea, in G, with the horns.
The last lap is the tumble in E, quicker."""
from band import *

BAR = 1.25
s = Song(BAR, 6, 64, long=2.8)
# bass, then what the hands hold
CH = dict(D=(38, 57, 62, 66), ED=(38, 56, 59, 64), E=(40, 56, 59, 64), A=(45, 57, 61, 64), Bm=(47, 54, 59, 62), G=(43, 55, 59, 62), Em=(40, 55, 59, 64), Fm=(42, 57, 61, 66), A7=(45, 55, 61, 64), DF=(42, 57, 62, 66), F7=(42, 58, 61, 64), AG=(43, 57, 61, 64), E7=(40, 56, 59, 62), B7=(47, 57, 59, 63))
HA = 'D ED D A D ED A A D ED D G Em Fm A7 D'.split()
HB = 'Bm A G Fm Em Bm A F7 Bm A G DF Em G A A7'.split()
HA2 = HA[:-1] + ['DF']
HC = 'G AG Fm Bm G DF Em A G AG Fm Bm Em E7 A A7'.split()
H = HA + HB + HA2 + HC
A = ("D6:2 A5:1 C#6:2 F#5:1 | B5:2 E5:1 G#5:3 | A5:1 B5:1~ C#6:1~ D6:1 F#6:2^ | E6:3 C#6:3~ | D6:2 A5:1 C#6:2 F#5:1 | B5:2 E5:1 G#5:3 | A5:1 G#5:1~ A5:1~ C#6:2 B5:1~ | A5:4 r:2 |"
     "D6:2 A5:1 C#6:2 F#5:1 | B5:2 E5:1 G#5:3 | A5:1 B5:1~ C#6:1~ D6:1 F#6:2^ | G6:3> D6:3~ | E6:2 B5:1 D6:2 G5:1 | C#6:2 F#5:1 A5:3 | G5:1 F#5:1~ E5:1~ C#6:3^ | D6:4 r:2")
B = ("F#5:3 D5:2 B4:1~ | E5:3 C#5:3~ | D5:2 E5:1 D5:2 B4:1~ | C#5:5 r:1 | G5:3 E5:2 B4:1~ | F#5:3 D5:3~ | E5:2 F#5:1 E5:2 D5:1~ | C#5:4 r:2 |"
     "F#5:2 G5:2~ F#5:2~ | E5:2 F#5:2~ E5:2~ | D5:2 E5:2~ D5:2~ | A5:5^ r:1 | G5:2 F#5:1~ E5:3 | B5:3 D6:3^ | C#6:5 r:1 | r:1 A5:1 B5:1~ C#6:1 D6:1~ E6:1~")
C = ("D6:4 B5:2~ | C#6:4 A5:2~ | A5:3 C#6:3~ | F#6:5^ r:1 | E6:4 D6:2~ | D6:3 A5:3~ | B5:2 A5:1~ G5:3 | E5:1 F#5:1~ G5:1~ A5:1 B5:1~ C#6:1~ |"
     "D6:4 B5:2~ | C#6:4 E6:2^ | A6:4^ F#6:2~ | D6:5 r:1 | G6:3> F#6:2 E6:1~ | D6:3 B5:3~ | D6:2 C#6:2 B5:2 | A5:1 G5:1~ E5:1~ C#5:1' E5:1' G5:1'")
# what goes the other way under each
UNDER_A = "F#5:6 | E5:3 B4:3~ | D5:3 A4:3~ | C#5:3 E5:3~ | F#5:6 | E5:3 D5:3~ | C#5:6 | E5:1 F#5:1~ G#5:1~ A5:3 | F#5:6 | E5:3 B4:3~ | D5:3 A4:3~ | B4:3 D5:3~ | G5:3 B4:3 | A4:3 C#5:3~ | C#5:3 G4:3 | F#4:4 r:2"
UNDER_B = "D5:6 | C#5:3 A4:3~ | B4:6 | A4:6 | B4:6 | B4:6 | C#5:6 | A#4:6 | D5:6 | C#5:6 | B4:6 | D5:6 | B4:6 | D5:3 G5:3~ | E5:6 | r:1 F#5:1 G5:1~ A5:1 B5:1~ C#6:1~"
UNDER_C = "B4:6 | A4:3 E5:3~ | C#5:6 | D5:3 B4:3~ | B4:6 | A4:6 | G4:3 B4:3 | C#5:6 | B4:6 | A4:3 C#5:3~ | C#5:6 | B4:3 F#5:3~ | E5:6 | E5:3 G#5:3~ | E5:6 | C#5:4 r:2"
HIGH_A = "F#6:6 | G#6:6 | A6:6 | A6:3 E6:3~ | F#6:6 | G#6:6 | A6:6 | E6:4 r:2 | F#6:6 | G#6:6 | A6:6 | B6:3 G6:3~ | G6:6 | A6:3 F#6:3~ | G6:6 | F#6:4 r:2"
HORN_B = "B3:3 F#4:3 | E4:6 | G4:6 | F#4:3 C#4:3 | E4:3 B4:3 | D4:6 | E4:6 | F#4:6 | B3:3 F#4:3 | A4:6 | B4:6 | A4:6 | G4:3 B4:3 | D5:6 | C#5:6 | E5:4 r:2"
HORN_C = "G4:3 D5:3 | C#5:6 | F#4:3 C#5:3 | D5:6 | G4:3 B4:3 | A4:6 | B4:3 E5:3 | C#5:6 | G4:3 D5:3 | C#5:3 E5:3 | C#5:6 | F#5:3 D5:3 | B4:3 E5:3 | D5:6 | E5:6 | C#5:4 r:2"

def chord_at(b): return CH[H[b % 64]]
def step(c, to):
    """A note of the chord, for the bass to walk on to the next one from."""
    return min((p for p in range(33, 51) if p % 12 in {q % 12 for q in c} and p != c[0] and p != to), key=lambda p: (abs(p - to), abs(p - c[0])))
def fifth(c):
    """The chord's own fifth, if it is near, or else what is, for the second half of a bar."""
    near = [p for p in range(34, 52) if p % 12 in {q % 12 for q in c} and p != c[0]]
    return min(near, key=lambda p: (p - c[0]) % 12 != 7 and 20 or abs(p - c[0]))
STOPS = {63}

TUNE = [(A, 'accordion'), (B, 'clarinet'), (A, 'clarinet'), (C, 'accordion')]
OCT = [0, 0, -12, -12]
def layers():
    # ---- 1: still water. A harp going round, two strings held, and somebody whistling a long way off
    for b in range(64):
        sec = b // 16; r, x, y, z = chord_at(b)
        fig = [(0, r), (1, x), (2, y), (3, z), (4, y), (5, x)] if sec != 3 else [(0, r), (1, x), (2, z), (3, y + 12), (4, z), (5, x)]
        for k, p in fig: s.n('a', 'harp', p, b, k, 5.4 if k == 0 else min(2.2, 6 - k), .56 if k == 0 else .46 if k == 3 else .36, -.15 + .06 * k, hum=.005)
        if b % 2 == 0: s.n('a', 'guitar', r if r > 39 else r + 12, b, 0, 5.4, .36, .12, hum=.006)
        s.n('pad', 'strings', [x, z], b, 0, 6, .28, .1, swell=.45, att=.3)
        if b % 8 == 7: s.hit('glint', 'bubble', b, 4, .26, .5, 1.1); s.hit('glint', 'bubble', b, 5, .2, .6, 1.4)
    s.line('far', 'whistle', 0, A, .42, .3, vib=14, swell=.3, grace=.4); s.line('far', 'whistle', 32, A, .42, .3, vib=14, swell=.3, grace=.4)
    s.line('a', 'celesta', 16, B, .3, .32, tr=12); s.line('a', 'celesta', 48, C, .3, .32)

    # ---- 2: wind on it. A bass that skips, a mandolin chopping behind the beat, a skin drum and a shaker
    for b in range(64):
        sec = b // 16; c = chord_at(b); r, x, y, z = c; nxt = chord_at(b + 1)[0]
        s.n('bass', 'bass', r, b, 0, 2.6 if sec != 3 else 3, .8, hum=.004)
        low = step(c, nxt) if b % 4 == 3 else fifth(c)
        if sec != 1: s.n('bass', 'bass', low, b, 3, 1.7, .62, hum=.004)
        else: s.n('bass', 'bass', low, b, 4, 1.4, .56, hum=.004)
        if b % 8 == 7: s.n('bass', 'bass', step(c, nxt) if step(c, nxt) != low else r, b, 5, .8, .56, hum=.004)
        up = sorted(p if p > 58 else p + 12 for p in (x, y, z))
        # Three to the bar while the tune is, and two otherwise.
        for k, v in (((2, .5), (5, .42)) if sec in (0, 2) else ((2, .48), (4, .42)) if sec == 1 else ((1, .3), (2, .48), (4, .3), (5, .44))): s.strum('chop', 'mandolin', up, b, k, .7, v, -.35, .006)
        if sec in (0, 2): s.n('pah', 'pizz', [x, z], b, 2, .8, .4, .3); s.n('pah', 'pizz', [y, z], b, 5, .8, .36, .3)
        elif sec == 1: s.n('pah', 'pizz', [x, z], b, 0, .8, .4, .3); s.n('pah', 'pizz', [y, z], b, 2, .8, .34, .3); s.n('pah', 'pizz', [y, z], b, 4, .8, .34, .3)
        else:
            for k, p in enumerate((x, y, z, y + 12, z, y)): s.n('pah', 'pizz', p, b, k, .8, .42 if k % 3 == 0 else .3, .3)
        s.hit('skin', 'kick', b, 0, .56); s.hit('skin', 'kick', b, 3, .4)
        s.pat('skin', 'blockl', b, '..x..o', .2, 1, .15); s.pat('skin', 'tap', b, 'o.xo.x' if b % 4 != 3 else 'o.xoxx', .34, 1, .08); s.pat('skin', 'shaker', b, 'xoxxox', .2, 1, .4)

    # ---- 3: the tune
    s.line('sq', 'accordion', 0, A, .64, -.08, swell=.3); s.line('cl', 'clarinet', 0, UNDER_A, .44, .25, tr=-12, vib=9, swell=.4)
    s.line('cl', 'clarinet', 16, B, .6, .06, vib=12, swell=.45, grace=.4); s.line('sq', 'bandoneon', 16, UNDER_B, .4, -.3, tr=-12, swell=.4)
    s.line('cl', 'clarinet', 32, A, .68, .1, tr=-12, vib=10, swell=.3, grace=.4); s.line('cl', 'whistle', 32, A, .36, .3, vib=12, swell=.3); s.line('sq', 'accordion', 32, UNDER_A, .42, -.28, swell=.35)
    s.line('sq', 'accordion', 48, C, .62, -.08, tr=-12, swell=.4); s.line('cl', 'flute', 48, C, .42, .15, vib=9, swell=.4); s.line('cl', 'clarinet', 48, UNDER_C, .42, .28, tr=-12, vib=9, swell=.4)

    # ---- 4: all sail. Horns calling, strings over the top, a snare that skips, bells on the tumble
    s.line('bell', 'glock', 0, A, .3, .4); s.line('bell', 'glock', 32, A, .33, .4); s.line('bell', 'glock', 48, C, .26, .4)
    s.line('high', 'violins', 0, HIGH_A, .48, -.35, vib=7, swell=.35); s.line('high', 'violins', 32, HIGH_A, .54, -.35, vib=7, swell=.35)
    s.line('high', 'violins', 16, B, .5, -.3, tr=12, vib=8, swell=.4); s.line('high', 'violins', 48, C, .64, -.3, vib=9, swell=.45)
    s.line('horn', 'horns', 16, HORN_B, .66, .2, vib=4, swell=.5); s.line('horn', 'horns', 48, HORN_C, .76, .2, vib=4, swell=.5); s.line('horn', 'trombone', 48, HORN_C, .42, -.12, tr=-12, swell=.4)
    for b in range(64):
        sec = b // 16; c = chord_at(b); r, x, y, z = c; root = r if r > 40 else r + 12
        if sec in (0, 2):
            # A call of two in the gap the tune leaves, and held under it otherwise.
            s.n('horn', 'horns', [x, z], b, 0, 5.6, .46, .2, swell=.45); s.n('horn', 'trombone', root, b, 0, 1.8, .5, -.14); s.n('horn', 'trombone', root, b, 3, 1.4, .4, -.14)
            if b % 8 == 7: s.n('horn', 'horns', [p + 12 if p < 60 else p for p in (x, y, z)], b, 4, .7, .6, .2); s.n('horn', 'horns', [p + 12 if p < 60 else p for p in (x, y, z)], b, 5, .7, .66, .2)
        elif sec == 1: s.n('horn', 'trombone', root, b, 0, 1.7, .48, -.14); s.n('horn', 'trombone', root, b, 4, 1.4, .38, -.14)
        s.n('sq4', 'bellows', [p + (12 if p < 57 else 0) for p in (x, y, z)], b, 2, .8, .4, -.42); s.n('sq4', 'bellows', [p + (12 if p < 57 else 0) for p in (x, y, z)], b, 5 if sec != 1 else 4, .8, .36, -.42)
        s.hit('drum', 'drum', b, 0, .62); s.hit('drum', 'drum', b, 3 if sec != 1 else 4, .42); s.pat('drum', 'snare', b, 'x.ox.o' if b % 4 != 3 else 'x.oxxX', .42, 1, .12); s.pat('drum', 'tamb', b, '..x..x', .26, 1, -.4)
        if b % 8 == 0: s.hit('drum', 'crash', b, 0, .36, .3)
        if b % 8 == 7: s.roll('drum', b + 1, 0, 1.4, .32, -.2)
        if b % 16 == 0 or sec == 3 and b % 4 == 0: s.n('horn', 'timpani', r if r > 40 else r + 12, b, 0, 5, .5)
    g = s.get
    one = room(warm(g('a')) + .6 * g('pad') + .8 * g('glint') + .55 * room(g('far'), 1.1, 3.2, 4200), .36, 2.6)
    two = room(comp(g('bass'), -20, 2.5) * 1.05 + .5 * shelf(g('chop'), 4500, -4) + .6 * g('pah') + .8 * g('skin'), .14, 1.3)
    three = room(shelf(reedy(g('sq')), 2400, -4) + 1.1 * shelf(g('cl'), 2600, -3), .3, 2.2)
    four = room(comp(g('horn') + .8 * shelf(g('high'), 5000, -2) + .5 * g('bell') + .34 * shelf(g('sq4'), 4000, -4) + .6 * g('drum'), -16, 2.2), .3, 2.3)
    loop('windfall', s.length, [one, two, three, four], q=(6,) * 4)

# ---- the last lap: the tumble in E and quicker, eighteen bars that land on whatever ends the match
def lap():
    q = Song(20 / 18, 6, 18, long=2.8); up = 2
    q.line('cl', 'clarinet', 0, "B4:1 C#5:1~ D#5:1~ F#5:1 A5:1~ B5:1~ | C#6:1 B5:1~ A5:1~ B5:1 D#6:1~ F#6:1~", .62, .1); q.line('high', 'violins', 0, "B5:3 D#6:3 | F#6:3 A6:3>", .6, -.3, swell=.4); q.line('sq', 'accordion', 0, "B4:2' B4:1' D#5:2' B4:1' | F#5:2' D#5:1' A5:3>", .56, -.1)
    last = '|'.join(A.split('|')[:14]) + "| B5:2 E5:1 G5:2 B5:1~ | A5:1 B5:1~ C#6:1~ E6:1 G6:1~ C#6:1>"
    high = '|'.join(HIGH_A.split('|')[:14]) + '| G6:6 | E6:3 G6:3'
    for who, bus, v, pan, o in (('accordion', 'sq', .64, -.08, 0), ('clarinet', 'cl', .62, .12, -12), ('whistle', 'cl', .4, .3, 0), ('glock', 'bell', .32, .4, 0), ('trumpet', 'brs', .54, .1, -12)): q.line(bus, who, 2, last, v, pan, tr=up + o, vib=8 if who in ('clarinet', 'whistle') else 0, swell=.3)
    q.line('high', 'violins', 2, high, .6, -.35, tr=up, vib=7, swell=.35); q.line('mt', 'muted', 2, '|'.join(UNDER_A.split('|')[:14]) + '| G5:3 E5:3 | E5:3 G5:3>', .5, -.25, tr=up)
    q.line('horn', 'horns', 2, "D4:3 A4:3 | B4:6 | A4:3 D5:3 | C#5:6 | D4:3 A4:3 | B4:6 | C#5:6 | A4:3 E5:3 | D4:3 A4:3 | B4:6 | A4:3 D5:3 | D5:6 | B4:6 | C#5:6 | B4:3 E5:3 | C#5:3 E5:3>", .74, .2, tr=up, swell=.4)
    ch = ['B7'] * 2 + HA[:14] + ['Em', 'A7']
    for b, h in enumerate(ch):
        c = [p + (0 if b < 2 else up) for p in CH[h]]; r, x, y, z = c; nxt = CH[ch[b + 1]][0] + (up if b > 0 else 0) if b < 17 else 40; root = r if r > 42 else r + 12
        q.n('bass', 'bass', r, b, 0, 2.5, .86); q.n('bass', 'bass', step(c, nxt) if b % 2 else fifth(c), b, 3, 1.7, .7); q.n('brs', 'trombone', root, b, 0, 1.6, .56, -.15); q.n('brs', 'trombone', root, b, 3, 1.3, .46, -.15); q.n('brs', 'tuba', r if r > 38 else r + 12, b, 0, 1.4, .56)
        big = sorted(p if p > 58 else p + 12 for p in (x, y, z))
        for k in (2, 5): q.strum('chop', 'mandolin', big, b, k, .7, .56, -.35, .006); q.n('pah', 'pizz', [x, y, z], b, k, .8, .5, .3); q.n('sq4', 'bellows', big, b, k, .8, .44, -.42)
        q.hit('drum', 'drum', b, 0, .72); q.hit('drum', 'drum', b, 3, .5); q.pat('drum', 'snare', b, 'x.xx.x' if b % 4 != 1 else 'x.xxXX', .46 if b < 16 else .56, 1, .12); q.pat('drum', 'tamb', b, '..x..x', .32, 1, -.4); q.pat('drum', 'shaker', b, 'xoxxox', .22, 1, .4)
        if b in (2, 6, 10, 14): q.hit('drum', 'crash', b, 0, .46, .3); q.n('brs', 'timpani', root, b, 0, 5, .58)
        if b in (1, 5, 9, 13, 17): q.roll('drum', b + 1, 0, 1.05, .42, -.2)
    for k in range(12): q.n('brs', 'timpani', 47, 0, k, 1, .3 + .03 * k)
    for k in range(6): q.n('brs', 'timpani', 47, 17, k, 1, .42 + .06 * k)
    g = q.get
    x = room(comp(g('bass'), -20, 2.5) * .8 + .36 * shelf(g('chop'), 4500, -4) + .4 * g('pah') + 1.2 * reedy(g('sq')) + 1.05 * g('cl') + .5 * shelf(g('mt'), 3000, -4) + .78 * g('horn') + .6 * g('brs') + .6 * shelf(g('high'), 5000, -2) + .4 * g('bell') + .25 * g('sq4') + .5 * g('drum'), .24, 1.9)
    return once('windfall-lap', comp(x, -14, 2), 20, -16.3, 5)

# ---- how it ends, in E: home, with one more tumble and a bump; or a sigh, when nobody has won
def home():
    e = Song(1.3, 6, 5, long=2.8)
    e.n('t', 'horns', [56, 59, 64], 0, 0, 5, .8, .2, swell=.2); e.n('t', 'trumpet', [68, 71, 76], 0, 0, 3.4, .54, .05); e.n('t', 'violins', [76, 83, 88], 0, 0, 5.6, .58, -.3, vib=8); e.n('t', 'accordion', [68, 71, 76], 0, 0, 4, .6, -.1)
    e.n('t', 'tuba', 40, 0, 0, 2.6, .66); e.n('t', 'bass', 40, 0, 0, 5, .9); e.n('t', 'timpani', 52, 0, 0, 5, .7); e.n('t', 'harp', [64, 68, 71, 76], 0, 0, 5, .4, .3); e.hit('d', 'crash', 0, 0, .62, .25); e.hit('d', 'drum', 0, 0, .9)
    # down it comes, once more, slower, and somebody catches it
    tag = "r:6 | E6:2 B5:1 D#6:2 G#5:1 | C#6:2 F#5:1 A#5:3 | B5:1' r:2 E6:1' r:2"
    e.line('t', 'accordion', 0, tag, .6, -.12); e.line('t', 'clarinet', 0, tag, .56, .15, tr=-12, vib=8); e.line('t', 'whistle', 0, tag, .4, .3); e.line('t', 'glock', 0, tag, .32, .4)
    for b, c in ((1, (40, 56, 59, 64)), (2, (42, 58, 61, 64))):
        e.n('t', 'bass', c[0], b, 0, 2.4, .72); e.n('t', 'bass', 47 if b == 1 else 42, b, 3, 2, .6)
        for k in (2, 5): e.strum('t', 'mandolin', [p + 12 for p in c[1:]], b, k, .7, .44, -.35, .006); e.n('t', 'pizz', c[1:], b, k, .8, .46, .3); e.hit('d', 'tap', b, k, .36, .1)
        e.n('t', 'horns', c[1:3], b, 0, 5.6, .34, .2, swell=.4)
    for k, v, low, up3 in ((0, .74, 47, [59, 63, 66, 69]), (3, .95, 40, [59, 64, 68, 71])):
        e.n('t', 'pizz', up3, 3, k, .8, v * .8, .25); e.n('t', 'horns', up3[:3], 3, k, .8, v * .75, .2); e.n('t', 'trombone', [low, low + 7], 3, k, .8, v * .56, -.12); e.n('t', 'bass', low, 3, k, 1 if k == 0 else 5, v); e.hit('d', 'drum', 3, k, v * .8); e.hit('d', 'snare', 3, k, v * .4)
    e.hit('d', 'crash', 3, 3, .3, .3); e.n('t', 'harp', [64, 68, 71, 76, 80, 83], 3, 3, 9, .4, .3); e.hit('d', 'bubble', 4, 1, .32, .4, 1.1); e.hit('d', 'bubble', 4, 2.4, .22, -.4, 1.5)
    return once('windfall-home', room(e.get('t') * .55 + e.get('d') * .5, .34, 2.4), 6, -17.2, 4, 1.2)
def sigh():
    e = Song(1.7, 6, 4, long=2.8)
    e.n('t', 'horns', [56, 61, 64], 0, 0, 5, .48, .2, swell=.3); e.n('t', 'accordion', [64, 68, 73], 0, 0, 4.6, .5, -.1, end=-1.6, fade=.5); e.n('t', 'bass', 37, 0, 0, 5, .7); e.n('t', 'strings', [49, 56, 64], 0, 0, 12, .38, -.2, fade=.8); e.hit('t', 'swirl', 0, 0, .4)
    # the tumble, and nobody there to catch it
    e.line('t', 'clarinet', 0, "r:3 E6:2 B5:1 | D#6:2 A5:1 C#6:2 F#5:1 | G#5:2 D#5:1~ E5:3v", .54, .1, tr=-12, vib=12, swell=.2)
    e.n('t', 'bass', 42, 1, 0, 3, .56); e.n('t', 'bass', 47, 1, 3, 3, .5); e.n('t', 'pizz', [56, 59], 2, 3, .8, .55, .2); e.n('t', 'pizz', [57, 63], 2, 0, .8, .45, .2); e.n('t', 'bass', 40, 2, 3, 6, .7); e.n('t', 'harp', [64, 68, 71], 2, 3, 6, .3, .3); e.hit('t', 'bubble', 2, 5.4, .4, .3); e.hit('t', 'bubble', 3, 1, .26, -.3, 1.3)
    return once('windfall-sigh', room(e.get('t'), .4, 2.6), 6, -19, 4, 1.2)
# ---- lining up: a chord a second, a step up for each, and a run to the first beat
def ready():
    e = Song(1, 6, 4, long=2.8)
    for b, (r, c) in enumerate(((38, (57, 62, 66)), (40, (55, 59, 64)), (45, (57, 61, 67)))):
        e.n('t', 'harp', [p + 12 for p in c], b, 0, 4, .5, .25); e.n('t', 'accordion', [p + 12 if p < 62 else p for p in c], b, 0, 2.4 if b < 2 else 5.4, .56, -.12, swell=0 if b < 2 else .4); e.n('t', 'pizz', c, b, 0, 1, .6, .25); e.n('t', 'bass', r, b, 0, 2.6, .8); e.strum('t', 'mandolin', [p + 12 for p in c], b, 2, .8, .46, -.35, .006); e.strum('t', 'mandolin', [p + 12 for p in c], b, 3, 1, .5, -.35, .006)
        e.n('t', 'horns', c[:2], b, 0, 2 if b < 2 else 5.2, .42 + .1 * b, .2, swell=0 if b < 2 else .5); e.hit('t', 'kick', b, 0, .6); e.hit('t', 'tap', b, 2, .3, .1); e.hit('t', 'tap', b, 3, .36, .1)
    e.line('t', 'clarinet', 2, "E5:1 G5:1~ A5:1~ B5:1 C#6:1~ E6:1~", .56, .1, tr=0); e.pat('t', 'tap', 2, 'ooxxxX', .42, 1, .1); e.roll('t', 3, 0, .95, .34)
    x = e.get('t'); x[int((PRE + 3.0) * SR):] *= np.exp(-np.arange(len(x) - int((PRE + 3.0) * SR)) / SR / .05)[:, None]
    return once('windfall-ready', room(x, .25, 1.6), 3.4, -18.5, 4, .3)
if __name__ == '__main__': main(layers=layers, lap=lap, home=home, sigh=sigh, ready=ready)
