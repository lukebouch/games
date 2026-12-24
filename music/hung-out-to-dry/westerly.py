"""Westerly: a waltz for somebody who has the whole evening. G major, three to a bar, 48 bars a minute, 64 bars.
The tune hops over a line and sails: a dip of a semitone, a leap of a sixth, and a long way down. Four sixteens: the tune; the
wide water, in C; the tune with company; and weather in E minor, where the squeezebox runs. The last lap is the tune in A, quicker."""
from band import *

BAR = 1.25
s = Song(BAR, 3, 64)
# bass, then what the hands hold
CH = dict(G=(43, 55, 59, 62), GB=(47, 55, 59, 62), Gs=(44, 56, 59, 62), Am=(45, 57, 60, 64), DF=(42, 57, 60, 62), D=(38, 57, 60, 66), G7F=(41, 55, 59, 65), CE=(40, 55, 60, 64), CmE=(39, 57, 60, 63), GD=(38, 55, 59, 62),
          E7=(40, 56, 59, 62), C=(48, 55, 60, 64), Bm=(47, 54, 59, 62), Cd=(37, 58, 61, 64), Em=(40, 55, 59, 64), B7=(47, 57, 59, 63), BD=(39, 57, 59, 63), F7=(42, 58, 61, 64), AC=(37, 57, 61, 64), G7=(43, 55, 59, 65), A7=(45, 55, 61, 64))
CH['Am/D'] = CH['Am']; CH['G/7'] = CH['G']; CH['G/B'] = CH['G']
HA = 'G G Gs Am DF D G GB  G G7F CE CmE GD E7 Am/D G/7'.split()
HB = 'C C GB G Bm E7 Am D  C Cd GD E7 Am AC D D'.split()
HA2 = HA[:-1] + ['G/B']
HC = 'Em BD B7 Em Am Em F7 B7  Em B7 E7 Am C AC D D'.split()
H = HA + HB + HA2 + HC
A = ('D5:.5 C#5:.5~ D5:1 B5:1^ | A5:2 G5:1~ | E5:.5 D#5:.5~ E5:1 D6:1^ | C6:2 A5:1~ | F#5:.5 F5:.5~ F#5:1 C6:1^ | B5:1.5 A5:.5~ F#5:1 | G5:.5 A5:.5~ B5:1 D6:1 | B5:2 r:1 |'
     'D5:.5 C#5:.5~ D5:1 B5:1^ | A5:1.5 G5:.5~ F5:1~ | E5:.5 D#5:.5~ E5:1 E6:1>^ | D#6:2 C6:1~ | D6:1.5 B5:.5~ G5:1 | G#5:.5 A5:.5~ B5:1 D6:1 | C6:1 A5:1 F#5:1 | G5:2 r:1')
B = ('G5:3 | E6:2^ D6:1~ | B5:3 | r:1 D5:1 G5:1 | F#5:3 | D6:2^ B5:1~ | C6:3 | r:1 A5:1 C6:1 | E6:3 | G6:2^ E6:1~ | D6:3 | r:1 B5:1 D6:1 | C6:1.5 B5:.5~ C6:1 | E6:2 C#6:1~ | D6:3 | D6:1 A5:1 F#5:1')
C = ("E5:.5 D#5:.5~ E5:.5 G5:.5 B5:.5 E6:.5 | D#6:1 C6:.5 B5:.5~ A5:.5 F#5:.5 | F#5:.5 F5:.5~ F#5:.5 A5:.5 B5:.5 D#6:.5 | E6:1.5> B5:.5~ G5:1 |"
     "A5:.5 G#5:.5~ A5:.5 C6:.5 E6:.5 C6:.5 | B5:.5 A#5:.5~ B5:.5 E6:.5 B5:.5 G5:.5 | F#5:.5 F5:.5~ F#5:.5 A#5:.5 C#6:.5 E6:.5 | D#6:2> B5:1~ |"
     "E5:.5 D#5:.5~ E5:.5 G5:.5 B5:.5 E6:.5 | D#6:1 C6:.5 B5:.5~ A5:.5 F#5:.5 | G#5:.5 A5:.5~ B5:.5 D6:.5 E6:.5 D6:.5 | C6:1.5> B5:.5~ A5:1 |"
     "G5:.5 F#5:.5~ G5:.5 C6:.5 E6:.5 C6:.5 | G5:.5 F#5:.5~ G5:.5 C#6:.5 E6:.5 C#6:.5 | A5:.5 G#5:.5~ A5:.5 D6:.5 F#6:.5 D6:.5 | C6:1' A5:1' F#5:1'")
