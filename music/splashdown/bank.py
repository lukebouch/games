"""The instruments of Splashdown's band: web/games/splashdown/sound/bank/*.mp3, and bank.ts, which says where each note is in them. See README.md."""
import glob, os, re, subprocess, sys
import numpy as np, soundfile as sf
from scipy import signal
import tinysoundfont

HERE = os.path.dirname(os.path.abspath(__file__))
DL = os.environ.get('DL', os.path.join(HERE, 'dl'))
OUT = os.path.join(HERE, '../../web/games/splashdown/sound')
CO, VC = DL + '/VSCO-2-CE/', DL + '/VCSL/'
SR = 44100       # what the sources are worked on at
RATE = 32000     # what the files are at
MARK = 0.1       # seconds in, a click to find each file's true beginning by, whatever a decoder adds before it
FIRST = 0.2      # seconds in, where the first note begins
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

# ---- sources
def load(path):
    x, sr = sf.read(path, dtype='float64', always_2d=True)
    x = x.mean(1)
    if sr != SR: x = signal.resample_poly(x, SR, sr)
    e = np.abs(x); on = int(np.argmax(e > e.max() * 0.03))
    return x[max(0, on - int(.003 * SR)):]

def spectrum(x, n=1 << 17):
    y = x[int(.12 * SR):int(.12 * SR) + 32768]
    if len(y) < 6000: y = x[:16384]
    return np.abs(np.fft.rfft(y * np.hanning(len(y)), n)), n

def pitch_of(x, name):
    """The MIDI note it truly sounds, given its name, whose octave may be wrong."""
    S, n = spectrum(x); best = None
    for octave in (-24, -12, 0, 12, 24, 36):
        for fine in np.arange(-.7, .71, .05):
            f = 440 * 2 ** ((name + octave + fine - 69) / 12)
            if not 28 < f < 5000: continue
            def at(ks):
                i = (ks * f * n / SR).astype(int); i = i[i < len(S) - 9]
                return np.sqrt(np.array([S[j - 2:j + 3].max() for j in i])) if len(i) else np.zeros(1)
            on, off = at(np.arange(1, 9)), at(np.arange(1, 8) - .5)
            s = (on / np.arange(1, len(on) + 1) ** .5).sum() - .8 * (off / np.arange(1, len(off) + 1) ** .5).sum()
            if best is None or s > best[0]: best = (s, name + octave + fine, f)
    # Closer, by the strongest of its first four partials.
    f = best[2]; peaks = []
    for h in range(1, 5):
        i = int(h * f * n / SR); w = max(3, int(i * .02)); j = i - w + int(np.argmax(S[i - w:i + w + 1]))
        if j < 2 or j > len(S) - 3: continue
        a, b, c = np.log(S[j - 1:j + 2] + 1e-12); d = .5 * (a - c) / (a - 2 * b + c)
        peaks.append((S[j], (j + d) * SR / n / h))
    top = max(p[0] for p in peaks); f = next(q for p, q in peaks if p > .3 * top)
    return 69 + 12 * np.log2(f / 440)

def note_name(path):
    m = [t for t in re.split(r'[_ .]', os.path.basename(path)) if re.match(r'^[A-G]#?-?\d$', t)]
    return NAMES[m[0][0]] + ('#' in m[0]) + 12 * (int(m[0][-1]) + 1)

def recorded(folder, pattern='.'):
    """A folder of recordings, one of each note: asked for a note, the nearest one brought to it."""
    files = {}
    for p in sorted(glob.glob(glob.escape(folder) + '/*.wav')):
        if re.search(pattern, os.path.basename(p)): files.setdefault(note_name(p), p)
    assert files, folder
    sounds = [(pitch_of(load(p), n), p) for n, p in files.items()]
    # Most agree on how far out the names are. One that doesn't was heard wrong.
    out = [round((m - note_name(p)) / 12) for m, p in sounds]; usual = max(set(out), key=out.count)
    sounds = [(m, p) for (m, p), o in zip(sounds, out) if o == usual]
    print('   ', os.path.basename(folder), 'octave', usual, 'notes', [round(m, 2) for m, _ in sorted(sounds)])
    def get(n):
        m, p = min(sounds, key=lambda s: abs(s[0] - n))
        return stretch(load(p), 2 ** ((n - m) / 12))
    return get

