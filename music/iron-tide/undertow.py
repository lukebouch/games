"""Undertow — Iron Tide, D minor, 12/8. The dotted quarter is 96 bpm."""
from pathlib import Path
import sys
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'paintball'))
from stems import Loop
from eng import SR, bell, comp, hp, lufs, nm, reverb, shelf
from render import PAD, PRE, enc, fold

OUT = HERE / 'out'
OUT.mkdir(exist_ok=True)

# Bass, fifth, then a close voicing for the strings. A bar is twelve eighths.
CHORDS = {
    'Dm': 'D2 A2 D3 F3 A3 D4',
    'Bb': 'Bb1 F2 D3 F3 Bb3 D4',
    'F':  'F2 C3 F3 A3 C4 F4',
    'C':  'C2 G2 E3 G3 C4 E4',
    'Gm': 'G2 D3 G3 Bb3 D4 G4',
    'A':  'A2 E3 A3 C#4 E4 A4',
}
# The horn call climbs out of the low register. Violins answer it, then
# the cellos take it below deck for eight bars before the full reprise.
CALL = [
    'D3:3 A3:2 D4:4 C4:1 A3:2', 'Bb3:5 A3:1 F3:3 r:3',
    'F3:2 A3:1 C4:3 F4:3 E4:2 C4:1', 'G3:6 r:3 G3:2 A3:1',
    'Bb3:3 D4:2 F4:1 G4:3 F4:2 D4:1', 'A3:5 F3:1 D3:3 r:3',
    'F3:3 Bb3:3 D4:4 C4:1 Bb3:1', 'A3:6 E3:3 A3:2 C#4:1',
]
ANSWER = [
    'D4:5 F4:1 A4:3 G4:2 F4:1', 'E4:3 G4:2 E4:1 C4:4 r:2',
    'D4:2 F4:1 Bb4:3 A4:2 G4:1 F4:3', 'C4:6 r:3 A3:2 C4:1',
    'D4:3 G4:3 F4:2 D4:1 Bb3:3', 'A3:2 C4:1 D4:6 F4:3',
    'E4:3 G4:3 C5:3 G4:2 E4:1', 'A4:6 E4:3 C#4:3',
]
REPRISE = CALL[:4] + [
    'D4:3 F4:2 G4:1 A4:4 G4:1 F4:1', 'G4:5 F4:1 D4:3 Bb3:3',
    'A3:3 D4:2 E4:1 F4:3 E4:2 D4:1', 'C#4:6 A3:3 r:3',
]
SECTIONS = [
    ('Dm Bb F C Gm Dm Bb A', CALL, 'horn'),
    ('Dm C Bb F Gm Dm C A', ANSWER, 'vln'),
    ('Dm Bb F C Gm Dm Bb A', CALL, 'vc'),
    ('Dm Bb F C Bb Gm Dm A', REPRISE, 'horn'),
]


def write_score():
    song = Loop(288, 12, 32)
    for section, (chords, tune, lead) in enumerate(SECTIONS):
        for i, name in enumerate(chords.split()):
            bar = section * 8 + i
            root, fifth, low, mid, high, top = map(nm, CHORDS[name].split())
            quiet = section == 2 and i < 4
            beats = song.mel('call', lead, bar, tune[i], .57 if quiet else .65,
                             -.17, leg=.98, att=.025, rel=.27)
            assert beats == 12
            song.n('sea', 'cb', root, bar, 0, 11.5, .6, .1, .07, .42)
            song.n('sea', 'vla', [mid+12, high+12], bar, 0, 11.6, .36, .28, .32, .44)
            if i == 0:
                song.n('sea', 'chimes', 74, bar, 0, 12, .36, -.4)
            # Let the harp carry the pulse through the break.
            if quiet or i % 2:
                for t, p in zip([0, 2, 3, 5, 6, 9], [low, high, top, mid+12, high+12, top]):
                    song.n('sea', 'harp', p, bar, t, 3, .49 if quiet else .36, -.48)
            if not quiet:
                for t, p in [(0, root), (2, fifth), (3, low), (6, root), (8, low), (9, fifth)]:
                    song.n('pulse', 'vcS', p+12 if p < 36 else p, bar, t, 1.3,
                           .64 if t % 3 == 0 else .45, .25)
                song.pat('pulse', 'frL', bar, 'X..o..x.o..o' if i % 2 else 'X....oX..x..', .64, 1)
                song.h('pulse', 'bd2', bar, 0, .53 if i % 2 else .72)
            if i == 7:
                song.h('pulse', 'cresc', bar, 2.4, .32, -.3)
                song.pat('pulse', 'ropel', bar, '......x.oxxx', .46, 1, .35)

            # The second layer shares the harmony and downbeats, so it can
            # fade in at any point without restarting the phrase.
            for t, p in enumerate([low, high, mid, low, mid, high, low, top, high, mid, high, mid]):
                song.n('drive', 'vlaS', p+12, bar, t, .84, .62 if t % 3 == 0 else .45, .35)
            for t in (0, 6):
                song.n('drive', 'tbnS', [root, fifth], bar, t, 2.1, .65, .16)
                song.n('drive', 'cbS', root, bar, t, 2, .78, .1)
            if section == 1:
                song.n('lift', 'horn', [low, high], bar, 0, 10, .65, -.3, .14)
                song.mel('lift', 'vln', bar, tune[i], .49, -.42, tr=12)
            else:
                song.mel('lift', 'vln', bar, tune[i], .65, -.42, tr=12, att=.04)
                if section == 3:
                    song.mel('lift', 'tpt', bar, tune[i], .43, .2)
            song.pat('drums', 'taiko', bar, 'X.x...X..x.x' if i % 2 else 'X....xX.xX..', .81, 1, -.18)
            song.pat('drums', 'rope', bar, '...X.o...Xox' if i != 7 else 'X..X.xXoxXxx', .62, 1, .28)
            if i in (3, 7):
                for j in range(6):
                    song.h('drums', 'ropel', bar, 9 + j/2, .3 + .07*j, .28)
            if i == 0:
                song.h('drums', 'clash', bar, 0, .45)
    return song