# what answers it, and goes the other way
UNDER_A = 'B4:3 | D5:2 B4:1~ | B4:3 | E5:2 C5:1~ | A4:3 | D5:1.5 C5:.5~ A4:1 | B4:3 | r:.5 D5:.5 G5:.5 F#5:.5 E5:.5 D5:.5 | B4:3 | D5:1.5 B4:.5~ B4:1 | C5:3 | C5:2 A4:1~ | B4:3 | B4:3 | A4:2 C5:1 | B4:2 r:1'
UNDER_B = 'E4:3 | G4:3 | G4:3 | D4:3 | D4:3 | G#4:3 | A4:3 | F#4:3 | G4:3 | A#4:3 | B4:3 | G#4:3 | A4:3 | G4:3 | F#4:3 | A4:1 F#4:1 C5:1'
HIGH_A = 'G6:3 | D6:3 | E6:3 | E6:3 | D6:3 | F#6:3 | G6:3 | D6:1 E6:1 F#6:1 | G6:3 | F6:3 | G6:3 | G6:3 | G6:3 | E6:3 | E6:2 F#6:1 | G6:2 r:1'
HORN_B = 'C4:1 E4:1 G4:1 | C5:3 | D5:3 | B4:3 | F#4:1 B4:1 D5:1 | E5:3 | E5:3 | D5:2 C5:1 | C5:1 E5:1 G5:1 | E5:3 | G5:3 | E5:2 D5:1 | E5:3 | G5:3 | F#5:3 | D5:1 C5:1 A4:1'

def hands(b): return CH[H[b % 64]]
def step(c, to):
    """A note of the chord, for the bass to walk on to the next one from."""
    return min((p for p in range(33, 51) if p % 12 in {q % 12 for q in c} and p != c[0] and p != to), key=lambda p: (abs(p - to), abs(p - c[0])))
def chord_at(b, beat): return CH['D'] if H[b % 64] == 'Am/D' and beat >= 2 else CH['G7'] if H[b % 64] == 'G/7' and beat >= 2 else CH['BD'] if H[b % 64] == 'G/B' and beat >= 2 else hands(b)

