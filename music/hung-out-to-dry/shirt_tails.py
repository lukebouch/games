"""Shirt Tails: a back-yard swing band in a hurry, washboard and all. F major, four to a bar, 48 bars a minute, 64 bars.
Somebody calls over the fence, a third down and tied across the beat, and calls again a semitone lower, and somebody answers. Four
sixteens: the call; up over the roofs, in B flat, with the brass; the call in thirds; and on tiptoe in D minor, when there is
somebody behind you. The last lap is the call in G, quicker."""
from band import *

BAR = 1.25
s = Song(BAR, 4, 64, swing=.62)
CH = dict(F=(41, 57, 60, 62), FA=(45, 57, 60, 65), Ab=(44, 56, 59, 62), Gm=(43, 55, 58, 62), D7=(38, 54, 57, 60), G7=(43, 55, 59, 65), C7=(48, 55, 58, 64), F7=(45, 57, 60, 63), Bb=(46, 58, 62, 65), Bm=(46, 55, 58, 61), FC=(48, 57, 60, 65),
          Dm=(38, 57, 62, 65), A7=(37, 55, 57, 64), DmC=(36, 57, 62, 65), GB=(47, 55, 59, 62), GmB=(46, 55, 58, 62))
SPLIT = {'Gm/C': 'C7', 'G/C': 'C7', 'F/C': 'C7', 'F/D': 'D7', 'F/A': 'A7'}
CH.update({h: CH[{'G/C': 'G7'}.get(h, h.split('/')[0])] for h in SPLIT})
HA = 'F FA Ab Gm/C F D7 G7 C7 F F7 Bb Bm FC D7 G/C F/C'.split()
HB = 'Bb Bb FA F Gm C7 F F7 Bb Bm FC D7 G7 G7 C7 C7'.split()
HA2 = HA[:-1] + ['F/A']
HC = 'Dm Dm A7 A7 DmC DmC GB GB GmB GmB FA Dm Ab Gm C7 C7'.split()
H = HA + HB + HA2 + HC
A = ("C6:1.5>^ A5:2.5 | r:.5 F5:.5 G5:.5 A5:.5~ C6:1 A5:1 | B5:1.5>^ G#5:2.5 | r:.5 G5:.5 A5:.5 A#5:.5~ D6:1 C6:1 | A5:1.5>^ F5:2.5 | r:.5 D5:.5 F#5:.5 A5:.5~ C6:1 A5:1 | B5:1 A5:.5~ G5:1 F5:.5~ D5:1 | E5:1 G5:.5 C5:1.5 r:1 |"
     "C6:1.5>^ A5:2.5 | r:.5 F5:.5 G5:.5 A5:.5~ C6:1 D#6:1 | D6:1.5>^ A#5:2.5 | r:.5 F5:.5 G5:.5 A#5:.5~ C#6:1 A#5:1 | C6:1 A5:.5~ F5:1 G5:.5~ A5:1 | F#5:.5 A5:.5~ C6:.5 D6:1.5 C6:1~ | B5:1 G5:1 A#5:1 E5:1 | F5:2 r:2")
B = ("D6:3^ C6:1~ | A#5:2 F5:2 | A5:3 r:1 | r:1 F5:1 G5:1 A5:1 | A#5:3^ C6:1~ | D6:2 A#5:2 | C6:3 r:1 | r:1 F5:1 A5:1 D#6:1 |"
     "D6:3^ F6:1~ | C#6:3 A#5:1~ | C6:2 A5:2 | F#5:3 A5:1 | B5:3^ D6:1~ | F6:3 D6:1~ | C6:3 r:1 | r:2 C5:.5 D5:.5~ E5:.5 G5:.5")
