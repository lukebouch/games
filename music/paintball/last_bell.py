"""Last Bell, for Lantern Express. 48 bars in D, 112 bpm. No samples."""
import numpy as np
from eng import SR, Track, comp, hp, hz, lp, reverb
from render import PRE, finish

beat = 60/112
length = 48*4*beat
rng = np.random.default_rng(412)
valley, train, flute, parade = [Track(length) for _ in range(4)]
ending = Track(7)


def note(bus, at, pitch, beats, voice, level, pan=0, bend=0):
    d = beats*beat
    attack, release = {
        'silk': (.22, .39), 'zither': (.003, .12), 'chime': (.009, .24),
        'bamboo': (.048, .12), 'bass': (.012, .074), 'bow': (.055, .12),
        'bell': (.008, .55),
    }[voice]
    t = np.arange(round((d+6*release)*SR))/SR
    p = 2*np.pi*hz(pitch)*t
    seed = rng.uniform(0, 2*np.pi)
    if voice == 'silk':
        x = .48*(np.sin(.998*p+seed)+np.sin(1.002*p)) + .21*np.sin(2.003*p)
        x *= .8+.18*np.sin(3*t+seed)
    elif voice == 'zither':
        # Stiff strings, each picked at a slightly different point. Press the
        # length behind the bridge to raise the pitch after the attack.
        touch = rng.uniform(.13, .21)
        p += 1.2*(1-np.exp(-29*t)) + bend*hz(pitch)*.36*np.maximum(t-.105, 0)
        x = sum(np.sin(p*j*(1+.00014*j*j))*np.sin(np.pi*j*touch)
                * np.exp(-(2.3+.43*j)*t)/j**.68 for j in range(1, 12))
        x += .13*lp(rng.standard_normal(len(t)), 5200)*np.exp(-65*t)
    elif voice in ('chime', 'bell'):
        # The station's wooden clock chimes have the same attack as the
        # missing bronze bell. Save its low hum and beating rim for the ending.
        x = np.sin(p)*np.exp(-2*t)+.21*np.sin(3.01*p)*np.exp(-5*t)
        x += .13*np.sin(4.17*p)*np.exp(-10*t)
        if voice == 'bell':
            x += .42*np.sin(.5*p)*np.exp(-.82*t)
            x += .45*(np.sin(2*p)+np.sin(2.006*p))*np.exp(-1.13*t)
            x += .16*np.sin(2.71*p)*np.exp(-2.1*t)
    elif voice == 'bamboo':
        wind = hp(lp(rng.standard_normal(len(t)), 4700), 1300)
        p += .26*np.sin(32*t+seed)*np.minimum(1,t*2.5) - bend*np.exp(-24*t)
        x = np.sin(p)+.28*np.sin(2*p)+.09*np.sin(3*p)+.055*np.sin(4*p)
        x *= .84+.12*np.sin(6*t+seed)
        x += wind*(.18+1.2*np.exp(-27*t))
    elif voice == 'bass':
        x = (np.sin(p)+.28*np.sin(2*p)+.12*np.sin(3*p))*np.exp(-2*t)
    else:
        p += .14*np.sin(30*t+seed)
        x = sum((np.sin(.997*j*p+seed)+np.sin(1.003*j*p))/j**1.2 for j in range(1, 10))*.56
        x *= .56+.44*np.sin(np.pi*np.minimum(1,t/d))
    env = np.sin(np.minimum(1, t/attack)*np.pi/2)**2 * np.exp(-np.maximum(t-d, 0)/release)
    bus.put((x*env)[:,None], PRE+beat*at, level, pan)


def strike(bus, at, pitch, level, pan=0):
    wood = pitch > 60
    t = np.arange(SR)/SR
    p = 2*np.pi*hz(pitch+rng.normal(0,.16))*t
    noise = lp(rng.standard_normal(len(t)), 4100 if wood else 2200)
    if wood:
        x = (np.sin(p)+.6*np.sin(1.52*p)+noise)*np.exp(-44*t)
    else:
        x = np.sin(p-4.6*np.exp(-30*t))*np.exp(-6*t)
        x += .57*np.sin(1.52*p-2*np.exp(-42*t))*np.exp(-10*t)
        x += (.23*np.sin(2.08*p)+.86*noise)*np.exp(-24*t)
    bus.put((x*np.minimum(1,t/.002))[:,None], PRE+beat*at+rng.normal(0,.004), level, pan)