TUNE = [(A, 'accordion'), (B, 'clarinet'), (A, 'clarinet'), (C, 'accordion')]
OCT = [0, -12, -12, 0]
def layers():
    # ---- 1: the evening. A guitar, far strings, somebody whistling as they peg things out
    for b in range(64):
        sec = b // 16; r, x, y, z = hands(b)
        fig = [(0, r), (.5, x), (1, y), (1.5, z), (2, y), (2.5, x)] if sec != 1 else [(0, r), (.5, x), (1, y), (1.5, z), (2, x + 12), (2.5, z)]
        for k, p in fig: s.n('a', 'guitar', chord_at(b, k)[0 if k == 0 else [r, x, y, z, x + 12].index(p) % 4] if p < 67 else p, b, k, min(1.6, 3.05 - k) if k else 2.8, .6 if k == 0 else .42 if k % 1 else .48, -.22 + .1 * (k % 1), hum=.006)
        for p in (x - 12 if x - 12 > 42 else x, z): s.n('pad', 'strings', p, b, 0, 3.1 if H[b] != 'G/B' else 1.95, .3, .1, swell=.5, att=.35)
        if b % 8 == 7: s.n('glint', 'harp', [z + 12, x + 24, y + 24], b, .5, 2.4, .4, .45); s.hit('glint', 'bubble', b, 2.5, .22, .5, 1.1)
    s.line('far', 'whistle', 0, A, .42, .3, vib=16, swell=.3, grace=.6)
    s.line('far', 'whistle', 32, A, .42, .3, vib=16, swell=.3, grace=.6)
    s.line('a', 'celesta', 16, B, .3, .35)
    s.line('a', 'guitar', 48, C, .34, .25)

    # ---- 2: light feet. Upright bass, plucked strings and ukulele after it, brushes
    for b in range(64):
        sec = b // 16; r, x, y, z = hands(b); fifth = r + 7 if r + 7 <= 50 else r - 5
        nxt = CH[H[(b + 1) % 64]][0]
        low = r if b % 2 == 0 or H[b] != H[b - 1] else fifth
        s.n('bass', 'bass', low, b, 0, 1.9 if sec != 1 else 2.6 if b % 4 != 3 else 1.9, .78, hum=.004)
        if b % 4 == 3: s.n('bass', 'bass', step(chord_at(b, 2), nxt), b, 2, .9, .6, hum=.004)
        elif sec == 3: s.n('bass', 'bass', chord_at(b, 2)[0] if chord_at(b, 2)[0] != r else step(hands(b), nxt), b, 2, .8, .55, hum=.004)
        for k in (1, 2):
            c = chord_at(b, k)
            if sec != 1 or k == 2: s.n('pah', 'pizz', c[1:], b, k, .5, .5 if k == 1 else .42, .28, hum=.006)
            s.strum('uke', 'uke', [c[1] + 12, c[2], c[3]] if sec != 1 else [c[2], c[3], c[1] + 12], b, k, .55 if sec != 1 else .9, .5 if k == 1 else .42, -.38)
        if sec == 1: s.strum('uke', 'uke', [x, y, z, x + 12], b, 0, 1, .42, -.38, .03)
        s.hit('brush', 'kick', b, 0, .5)
        s.hit('brush', 'swirl', b, 0, .4, -.15); s.hit('brush', 'tap', b, 1, .42, .1); s.hit('brush', 'tap', b, 2, .34, .1)
        if b % 2: s.hit('brush', 'tap', b, 2.5, .2, .1)
        if b % 8 == 7: s.pat('brush', 'tap', b, '..xoxx', .36, pan=.1)
        if sec == 3: s.pat('brush', 'shaker', b, 'xoxoxo', .22, pan=.4)

    # ---- 3: the tune
    s.line('sq', 'accordion', 0, A, .66, -.08, vib=0, swell=.35)
    s.line('cl', 'clarinet', 0, UNDER_A, .42, .25, vib=9, swell=.4)
    s.line('cl', 'clarinet', 16, B, .66, .06, tr=-12, vib=12, swell=.5, grace=.5); s.line('cl', 'flute', 16, B, .4, .2, vib=9, swell=.5)
    s.line('sq', 'bandoneon', 16, UNDER_B, .4, -.3, swell=.4)
    s.line('cl', 'clarinet', 32, A, .68, .12, tr=-12, vib=10, swell=.35)
    s.line('sq', 'accordion', 32, UNDER_A.replace('r:.5 D5:.5 G5:.5 F#5:.5 E5:.5 D5:.5', 'r:.5 D5:.5 G5:.5 A5:.5 B5:.5 D6:.5'), .42, -.28, tr=-12, swell=.35)
    s.line('sq', 'accordion', 48, C, .66, -.05)
    s.line('cl', 'clarinet', 48, 'E4:3 | F#4:2 D#4:1~ | B3:3 | E4:2 G4:1 | A4:3 | G4:3 | F#4:3 | F#4:2 A4:1 | G4:3 | F#4:3 | E4:3 | E4:2 A4:1 | G4:3 | G4:3 | F#4:3 | C5:1\' A4:1\' F#4:1\'', .44, .3, swell=.4)

    # ---- 4: all sail. Horns, strings over the top, a snare under them, bells on the tune
    s.line('bell', 'glock', 0, A, .3, .4, tr=12); s.line('bell', 'glock', 32, A, .34, .4, tr=12); s.line('bell', 'glock', 16, B, .3, .4)
    s.line('high', 'violins', 0, HIGH_A, .5, -.35, vib=8, swell=.3); s.line('high', 'violins', 32, HIGH_A, .58, -.35, vib=8, swell=.3)
    s.line('high', 'violins', 16, B, .62, -.3, vib=9, swell=.45, tr=0); s.line('high', 'violins', 48, C.replace("'", ''), .46, -.35)
    s.line('horn', 'horns', 16, HORN_B, .72, .22, swell=.5, vib=5)
    s.line('horn', 'trombone', 16, HORN_B, .4, -.1, tr=-12, swell=.4)
    for b in range(64):
        sec = b // 16; r, x, y, z = hands(b)
        if sec in (0, 2):
            s.n('horn', 'horns', [x, z], b, 0, 2.85 if H[b] != 'G/B' else 1.95, .5, .2, swell=.45)
            s.n('horn', 'trombone', r if r > 40 else r + 12, b, 0, 1.7, .46, -.12, swell=.2)
        if sec == 3:
            s.n('horn', 'horns', [x, y, z], b, 0, .7, .56, .2); s.n('horn', 'trombone', r if r > 40 else r + 12, b, 0, .8, .52, -.12)
            s.n('horn', 'horns', [x, z], b, 2, .5, .42, .2)
        s.n('sq4', 'bellows', [p + (12 if p < 57 else 0) for p in (x, y, z)], b, 1, .6, .4, -.42); s.n('sq4', 'bellows', [p + (12 if p < 57 else 0) for p in chord_at(b, 2)[1:]], b, 2, .6, .36, -.42)
        s.hit('drum', 'drum', b, 0, .62); s.pat('drum', 'snare', b, 'o.x.xo' if b % 4 != 3 else 'o.xoxx', .4, pan=.12); s.hit('drum', 'tamb', b, 1, .26, -.4); s.hit('drum', 'tamb', b, 2, .22, -.4)
        if b % 8 == 0: s.hit('drum', 'crash', b, 0, .36, .3)
        if b % 8 == 7: s.roll('drum', b + 1, 0, 1.6, .34, -.2)
        if b % 16 == 0 or sec == 1 and b % 4 == 0: s.n('horn', 'timpani', r if r < 45 else r - 0, b, 0, 2, .5)

    g = s.get
    one = room(warm(g('a')) + .62 * g('pad') + .8 * g('glint') + .55 * room(g('far'), 1.1, 3.2, 4200), .34, 2.6)
    two = room(comp(g('bass'), -20, 2.5) * 1.05 + .62 * g('pah') + .5 * g('uke') + .8 * g('brush'), .14, 1.3)
    three = room(reedy(g('sq')) + 1.15 * g('cl'), .3, 2.2)
    four = room(comp(g('horn') + .85 * shelf(g('high'), 5000, -2) + .55 * g('bell') + .34 * shelf(g('sq4'), 4000, -4) + .62 * g('drum'), -16, 2.2), .3, 2.3)
    loop('westerly', s.length, [one, two, three, four])

