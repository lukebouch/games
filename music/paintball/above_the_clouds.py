"""Above the Clouds — Alpine Pass. D Lydian, 96 bpm, 32 bars."""
import numpy as np
from eng import SR, Track, hz, hp, lp, reverb
from render import PRE, finish

beat = 60/96
length = 128*beat
rng = np.random.default_rng(712)
sky, steps, flute, lift = [Track(length) for _ in range(4)]
ending = Track(7)

def voice(bus, at, pitch, duration, kind, gain, pan=0):
    d = duration*beat
    attack, tail = {'air':(.44, .48), 'pipe':(.085, .13), 'glass':(.009, .31),
                    'bow':(.12, .18), 'skin':(.004, .055)}[kind]
    t = np.arange(round((d+6*tail)*SR))/SR
    phase = 2*np.pi*hz(pitch)*t
    seed = rng.uniform(0, 2*np.pi)
    if kind == 'air':
        # Slow beating between two slightly detuned voices. Keep the low fifth open.
        x = np.sin(phase*.998+seed) + np.sin(phase*1.002)
        x += .27*np.sin(phase*2.003+seed) + .15*np.sin(phase*3)
        x *= .47 + .13*np.sin(3*t+seed)
    elif kind == 'pipe':
        # Breath comes a little before pitch. Vibrato widens at the end of a note.
        breath = hp(lp(rng.standard_normal(len(t)), 5100), 1400)
        p = phase + .21*np.sin(30*t+seed)*np.minimum(1,t*2) - 1.4*np.exp(-24*t)
        x = np.sin(p) + .21*np.sin(2*p) + .11*np.sin(3*p)
        x *= .85 + .11*np.sin(5*t+seed)
        x += breath*(.14+.85*np.exp(-21*t))
    elif kind == 'glass':
        x = np.sin(phase)*np.exp(-2.4*t) + .38*np.sin(phase*2.002)*np.exp(-4*t)
        x += .18*np.sin(phase*4.13)*np.exp(-9*t)
    elif kind == 'bow':
        x = sum(np.sin(phase*k + .11*k*np.sin(29*t+seed))/k**1.3 for k in range(1,9))
        x *= .7+.27*np.sin(np.pi*np.minimum(1,t/d))
    else:
        x = np.sin(phase-1.6*np.exp(-40*t))*np.exp(-8*t)
        x += .36*lp(rng.standard_normal(len(t)),2800)*np.exp(-26*t)
    env = np.sin(np.minimum(1,t/attack)*np.pi/2)**2 * np.exp(-np.maximum(t-d,0)/tail)
    bus.put((x*env)[:,None], PRE+at*beat, gain, pan)