C = ("A4:1' D5:1' F5:1' D5:1' | E5:.5 F5:.5~ E5:.5 D5:.5~ A4:2 | A4:1' C#5:1' E5:1' C#5:1' | G5:.5 F5:.5~ E5:.5 D#5:.5~ E5:2 | A4:1' C5:1' F5:1' C5:1' | A5:.5 G5:.5~ F5:.5 E5:.5~ D5:2 | B4:1' D5:1' G5:1' D5:1' | B5:.5 A5:.5~ G5:.5 F5:.5~ D5:2 |"
     "A#4:1' D5:1' G5:1' A#5:1' | A5:.5 A#5:.5~ A5:.5 G5:.5~ D5:2 | A4:1' C5:1' F5:1' A5:1' | G#5:.5 A5:.5~ G5:.5 F5:.5~ D5:2 | B4:1' D5:1' F5:1' G#5:1' | A#5:1.5 G5:.5~ D5:2 | C5:.5 E5:.5 G5:.5 A#5:.5 C6:1' E6:1' | C6:1>' r:3")
# a third or so under the call, and a line that wanders down through the harmony
SECOND = ("A5:1.5> F5:2.5 | r:.5 C5:.5 E5:.5 F5:.5~ A5:1 F5:1 | G#5:1.5> F5:2.5 | r:.5 D5:.5 F5:.5 G5:.5~ A#5:1 G5:1 | F5:1.5> C5:2.5 | r:.5 A4:.5 D5:.5 F#5:.5~ A5:1 F#5:1 | G5:1 F5:.5~ D5:1 D5:.5~ B4:1 | C5:1 E5:.5 A#4:1.5 r:1 |"
          "A5:1.5> F5:2.5 | r:.5 C5:.5 D#5:.5 F5:.5~ A5:1 C6:1 | A#5:1.5> F5:2.5 | r:.5 C#5:.5 F5:.5 G5:.5~ A#5:1 G5:1 | A5:1 F5:.5~ C5:1 C5:.5~ F5:1 | D5:.5 F#5:.5~ A5:.5 A5:1.5 F#5:1~ | G5:1 F5:1 G5:1 A#4:1 | A4:2 r:2")
GUIDE = 'D5:4 | C5:4 | D5:4 | A#4:2 A#4:2 | C5:4 | C5:4 | B4:4 | A#4:4 | D5:4 | D#5:4 | D5:4 | C#5:4 | C5:4 | C5:4 | B4:2 A#4:2 | A4:2 r:2'
HORN_B = 'F4:2 A#4:2 | D5:4 | C5:4 | A4:4 | D5:2 A#4:2 | E5:4 | F5:4 | D#5:4 | D5:2 F5:2 | G5:4 | F5:4 | D#5:2 D5:2 | F5:4 | B4:2 D5:2 | E5:4 | A#4:1> r:3'

def chord_at(b, beat): h = H[b % 64]; return CH[SPLIT[h]] if h in SPLIT and beat >= 2 else CH[h]
def walk(b, k):
    """The bass: the chord's own note on one, another of its notes on three, or straight on to the next."""
    c = chord_at(b, k); nxt = chord_at(b + 1, 0)[0] if k >= 2 else chord_at(b, 2)[0]
    if k == 0 or k == 2 and H[b % 64] in SPLIT: return c[0]
    return min((p for p in range(33, 50) if p % 12 in {q % 12 for q in c} and p != c[0] and p != nxt), key=lambda p: (abs(p - nxt), abs(p - c[0])))
STOP = {31, 63}   # bars where everybody stops for the washboard