# ---- the last lap: the tune in A and quicker, eighteen bars that land on whatever ends the match
def lap():
    q = Song(20 / 18, 3, 18); up = 2
    run = "E5:.5 F#5:.5 G#5:.5 A5:.5 B5:.5 C#6:.5 | D6:.5 E6:.5 F#6:.5 G#6:.5 A6:.5 B6:.5"
    q.line('high', 'violins', 0, run, .6, -.3); q.line('cl', 'clarinet', 0, run.replace('A6', 'E6').replace('B6', 'G#6'), .5, .15); q.line('sq', 'accordion', 0, 'E5:1\' E5:1\' E5:1\' | D6:3>', .62, -.1)
    last = ' | '.join(A.split('|')[:12]) + '| D6:1.5 B5:.5~ G5:1 | G#5:.5 A5:.5~ B5:1 D6:1 | C#6:1.5 B5:.5~ A5:1 | C6:1 E6:1 F#6:1>'
    for who, bus, v, pan, o in (('accordion', 'sq', .66, -.08, 0), ('clarinet', 'cl', .6, .12, -12), ('whistle', 'cl', .4, .3, 0), ('glock', 'bell', .32, .4, 12), ('violins', 'high', .6, -.3, 0), ('trumpet', 'brs', .56, .1, -12)): q.line(bus, who, 2, last, v, pan, tr=up + o, vib=8 if who in ('violins', 'clarinet', 'whistle') else 0, swell=.3)
    q.line('high', 'violins', 2, ' | '.join(HIGH_A.split('|')[:12]) + '| G6:3 | E6:3 | G6:3 | F#6:3', .46, -.4, tr=up, vib=8)
    q.line('horn', 'horns', 2, 'D4:1 G4:1 B4:1 | D5:3 | E5:3 | E5:2 C5:1 | D5:3 | A4:3 | B4:1 D5:1 G5:1 | D5:3 | D4:1 G4:1 B4:1 | D5:3 | E5:3 | D#5:3 | D5:3 | D5:3 | C#5:3 | C5:1 D5:1 F#5:1>', .74, .2, tr=up, swell=.4)
    ch = ['E7'] * 2 + HA[:14] + ['A7', 'D']
    for b, c in enumerate(ch):
        r, x, y, z = (p + (0 if b < 2 else up) for p in CH[c]); low = r if r > 38 else r + 12
        q.n('bass', 'bass', r, b, 0, 1.6, .85); q.n('bass', 'bass', step([r, x, y, z], CH[ch[b + 1]][0] + up if b < 17 else 45), b, 2, .8, .65); q.n('brs', 'tuba', low - 12 if low > 43 else low, b, 0, .9, .6)
        for k in (1, 2):
            q.n('pah', 'pizz', [x, y, z], b, k, .5, .56, .28); q.strum('uke', 'uke', [x + 12, y, z], b, k, .5, .56, -.38); q.n('sq4', 'bellows', [p + (12 if p < 57 else 0) for p in (x, y, z)], b, k, .5, .46, -.42); q.n('brs', 'trombone', [x, z], b, k, .35, .46, -.15)
        q.hit('drum', 'drum', b, 0, .72); q.hit('drum', 'kick', b, 0, .6); q.hit('drum', 'tamb', b, 1, .34, -.4); q.hit('drum', 'tamb', b, 2, .3, -.4)
        q.pat('drum', 'snare', b, 'xoxoxo' if b < 2 else 'o.xoxo' if b % 4 != 1 else 'xoxxXX', .46 if b < 16 else .56, pan=.12)
        if b in (2, 6, 10, 14): q.hit('drum', 'crash', b, 0, .46, .3); q.n('brs', 'timpani', low, b, 0, 2, .62)
        if b in (1, 5, 9, 13, 17): q.roll('drum', b + 1, 0, 1.05, .42, -.2)
    for k in np.arange(0, 6, .25): q.n('brs', 'timpani', 40, 0, k, .5, .3 + .05 * k)
    for k in np.arange(0, 3, .25): q.n('brs', 'timpani', 40, 17, k, .5, .4 + .1 * k)
    g = q.get
    x = room(comp(g('bass'), -20, 2.5) * .8 + .4 * g('pah') + .34 * g('uke') + 1.25 * reedy(g('sq')) + 1.0 * g('cl') + .8 * g('horn') + .62 * g('brs') + .6 * shelf(g('high'), 5000, -2) + .4 * g('bell') + .25 * g('sq4') + .52 * g('drum'), .24, 1.9)
    return once('westerly-lap', comp(x, -14, 2), 20, -16.3, 5)