# Open fifths beneath the station tune. A, D, E can ring over every change.
D = (38,45,54,62,69)
Bm = (35,42,54,62,69)
G = (31,50,55,59,69)
A = (33,52,57,62,71)
Em = (40,47,55,62,66)
Fs = (42,49,57,62,69)
changes = [
    D,D,Bm,A,G,Fs,Em,A, G,A,Bm,Fs,G,Em,A,A,
    Bm,Fs,G,D,Em,G,A,A, G,A,Fs,Bm,Em,G,D,A,
    Bm,G,D,A,Em,Fs,G,A, D,A,Bm,Fs,G,Em,A,D,
]
# A short-long departure call. The flute takes it up and stretches the last
# note across the bar, leaving room between phrases for plucked replies.
call = [(0,69,.41),(.5,74,.68),(1.5,76,1.95)]
tune = [
    call, [(0,78,1.4),(1.5,76,.43),(2,74,1.35)],
    [(.5,71,.36),(1,74,.43),(1.5,69,1.97)], [(2,66,.47),(2.5,69,.4),(3,71,.81)],
    [(0,74,2.35),(2.5,71,.48),(3,69,.9)], [(0,66,1.4),(1.5,64,1.37)],
    [(0,62,.41),(.5,66,.8),(1.5,64,2)], [(2.5,64,.4),(3,66,.44),(3.5,69,.4)],
    [(0,71,1.25),(1.5,74,.75),(2.5,76,1.25)], [(0,69,2.4),(3,74,.85)],
    [(0,78,1.23),(1.5,81,.76),(2.5,78,.41),(3,76,.83)], [(0,74,2.4)],
    [(0,71,.42),(.5,74,.82),(1.5,76,1.9)], [(0,74,.86),(1,71,.43),(1.5,69,1.68)],
    [(.5,66,.43),(1,69,.45),(1.5,76,2.35)], [(0,74,1.4),(1.5,69,1.45)],
]
vista = [[(0,66,2.65)], [(1,69,.87),(2,66,1.7)], [(0,62,2.87)], [(1.5,64,.4),(2,66,1.38)],
         [(0,64,2.4),(2.5,66,.41),(3,69,.85)], [(0,71,2.64)], call, [(0,69,2.4)]]