TUNE = [(A, 'clarinet'), (B, 'accordion'), (A, 'clarinet'), (C, 'bassoon')]
OCT = [-12, -12, -12, -12]
def layers():
    # ---- 1: before anybody is up. A ukulele, a bass on tiptoe, somebody whistling over the fence
    for b in range(64):
        sec = b // 16
        if b in STOP: s.strum('a', 'uke', [c + 12 for c in chord_at(b, 0)[1:]], b, 0, .6, .55, -.2)
        else:
            for k, v in ((0, .44), (1, .5), (1.5, .3), (2, .4), (3, .5), (3.5, .28)):
                c = [p if p > 58 else p + 12 for p in chord_at(b, k)[1:]]
                if sec == 1: s.n('a', 'uke', sorted(c)[[0, 1, 2, 1, 2, 1][[0, 1, 1.5, 2, 3, 3.5].index(k)]], b, k, .95, v + .12, -.2)
                elif k in (1, 3): s.strum('a', 'uke', sorted(c), b, k, .42, v, -.2)
                else: s.n('a', 'uke', sorted(c)[int(k * 2) % 3], b, k, .45, v, -.2)
            s.n('low', 'bass', walk(b, 0), b, 0, 1.5, .5); s.n('low', 'bass', walk(b, 2), b, 2, 1.3, .42)
        c = chord_at(b, 0); s.n('pad', 'strings', [c[1], c[3]], b, 0, 4 if H[b] not in SPLIT else 2, .28, .15, att=.3, swell=.4)
        if H[b] in SPLIT: c = chord_at(b, 2); s.n('pad', 'strings', [c[1], c[3]], b, 2, 2, .28, .15, att=.2)
        if b % 8 == 7: s.hit('far', 'bubble', b, 3, .3, .5); s.hit('far', 'bubble', b, 3.5, .22, .6, 1.3)
    s.line('far', 'whistle', 0, A, .42, .28, vib=14, swell=.3, grace=.4); s.line('far', 'whistle', 32, A, .42, .28, vib=14, swell=.3, grace=.4)
    s.line('a', 'celesta', 16, B, .3, .3); s.line('a', 'vibes', 48, C.replace("'", ''), .34, .25)

    # ---- 2: the yard. Washboard, brushes, a guitar chopping, the bass striding
    for b in range(64):
        sec = b // 16
        if b in STOP:
            s.strum('chop', 'steel', chord_at(b, 0)[1:], b, 0, .4, .6, -.3); s.n('bass', 'bass', chord_at(b, 0)[0], b, 0, .8, .85)
            for k, n, v in ((1, 'scrub', .5), (1.5, 'scrape', .4), (2, 'scruub', .62), (3, 'scrape', .5), (3.5, 'scrape', .42)): s.hit('board', n, b, k, v, .32)
            continue
        s.n('bass', 'bass', walk(b, 0), b, 0, 1.6, .8, hum=.004); s.n('bass', 'bass', walk(b, 2), b, 2, 1.5, .7, hum=.004)
        if b % 8 == 7: s.n('bass', 'bass', walk(b, 3), b, 3, .8, .55)
        for k in (0, 1, 2, 3):
            c = chord_at(b, k)[1:]; off = k % 2
            if sec != 3 or off: s.strum('chop', 'steel', c, b, k, .3 if off else .62, .5 if off else .36, -.32, .008)
        if sec == 3: s.n('chop', 'pizz', [chord_at(b, 0)[1], chord_at(b, 0)[2]], b, 0, .5, .46, -.1); s.n('chop', 'pizz', chord_at(b, 2)[2:], b, 2, .5, .4, -.1)
        s.pat('brush', 'swirl', b, 'o.o.', .42, 1, -.12); s.pat('brush', 'tap', b, '.x.x', .5, 1, .05); s.pat('brush', 'tap', b, 'o..o', .24, 1, .05)
        s.hit('brush', 'kick', b, 0, .5); s.hit('brush', 'kick', b, 2, .42)
        if sec != 3 or b % 4 == 3:
            for k, n, v in ((0, 'scrape', .3), (1, 'scrub', .42), (1.5, 'scrape', .24), (2, 'scrape', .3), (3, 'scrub', .46), (3.5, 'scrape', .28)): s.hit('board', n, b, k, v, .32)
        else: s.hit('board', 'blockl', b, 1, .26, .3); s.hit('board', 'blocks', b, 3, .3, .3)

    # ---- 3: the tune
    s.line('cl', 'clarinet', 0, A, .68, .05, tr=-12, vib=11, swell=.3, grace=.5)
    s.line('sq', 'bandoneon', 0, GUIDE, .36, -.3, tr=-12, swell=.4)
    s.line('sq', 'accordion', 16, B, .6, -.08, tr=-12, swell=.4); s.line('sq', 'accordion', 16, B, .46, .1, swell=.4)
    s.line('cl', 'clarinet', 16, 'D5:4 | F5:2 D5:2 | F5:4 | C5:4 | D5:4 | A#5:2 G5:2 | A5:4 | F5:4 | F5:4 | G5:4 | F5:4 | D5:4 | D5:4 | B4:4 | E5:4 | E5:1\' r:3', .4, .25, tr=-12, vib=9, swell=.4)
    s.line('cl', 'clarinet', 32, A, .68, .12, tr=-12, vib=11, swell=.3, grace=.5); s.line('mt', 'muted', 32, SECOND, .5, -.2, tr=-12, vib=6, swell=.3)
    s.line('fg', 'bassoon', 48, C, .66, -.05, tr=-12); s.line('fg', 'pizz', 48, C, .5, .2, tr=-12)

    # ---- 4: the whole street. Brass, strings, a snare, bells
    s.line('bell', 'glock', 0, A, .3, .4); s.line('bell', 'glock', 32, A, .32, .4); s.line('bell', 'glock', 16, B, .28, .4)
    s.line('high', 'violins', 16, B, .62, -.3, vib=8, swell=.45); s.line('horn', 'horns', 16, HORN_B, .74, .2, vib=4, swell=.5); s.line('horn', 'trombone', 16, HORN_B, .42, -.12, tr=-12, swell=.4)
    s.line('high', 'violins', 0, GUIDE, .44, -.35, tr=12, vib=7, swell=.35); s.line('high', 'violins', 32, GUIDE, .52, -.35, tr=12, vib=7, swell=.35)
    s.line('high', 'violins', 48, 'A5:4 | A5:2 F5:2 | A5:4 | G5:4 | A5:4 | D5:4 | G5:4 | B5:4 | D6:4 | A#5:4 | C6:4 | A5:4 | B5:4 | D6:4 | E6:4 | E6:1\' r:3', .5, -.35, vib=7, swell=.4)
    for b in range(64):
        sec = b // 16
        if b in STOP: s.n('horn', 'brass', [55, 58, 64], b, 0, .4, .7, .1); s.hit('drum', 'drum', b, 0, .8); s.hit('drum', 'crash', b, 0, .3, .3); continue
        if sec in (0, 2):
            # short, in the gaps
            if b % 2: s.n('horn', 'brass', [p + (12 if p < 57 else 0) for p in chord_at(b, 0)[1:]], b, 0, .4, .5, .12)
            else: s.n('horn', 'brass', [p + (12 if p < 57 else 0) for p in chord_at(b, 2)[1:]], b, 2.5, .4, .5, .12); s.n('horn', 'brass', [p + (12 if p < 57 else 0) for p in chord_at(b, 3)[1:]], b, 3.5, .35, .42, .12)
            s.n('horn', 'trombone', chord_at(b, 0)[0] + (12 if chord_at(b, 0)[0] < 42 else 0), b, 0, 1.4, .46, -.15); s.n('horn', 'trombone', walk(b, 2) + (12 if walk(b, 2) < 42 else 0), b, 2, 1.2, .4, -.15)
        elif sec == 3:
            s.n('horn', 'horns', [chord_at(b, 0)[1], chord_at(b, 0)[3]], b, 0, 3.7, .4 + .02 * (b - 48), .2, swell=.5); s.n('horn', 'trombone', chord_at(b, 0)[0] + (12 if chord_at(b, 0)[0] < 40 else 0), b, 0, .7, .5, -.15); s.n('horn', 'trombone', chord_at(b, 2)[0] + (12 if chord_at(b, 2)[0] < 40 else 0), b, 2, .7, .44, -.15)
        s.hit('drum', 'drum', b, 0, .6); s.hit('drum', 'kick', b, 2, .55)
        s.pat('drum', 'snare', b, '..x...xo' if b % 8 != 7 else '..x.xxXX', .46, pan=.1); s.pat('drum', 'tamb', b, '.x.x', .28, 1, -.4); s.pat('drum', 'ride', b, 'x.xox.xo', .17, pan=.4)
        if b % 8 == 0: s.hit('drum', 'crash', b, 0, .34, .3)
        if b % 8 == 7 and b + 1 not in STOP: s.roll('drum', b + 1, 0, 1.3, .3, -.2)
    g = s.get
    one = room(warm(g('a')) + .7 * g('low') + .55 * g('pad') + .6 * room(g('far'), 1., 2.8, 4200), .26, 2.)
    two = room(comp(g('bass'), -20, 2.5) * .95 + .62 * shelf(g('chop'), 5000, -3) + .7 * g('brush') + .5 * g('board'), .12, 1.1)
    three = room(1.1 * g('cl') + .72 * shelf(g('mt'), 3000, -4) + reedy(g('sq')) + g('fg'), .26, 1.8)
    four = room(comp(shelf(g('horn'), 3500, -3) + .85 * shelf(g('high'), 5000, -2) + .5 * g('bell') + .62 * g('drum'), -16, 2.2), .24, 1.9)
    loop('shirt-tails', s.length, [one, two, three, four])

