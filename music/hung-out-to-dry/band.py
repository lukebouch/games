"""The band that plays Hung Out to Dry's songs: how a note, a phrase and a hit are played, and how a song is written to files. See README.md."""
import os, re, subprocess, sys
import numpy as np, soundfile as sf
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../paintball'))
import eng
from eng import SR, Track, bell as eq, comp, hp, hz, lp, loud, lufs, reverb, shelf

eng.DL = os.environ.get('DL', os.path.join(HERE, 'dl')) + '/'
OUT = os.path.join(HERE, 'out', '')
PRE, PAD, RATE = .5, .2, 32000   # seconds before the first beat while rendering; loop repeated either side in the file; what the game decodes at
luck = np.random.default_rng(1911)

NN = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def nm(s):
    m = re.match(r'([A-G])([#b]?)(\d)$', s); return NN[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)

# ---- who plays. name: (program, bank, seconds to let go, whether it is struck or plucked)
WHO = dict(whistle=(78, 0, .12, 0), clarinet=(71, 0, .09, 0), accordion=(21, 8, .1, 0), bellows=(21, 0, .1, 0), bandoneon=(23, 0, .1, 0), bassoon=(70, 0, .07, 0), flute=(73, 0, .1, 0), piccolo=(72, 0, .08, 0),
           guitar=(24, 0, .35, 1), steel=(25, 0, .1, 1), uke=(24, 8, .2, 1), mandolin=(25, 16, .15, 1), pizz=(45, 0, .2, 1), bass=(32, 0, .1, 1), harp=(46, 0, .8, 1), glock=(9, 0, .8, 1), celesta=(8, 0, .8, 1), vibes=(11, 0, .6, 1),
           horns=(60, 0, .22, 0), brass=(61, 0, .15, 0), trombone=(57, 0, .1, 0), trumpet=(56, 0, .1, 0), muted=(59, 0, .08, 0), tuba=(58, 0, .08, 0), strings=(49, 0, .4, 0), violins=(48, 20, .3, 0), violin=(40, 0, .12, 0), cello=(42, 0, .3, 0), timpani=(47, 0, 1, 1))
# The recordings are from close by and played hard. This many times its own pitch is where each one's edge is taken off.
MELLOW = dict(clarinet=2.5, accordion=3.2, bellows=3, bandoneon=2.5, muted=3, trumpet=2.6, trombone=5, brass=3.6, violins=4.2)
_kept = {}
def sample(who, n, vel):
    """One recorded note, trimmed to where it speaks and brought into tune."""
    k = (who, n, round(vel * 5))
    if k not in _kept:
        p, b, *_ = WHO[who]; x, _ = eng.SF(p, b).get(n, vel); m = np.abs(x).max(1)
        x = x[max(0, int(np.argmax(m > m.max() * .03)) - 40):]
        y = x[int(.12 * SR):int(.12 * SR) + 32768].mean(1); N = 1 << 18; S = np.abs(np.fft.rfft(y * np.hanning(len(y)), N)); got = []
        for h in (1, 2, 3):
            i = hz(n) * h * N / SR; a, z = int(i * .972), int(i * 1.029); j = a + int(np.argmax(S[a:z])); got.append((S[j], j / i))
        top = max(s for s, _ in got); off = [(s, r) for s, r in got if s > .3 * top]
        out = np.exp(sum(s * np.log(r) for s, r in off) / sum(s for s, _ in off))
        if who == 'timpani' or not .985 < out < 1.015: out = 1.
        _kept[k] = (x, 1 / out)
    return _kept[k]