def level(x, target):
    return x * 10**((target - lufs(x))/20)


def hall(x, wet=.48):
    return x + wet * reverb(x, 2.8, .028, 5300)


def loops():
    s = write_score()
    base = hall(level(s.get('sea'), -24) + level(s.get('call'), -21), .62)
    base += hall(level(s.get('pulse'), -24), .32)
    action = hall(level(s.get('drive'), -23) + level(s.get('lift'), -23))
    action += hall(level(s.get('drums'), -24), .35)
    layers = []
    for mix, target in [(base, -19), (action, -19)]:
        mix = shelf(bell(hp(mix, 35), 320, -2), 3500, 2)
        loop = fold(comp(mix, -16, 2), s.len)
        layers.append(.72 * np.tanh(level(loop, target) / .72))

    gain = min(1, .92 / np.abs(sum(layers)).max())
    pad = round(PAD * SR)
    for name, layer in zip(['undertow', 'swell'], layers):
        enc(gain * np.vstack([layer[-pad:], layer, layer[:pad]]), str(OUT / name))
    print('Loop', s.len, 'seconds, LUFS at sea and in action',
          lufs(gain*layers[0]), lufs(gain*sum(layers)))
    return [gain * layer for layer in layers]


def cue(s, name, seconds, fade):
    start = round((PRE - .05) * SR)
    x = hall(s.get('tune'))[start:start+seconds*SR]
    n = round(fade * SR)
    x[-n:] *= np.linspace(1, 0, n)[:, None]
    x = .88 * np.tanh(level(hp(x, 35), -17) / .88)
    enc(x, str(OUT / name))
    return x


def signal():
    s = Loop(60, 3, 1)
    for beat, p in enumerate([38, 45, 57]):
        s.n('tune', 'horn', p, 0, beat, .85, .55 + .05*beat, -.2)
        s.h('tune', 'bd2', 0, beat, .62)
        s.n('tune', 'chimes', 74, 0, beat, 1, .4, .2)
    s.n('tune', 'vcT', [38, 45], 0, 0, 2.9, .48, .2, .55)
    for j in range(12):
        s.h('tune', 'ropel', 0, 2 + j/12, .17 + .043*j, .28)
    return cue(s, 'signal', 3, .09)


def ending(win):
    s = Loop(288, 12, 2)
    if win:
        s.mel('tune', 'horn', 0, 'D3:2 A3:1 D4:2 F#4:1 A4:6', .75, -.25)
        s.mel('tune', 'vln', 0, 'D4:2 A4:1 D5:2 F#5:1 A5:6', .62, -.3)
        s.h('tune', 'clash', 0, 6, .43)
        s.n('tune', 'tpt', [62, 66], 0, 6, 5, .54, .2)
    else:
        s.mel('tune', 'horn', 0, 'A3:3 F3:3 D3:6', .56, -.2)
        s.n('tune', 'chimes', 74, 0, 6, 9, .42)
    s.h('tune', 'bd', 0, 0, .8)
    s.n('tune', 'vc', [38, 45, 50], 0, 0, 12, .6, .22)
    s.n('tune', 'tbn', [38, 45], 0, 6, 5, .65 if win else .43, .15)
    return cue(s, 'victory' if win else 'draw', 4, 1.4)


if __name__ == '__main__':
    base, action = loops()
    intro, win = signal(), ending(True)
    ending(False)
    # One minute at sea, closing on a rival and breaking away before the finale.
    t = np.arange(60 * SR) / SR
    mix = np.interp(t, [0, 10, 18, 29, 35, 45, 50], [0, 0, .65, .65, 0, 0, 1])
    play = base[:len(t)] + action[:len(t)] * mix[:, None]
    play[-882:] *= np.linspace(1, 0, 882)[:, None]
    enc(np.vstack([intro, play, win]), str(OUT / 'preview'), 2)