# ---- the last lap: the call in G and quicker, eighteen bars that land on whatever ends the match
def lap():
    q = Song(20 / 18, 4, 18, swing=.6); up = 2
    q.line('cl', 'clarinet', 0, "D5:.5 F#5:.5~ A5:.5 C6:.5~ B5:.5 A5:.5~ G5:.5 F#5:.5~ | A5:.5 C6:.5~ D6:.5 F#6:.5~ A6:1>' r:1", .62, .1); q.line('high', 'violins', 0, "D5:4 | F#5:2 A5:1' r:1", .6, -.3, swell=.5)
    last = '|'.join(A.split('|')[:12]) + "| C6:1 A5:.5~ F5:1 G5:.5~ A5:1 | F#5:.5 A5:.5~ C6:.5 D6:1.5 F#6:1~ | F6:1 D6:1 B5:1 G5:1 | A#5:.5 C6:.5~ D6:.5 E6:.5~ G6:1 E6:1>"
    under = '|'.join(SECOND.split('|')[:12]) + "| A5:1 F5:.5~ C5:1 C5:.5~ F5:1 | D5:.5 F#5:.5~ A5:.5 A5:1.5 A5:1~ | B5:1 B5:1 G5:1 D5:1 | E5:.5 G5:.5~ A#5:.5 C6:.5~ E6:1 A#5:1>"
    for who, bus, v, pan, o in (('clarinet', 'cl', .66, .08, -12), ('accordion', 'sq', .52, -.1, 0), ('whistle', 'cl', .4, .3, 0), ('trumpet', 'brs', .58, .05, -12), ('glock', 'bell', .32, .4, 0)): q.line(bus, who, 2, last, v, pan, tr=up + o, vib=9 if who in ('clarinet', 'whistle') else 0, swell=.3, grace=.4 if who == 'clarinet' else 0)
    q.line('mt', 'muted', 2, under, .5, -.25, tr=up - 12); q.line('high', 'violins', 2, '|'.join(GUIDE.split('|')[:14]) + '| B4:2 D5:2 | E5:4', .56, -.35, tr=up + 12, vib=7, swell=.35)
    ch = ['D7', 'D7'] + HA[:14] + ['G7', 'C7']
    def at(b, k): h = ch[b]; c = CH[SPLIT[h]] if h in SPLIT and k >= 2 else CH[h]; return [p + (0 if b < 2 else up) for p in c]
    for b in range(18):
        c0, c2 = at(b, 0), at(b, 2); r = c0[0]; r2 = c2[0] if c2[0] != r else min((p for p in range(33, 50) if p % 12 in {x % 12 for x in c2} and p != r), key=lambda p: abs(p - (at(b + 1, 0)[0] if b < 17 else 43)))
        q.n('bass', 'bass', r, b, 0, 1.6, .85); q.n('bass', 'bass', r2, b, 2, 1.5, .76)
        for k in range(4): q.strum('chop', 'steel', at(b, k)[1:], b, k, .3 if k % 2 else .6, .54 if k % 2 else .4, -.32, .008)
        big = lambda c: [p + (12 if p < 58 else 0) for p in c[1:]]
        if b > 1:
            if b % 2: q.n('brs', 'brass', big(c0), b, 0, .4, .58, .12)
            else: q.n('brs', 'brass', big(c2), b, 2.5, .4, .58, .12); q.n('brs', 'brass', big(c2), b, 3.5, .35, .5, .12)
        q.n('brs', 'trombone', r + (12 if r < 42 else 0), b, 0, 1.3, .52, -.15); q.n('brs', 'trombone', r2 + (12 if r2 < 42 else 0), b, 2, 1.2, .46, -.15); q.n('horn', 'horns', [c0[1], c0[3]], b, 0, 1.9 if ch[b] in SPLIT else 3.7, .5, .2, swell=.4)
        if ch[b] in SPLIT: q.n('horn', 'horns', [c2[1], c2[3]], b, 2, 1.8, .5, .2)
        for k, n, v in ((0, 'scrape', .34), (1, 'scrub', .46), (1.5, 'scrape', .28), (2, 'scrape', .34), (3, 'scrub', .5), (3.5, 'scrape', .32)): q.hit('board', n, b, k, v, .32)
        q.hit('drum', 'drum', b, 0, .7); q.hit('drum', 'kick', b, 2, .62); q.pat('drum', 'snare', b, '..X...Xo' if b not in (1, 9, 17) else 'x.xxxxXX', .52 if b < 16 else .6, pan=.1); q.pat('drum', 'tamb', b, '.x.x', .34, 1, -.4); q.pat('drum', 'ride', b, 'x.xox.xo', .2, pan=.4); q.pat('drum', 'tap', b, '.x.x', .45, 1)
        if b in (2, 6, 10, 14): q.hit('drum', 'crash', b, 0, .46, .3); q.n('brs', 'timpani', r if r > 40 else r + 12, b, 0, 1.5, .55)
        if b in (1, 5, 9, 13, 17): q.roll('drum', b + 1, 0, 1.05, .4, -.2)
    g = q.get
    x = room(comp(g('bass'), -20, 2.5) * .78 + .5 * shelf(g('chop'), 5000, -3) + 1.15 * g('cl') + .62 * reedy(g('sq')) + .55 * shelf(g('mt'), 3000, -4) + .62 * shelf(g('brs'), 3500, -3) + .62 * g('horn') + .6 * shelf(g('high'), 5000, -2) + .4 * g('bell') + .55 * g('drum') + .4 * g('board'), .2, 1.6)
    return once('shirt-tails-lap', comp(x, -14, 2), 20, -16.3, 5)