def play(tr, who, n, t, d, vel=.7, pan=0., slur=False, bend=0., glide=0., swell=0., vib=0., att=0., fade=None, end=0.):
    """`d` seconds of one note. `slur` leaves out its tongue, `bend` is how many semitones below it starts and `glide` how far off the note before was, for lips that slide, `swell` how much it grows, `vib` cents of shake once it has settled, `end` how many semitones it slides at its end."""
    x, tune = sample(who, n, vel); _, _, let, struck = WHO[who]; let = fade or let
    size = int((d + let) * SR); tt = np.arange(size) / SR
    c = np.zeros(size)
    if bend: c -= bend * np.exp(-tt / .045)
    if glide: c -= glide * np.exp(-(tt / .038) ** 2)
    if vib: c += vib / 100 * np.clip((tt - .22) / .3, 0, 1) * np.sin(2 * np.pi * (5.1 + luck.uniform(-.2, .2)) * tt + luck.uniform(0, 6))
    if end: c += end * np.clip((tt - d * .55) / (d * .45), 0, 1) ** 1.5
    pos = np.cumsum(2 ** (c / 12)) * tune
    if slur and not struck: pos += .09 * SR; att = max(att, .028)
    keep = pos < len(x) - 2; pos = pos[keep]; tt = tt[keep]; i = pos.astype(int); f = (pos - i)[:, None]
    y = x[i] * (1 - f) + x[i + 1] * f
    if who in MELLOW: y = signal.sosfilt(signal.butter(2, min(9000, MELLOW[who] * hz(n)), fs=SR, output='sos'), y, axis=0)
    if who == 'whistle':
        # Breath in it, most as the lips find the note.
        puff = signal.sosfilt(signal.butter(1, [.75 * hz(n), min(9000, 1.9 * hz(n))], 'band', fs=SR, output='sos'), luck.standard_normal(len(y))); y = y + (puff / np.sqrt((puff ** 2).mean()) * loud(y) * (.035 + .1 * np.exp(-tt / .05)))[:, None]
    e = np.where(tt > d, np.clip(1 - (tt - d) / let, 0, 1) ** 2, 1.)
    if swell: e = e * (1 - swell * .55 + swell * np.sin(np.clip(tt / max(.2, d), 0, 1) * np.pi * .78))
    if att: e = e * np.sin(np.clip(tt / att, 0, 1) * np.pi / 2) ** 2
    e[-min(200, len(e)):] *= np.linspace(1, 0, min(200, len(e)))
    # Slow to speak: begun early, so that it is there on the beat.
    lead = 0 if struck or slur else min(.045, eng.rise(x) * .4)
    tr.put((y * e[:, None]).astype('f4'), max(0, t - lead), .11 / loud(y if who in MELLOW else x) * vel ** 1.4, pan)

# ---- what is hit. The first are recorded, the rest made here
KIT = dict(tap=(38, 40), slap=(39, 40), swirl=(40, 40), kick=(36, 40), hat=(42, 40), pedal=(44, 40), ride=(51, 40), crash=(49, 0), snare=(38, 48), drum=(36, 48), tamb=(54, 0), triangle=(81, 0), blocks=(76, 0), blockl=(77, 0), shaker=(70, 0), clap=(39, 0))
def bubble(up=1.):
    """A soap bubble going: a drop's plink, upward."""
    t = np.arange(int(.09 * SR)) / SR; f = 620 * up * (1 + 1.6 * (t / .05) ** 1.5)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 46) * np.minimum(1, t / .003)
RIDGES = [(m, luck.uniform(0, 6)) for m in (1650, 2480, 3370, 4720, 6100)]
def scrub(secs, ridges, up=True):
    """Thimbles down a washboard: one tinny tick to a ridge, quicker as the hand gets going."""
    n = int((secs + .06) * SR); y = np.zeros(n); t = np.arange(int(.03 * SR)) / SR
    for j in range(ridges):
        u = (j + .5) / ridges; i = int((u ** (.85 if up else 1.15)) * secs * SR); a = np.sin(np.pi * min(1, u * 1.1 + .12)) * luck.uniform(.7, 1.1)
        tick = sum(np.sin(2 * np.pi * m * luck.uniform(.985, 1.015) * t + p) * np.exp(-t * (190 + m * .04)) / (1 + k * .5) for k, (m, p) in enumerate(RIDGES)) + .5 * luck.standard_normal(len(t)) * np.exp(-t * 700)
        k = min(len(t), n - i); y[i:i + k] += a * tick[:k]
    return lp(hp(y[:, None], 900), 7600)[:, 0]
def rolled(secs, low=2000, high=9000):
    """A cymbal rolled up to what is next."""
    t = np.arange(int(secs * SR)) / SR
    return lp(hp(luck.standard_normal(len(t))[:, None], low), high)[:, 0] * (t / t[-1]) ** 2.4
_drums = {}
def struck(name, vel):
    if name not in KIT: return {'bubble': bubble, 'scrub': lambda: scrub(.105, 9), 'scrape': lambda: scrub(.05, 5, False), 'scruub': lambda: scrub(.24, 17)}[name]()[:, None]
    n, prog = KIT[name]; k = (name, round(vel * 4))
    if k not in _drums: _drums[k] = eng.SF(prog, 128).get(n, vel)[0]
    return _drums[k]

