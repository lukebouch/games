"""New mid-match parts for the four orchestral scores, in their original meters."""
import os
import numpy as np
from eng import SR, Track, hp, lp, hz, reverb, lufs
from render import PRE, PAD, OUT, enc, fold

class Part:
    def __init__(self, tempo, bars, meter):
        self.step = 60 / tempo
        self.length = bars * meter * self.step
        self.track = Track(self.length)
        self.rng = np.random.default_rng(25)

    def play(self, at, pitch, duration, voice, gain=1, pan=0):
        t = np.arange(round((duration*self.step + .55)*SR))/SR
        p = 2*np.pi*hz(pitch)*t
        noise = self.rng.standard_normal(len(t))
        attack = .005
        if voice == 'brass':
            attack = .028
            x = sum(np.sin(k*p*r)/k**.85 for r in (.997,1.003) for k in range(1,8))
            x = np.tanh(x*.7)*np.exp(-1.6*t)
        elif voice == 'lute':
            # Paired strings with a short, noisy pick and progressively darker overtones.
            x = sum(np.sin(k*p*r)*np.sin(.6*k)*np.exp(-(2.6+1.2*k)*t)/k
                    for r in (.998,1.002) for k in range(1,10))
            x += .13*noise*np.exp(-130*t)
        elif voice == 'wood':
            x = np.sin(p)*np.exp(-4*t) + .55*np.sin(3.96*p)*np.exp(-19*t)
            x += .18*np.sin(9.1*p)*np.exp(-50*t)
        elif voice == 'slide':
            attack = .014
            p += .11*np.sin(31*t) - 1.6*np.exp(-22*t)
            x = np.tanh(1.4*np.sin(p)+.47*np.sin(2*p)+.22*np.sin(3*p))*np.exp(-1.45*t)
        elif voice == 'drum':
            x = np.sin(p-1.5*np.exp(-57*t))*np.exp(-12*t) + .22*lp(noise,4100)*np.exp(-34*t)
        elif voice == 'brush':
            x = hp(noise,5800)*np.exp(-31*t)
        env = np.minimum(1,t/attack)*np.exp(-np.maximum(0,t-duration*self.step)/.066)
        self.track.put((x*env)[:,None], PRE+at*self.step, gain, pan)

    def save(self, name, echo, space):
        dry = self.track.b
        mix = dry + space*reverb(dry, 1.8)
        delay = round(echo*self.step*SR)
        mix[delay:] += .21*hp(dry[:-delay,::-1], 250)
        loop = fold(hp(mix, 55), self.length)
        loop *= 10**((-26-lufs(loop))/20)
        p = round(PAD*SR)
        print(name, len(loop), round(float(np.abs(loop).max()),3), flush=True)
        enc(np.vstack([loop[-p:],loop,loop[:p]]), OUT+name+'-hook')

def warpath():
    # Brass calls over a 3+3+2 drum figure. The second eight answers the held strings.
    s = Part(126,32,4)
    calls = [(57,62,65),(53,58,62),(60,65,69),(55,60,64),
             (62,65,69),(58,62,65),(55,58,62),(57,61,64)]
    for bar in range(32):
        b = bar*4
        low, mid, high = calls[bar%8]
        for t, pitch in [(0,38),(1.5,45),(3,38)]:
            s.play(b+t,pitch,.6,'drum',.88)
        if bar//8 == 1:
            phrase = [(0,low,.65),(.75,mid,.5),(1.5,high,1.2),(3,mid,.6)]
        elif bar%2 == 0:
            phrase = [(.75,low,.38),(1.5,mid,.65),(3,high,.65)]
        else:
            phrase = [(0,high,1.3),(2.5,mid,.55),(3.25,low,.44)]
        for t, pitch, dur in phrase:
            s.play(b+t,pitch-12 if 16<=bar<24 else pitch,dur,'brass',.72,-.16)
        if bar%8==7:
            for k in range(4):
                s.play(b+3+k/4,50-k*2,.25,'drum',.5+k*.14,.25)
    s.save('warpath',.75,.34)