def stretch(x, r):
    if abs(r - 1) < 1e-4: return x
    # Up is through a low pass first, so that nothing folds back.
    if r > 1.02: x = signal.sosfiltfilt(signal.butter(8, min(.99, .97 / r), output='sos'), x)
    t = np.arange(int((len(x) - 2) / r)) * r; i = t.astype(int); f = t - i
    return x[i] * (1 - f) + x[i + 1] * f

_synth = None
def soundfont(preset, vel=80, bank=0, hold=6.0, tail=1.5, drums=False):
    def get(n):
        global _synth
        if _synth is None:
            _synth = tinysoundfont.Synth(samplerate=SR); _synth.id = _synth.sfload(DL + '/ms.sf2')
        s = _synth; s.sounds_off()
        if drums: s.program_change(9, preset, True); ch = 9
        else: s.program_select(0, s.id, bank, preset); ch = 0
        s.noteon(ch, int(n), vel)
        a = np.frombuffer(s.generate(int(hold * SR)), 'f4').reshape(-1, 2).mean(1).astype('f8')
        s.noteoff(ch, int(n))
        b = np.frombuffer(s.generate(int(tail * SR)), 'f4').reshape(-1, 2).mean(1).astype('f8')
        x = np.concatenate([a, b]); e = np.abs(x); assert e.max() > 1e-5, (preset, n)
        return x[max(0, int(np.argmax(e > e.max() * .02)) - int(.002 * SR)):]
    return get

# ---- shaping
def loudness(x):
    """Of its loudest 0.3 s, roughly as heard: with the bottom taken down and the presence brought up."""
    y = signal.sosfilt(signal.butter(1, 180, 'high', fs=SR, output='sos'), x); y = y + .6 * signal.sosfilt(signal.butter(1, 1800, 'high', fs=SR, output='sos'), y)
    w = int(.3 * SR); y = np.pad(y, (0, max(0, w - len(y)))); c = np.cumsum(np.concatenate([[0], y * y]))
    return np.sqrt((c[w:] - c[:-w]).max() / w) + 1e-9

