"""First Boat In, for Harbour Town: a sunlit working port waking up. G major, 100 bpm, 48 bars. No samples.
The ferry's call is a scooped fifth, D up to G, and a fall back to B. Reeds answer it. Guitars and a bouzouki
keep a 3+3+2 lilt under it, the upright bass walks the quay. Six eights: the call, the call dressed up,
the fish market in E minor, the call in canon, the climb, and every boat in."""
import re
import numpy as np
from eng import SR, Track, comp, hp, hz, lp, reverb, shelf, bell as eq
from render import PRE, finish

BPM = 100
beat = 60/BPM
BARS = 48
length = BARS*4*beat
rng = np.random.default_rng(1907)
bed, pulse, tune, tutti = [Track(length) for _ in range(4)]
ending = Track(8)

# ---- sounds


def env(t, d, a, r):
    return np.sin(np.minimum(1, t/a)*np.pi/2)**2*np.exp(-np.maximum(t-d, 0)/r)


def pluck(f, t, touch, dec, bright, stiff=.0001):
    """a string by its harmonics: where it is plucked, how fast the top dies"""
    x = 0
    for j in range(1, int(min(28, 9000/f))+1):
        x = x+np.sin(2*np.pi*f*j*np.sqrt(1+stiff*j*j)*t+rng.uniform(0, 6.3))*np.sin(np.pi*j*touch)/j**bright*np.exp(-t*(dec+.35*dec*j))
    return x