# ---- how it ends, in A: home, with the hop once more and a bump; or a sigh, when nobody has won
def home():
    e = Song(1.35, 3, 5); A_ = [57, 61, 64, 69]
    e.n('t', 'horns', [57, 61, 64], 0, 0, 2.6, .8, .2, swell=.2); e.n('t', 'trumpet', [69, 73, 76], 0, 0, 1.6, .56, .05); e.n('t', 'violins', [81, 88], 0, 0, 2.7, .6, -.3, vib=8); e.n('t', 'accordion', [69, 73, 76, 81], 0, 0, 1.8, .6, -.1)
    e.n('t', 'tuba', 33, 0, 0, 1.2, .7); e.n('t', 'bass', 33, 0, 0, 2, .9); e.n('t', 'timpani', 45, 0, 0, 2, .75); e.hit('d', 'crash', 0, 0, .62, .25); e.hit('d', 'drum', 0, 0, .9); e.strum('t', 'uke', A_, 0, 0, 2, .6, -.38, .02)
    tag = 'r:3 | E5:.5 D#5:.5~ E5:1 C#6:1^ | B5:1.5 A5:.5~ G#5:1 | A5:.5\' r:.5 A5:.5\' r:1.5'
    e.line('t', 'accordion', 0, tag, .62, -.15); e.line('t', 'clarinet', 0, tag, .56, .15, vib=8); e.line('t', 'whistle', 0, tag, .42, .3); e.line('t', 'glock', 0, tag, .34, .4, tr=12)
    for beat, c in ((3, (45, 57, 61, 64)), (4, (45, 57, 61, 64)), (5, (45, 57, 61, 64)), (6, (40, 56, 59, 62)), (7, (40, 56, 59, 62)), (8, (40, 56, 59, 62))):
        e.n('t', 'bass', c[0], 0, beat, .8, .7) if beat % 3 == 0 else e.n('t', 'pizz', c[1:], 0, beat, .5, .5, .28); e.strum('t', 'uke', c[1:], 0, beat, .5, .45, -.38)
        e.hit('d', 'tap', 0, beat, .4, .1)
    for beat, v in ((9, .8), (10, .95)):
        e.n('t', 'pizz', [57, 61, 64, 69], 0, beat, .5, v * .8, .25); e.n('t', 'bass', 45 if beat == 9 else 33, 0, beat, .6 if beat == 9 else 2, v); e.n('t', 'horns', [57, 61, 64], 0, beat, .35, v * .75, .2); e.n('t', 'trombone', [45, 52], 0, beat, .35, v * .6, -.1); e.hit('d', 'drum', 0, beat, v * .8); e.hit('d', 'snare', 0, beat, v * .4)
    e.hit('d', 'crash', 0, 10, .3, .3); e.n('t', 'harp', [69, 73, 76, 81, 85, 88], 0, 10, 4, .4, .3); e.hit('d', 'bubble', 0, 11.6, .3, .4, 1.2); e.hit('d', 'bubble', 0, 12.1, .22, -.4, 1.5)
    x = e.get('t') * .55 + e.get('d') * .5; return once('westerly-home', room(x, .34, 2.4), 6, -17.2, 4, 1.2)