# ---- how it ends, in G
def home():
    e = Song(1.3, 4, 5, swing=.6)
    e.n('t', 'brass', [67, 71, 74], 0, 0, 1.4, .72, .1); e.n('t', 'trumpet', 79, 0, 0, 1.6, .6, .05); e.n('t', 'horns', [55, 59, 62], 0, 0, 2.2, .7, .2); e.n('t', 'violins', [79, 83, 86], 0, 0, 2.4, .6, -.3, vib=8); e.n('t', 'accordion', [71, 74, 79], 0, 0, 1.6, .5, -.1)
    e.n('t', 'bass', 31, 0, 0, 2, .9); e.n('t', 'trombone', [43, 50], 0, 0, 1.3, .6, -.15); e.n('t', 'timpani', 43, 0, 0, 2, .7); e.hit('d', 'crash', 0, 0, .6, .25); e.hit('d', 'drum', 0, 0, .9)
    # the call, the answer, and shave and a haircut's shorter cousin
    e.line('t', 'clarinet', 0, "r:2.5 D6:1.5^> | B5:2 r:.5 D5:.5 E5:.5 F#5:.5~ | G5:1' r:3", .62, .1, vib=10)
    e.line('t', 'muted', 0, "r:2.5 B5:1.5> | G5:2 r:.5 B4:.5 C5:.5 D5:.5~ | D5:1' r:3", .5, -.2); e.line('t', 'whistle', 0, "r:2.5 D6:1.5^> | B5:2 r:2 | r:4", .4, .3, vib=12)
    for k, c in ((2, (43, 59, 62, 64)), (3, (43, 59, 62, 64)), (4, (42, 57, 60, 62)), (5, (42, 57, 60, 62)), (6, (38, 57, 60, 66)), (7, (38, 57, 60, 66))): e.strum('t', 'steel', c[1:], 0, k, .3, .46, -.3, .008); e.n('t', 'bass', c[0], 0, k, .8, .65) if k % 2 == 0 else e.hit('d', 'scrub', 0, k, .45, .32); e.hit('d', 'tap', 0, k, .36, .05)
    for k, v, low in ((8, .72, 43), (10, .95, 31)):
        e.n('t', 'brass', [67, 71, 74], 0, k, .35, v * .8, .1); e.n('t', 'pizz', [55, 59, 62, 67], 0, k, .5, v * .8, .25); e.n('t', 'bass', low, 0, k, .6 if k == 8 else 2, v); e.n('t', 'trombone', [43, 50], 0, k, .35, v * .6, -.15); e.strum('t', 'uke', [67, 71, 74, 79], 0, k, .6 if k == 8 else 3, v * .7, -.3); e.hit('d', 'drum', 0, k, v * .8); e.hit('d', 'snare', 0, k, v * .4)
    e.hit('d', 'scruub', 0, 9, .55, .32); e.hit('d', 'crash', 0, 10, .32, .3); e.n('t', 'glock', [79, 86], 0, 10, 3, .42, .4); e.hit('d', 'bubble', 0, 12, .32, .4, 1.1); e.hit('d', 'bubble', 0, 12.6, .24, -.4, 1.4)
    return once('shirt-tails-home', room(e.get('t') * .55 + e.get('d') * .48, .3, 2.1), 6, -17.2, 4, 1.2)