def voice(kind, pitch, d, bend=0):
    """one note as a mono array, d in seconds"""
    f = hz(pitch)
    if kind == 'nylon':
        t = np.arange(int((d+1.6)*SR))/SR
        x = pluck(f, t, rng.uniform(.14, .2), 1.6, 1.05)+.2*lp(rng.standard_normal(len(t)), 3000)*np.exp(-t*300)
        return x*env(t, d, .002, .25)
    if kind == 'bouz':  # paired steel courses, an octave and a hair apart, bright and short
        t = np.arange(int((d+.6)*SR))/SR
        x = pluck(f, t, .09, 4, .8)+.7*pluck(f*2.003, t, .12, 5, .9)
        return x*env(t, d, .001, .08)
    if kind == 'mando':  # a tremolo: picks at sixteenth triplets, each a little different
        t = np.arange(int((d+.5)*SR))/SR; x = np.zeros(len(t)); step = beat/6
        k = 0
        while k*step < d:
            i = int(k*step*SR); n = len(t)-i; tt = t[:n]
            x[i:] += (pluck(f, tt, .1, 7, .85)+.6*pluck(f*1.004, tt, .13, 7, .85))*(1-.25*(k % 2))*np.exp(-np.maximum(tt-step*1.6, 0)*40)
            k += 1
        return x*env(t, d, .002, .1)
    if kind == 'bass':  # an upright, plucked: thump, warm body, a little growl
        t = np.arange(int((d+.5)*SR))/SR; p = 2*np.pi*f*t+.4*np.exp(-t*30)
        x = (np.sin(p)+.45*np.sin(2*p+.3)+.18*np.sin(3*p)+.06*np.sin(4*p))*np.exp(-t*1.1)
        x += .3*lp(rng.standard_normal(len(t)), 900)*np.exp(-t*60)
        return x*env(t, d, .004, .07)
    if kind == 'whistle':  # the ferry: a breathy pipe scooped up into the note, steam round it, vibrato late
        t = np.arange(int((d+.6)*SR))/SR
        c = -bend*100*np.exp(-t/.07)+np.clip((t-.25)/.4, 0, 1)*14*np.sin(2*np.pi*5.2*t+rng.uniform(0, 6))+lp(rng.standard_normal(len(t)), 4)*60
        ph = 2*np.pi*np.cumsum(f*2**(c/1200))/SR
        x = np.sin(ph)+.22*np.sin(2*ph+.4)+.08*np.sin(3*ph+1)+.05*np.sin(1.5*ph)  # a ghost of the low pipe
        air = hp(lp(rng.standard_normal(len(t)), f*2.2), f*.6)
        x += air/np.sqrt((air**2).mean()+1e-9)*.06*(1+3*np.exp(-t/.06))
        return x*env(t, d, .05, .16)
    if kind == 'reed':  # a clarinet: odd harmonics, a little even ones, a soft tongue
        t = np.arange(int((d+.5)*SR))/SR
        p = 2*np.pi*f*t+.0025*f*np.clip((t-.3)/.4, 0, 1)*np.sin(2*np.pi*4.8*t)/4.8
        x = sum(np.sin(j*p)/j**(.9 if j % 2 else 1.6)*(1 if j % 2 else .35) for j in range(1, 10) if j*f < 9000)
        x += .05*hp(rng.standard_normal(len(t)), 2500)*np.exp(-t*30)
        return x*env(t, d, .03, .09)
    if kind == 'accord':  # musette: three reeds, one in tune, one sharp, one flat
        t = np.arange(int((d+.4)*SR))/SR
        x = 0
        for c, a in ((0, 1), (11, .7), (-9, .7)):
            p = 2*np.pi*f*2**(c/1200)*t+rng.uniform(0, 6)
            x = x+a*sum(np.sin(j*p)/j**1.1 for j in range(1, 14) if j*f < 8000)
        return x*env(t, d, .04, .08)*(1+.04*np.sin(2*np.pi*.7*t))
    if kind == 'pad':  # warm strings, far off
        t = np.arange(int((d+1.5)*SR))/SR
        x = sum((np.sin(2*np.pi*f*j*.998*t+j)+np.sin(2*np.pi*f*j*1.002*t))/j**1.5 for j in range(1, 8))
        return x*env(t, d, .6, .5)
    if kind == 'glint':  # a struck harbour bell, small: light on the water
        t = np.arange(int((d+2.5)*SR))/SR; p = 2*np.pi*f*t
        x = np.sin(p)*np.exp(-t*1.6)+.3*np.sin(2.76*p)*np.exp(-t*4)+.12*np.sin(5.4*p)*np.exp(-t*9)+.25*np.sin(2.001*p)*np.exp(-t*2.5)
        return x*np.minimum(1, t/.002)
    if kind == 'horn':  # a ship's horn far out: two reedy pipes a fifth apart, beating
        t = np.arange(int((d+2)*SR))/SR
        x = sum((np.sin(2*np.pi*f*j*t)+np.sin(2*np.pi*(f*j+.6)*t))/j for j in range(1, 7))
        return lp(x, 900)*env(t, d, .25, .7)
    raise ValueError(kind)


def note(bus, at, pitch, beats, kind, level, pan=0, bend=0):
    for p in np.atleast_1d(pitch):
        x = voice(kind, p, beats*beat, bend)
        bus.put((x/(np.abs(x).max()+1e-9)*.5)[:, None].astype('f4'), PRE+at*beat, level, pan)


