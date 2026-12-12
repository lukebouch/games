"""Crosstown • Midtown, 128 bpm, F minor. All sounds synthesized here."""
import numpy as np
from eng import SR, Track, hz, hp, lp, reverb, duck
from render import PRE, finish

beat = 60 / 128
length = 32 * 4 * beat
rng = np.random.default_rng(128)
keys, bass, kit, lead, rush, end = [Track(length if i < 5 else 7) for i in range(6)]

def time(seconds):
    return np.arange(round(seconds * SR)) / SR

def play(track, at, x, level, pan=0):
    track.put(x[:, None], PRE + beat * at, level, pan)

def note(track, at, midi, beats, level, pan=0):
    d = beats * beat
    t = time(d + .36)
    p = 2 * np.pi * hz(midi) * t
    attack, release = .008, .055
    if track is bass:
        # A short, bright edge on a round octave bass.
        x = np.tanh(1.5*np.sin(p) + .65*np.sin(2*p) + .45*np.exp(-15*t)*np.sin(4*p))
        release = .025
    elif track is rush:
        x = sum(np.sin(k*p*r)/k for k in range(1, 8) for r in (.996, 1.004))
        x *= .35 + .65*np.exp(-9*t)
    else:
        # Electric keys and a brighter, gently bending mallet lead.
        bright = track is lead or track is end
        if bright:
            p += .055*np.sin(32*t) - .45*np.exp(-45*t)
        x = np.sin(p + (1.45 if bright else .65)*np.exp(-7*t)*np.sin(2.005*p))
        x += .32*np.sin(1.003*p) + .18*np.sin(2*p)
        x *= np.exp((-2.6 if bright else -1.35)*t)
        release = .085
    env = np.minimum(1, t/attack) * np.exp(-np.maximum(0, t-d)/release)
    play(track, at, x*env, level, pan)

def drum(track, at, voice, level, pan=0):
    t = time(.55)
    noise = rng.standard_normal(len(t))
    if voice == 'kick':
        x = np.sin(2*np.pi*(52*t + 2.6*(1-np.exp(-55*t)))) * np.exp(-10*t)
        x += .13*noise*np.exp(-240*t)
    elif voice == 'tom':
        x = np.sin(2*np.pi*(104*t - .8*np.exp(-50*t))) * np.exp(-14*t)
    elif voice == 'snare':
        x = .62*np.sin(2*np.pi*(181*t-.6*np.exp(-75*t)))*np.exp(-23*t)
        x += hp(lp(noise, 9400), 1150)*np.exp(-17*t)
    else:
        x = hp(noise, 7700) * np.exp((-14 if voice == 'open' else -65)*t)
    play(track, at, x*np.minimum(1,t*900), level, pan)

# Bass and close voicings, with the ninth moving against the top line.
fm = (29, [56, 60, 63, 67])
db = (37, [56, 60, 61, 65])
ab = (32, [55, 60, 63, 70])
eb = (39, [55, 58, 63, 65])
bb = (34, [56, 61, 65, 68])
cm = (36, [55, 58, 63, 67])
verse = [fm, db, ab, eb, fm, db, bb, cm]
bridge = [db, eb, fm, cm, db, bb, cm, eb]
# Each phrase leaves a gap for the dotted-eighth echo.
hook = [
    [(0,72,1), (1.5,68,.45), (2,70,.42), (2.75,72,1)],
    [(.5,68,.6), (1.5,65,1.6)],
    [(0,63,.7), (.75,68,.65), (1.5,72,.7), (3,75,.8)],
    [(.5,70,1.4), (2.5,67,.5), (3.25,63,.55)],
    [(0,72,.8), (1.5,68,.4), (2,70,.45), (2.75,77,1.1)],
    [(.5,75,.7), (1.5,72,.7), (2.5,68,1)],
    [(0,70,1), (1.5,73,.65), (2.5,72,.5), (3,68,.75)],
    [(.5,67,1.25), (2,63,.45), (2.75,60,.75)],
]
kicks = []
for bar, (root, chord) in enumerate(verse*2 + bridge + verse):
    b, section, i = 4*bar, bar//8, bar%8
    for j, pitch in enumerate(chord):
        note(keys, b+j*.014, pitch, 3.4, .22, (j-1.5)*.3)
    for step, j in [(1.5, 1), (2.75, 3), (3.5, 2)][:2+bar%2]:
        note(keys, b+step, chord[j]+12, .4, .105, .38 if j==3 else -.32)

    for step, offset, duration in [(0,0,1.2), (1.5,12,.36), (2.25,0,.6), (3.5,7,.35)]:
        if step == 3.5 and i%2 == 0:
            continue
        note(bass, b+step, root+offset, duration, .49 if offset else .7)
    pattern = [0, 1.5, 2.25] if i%2 == 0 else [0, .75, 2.5, 3.5]
    if section == 2 and i < 4:
        pattern = [0, 2.5]
    for step in pattern:
        drum(kit, b+step, 'kick', 1.25 if step == 0 else 1)
        kicks.append(PRE+(b+step)*beat)
    for step in ([2] if section == 2 and i < 4 else [1, 3]):
        drum(kit, b+step+.016, 'snare', .69)
    for j in range(8):
        drum(kit, b+j/2+.025*(j%2), 'open' if j==7 and i%2 else 'hat', .09+.09*(j%2), .28)
    if i%4 == 3:
        for j in range(3):
            drum(kit, b+3.25+j/4, 'snare', .12+j*.09, -.24)

    if section == 2:
        phrase = [(0,chord[3],1.4), (1.75,chord[2],.5), (2.5,chord[1],1)]
    else:
        phrase = hook[i]
    for step, pitch, duration in phrase:
        note(lead, b+step, pitch-12 if section==1 and i%2 else pitch, duration, .43)
    # Syncopated brass-like chords and a running high response in the finale.
    for step in ([0, 1.5, 2.75] if i%2==0 else [.75, 2.25]):
        for j, pitch in enumerate(chord[:3]):
            note(rush, b+step, pitch, .44, .2, (j-1)*.48)
    for j, idx in enumerate([0, 2, 1, 3, 2, 1, 3, 1]):
        note(rush, b+j/2, chord[idx]+12, .24, .085, (-1)**j*.4)
    for step in (0, 1.5, 2.5):
        drum(rush, b+step, 'tom', .58, -.25)
    drum(rush, b+3, 'snare', .55)

def space(x):
    return x + .32*reverb(x, 1.85)

melody = lead.b.copy()
delay = round(.75*beat*SR)
for n in (1, 2, 3):
    melody[n*delay:] += lead.b[:-n*delay] * .36**n * ([.4,1] if n%2 else [1,.4])

for at, pitch in [(0,72), (.75,68), (1,70), (1.5,77)]:
    note(end, at, pitch, 1.8 if at==1.5 else .45, .42)
    drum(end, at, 'kick', .85)
for pitch in [41, 48, 56, 60, 67]:
    note(end, 1.5, pitch, 5, .3)

finish(length, 'crosstown', [
    space(keys.b), kit.b + duck(bass.b, kicks),
    space(melody), space(lp(np.tanh(rush.b), 7000))
], end.b + .6*reverb(end.b, 3), lv=(-27.5, -25.5, -22.5, -17.9))