# Along the creek, the flute drops down a register and leaves gaps for the
# plucked strings to answer from the opposite bank. Turn the station call
# upside down, then climb back to its original high E for the last procession.
crossing = [
    [(0,67,.67),(.75,66,.21),(1,62,.91)], [(1.5,64,.45),(2,69,1.42)],
    [(0,66,.66),(.75,64,.22),(1,61,.94)], [(1.5,62,.42),(2,59,1.53)],
    [(0,64,1.34),(1.5,66,.38)], [(1,67,.43),(1.5,71,.44),(2,69,1.62)],
    [(0,66,1.37),(1.5,62,.45)], [(1.5,64,.96),(2.5,69,.87)],
    [(0,71,.4),(.5,66,.69),(1.5,64,1.55)], [(0,62,.71),(1,67,.43),(1.5,71,1.77)],
    [(0,74,1.48),(1.5,69,.48),(2,66,.91)], [(.5,64,.33),(1,66,.4),(1.5,69,1.78)],
    [(0,71,1.36),(1.5,67,.45),(2,64,1.26)], [(0,66,.92),(1,69,.42),(1.5,73,1.37)],
    [(0,74,1.42),(1.5,71,.45),(2,67,.93)], [(.5,69,.4),(1,74,.42),(1.5,76,1.96)],
]
reprise = tune[:4]+[tune[12],tune[13],call,[(0,74,2.65)]]
melody = tune+vista+crossing+reprise
assert len(melody) == len(changes) == 48
for i,chord in enumerate(changes):
    b = i*4
    slow = 16 <= i < 24
    for j in (0,2,3,4):
        note(valley,b-.26,chord[j],3.72,'silk',[.4,0,.22,.22,.14][j],[0,0,-.45,.45,-.22][j])
    if i in (0,8,22,40,46):
        for t,n,d in call:
            note(valley,b+t,n,d+.55,'chime',.48,-.14)
    # A miniature duet even when exploring alone.
    reply = [(0,1),(.78,2),(1.5,3),(2.5,4),(3.5,3)] if i%2 else [(0,1),(1.5,2),(2.75,3),(3.28,4)]
    if slow:
        reply = [(0,1),(.12,2),(.24,3),(2.5,4)]
    for t,j in reply:
        note(valley,b+t,chord[j],1.53,'zither',.56 if j<4 else .38,(-1)**j*.31)
    if 24 <= i < 32 and i%2 == 0:
        for j,n in enumerate([(79,78,74),(78,76,73),(76,78,79),(78,76,74)][(i-24)//2]):
            note(valley,b+2.25+j*.5,n,.86,'zither',.53,.46,j)
    if i in (3,7,11,15,19,35,39,43,47):
        for j,n in enumerate([69,66,62] if i%8==3 else [62,66,69]):
            note(valley,b+2+j*.5,n,1.1,'zither',.55,.18,2 if j==2 and n==69 else 0)

    # The wheels coast to a stop. Let the valley ring for one bar before
    # the clock calls the flute back in. The bass returns on the pickup.
    if i not in (21,22):
        for t,j in ([(0,0),(2.5,1)] if slow else [(0,0),(1.55,1),(2.5,0),(3.55,1)]):
            note(train,b+t,chord[j],1 if j==0 else .39,'bass',.81 if j==0 else .55)
        for t in ([0,2] if slow else [0,1,2,3]):
            strike(train,b+t,74,.34 if t%2 else .21,-.32)
            strike(train,b+t+.28,69,.19,.32)
            if t%2==0:
                strike(train,b+t,47,.48)
    for t,n,d in ([] if i in (0,8,21,46) else melody[i]):
        if d>1.5 and i%3==0:
            note(flute,b+t-.115,n-2,.105,'bamboo',.29,-.1)
        note(flute,b+t,n,d,'bamboo',.7,-.11,3 if d>1 else .8)

    # Leave the last cadence and the first chime to the smaller ensemble.
    # At the creek the first two zither replies get the same space.
    if i in (0,21,22,24,26,47):
        continue
    # The procession swells around the soloist. One side answers the other.
    accents = [0,1.5,2.5,3.5] if slow else [0,1.5,2,2.75,3.5]
    if 24 <= i < 40:
        accents = [0,1.5,3] if i%2 == 0 else [0,1,2.5,3.25]
    for t in accents:
        strike(parade,b+t,38 if t in (0,2) else 50,1.13 if not t else .73,.17 if t%1 else -.17)
    if i%8==7:
        for j in range(4):
            strike(parade,b+3+j*.25,45,.34+.15*j,(-1)**j*.3)
    for j in (1,2,3):
        note(parade,b,chord[j],3.65,'bow',.39 if j==1 else .24,(j-2)*.55)
    for j,k in enumerate([1,2,3,2,3,4,3,4]):
        if not slow or j%2==0:
            note(parade,b+j*.5,chord[k],.42 if not slow else .78,'bow',.61 if j%3==0 else .4,(-1)**j*.38)

# The missing bell finally sounds. Start with the open fifth and let the
# previous harmony fade before the flute settles on the tonic.
note(ending,0,57,6,'bell',.84)
strike(ending,0,38,1.1)
for j,n in enumerate(D):
    note(ending,.35,n,5,'silk',.39,(j-2)*.24)
    note(ending,.5+j*.11,n+12,2.3,'zither',.61)
for t,n,d in call[:2]+[(1.5,76,.78),(2.5,74,2.92)]:
    note(ending,.5+t,n,d,'bamboo',.59,0,2)
note(ending,3,62,5,'bell',.52,.15)


def space(bus, wet, decay):
    return comp(bus.b+wet*reverb(bus.b,decay,.035,5100,180), -10, 2.3)


lead = space(flute,.45,3.1)
delay = round(1.5*beat*SR)
lead[delay:] += .17*flute.b[:-delay,::-1]
finish(length,'last-bell',[space(valley,.46,3.4),space(train,.19,1.6),lead,
                           space(parade,.35,2.6)],space(ending,.57,4.2),
       lv=(-27,-25.8,-22.7,-20.5))