def ends(x, head=.002, tail=.05):
    x = x.copy(); a, b = int(head * SR), min(len(x) // 2, int(tail * SR))
    x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return x

def struck(x, secs):
    x = x[:int(secs * SR)]
    return ends(x, tail=min(secs * .45, .5)), 0

def level(x, at):
    """Holds the loudness still from `at` seconds on, so that what is looped doesn't pump."""
    w = int(.12 * SR); e = np.sqrt(np.convolve(x * x, np.hanning(2 * w) / w, 'same')) + 1e-9; i = int(at * SR)
    want = np.median(e[i:i + int(1.8 * SR)]); g = np.ones(len(x)); g[i:] = np.clip(want / e[i:], .3, 3)
    k = int(.25 * SR); g[max(0, i - k):i] = np.linspace(1, g[i], min(i, k))
    return x * g

def held(x, start, length):
    """One that goes on as long as it is held: from `start` seconds it is made to run round in a loop about `length` long."""
    x = level(x, start); fade = int(.35 * SR); a = int(start * SR) + fade
    b0, span = a + int(length * SR), int(.045 * SR)
    b0 = min(b0, len(x) - span - 1)
    assert b0 - a > .5 * SR, 'too short to loop: %.2f' % (len(x) / SR)
    # Where the end best lines up with the beginning.
    head = x[a - fade:a]; long = x[b0 - fade - span:b0 + span]
    c = signal.correlate(long, head, 'valid'); sq = np.cumsum(np.concatenate([[0], long * long])); c = c / np.sqrt(sq[fade:] - sq[:-fade] + 1e-9)
    k = int(np.argmax(c)); r = c[k] / (np.sqrt((head * head).sum()) + 1e-9); b = b0 - span + k
    y = x[:b].copy(); t = np.linspace(0, 1, fade)
    # The more alike they are, the less the crossfade has to be propped up in the middle.
    r = float(np.clip(r, 0, 1)); up, down = t, 1 - t; prop = np.sqrt(up ** 2 + down ** 2 + 2 * r * up * down)
    y[b - fade:b] = (x[b - fade:b] * down + x[a - fade:a] * up) / prop
    y[:int(.002 * SR)] *= np.linspace(0, 1, int(.002 * SR))
    return y, a

def soften(hz, order=1): return lambda x: signal.sosfilt(signal.butter(order, hz, fs=SR, output='sos'), x)
def cut(hz): return lambda x: signal.sosfilt(signal.butter(2, hz, 'high', fs=SR, output='sos'), x)
def tremolo(hz, deep): return lambda x: x * (1 - deep * (.5 - .5 * np.cos(2 * np.pi * hz * np.arange(len(x)) / SR)))

# ---- the band
A, S, B, W, K = VC + 'Aerophones/', VC + 'Idiophones/Struck Idiophones/', CO + 'Brass/', CO + 'Woodwinds/', CO + 'Strings/'
E = A + 'Edge-blown Aerophones/'
def span(low, high, step=4): return range(low, high + 1, step)
# name: the source, its notes, how long each rings or (where its loop starts, how long that is), anything done to it, and how fast it dies away once let go
BAND = {
    'guitar': (lambda: soundfont(24, 70), span(40, 76), 2.3, None, .25),
    'steel': (lambda: soundfont(25, 74), span(40, 72), 1.9, None, .18),
    'twang': (lambda: soundfont(27, 84), span(34, 70), 2.4, lambda x: tremolo(5.4, .42)(cut(70)(x)), .2),
    'slide': (lambda: soundfont(26, 78, 8), span(45, 73), 2.4, None, .22),
    'banjo': (lambda: soundfont(105, 78), span(50, 78), 1.1, None, .12),
    'strumstick': (lambda: recorded(VC + 'Chordophones/Composite Chordophones/Strumstick/Finger', '_vl2_'), span(50, 78), 1.5, None, .15),
    'zither': (lambda: recorded(VC + 'Chordophones/Zithers/Dan Tranh/Vibrato', '_mf_'), span(53, 89), 2.4, None, .35),
    'harp': (lambda: recorded(VC + 'Chordophones/Composite Chordophones/Folk Harp', '_v2_'), span(46, 90), 2.3, None, .5),
    'piano': (lambda: soundfont(0, 56, 8), span(38, 86), 2.6, soften(5200), .3),
    'pizz': (lambda: soundfont(45, 76), span(38, 82), .7, None, .2),
    'bass': (lambda: soundfont(32, 84), span(28, 52), 1.5, None, .12),
    'tuba': (lambda: recorded(B + 'Tuba/stac', '_v2_'), span(30, 50), .7, None, .1),
    'marimba': (lambda: recorded(S + 'Marimba', r'(?i)(v|vl)?2?'), span(45, 85), 1.0, None, .3),
    'balafon': (lambda: recorded(S + 'Balafon/Soft Mallet', '_vl2_'), span(49, 81), .8, None, .3),
    'kalimba': (lambda: soundfont(108, 80), span(55, 83), 1.3, None, .4),
    'chimes': (lambda: recorded(S + 'Hand Chimes', '^sus_'), span(48, 88), 2.6, None, .8),
    'glock': (lambda: soundfont(9, 66), span(72, 100), 1.5, None, .6),
    'vibes': (lambda: soundfont(11, 66), span(53, 85), 2.6, None, .5),
    'steelpan': (lambda: soundfont(114, 78), span(52, 88), 1.6, soften(7000), .5),
    'timpani': (lambda: soundfont(47, 84), span(36, 52), 1.9, None, .5),
    'spicc': (lambda: recorded(K + 'Cello Section/spic', '_v1_'), span(36, 64), .5, None, .12),

    'strings': (lambda: soundfont(49, 72, hold=8), span(36, 88, 5), (1.2, 2.2), soften(6500), .8),
    'choir': (lambda: soundfont(52, 64, hold=8), span(48, 78, 5), (.9, 2.0), None, .9),
    'horn': (lambda: recorded(B + 'F Horn/sus', '_v2_'), span(43, 75), (.7, 1.5), None, .3),
    'trumpet': (lambda: recorded(B + 'Trumpet/susvib'), span(54, 82), (.6, 1.2), None, .18),
    'trombone': (lambda: recorded(B + 'Tenor Trombone/sus', '_v2_|_v1_'), span(34, 62), (.6, 1.2), None, .25),
    'flute': (lambda: recorded(W + 'Flute/susvib'), span(60, 88), (.7, 1.4), None, .2),
    'clarinet': (lambda: recorded(W + 'Clarinet/susLong', '_v1_'), span(50, 82), (.7, 1.6), None, .16),
    'whistle': (lambda: soundfont(78, 80, hold=6), span(66, 94), (.5, 1.4), None, .14),
    'recorder': (lambda: recorded(E + 'Baroque Soprano Recorder/Sustain'), span(70, 94), (.5, 1.3), None, .12),
    'bamboo': (lambda: soundfont(77, 76, hold=6), span(51, 87), (.8, 1.6), None, .25),
    'fiddle': (lambda: recorded(K + 'Solo Violin/Arco Vib', '_p.wav'), span(55, 87), (.6, 1.3), None, .16),
    'concertina': (lambda: soundfont(23, 74, hold=6), span(45, 81), (.6, 1.6), None, .12),
    'harmonica': (lambda: recorded(A + 'Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib'), span(54, 86), (.6, 1.4), None, .14),
    'organ': (lambda: recorded(E + 'Renaissance Organ/Full'), span(46, 90), (.6, 1.4), None, .12),
    'pipes': (lambda: soundfont(19, 76, hold=8), span(36, 88), (.8, 2.0), None, .35),
}
D = VC + 'Membranophones/Struck Membranophones/'
def one(path): return lambda: load(glob.glob(path if '*' in path else glob.escape(path))[0])
def kit(preset, key, vel=80): return lambda: soundfont(preset, vel, drums=True, hold=2)(key)
# Struck things with no note: where each comes from, and how long it rings.
DRUMS = {
    'frame': (one(D + 'Frame Drum/HDrumL_Hit_v2_rr1_Sum.wav'), 1.2), 'frame2': (one(D + 'Frame Drum/HDrumL_Hit_v2_rr2_Sum.wav'), 1.2),
    'frameMute': (one(D + 'Frame Drum/HDrumL_HitMuted_v2_rr1_Sum.wav'), .4), 'frameHigh': (one(D + 'Frame Drum/HDrumS_Hit_v2_rr1_Sum.wav'), .8), 'frameTap': (one(D + 'Frame Drum/HDrumS_HitMuted_v2_rr1_Sum.wav'), .3),
    'shake': (one(S + 'Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'), .25), 'shake2': (one(S + 'Shaker, Small/Mid_ShakerDouble_Up_rr1.wav'), .25), 'cabasa': (one(S + 'Cabasa/Cabasa1_Hit_rr1_Mid.wav'), .25),
    'wood': (one(S + 'Woodblock/wood_click_mp.wav'), .25), 'wood2': (one(S + 'Woodblock/wood_click3_vl1.wav'), .25), 'claves': (one(S + 'Claves/Claves1_Hit_v2_rr1_Mid.wav'), .3),
    'log': (one(S + 'Slit Drum/LogDrumLo_MedM_v2_rr1_Sum.wav'), .6), 'logHigh': (one(S + 'Slit Drum/LogDrumHi_MedM_v2_rr1_Sum.wav'), .5),
    'tamb': (one(S + 'Tambourine 1/Tamb1_Hit_v1_rr1_Mid.wav'), .4), 'jingle': (one(S + 'Tambourine 1/Tamb1_Shake_rr1_Mid.wav'), .4), 'sleigh': (one(S + 'Sleigh Bells/Sleighbells_Hit_rr1_Mid.wav'), .5),
    'triangle': (one(S + 'Triangles/Triangle1_Hit_v1_rr1_Mid.wav'), 1.6), 'triangleMute': (one(S + 'Triangles/Triangle1_HitFM_v1_rr1_Mid.wav'), .3), 'finger': (one(S + 'Finger Cymbals/Fing_Cymb.wav'), 1.8),
    'conga': (one(D + 'Conga/Conga_HitN_v2_rr1_Sum.wav'), .6), 'congaHigh': (one(D + 'Conga/Quinto_HitN_v2_rr1_Sum.wav'), .5), 'congaTap': (one(D + 'Conga/Quinto_HitFM1_v1_rr1_Sum.wav'), .25),
    'darbuka': (one(D + 'Darbuka/Darbuka_1_hit_vl1_rr1.wav'), .5), 'darbukaTap': (one(D + 'Darbuka/Darbuka_3_hit_vl1_rr1.wav'), .3),
    'cajon': (one(S + 'Cajon/Cajon_hit1_mp_rr1.wav'), .4), 'cajonHigh': (one(S + 'Cajon/Cajon_hit2_mp_rr1.wav'), .3),
    'brush': (kit(40, 38, 70), .3), 'brush2': (kit(40, 40, 70), .35), 'softKick': (kit(40, 36, 76), .4), 'ride': (kit(40, 51, 60), 1.0), 'castanet': (kit(48, 85, 80), .3),
    'snare': (one(D + 'Snare Drum, Rope Tension/RopeSnare_stick_Main_vl1_rr1.wav'), .35), 'snare2': (one(D + 'Snare Drum, Rope Tension/RopeSnare_stick_Main_vl1_rr2.wav'), .35),
    'boom': (one(D + 'Bass Drum 1/BDrumNew_hit_v2_rr1_Sum.wav'), 1.4), 'tom': (one(D + 'Tom 2/Mallet/*v2_rr1*.wav'), 1.0), 'tomHigh': (one(D + 'Tom 1/Mallet/TomH_HitM_v2_rr1_Mid.wav'), .9),
    'taiko': (one(CO + 'VSCO 1 Percussion/drums/other/ethnic/giant/mallet/*.wav'), 1.8), 'taiko2': (lambda: soundfont(116, 84, hold=1.5)(45), 1.4),
    'swell': (one(S + 'Suspended Cymbal 1/susCymb1_cresc_2s.wav'), 4.0), 'cymbal': (one(S + 'Suspended Cymbal 1/susCymb1_hit_pp1.wav'), 3.0), 'crash': (one(S + 'Suspended Cymbal 1/susCymb1_hit_f1.wav'), 3.4),
    'gong': (one(S + 'Gong 1/gong_mf.wav'), 5.0), 'gongLow': (lambda: stretch(load(S + 'Gong 1/gong_p.wav'), .62), 5.5), 'bowl': (one(S + 'Hand Bells, Nepalese/HB_1.wav'), 4.0),
    'tree': (one(S + 'Mark Trees/Legacy/windchimes_slowDesc1.wav'), 3.2), 'guiro': (one(S + 'Guiro/Guiro_Fast_rr1_Mid.wav'), .4), 'flexatone': (one(S + 'Flexatone/flexatone1.wav'), 1.4),
}

# Players of short low notes don't agree on them. How many hundredths of a semitone sharp each of these was recorded.
CENTS = {'tuba': {30: 12, 34: 5, 38: 27, 42: -32, 46: 16, 50: -6}, 'spicc': {36: 24, 40: -14, 44: 15, 48: 13, 52: 28, 56: -14}}

def encode(name, notes, quality=5):
    """One after another in a file. Gives where each is, in samples at RATE from the click."""
    out = [np.zeros(int(FIRST * SR))]; out[0][int(MARK * SR)] = .8; at = len(out[0]); where = []
    for n, (x, loop) in notes:
        f = RATE / SR; where += [n, round((at - MARK * SR) * f), round(len(x) * f), round(loop * f)]
        gap = np.zeros(int(.06 * SR))
        # What a loop goes on to, so that the coder doesn't hear it stop dead there.
        if loop: more = x[loop:loop + int(.03 * SR)]; gap[:len(more)] = more * np.linspace(1, 0, len(more))
        out += [x, gap]; at += len(x) + len(gap)
    y = signal.resample_poly(np.concatenate(out), RATE, SR); peak = np.abs(y).max()
    assert peak < 1.2, (name, peak)
    wav = os.path.join(OUT, 'bank', name + '.wav'); sf.write(wav, np.clip(y, -.99, .99), RATE)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-ac', '1', '-c:a', 'libmp3lame', '-q:a', str(quality), wav[:-3] + 'mp3'], check=True)
    os.remove(wav)
    print('%-11s %3d notes %5.1f s %4d KB' % (name, len(where) // 4, len(y) / RATE, os.path.getsize(wav[:-3] + 'mp3') // 1000), flush=True)
    return where

def instrument(name):
    source, notes, ring, change, _ = BAND[name]; get = source(); made = []
    for n in notes:
        x = stretch(get(n), 2 ** (-CENTS.get(name, {}).get(n, 0) / 1200))
        if change: x = change(x)
        x, loop = held(x, *ring) if isinstance(ring, tuple) else struck(x, ring)
        # Every note of every instrument is as loud as the next: how loud each plays is the score's business.
        g = min(.09 / loudness(x), .9 / np.abs(x).max())
        made.append((n, (x * g, loop)))
    return made

def drums():
    made = []
    for i, (name, (get, ring)) in enumerate(DRUMS.items()):
        x, _ = struck(get(), ring); made.append((i, (x * min(.09 / loudness(x), .85 / np.abs(x).max()), 0)))
    return made

if __name__ == '__main__':
    only = sys.argv[1:]; index = {}; os.makedirs(os.path.join(OUT, 'bank'), exist_ok=True); path = os.path.join(OUT, 'bank.ts')
    if only:
        for m in re.finditer(r"^  (\w+): \{ let: ([\d.]+), notes: \[([\d, ]*)\]", open(path).read(), re.M): index[m[1]] = (float(m[2]), [int(v) for v in m[3].split(',')])
    for name in [*BAND, 'drums']:
        if only and name not in only: continue
        index[name] = (.05, encode(name, drums())) if name == 'drums' else (BAND[name][4], encode(name, instrument(name)))
    lines = ['  %s: { let: %s, notes: [%s] },' % (n, index[n][0], ', '.join(map(str, index[n][1]))) for n in [*BAND, 'drums'] if n in index]
    open(path, 'w').write(f"""// Made by music/splashdown/bank.py: the band's instruments, and where each of their notes is in their file. Don't change it by hand.

/** Samples a second in the files, and how far into each its click is, in seconds. Notes are counted from the click, as decoders differ in how much they add before the beginning. */
export const RATE = {RATE}, MARK = {MARK};
/** `let` is how long a note takes to die away once let go, in seconds. `notes` is four numbers each: its MIDI note, where it starts and how long it is, in samples, and how far into it its loop starts, or 0 if it only rings. */
type Instrument = {{ let: number; notes: readonly number[] }};
export const BANK = {{
{chr(10).join(lines)}
}} as const satisfies Record<string, Instrument>;
export type Instruments = keyof typeof BANK;
/** What each of the drums' notes is. */
export const DRUMS = [{', '.join("'%s'" % d for d in DRUMS)}] as const;
export type Drum = (typeof DRUMS)[number];
""")