# Each voicing leaves a space in the middle for the pipe.
D = (38,45,62,66,76)
E = (40,47,59,68,76)
A = (33,52,61,69,76)
B = (35,42,62,66,73)
Gsharp = (44,47,62,66,71)
Fsharp = (42,49,61,69,76)
home = [D,D,E,E,B,A,D,A]
ridge = [B,Fsharp,D,E,B,Fsharp,E,A]
returning = [D,E,Fsharp,Gsharp,B,A,E,D]
# Two quick steps, a jump to the long F sharp, then back to D.
hook = [(0,69,.36),(.5,74,.37),(1,76,.32),(1.5,78,1.05),(2.75,76,.35),(3.25,74,.68)]
call = [
    hook, [(.5,69,.42),(1,74,.38),(1.5,76,1.65)],
    [(0,71,2.4),(3,68,.7)], [(0,69,.65),(.75,71,1.8)],
    hook, [(0,73,2.5),(3,71,.75)],
    [(0,69,3.2)], [(2.5,64,.5),(3,66,.45),(3.5,68,.42)],
]
answer = [
    hook, [(0,76,1.4),(1.5,73,1.6)],
    [(.5,69,.8),(1.5,74,.75),(2.5,78,1.4)], [(0,80,2),(2.5,76,1.3)],
    [(0,78,1.3),(1.5,74,2)], [(1,73,.8),(2,69,1.7)],
    [(0,68,1.2),(1.5,71,1.25),(3,76,.85)], [(0,73,2.7)],
]
for bar, chord in enumerate(home+ridge+home+returning):
    b, i, section = bar*4, bar%8, bar//8
    for j,n in enumerate(chord):
        voice(sky,b-.32,n,3.85,'air',[.64,.39,.38,.32,.16][j],[0,.2,-.48,.42,-.24][j])
    # High glints of light in the distance, especially before the player meets anyone.
    if (section,i) in ((0,0),(0,4),(1,0),(2,4),(3,0),(3,4)):
        for t,n,d in hook:
            voice(sky,b+t,n,d,'glass',.76 if t in (0,1.5) else .58,.24)
            voice(sky,b+t,n-12,d,'pipe',.44,-.18)
    elif i in (3,5,6):
        for t,j in [(0,2),(1.5,4),(2.25,3)]:
            voice(sky,b+t,chord[j]+12,1.6,'glass',.32 if j==2 else .17,.55 if j==4 else -.4)
    if i==1 or i==7:
        voice(sky,b+1,chord[3],1.8,'pipe',.28,.32)

    # Plucked figures pass from side to side over a soft two-beat footfall.
    pattern = [1,2,3,4,2,3] if bar%2==0 else [2,1,3,2,4,3]
    for k,j in enumerate(pattern):
        voice(steps,b+[0,.75,1.5,2,2.75,3.5][k],chord[j],.92,'glass',
              .58 if k in (0,3) else .37,(-1)**k*.38)
    for t in ([0,2] if section!=2 else [0,1.5,3]):
        voice(steps,b+t,38,.72,'skin',.88 if t==0 else .59)

    phrase = (answer if section==1 else call)[i]
    if section==3:
        phrase = [*call[:2], answer[1], answer[3], call[4], call[5],
                  [(0,71,1.35),(1.5,76,2)],[(0,74,3)]][i]
    for t,n,d in phrase:
        voice(flute,b+t,n-12 if section==2 else n,d,'pipe',.78,-.13)
    if section==2 or i in (3,6):
        voice(flute,b+2.75,chord[4],1,'glass',.39,.45)

    # Broad, climbing string lines and low drums keep the summit open above the melody.
    for j in (0,2,3):
        voice(lift,b,chord[j]+(12 if j==0 else 0),3.65,'bow',.34 if j else .57,(j-2)*.28)
    for k,j in enumerate([1,2,3,2,4,3,2,3]):
        voice(lift,b+k*.5,chord[j],.36,'bow',.46 if k%3==0 else .31,(-1)**k*.45)
    for t in ([0,1.5,2.5,3.5] if i%2 else [0,.75,2,3]):
        voice(lift,b+t,35 if t==0 else 45,.55,'skin',1.32 if t==0 else .81)

for j,n in enumerate(D):
    voice(ending,0,n,5,'air',.55,(j-2)*.25)
    voice(ending,.09*j,n+12,2,'glass',.5)
for t,n,d in hook[:-1]+[(3.25,74,2.6)]:
    voice(ending,t,n,d,'pipe',.73)
voice(ending,0,38,1,'skin',1.1)

def space(bus, amount, decay):
    return bus.b + amount*reverb(bus.b,decay,.047,5300,210)

lead = space(flute,.63,3.8)
for delay, gain in [(1.5,.26),(3,.1)]:
    k = round(delay*beat*SR)
    lead[k:] += gain*flute.b[:-k,::-1]
finish(length,'above-the-clouds',[
    space(sky,.61,4.2), space(steps,.28,2.4), lead, space(lift,.45,3)
],space(ending,.67,4.2),lv=(-27.5,-26,-23,-18.5))