class Song:
    """`beats` to a bar of `bar` seconds, for `bars` bars, going round. `swing` is where between two beats the one between them falls, and `long` how many beats make a note that is held."""
    def __init__(s, bar, beats, bars, swing=.5, tail=6., long=1.4): s.bar, s.beats, s.bars, s.swing, s.long = bar, beats, bars, swing, long; s.length = bar * bars; s.secs = s.length + tail; s.t = {}
    def on(s, bus):
        if bus not in s.t: s.t[bus] = Track(s.secs + PRE)
        return s.t[bus]
    def at(s, bar, beat=0.):
        b = bar * s.beats + beat; i = np.floor(b + 1e-9); f = b - i; f = f * 2 * s.swing if f < .5 else s.swing + (f - .5) * 2 * (1 - s.swing)
        return PRE + (i + f) * s.bar / s.beats
    def n(s, bus, who, p, bar, beat, d, vel=.7, pan=0., hum=.005, **k):
        a = s.at(bar, beat); z = s.at(bar, beat + d)
        for q in np.atleast_1d(p): play(s.on(bus), who, int(q), max(0, a + luck.normal(0, hum)), max(.04, z - a), float(np.clip(vel + luck.normal(0, .02), .05, 1)), pan, **k)
    def strum(s, bus, who, notes, bar, beat, d, vel=.6, pan=0., gap=.013, **k):
        a = s.at(bar, beat); z = s.at(bar, beat + d)
        for j, q in enumerate(notes): play(s.on(bus), who, int(q), a + j * gap + luck.normal(0, .002), max(.04, z - a), vel * (1 - .06 * j), pan, **k)
    def line(s, bus, who, bar, txt, vel=.7, pan=0., tr=0, leg=.97, vib=0., swell=0., grace=0.):
        """'D5:.5 C#5:.5~ B5:1^ r:1', in beats, bars marked by | for the eye. ~ is slurred from the note before, ' short, > pushed, ^ scooped up into, v let fall off.
        It leans on the beats that matter, is lighter between them, and grows as it climbs, as anybody breathing would play it."""
        beat = 0.; was = None; words = txt.replace('|', ' ').split(); high = [nm(w.split(':')[0]) for w in words if w[0] != 'r']; mid = sum(high) / max(1, len(high)); half = 3 if s.beats == 6 else 2 if s.beats == 4 else 0
        for w in words:
            p, d = w.split(':'); marks = re.sub(r'[\d.]', '', d); d = float(re.sub(r"[^\d.]", '', d))
            if p != 'r':
                n = nm(p) + tr; long = d >= s.long; at = beat % s.beats; lean = .13 if at < .01 else .06 if half and abs(at - half) < .01 else -.03 if at % 1 < .01 and s.beats != 6 else -.13
                s.n(bus, who, n, bar, beat, d * (.5 if "'" in marks else leg), min(1, vel * (1.18 if '>' in marks else 1) * (1 + lean + .018 * float(np.clip(n - tr - mid, -9, 9)))), pan, slur='~' in marks and was is not None, bend=1.4 if '^' in marks else grace if long else 0, glide=.85 * (n - was) if who == 'whistle' and was and '~' in marks and abs(n - was) < 6 else 0,
                    vib=vib if d >= s.long * .64 else 0, swell=swell if long else 0, end=-3 if 'v' in marks else 0)
                was = n
            else: was = None
            beat += d
        assert abs(beat / s.beats - round(beat / s.beats)) < 1e-6, (txt, beat)
        return bar + round(beat / s.beats)
    def hit(s, bus, name, bar, beat=0., vel=.7, pan=0., pitch=1., hum=.004):
        x = struck(name, vel); y = eng.rate(np.repeat(x, 2, 1) if x.shape[1] == 1 else x, pitch * luck.uniform(.985, 1.015), int(4 * SR))
        s.on(bus).put(y.astype('f4'), max(0, s.at(bar, beat) + luck.normal(0, hum)), vel ** 1.3 * .5 / (np.abs(x).max() + 1e-6) * luck.uniform(.92, 1.05), pan)
    def pat(s, bus, name, bar, marks, vel=.7, step=.5, pan=0., **k):
        """'X' hard, 'x' as usual, 'o' soft."""
        for i, c in enumerate(marks.replace(' ', '')):
            if c != '.': s.hit(bus, name, bar, i * step, vel * {'X': 1, 'x': .76, 'o': .46}[c], pan, **k)
    def roll(s, bus, bar, beat, secs, vel=.5, pan=0.):
        """A cymbal that swells up to a beat."""
        y = rolled(secs); s.on(bus).put(np.stack([y, np.roll(y, 311)], 1).astype('f4'), max(0, s.at(bar, beat) - secs), vel * .5, pan)
    def get(s, *buses): return sum(s.on(b).b[:int((s.secs + PRE) * SR)] for b in buses)