def sigh():
    e = Song(1.6, 4, 4, swing=.6)
    e.n('t', 'horns', [55, 59, 64], 0, 0, 3, .46, .2, swell=.3); e.n('t', 'muted', [62, 67], 0, 0, 1.6, .44, -.2, end=-2, fade=.3); e.n('t', 'bass', 43, 0, 0, 2, .7); e.strum('t', 'uke', [59, 62, 64, 67], 0, 0, 3, .5, -.3, .03); e.hit('t', 'swirl', 0, 0, .4); e.n('t', 'strings', [50, 59, 67], 0, 0, 8, .36, -.2, fade=.8)
    # the call, going flat, and nobody answers
    e.line('t', 'clarinet', 0, "r:1 D6:1.5^> B5:1.5 | r:.5 C#6:1.5> A#5:2v | B4:.5 C5:.5~ C#5:.5~ D5:.5~ G4:2", .56, .1, vib=12, swell=.2)
    e.n('t', 'bass', 38, 0, 8, 1.6, .6); e.n('t', 'pizz', [55, 59], 0, 10, .5, .55, .2); e.n('t', 'bass', 31, 0, 10, 2, .7); e.n('t', 'pizz', [58, 64], 0, 6, .5, .45, .2); e.hit('t', 'scrape', 0, 11, .4, .32); e.hit('t', 'bubble', 0, 12, .4, .3)
    return once('shirt-tails-sigh', room(e.get('t'), .36, 2.4), 6, -19, 4, 1.2)