def hit(bus, at, kind, level, pan=0):
    t = np.arange(int(.6*SR))/SR; n = rng.standard_normal(len(t))
    if kind == 'cajon':  # the low tone of a box
        x = np.sin(2*np.pi*(78+60*np.exp(-t*40))*t)*np.exp(-t*14)+.2*lp(n, 600)*np.exp(-t*40)
    elif kind == 'slap':  # its edge
        x = .6*hp(lp(n, 5000), 900)*np.exp(-t*38)+.4*np.sin(2*np.pi*330*t)*np.exp(-t*30)
    elif kind == 'shaker':
        x = lp(hp(n, 4000), 9000)*np.minimum(1, t/.012)*np.exp(-t*45)*.6
    elif kind == 'tamb':
        x = sum(np.sin(2*np.pi*fr*t+rng.uniform(0, 6)) for fr in (3870, 5210, 6340))*.2*np.exp(-t*16)+.25*lp(hp(n, 5000), 10000)*np.exp(-t*25)
    elif kind == 'frame':  # a big frame drum, for the finale
        x = np.sin(2*np.pi*(62+30*np.exp(-t*25))*t)*np.exp(-t*7)+.15*lp(n, 1500)*np.exp(-t*30)
    elif kind == 'crash':
        t = np.arange(int(3*SR))/SR; n = rng.standard_normal(len(t))
        x = lp(hp(n, 2500), 9000)*np.exp(-t*1.4)*.45
    elif kind == 'swell':  # a cymbal rolled up to the next bar
        t = np.arange(int(2*beat*SR))/SR; n = rng.standard_normal(len(t))
        x = lp(hp(n, 2000), 8000)*(t/t[-1])**2.5*.4
    else:
        raise ValueError(kind)
    at = at+rng.normal(0, .006) if kind in ('shaker', 'tamb') else at
    bus.put(x[:, None].astype('f4'), PRE+at*beat, level, pan)


# ---- harmony. A chord a bar, or two to a bar written 'C/D'
CH = dict(G=(43, 55, 59, 62), GB=(47, 55, 59, 62), C=(48, 55, 60, 64), D=(50, 54, 57, 62), Em=(40, 55, 59, 64), Am=(45, 57, 60, 64),
          Bm=(47, 54, 59, 62), F=(41, 57, 60, 65), DF=(42, 57, 62, 66), GD=(50, 55, 59, 62), D7=(50, 54, 60, 62), Cm=(48, 55, 60, 63))
H = ('G GB C D  G Em Am D   G GB C D  Em C D G   Em Bm C G  Am F C D   G GB C D  G Em Am D/D7   '
     'Am D Bm Em  C D Em D   G DF Em C  GD D G G/D7').split()
assert len(H) == BARS


def segs(b):
    c = H[b].split('/')
    return [(c[0], 0, 4)] if len(c) == 1 else [(c[0], 0, 2), (c[1], 2, 2)]


NN = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def nm(s):
    m = re.match(r'([A-G])(#?)(\d)$', s); return NN[m[1]]+(m[2] == '#')+12*(int(m[3])+1)


def line(bus, kind, bar, txt, level, pan=0, tr=0, bend=0):
    """'D5:1.5 G5:2.5 r:.5', from a bar on"""
    at = bar*4
    for w in txt.split():
        p, d = w.split(':'); d = float(d)
        if p != 'r': note(bus, at, nm(p)+tr, d*.95, kind, level, pan, bend if d >= 1 else bend*.4)
        at += d


def play(bus, kind, phrases, level, pan=0, tr=0, bend=0):
    for b, t in phrases.items(): line(bus, kind, b, t, level, pan, tr, bend)


CALL = 'D5:1.5 G5:2.5 r:.5 E5:.5 D5:1 B4:2'  # the ferry

# ---- 3: the melody. The whistle calls, the reeds answer
play(tune, 'whistle', {0: CALL, 4: 'D5:1.5 G5:2.5 r:.5 G5:.5 E5:1 B4:2', 7: 'r:3.5 D5:.5',
                       8: 'D5:.5 D5:1 G5:2.5 r:.5 A5:.5 G5:.5 E5:.5 D5:1 B4:1', 12: 'B4:1.5 E5:2.5 r:.5 G5:.5 E5:1 C5:2', 15: 'G5:3 r:1',
                       23: 'r:2 D5:.5 E5:.5 F#5:1', 24: CALL, 27: 'r:.5 A5:.5 F#5:.5 D5:.5 E5:.5 F#5:.5 A5:1',
                       28: 'D5:1.5 G5:2.5 r:.5 B5:.5 G5:1 E5:2', 31: 'F#5:1 A5:.5 F#5:.5 D5:2',
                       32: 'E5:1.5 A5:2.5 r:.5 F#5:.5 E5:1 D5:2 F#5:1.5 B5:2.5 r:.5 G5:.5 F#5:1 E5:2 G5:1.5 C6:2.5 r:.5 D6:.5 C6:.5 A5:.5 F#5:1 A5:1 B5:1.5 E6:2.5 D6:1 C6:.5 A5:.5 F#5:.5 A5:.5 D6:1',
                       40: 'D5:1.5 G5:2.5 r:.5 A5:.5 G5:.5 F#5:.5 D5:2 B4:1.5 E5:2.5 r:.5 G5:.5 E5:.5 C5:.5 E5:1 G5:1 B5:1.5 A5:.5 G5:1 B5:1 A5:1.5 G5:.5 F#5:1 E5:.5 F#5:.5 G5:4',
                       47: 'r:2 A4:.5 B4:.5 C5:1'}, .62, .08, bend=1.6)