def iron_gate():
    # A strummed six-eight dance, with a contrasting three-against-two passage.
    s = Part(288,48,6)
    voicings = dict(D=(50,57,62,65), C=(48,55,60,64), F=(53,57,60,65), G=(55,59,62,67))
    for bar in range(48):
        b = bar*6
        section = bar//8
        chords = 'DFCDFDGD' if section==3 else 'DFCDDFGD' if section in (2,5) else 'DDCDDFCD'
        notes = voicings[chords[bar%8]]
        pattern = [(0,0),(1.5,2),(2,3),(3,1),(4,2),(5,1)]
        if bar%2: pattern = [(0,2),(2,1),(3,0),(4.5,1),(5,2)]
        if section==3: pattern = [(0,0),(2,2),(4,3)]
        for t,j in pattern:
            s.play(b+t,notes[j],1.6,'lute',1 if t%3==0 else .7,-.3 if j%2 else .3)
        if bar%4==3:
            for j,n in enumerate(notes):
                s.play(b+3+.07*j,n+12,2.7,'lute',.64,.18)
        for t in (0,3):
            s.play(b+t,38 if t==0 else 45,1,'drum',.8 if t==0 else .54)
    s.save('iron-gate',2,.32)

def covert():
    # Hollow mallets trade off across the stereo field in groups of 2, 2 and 3.
    s = Part(236,32,7)
    chords = [(52,59,64,67)]*4 + [(57,60,64,69)]*2 + [(52,59,64,67)]*2
    chords += [(55,59,62,67)]*2 + [(50,57,62,66)]*2 + [(52,59,64,67)]*2 + [(51,57,63,66)]*2
    figures = [[(0,0),(1.5,1),(2,3),(4,2),(5.5,1)],[(1,2),(2,1),(4,0),(6,1)],
               [(0,0),(2,1),(3,2),(4.5,3),(6,2)],[(0,1),(1,0),(3.5,1),(4,2)]]
    for bar in range(32):
        b = bar*7
        for t,j in figures[(bar+bar//16)%4]:
            s.play(b+t,chords[bar%16][j],1.4,'wood',.95 if t%2==0 else .65,.36 if j%2 else -.36)
        for t in (1,3,5,6.5):
            s.play(b+t,0,.5,'brush',.24 if t==6.5 else .14,-.28)
        if bar%4==3:
            s.play(b+5,chords[bar%16][3]+12,2,'wood',.47,.35)
    s.save('covert',1.5,.22)

def last_stand():
    # A bent guitar response to the whistle, with a half-time low drum underneath.
    s = Part(112,32,4)
    answers = [(59,64,67),(62,59,55),(60,64,67),(57,54,50),
               (64,67,71),(67,62,59),(64,60,55),(66,63,59)]
    for bar in range(32):
        b = bar*4
        a, mid, c = answers[bar%8]
        if bar//8 == 2:
            phrase = [(0,a,1.6),(2.5,mid,1)]
        elif bar%2:
            phrase = [(.5,a,.7),(1.5,mid,.4),(2,c,1.65)]
        else:
            phrase = [(1.5,a,.45),(2,mid,.7),(3.25,c,.55)]
        for t,n,d in phrase:
            s.play(b+t,n,d,'slide',.84,.23)
            s.play(b+t,n-12,d,'lute',.68,-.34)
        for t in ([0,1.75,2,3.5] if bar%2 else [0,2,2.75]):
            s.play(b+t,40 if t%2==0 else 47,.55,'drum',1.15 if t%2==0 else .6)
    s.save('last-stand',.75,.39)

if __name__ == '__main__':
    os.makedirs(OUT,exist_ok=True)
    warpath()
    iron_gate()
    covert()
    last_stand()