# ---- lining up: a chord a second, a step up for each, and a run to the first beat
def ready():
    e = Song(1, 2, 4)
    for b, (r, c) in enumerate(((41, (57, 60, 62, 65)), (43, (55, 58, 62, 65)), (48, (55, 58, 62, 64)))):
        e.strum('t', 'steel', c, b, 0, .5, .56, -.3); e.strum('t', 'uke', [p + 12 for p in c[1:]], b, 1, .4, .45, -.2); e.n('t', 'bass', r if r < 48 else 36, b, 0, .9, .8); e.n('t', 'muted', [c[1] + 12, c[3] + 12], b, 0, .5 if b < 2 else 1.7, .42 + .05 * b, .1, swell=0 if b < 2 else .5)
        e.hit('t', 'kick', b, 0, .6); e.hit('t', 'scrub', b, 1, .5, .3); e.n('t', 'brass', [c[1], c[3]], b, 0, .4 if b < 2 else 1.7, .36 + .1 * b, .15, swell=0 if b < 2 else .5)
    e.line('t', 'clarinet', 2, 'C5:.25 E5:.25~ G5:.25~ A#5:.25~ A5:.25~ G#5:.25~ A5:.25~ B5:.25~', .58, .1); e.pat('t', 'scrape', 2, 'o.oooxxX', .42, .25, .3); e.roll('t', 3, 0, .95, .32)
    x = e.get('t'); x[int((PRE + 3.0) * SR):] *= np.exp(-np.arange(len(x) - int((PRE + 3.0) * SR)) / SR / .05)[:, None]
    return once('shirt-tails-ready', room(x, .22, 1.5), 3.4, -18.5, 4, .3)
if __name__ == '__main__': main(layers=layers, lap=lap, home=home, sigh=sigh, ready=ready)