def room(x, wet=.3, secs=2., bright=5200, low=170): return x + wet * reverb(x, secs, .022, bright, low)
def reedy(x):
    """An accordion from across a yard: its buzz taken down, its chest left in."""
    return eq(shelf(eq(x, 2900, -7, .55), 4500, -5), 420, 2.5, .7)
def warm(x): return lp(eq(x, 260, 1.2, .7), 11000, 1)

# ---- to files
def encode(x, name, q):
    """At the rate the game decodes to. `x` has half a second more at each end than is wanted, for the filter to run in on."""
    os.makedirs(OUT, exist_ok=True); y = signal.resample_poly(x, 320, 441, axis=0).astype('f4')[RATE // 2:-RATE // 2]; f = OUT + name
    sf.write(f + '.wav', y, RATE)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f + '.wav', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', str(q), f + '.mp3'], check=True)
    os.remove(f + '.wav'); return y

def fold(x, seconds):
    """Whatever rings past the end comes round to the start."""
    L = int(round(seconds * SR)); o = np.zeros((L, 2), 'f4')
    for i in range(0, len(x), L): o[:min(L, len(x) - i)] += x[i:i + L]
    return np.roll(o, -int(PRE * SR), 0)
def soft(y, top=.62):
    a = np.abs(y); return np.where(a < top * .7, y, np.sign(y) * (top * .7 + top * .3 * np.tanh((a - top * .7) / (top * .3)))).astype('f4')

LV = (-26.5, -25.5, -22.5, -20.)
def loop(name, seconds, stems, lv=LV, q=(5, 5, 5, 6)):
    """The layers, quietest first, each at its loudness. Any number of them together fit under the top."""
    st = [soft(y * 10 ** ((l - lufs(y)) / 20)) for y, l in ((fold(hp(x, 30), seconds), l) for x, l in zip(stems, lv))]
    full = sum(st); g = min(1, .93 / np.abs(full).max()); p = int((PAD + .5) * SR)
    for i, y in enumerate(st): encode(np.vstack([y[-p:], y, y[:p]]) * g, '%s-%d' % (name, i + 1), q[i])
    print(name, 'loop %.5f s' % (len(full) / SR), 'LUFS as layers join', [round(float(lufs(sum(st[:i + 1]) * g)), 1) for i in range(len(st))], 'gain %.2f, peak %.2f' % (g, np.abs(full).max() * g), flush=True)
    return [y * g for y in st]
def once(name, x, seconds, level=-16.5, q=4, fade=0.):
    """Something heard once through. It begins on its first beat, PAD in. One that doesn't fade by itself goes on for as long after its last, as the game needs a moment to fade it."""
    a = int((PRE - PAD - .5) * SR); x = np.vstack([np.zeros((max(0, -a), 2), 'f4'), hp(x, 30)[max(0, a):]])[:int((seconds + PAD * (1 if fade else 2) + 1) * SR)]
    if fade: e = np.ones(len(x)); k = int(fade * SR); z = int((seconds + PAD + .5) * SR); e[z - k:z] = np.linspace(1, 0, k) ** 1.6; e[z:] = 0; x = x * e[:, None].astype('f4')
    x = soft(x * 10 ** ((level - lufs(x)) / 20), .92)
    encode(x, name, q); print(name, '%.2f s, LUFS %.1f, peak %.2f' % (seconds, lufs(x), np.abs(x).max()), flush=True)
    return x[int((PAD + .5) * SR):]

def main(**parts):
    """Makes the parts named, or all of them side by side."""
    if sys.argv[1:]:
        for p in sys.argv[1:]: parts[p]()
    else: sys.exit(max(p.wait() for p in [subprocess.Popen([sys.executable, sys.argv[0], p]) for p in parts]))