REED = {2: 'r:.5 G4:.5 C5:.5 E5:1 D5:.5 C5:.5 E5:.5', 3: 'D5:1.5 C5:.5 A4:1 F#4:1', 6: 'r:.5 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 A4:.5', 7: 'B4:1 A4:.5 F#4:.5 A4:1.5',
        10: 'r:.5 E5:.5 G5:.5 E5:1 D5:.5 C5:.5 G4:.5', 11: 'F#4:.5 A4:.5 D5:1.5 C5:.5 A4:1', 13: 'r:2.5 C5:.5 D5:.5 E5:.5', 14: 'r:.5 A4:.5 B4:.5 C5:1 D5:.5 E5:.5 F#5:.5', 15: 'r:3 B4:1',
        # the market: the reeds' own tune, low, in E minor, turning to F on the way home
        16: 'B4:2 G4:1 E4:1 F#4:2 D4:1 F#4:1 G4:1.5 A4:.5 B4:1 C5:1 D5:3 r:1 E5:2 C5:1 A4:1 A4:1.5 C5:.5 F5:2 E5:1.5 D5:.5 C5:1 G4:1 A4:2',
        25: 'B4:1.5 D5:2.5 r:.5 C5:.5 B4:1 G4:2', 30: 'r:.5 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 A4:.5', 31: 'A4:1 C5:.5 A4:.5 F#4:2',
        36: 'E5:1.5 G5:2.5 r:.5 A5:.5 G5:.5 F#5:.5 D5:1 F#5:1 G5:1.5 B5:2.5 B5:1 A5:.5 F#5:.5 D5:.5 F#5:.5 A5:1',
        40: 'B4:1.5 D5:2.5 r:.5 F#5:.5 E5:.5 D5:.5 A4:2 G4:1.5 B4:2.5 r:.5 E5:.5 C5:.5 G4:.5 C5:1 E5:1 G5:1.5 F#5:.5 E5:1 G5:1 F#5:1.5 E5:.5 D5:1 C5:.5 D5:.5 B4:4'}
play(tune, 'reed', REED, .5, -.22)
play(tune, 'reed', {18: 'r:3 B4:.5 C5:.5', 19: 'D5:.5 B4:.5 G4:3'}, .32, .25, tr=-12)  # a second clarinet below

# ---- 1: the harbour at dawn. Nylon guitar in the lilt, strings far off, light on the water, a horn out past the mole,
# and the call itself, soft, on the guitar's top string, so that even alone it is a song
for b in range(BARS):
    sec = b//8
    for c, t, n in segs(b):
        ch = CH[c]; r, *up = ch
        note(bed, b*4+t, [r]+[p-12 for p in up[1:]], n*.97, 'pad', .2, 0)
        pat = [(0, r), (.5, up[0]), (1, up[1]), (1.5, r+12 if r+12 < 58 else r), (2, up[2]), (2.5, up[1]), (3, up[0]), (3.5, up[2])] if sec == 2 else \
              [(0, r), (.75, up[1]), (1.5, up[0]), (2.25, up[2]), (3, up[1]), (3.5, up[2])]
        for k, p in pat:
            if t <= k < t+n: note(bed, b*4+k, p, 1.2, 'nylon', .5 if k in (0, 1.5, 3) else .36, -.25+.1*(k % 2))