def sigh():
    e = Song(1.6, 3, 4)
    e.n('t', 'horns', [57, 61, 66], 0, 0, 2.4, .5, .2, swell=.3); e.n('t', 'accordion', [66, 69, 73], 0, 0, 2.6, .55, -.1, end=-1.6, fade=.5); e.n('t', 'bass', 42, 0, 0, 2, .7); e.hit('t', 'swirl', 0, 0, .4); e.n('t', 'strings', [54, 61, 69], 0, 0, 5, .4, -.2, fade=.8)
    e.line('t', 'clarinet', 0, "C#6:1.5 C6:.5~ B5:.5~ A#5:.5~ | A5:1 F#5:.5~ F5:.5~ E5:1 | C#5:2v r:1", .55, .1, vib=14, swell=.2)
    e.n('t', 'pizz', [57, 61], 0, 6.5, .5, .55, .2); e.n('t', 'pizz', [56, 62], 0, 5, .5, .5, .2); e.n('t', 'pizz', 45, 0, 7.5, .5, .6, .2); e.n('t', 'bass', 40, 0, 4, 1, .6); e.n('t', 'bass', 33, 0, 7.5, 2, .7); e.hit('t', 'bubble', 0, 8.3, .4, .3)
    return once('westerly-sigh', room(e.get('t'), .4, 2.6), 6, -19, 4, 1.2)
# ---- lining up: a chord a second, a step up for each, and a run to the first beat
def ready():
    e = Song(1, 2, 4)
    for b, (r, c) in enumerate(((43, (55, 59, 62, 67)), (45, (57, 61, 64, 67)), (50, (57, 60, 62, 66)))):
        e.n('t', 'accordion', [p + 12 for p in c[:3]], b, 0, .55 if b < 2 else 1.7, .6, -.12, swell=0 if b < 2 else .4); e.n('t', 'pizz', c, b, 0, .5, .6, .25); e.n('t', 'pizz', c[1:3], b, 1, .4, .4, .25); e.n('t', 'bass', r if r < 50 else 38, b, 0, .9, .8); e.strum('t', 'uke', c, b, 0, .6, .55, -.35); e.hit('t', 'kick', b, 0, .6); e.hit('t', 'tap', b, 1, .35, .1)
        e.n('t', 'horns', c[:2], b, 0, .5 if b < 2 else 1.7, .42 + .1 * b, .2, swell=0 if b < 2 else .5)
    e.line('t', 'clarinet', 2, 'D5:.25 E5:.25~ F#5:.25~ G5:.25~ A5:.25~ B5:.25~ C6:.25~ C#6:.25~', .56, .1); e.pat('t', 'tap', 2, 'ooooxxxX', .42, .25, .1); e.roll('t', 3, 0, .95, .34)
    x = e.get('t'); x[int((PRE + 3.0) * SR):] *= np.exp(-np.arange(len(x) - int((PRE + 3.0) * SR)) / SR / .05)[:, None]
    return once('westerly-ready', room(x, .25, 1.6), 3.4, -18.5, 4, .3)
if __name__ == '__main__': main(layers=layers, lap=lap, home=home, sigh=sigh, ready=ready)