for b in (0, 24): note(bed, b*4, [43, 50], 6, 'horn', .32, .4)
for b in (16, 44): note(bed, b*4+2, [40 if b == 16 else 43, 47 if b == 16 else 50], 5, 'horn', .26, .4)
play(bed, 'nylon', {1: 'r:.5 E5:.5 D5:1 B4:2', 4: 'D5:1.5 G5:2.5', 9: 'r:.5 A5:.5 G5:.5 E5:.5 D5:1 B4:1', 13: 'r:.5 G5:.5 E5:1 C5:2',
                    20: 'E5:2 C5:1 A4:1', 21: 'A4:1.5 C5:.5 F5:2', 29: 'r:.5 B5:.5 G5:1 E5:2', 33: 'r:.5 F#5:.5 E5:1 D5:2', 37: 'r:.5 D6:.5 C6:.5 A5:.5 F#5:1 A5:1',
                    41: 'r:.5 A5:.5 G5:.5 F#5:.5 D5:2', 46: 'G5:4'}, .42, .3)
for b, p in ((3, 86), (11, 83), (19, 86), (27, 90), (35, 86), (43, 91)): note(bed, b*4+3.5, p, 3, 'glint', .3, .5)

# ---- 2: the quay. Upright bass in 3+3+2, cajon, shaker, a bouzouki on the offbeats
for b in range(BARS):
    sec = b//8; market = sec == 2
    for c, t, n in segs(b):
        r = CH[c][0]; fifth = r+7 if r+7 <= 52 else r-5
        walk = [(0, r, 1.3), (1.5, fifth, 1.3), (3, r+12 if r < 45 else r, .8)] if n == 4 else [(0, r, 1.3), (1.5, fifth, .4)]
        if market: walk = [(0, r, 2.8), (2.5, fifth, .5), (3, r, .9)] if n == 4 else [(0, r, 1.8)]
        for k, p, d in walk: note(pulse, b*4+t+k, p, d, 'bass', .85 if k == 0 else .62)
        for k in ((.5, 1, 2, 2.5, 3.5) if not market else (1, 3)):
            if t <= k < t+n: note(pulse, b*4+k, CH[c][1:], .25 if not market else .5, 'bouz', .32 if k in (1, 2.5) else .24, .35)
    if b == 47: note(pulse, b*4+3.5, 49, .5, 'bass', .6)  # a chromatic step home
    for k in ((0, 1.5, 3) if not market else (0, 2)): hit(pulse, b*4+k, 'cajon', .9 if k == 0 else .7, -.05)
    for k in ((1, 2.5, 3.5) if not market else (1, 3)): hit(pulse, b*4+k, 'slap', .45, .1)
    for k in np.arange(0, 4, .5): hit(pulse, b*4+k+.04, 'shaker', .22 if k % 1 else .14, .4)
    if b % 8 == 7 and not market:
        for k in (2.75, 3.25, 3.5, 3.75): hit(pulse, b*4+k, 'slap', .35, .1)

# ---- 4: every boat in. Accordion pumping the lilt, a mandolin descant, frame drum and tambourine, cymbals into each eight
DESC = {16: 'G5:4 F#5:4 E5:4 D5:4 C5:4 C5:4 E5:4 F#5:4', 0: 'B5:4 B5:2 D6:2 E6:4 D6:2 C6:1 A5:1', 4: 'B5:4 G5:2 E5:2 E5:3 C6:1 A5:4', 8: 'B5:4 B5:2 D6:2 E6:4 F#6:4', 12: 'G6:4 E6:4 F#6:4 D6:4',
        24: 'G6:4 D6:4 E6:4 F#6:4', 28: 'G6:4 E6:4 E6:4 D6:4', 32: 'C6:4 A5:4 D6:4 B5:4 E6:4 F#6:4 G6:4 A6:4', 40: 'B6:4 A6:4 G6:4 E6:4 D6:4 C6:2 A5:2 B5:4 B5:2 A5:2'}
play(tutti, 'mando', DESC, .36, .35)
for b in range(BARS):
    sec = b//8; market = sec == 2; first = sec == 0  # lighter while the call is first told, half time in the market
    for c, t, n in segs(b):
        up = [p+12 for p in CH[c][1:]] if sec >= 4 else list(CH[c][1:])
        for k in ((0, 2) if market else (0, 1.5, 3)):
            if t <= k < t+n: note(tutti, b*4+k, up, (1.9 if market else 1.3 if k < 3 else .9), 'accord', .28 if market or first else .38, -.35)
        note(tutti, b*4+t, CH[c][0]-12 if CH[c][0] >= 40 else CH[c][0], n*.9, 'bass', .3 if first else .45)
    for k in ((0, 2) if market else (0, 1.5, 3)): hit(tutti, b*4+k, 'frame', (.8 if k == 0 else .55)*(.7 if first or market else 1), 0)
    if not first:
        for k in ((1, 3) if not market else (3,)): hit(tutti, b*4+k, 'tamb', .3, -.4)
    if b % 8 == 0 and b: hit(tutti, b*4, 'crash', .5, .3)
    if b % 8 == 7: hit(tutti, b*4+2, 'swell', .45, -.3)
for b in (32, 36, 40):
    hit(tutti, b*4, 'crash', .45, -.3)
play(tutti, 'reed', {40: 'G4:1.5 B4:2.5 r:.5 D5:.5 C5:.5 A4:.5 F#4:2'}, .3, .3)  # the reeds again, a sixth under the whistle

# ---- the ending: the call once more, all the way up, on C, D and home; the horn and the bell
for k, c in enumerate(('C', 'D')):
    note(ending, k*1.5, CH[c][1:], 1.4, 'accord', .5, -.3); note(ending, k*1.5, CH[c][0]-12, 1.4, 'bass', .8)
    note(ending, k*1.5, CH[c][1:], 1.4, 'bouz', .4, .3); hit(ending, k*1.5, 'frame', .8); hit(ending, k*1.5, 'cajon', .7)
line(ending, 'whistle', 0, 'D5:1.5 F#5:1.5 G5:5', .65, .05, bend=1.6)
line(ending, 'reed', 0, 'B4:1.5 A4:1.5 B4:5', .45, -.2)
note(ending, 3, [55, 59, 62, 67], 5, 'accord', .5, -.3); note(ending, 3, 31, 5, 'bass', .9); note(ending, 3, [43, 50], 8, 'horn', .5, .4)
for j, p in enumerate((43, 50, 55, 59, 62, 67)): note(ending, 3+j*.06, p, 5, 'nylon', .5, -.2)
note(ending, 3, [79, 86], 6, 'mando', .3, .35)
hit(ending, 3, 'frame', 1); hit(ending, 3, 'crash', .6, .3); note(ending, 3.5, 91, 6, 'glint', .45, .5); note(ending, 5, 86, 6, 'glint', .3, -.4)


def space(bus, wet, decay, bright=5200):
    return comp(bus.b+wet*reverb(bus.b, decay, .03, bright, 170), -12, 2.2)


lead = space(tune, .4, 2.6)
d = round(.75*beat*SR); lead[d:] += .12*lp(tune.b[:-d, ::-1], 3500)  # the call bouncing off the harbour wall
finish(length, 'first-boat-in', [space(bed, .55, 3.6, 4200), space(pulse, .14, 1.3), lead, eq(space(tutti, .3, 2.2), 300, -2)],
       space(ending, .55, 3.8), lv=(-26.5, -25.5, -22.5, -20.5))
