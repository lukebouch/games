from stems import *
# Fistful of Paint, for Gold Rush Gulch: a spaghetti western. A minor, 4/4 at 126, 40 bars in five eights:
# the lone rider, the rider answered, the town (C major), the showdown, the ride home.
# The gold is five notes, E A B. G A, and a glint on the high E. Every layer has it somewhere.
s=Loop(126,4,40)

class Pluck:
    """a steel string by its harmonics: where it is picked, where the pickup sits, how fast the top dies, how far the pitch dips after the pick, how stiff it is, and the cents a finger rocks a held note"""
    def __init__(s,pick=.11,pup=.085,dec=(.7,.055,.0035),bend=.012,tilt=.75,noise=.1,rel=.25,stiff=.00009,vib=0): s.a=(pick,pup,dec,bend,tilt,noise,stiff,vib);s.g=1.;s.rel=rel;s.c={}
    def get(s,n,vel):
        k=(n,int(vel*4))
        if k not in s.c:
            pick,pup,dec,bend,tilt,noise,stiff,vib=s.a; r=np.random.default_rng(n*7+k[1]); f=hz(n); N=SR*5; t=np.arange(N)/SR
            ph=2*np.pi*f*(t+bend*.045*(1-np.exp(-t/.045))); y=np.zeros(N)
            if vib: ph=ph+2*np.pi*f*np.cumsum(vib*np.log(2)/1200*np.clip((t-.45)/.5,0,1)*np.sin(2*np.pi*5*(t-.45)))/SR
            for h in range(1,int(min(60,9000/f))+1):
                a=np.sin(np.pi*h*pick)/h**(tilt-.06*k[1])*(abs(np.sin(np.pi*h*pup)) if pup else 1)
                y+=a*np.sin(ph*h*np.sqrt(1+stiff*h*h)+r.random()*6.28)*np.exp(-t*(dec[0]+dec[1]*h+dec[2]*h*h))
            y+=lp(r.standard_normal(N),5000)*np.exp(-t*450)*noise*np.abs(y).max(); y*=np.minimum(1,np.arange(N)/40)
            s.c[k]=np.stack([y,y],1).astype('f4')/np.abs(y).max()*.5
        return s.c[k],0
class Jaw:
    """a jaw harp: one low reed and the mouth sweeping across its harmonics, four shapes in turn"""
    def __init__(s): s.g=1.;s.rel=.08;s.c={};s.i=0
    def get(s,n,vel):
        k=(n,s.i%4); s.i+=1
        if k not in s.c:
            f=hz(n); N=int(SR*1.6); t=np.arange(N)/SR; y=np.zeros(N)
            a,b,w,ph=[(900,1500,5.,0.),(1900,900,3.5,1.5),(1100,1300,7.,3.),(1500,1700,4.5,4.4)][k[1]]
            F=a+(b-a)*np.minimum(1,t/.35)+260*np.sin(2*np.pi*w*t+ph)*np.exp(-t/.6)
            for h in range(1,int(5200/f)):
                G=np.exp(-((f*h-F)/(170+.06*F))**2)+.5*np.exp(-((f*h-2.6*F)/420)**2)+.05+.5*np.exp(-t*60)
                y+=np.sin(2*np.pi*f*h*t+h)*G/h**.35*np.exp(-t*(2.2+.02*h))
            y*=np.minimum(1,np.arange(N)/30); s.c[k]=np.stack([y,y],1).astype('f4')/np.abs(y).max()*.5
        return s.c[k],0
class Honk:
    """the saloon's upright: each note's three strings a little apart"""
    def __init__(s,base,cents=(8,-9)): s.b=base;s.d=cents;s.g=1.;s.rel=.2;s.c={}
    def get(s,n,vel):
        x,dn=s.b.get(n,vel)
        if id(x) not in s.c:
            y=x[:SR*4].copy()
            for c,a in zip(s.d,(.8,.6)): z=rate(x,2**(c/1200),len(y)); y[:len(z)]+=z*a
            s.c[id(x)]=shelf(bell(y,2400,5,1.),5000,3)
        return s.c[id(x)],dn
class Vib:
    """vibrato that blooms on a held note"""
    def __init__(s,base,depth=22,rate_=5.6,delay=.22,grow=.45): s.b=base;s.a=(depth,rate_,delay,grow);s.g=1.;s.rel=base.rel;s.c={}
    def get(s,n,vel):
        x,dn=s.b.get(n,vel)
        if id(x) not in s.c:
            depth,f,delay,grow=s.a; t=np.arange(len(x))/SR; d=np.clip((t-delay)/grow,0,1)*depth
            i=np.clip((t+np.cumsum(d/1200*np.log(2)*np.sin(2*np.pi*f*(t-delay)))/SR)*SR,0,len(x)-2); j=i.astype(int); q=(i-j)[:,None].astype('f4')
            s.c[id(x)]=x[j]*(1-q)+x[j+1]*q
        return s.c[id(x)],dn
M=VC+'Membranophones/Struck Membranophones/';D=VC+'Idiophones/Struck Idiophones/'
def peak(y,f,N=1<<18):
    """the strongest partial within half a semitone of f, in Hz"""
    S=np.abs(np.fft.rfft(y*np.hanning(len(y)),N)); a=int(f*.97*N/SR); k=a+np.argmax(S[a:int(f*1.03*N/SR)]); p,q,r=np.log(S[k-1:k+2]); return (k+.5*(p-r)/(p-2*q+r))*SR/N
class Timp:
    """the five kettledrums. Each recording is measured for the note it settles on, from a tenth of a second to a second after the stroke, and played from there to the note asked for.
    The lowest drum's overtones are sharp (1.54 and 2.04 for a fifth and an octave), so it sits five cents under to split the difference"""
    def __init__(s): s.g=1.;s.rel=.5;s.i=0;s.m={}
    def get(s,n,vel):
        k,m=min(enumerate((41.55,46.82,49.55,52.49,54.62)),key=lambda q:abs(q[1]-n)); s.i+=1
        ps=sorted(glob.glob(glob.escape(M)+'Timpani 1/Hit/Timpani%d_Hit_v%d_*'%(k+1,2 if vel<.4 else 3 if vel<.7 else 4))); p=ps[s.i%len(ps)]; x=load(p)
        if p not in s.m: s.m[p]=69+12*np.log2(peak(x[int(.1*SR):int(1.1*SR)].mean(1),hz(m))/440)
        return x,n-s.m[p]-.05*(k==0)
class Roll:
    """a roll made of a drum's own single strokes, so that it stays on its note as the recorded rolls do not: two mallets, not quite even"""
    def __init__(s,drum,per=11.5): s.d=drum;s.per=per;s.g=1.;s.rel=.5;s.c={}
    def get(s,n,vel):
        if n not in s.c:
            r=np.random.default_rng(n); y=np.zeros((SR*10,2),'f4'); t=0.
            while t<8.5:
                x,dn=s.d.get(n,r.uniform(.15,.65)); z=rate(x,2**(dn/12),SR*5); i=int(t*SR); z=z[:len(y)-i]; y[i:i+len(z)]+=z/np.abs(x).max()*r.uniform(.75,1.1); t+=(1+r.normal(0,.07))/s.per
            s.c[n]=y/np.abs(y).max()*.5
        return s.c[n],0
class Whistle:
    """someone whistling: all but a sine, bent into each note from the side the last one was on, the vibrato coming late, breath round it, no two notes running quite alike"""
    def __init__(s,rel=.15): s.g=1.;s.rel=rel;s.c={};s.last=0;s.i=0
    def get(s,n,vel):
        k=(n,int(np.sign(s.last-n)),s.i%2); s.last=n; s.i+=1
        if k not in s.c:
            r=np.random.default_rng(n*6+k[1]*2+k[2]); N=SR*5; t=np.arange(N)/SR; f=hz(n); late=np.clip((t-.22)/.45,0,1)
            c=(55*k[1]-70*(k[1]<=0))*np.exp(-t/.03)+late*19*np.sin(2*np.pi*(5.1+.25*t.clip(0,2))*t+r.random()*6.28)+lp(r.standard_normal(N),3)*110
            ph=2*np.pi*np.cumsum(f*2**(c/1200))/SR; y=np.sin(ph)+.028*np.sin(2*ph+1)+.01*np.sin(3*ph+2)
            air=filt(r.standard_normal(N),'band',[f*.8,f*1.25]); y+=air/np.sqrt((air**2).mean())*.07*(1+2*np.exp(-t/.05))+hp(r.standard_normal(N),3000)*.004
            y*=np.sin(np.minimum(1,t/.045)*np.pi/2)**2*(1-.05*late*np.sin(2*np.pi*5.1*t))*(1+.25*np.exp(-t/.12))
            s.c[k]=np.stack([y,y],1).astype('f4')/np.abs(y).max()*.5
        return s.c[k],0
class Harp:
    """the Hohner as it was recorded, each note from the nearest of nine reeds"""
    def __init__(s,rel=.12):
        d=VC+'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Normal/'; s.z={nm(p[-6:-4])+12:p for p in glob.glob(glob.escape(d)+'*.wav')}; s.g=1.;s.rel=rel
    def get(s,n,vel): k=min(s.z,key=lambda q:(abs(q-n),q)); return load(s.z[k]),n-k
class Banjo:
    """the soundfont's banjo and what it lacks: a steel string ringing by the bridge, and the skin answering"""
    def __init__(s,base): s.b=base;s.p=Pluck(.06,0,(4.,.5,.012),.006,.45,.3);s.g=1.;s.rel=base.rel;s.c={}
    def get(s,n,vel):
        x,dn=s.b.get(n,vel)
        if id(x) not in s.c: s.c[id(x)]=bell(bell(x[:SR*3]+s.p.get(n,vel)[0][:SR*3]*np.abs(x).max()*.8,520,4,1.2),2800,5,1.)
        return s.c[id(x)],dn
class Sharp:
    """a few cents up or down for the notes a patch has out of tune"""
    def __init__(s,base,cents): s.b=base;s.c=cents;s.g=1.;s.rel=base.rel
    def get(s,n,vel): x,dn=s.b.get(n,vel); return x,dn+s.c.get(n,0)/100
class One:
    """one long sample as an instrument, to swell and cut: a snare roll"""
    def __init__(s,p,rel=.12): s.p=p;s.g=1.;s.rel=rel
    def get(s,n,vel): return load(s.p),0
I.update(twang=Pluck(stiff=.00004,vib=8),ac=Pluck(.19,0,(1.6,.11,.004),.004,.95,.2,.08),jaw=Jaw(),honk=Honk(I['piano']),tpt1=Vib(SF(56,rel=.12)),harm=Vib(Harp(),10,5.3,.3,.5),oca=SF(79,rel=.2),banjo=Banjo(SF(105,rel=.1)),whist=Whistle(),
         abass=SF(32,rel=.08),sop=Sharp(Vib(SF(53,rel=.4),26,5.4,.3,.5),{84:8,86:8}),timp=Timp(),sroll=One(M+'Snare Drum, Modern 1/Snare2_rollSN_v4_rr1_Mid.wav'))
I.update(troll=Roll(I['timp']))
P.update(rim=Perc(M+'Snare Drum, Modern 2','Xstick'),tap=Perc(M+'Snare Drum, Modern 2','taps'),clip=Perc(D+'Woodblock','click3_vl2'),cab=Perc(D+'Cabasa','Hit'))

# ---- harmony. A bar of Am/G/Am is where the gold goes: the long B sits on a passing G
H=('Am Am G Am/G/Am F C E E  Am Am G Am/G/Am F Dm E7 Am/G/Am  C F C G Am F G7 E  Am Am Dm Dm F G E E7  Am Am G Am/G/Am F G E7 Am/G/Am').split()
ROOT=dict(Am=45,G=43,F=41,C=48,E=40,E7=40,Dm=38,G7=43)
# upper voices, the third or the fifth lowest so that side by side they never move in fifths
PAD=dict(Am=(60,64,69),G=(59,62,67),F=(60,65,69),C=(60,64,67),E=(59,64,68),E7=(62,64,68),Dm=(62,65,69),G7=(59,65,67))
RISE={30:(64,68,71),31:(62,68,71),32:(60,69,72)}  # the showdown's last bars sit higher
GT=dict(Am=(45,52,57,60,64),G=(43,47,50,55,59),F=(41,48,53,57,60),C=(48,52,55,60,64),E=(40,47,52,56,59),E7=(40,47,50,56,59),Dm=(50,57,62,65,69),G7=(43,50,55,59,65))
BJ=dict(C=(60,64,67,72),F=(60,65,69,72),G=(59,62,67,71),Am=(60,64,69,72),G7=(59,62,65,67))
def segs(b):
    """a bar's chords as (name, beat, beats)"""
    c=H[b].split('/'); return [(c[0],0,4)] if len(c)==1 else [(c[0],0,1),(c[1],1,2),(c[2],3,1)]
def pad(b,c): return RISE.get(b,PAD[c]) if '/' not in H[b] else PAD[c]

def ln(bus,ins,bar,txt,v=.6,pan=0,at=0,**k):
    """a phrase, 'E5:1.5 r:.5 A4+C5:1/3', from a bar on. After a length: ^ louder, _ softer, ' short, - held into the next. '.7|' first sets how loud"""
    if '|' in txt: v,txt=txt.split('|'); v=float(v)
    b=at
    for w in txt.split():
        p,d=w.split(':'); m=d.lstrip('0123456789./'); d=d[:len(d)-len(m)]; d=float(d.split('/')[0])/float(d.split('/')[1]) if '/' in d else float(d)
        if p!='r': s.n(bus,ins,[nm(q) for q in p.split('+')],bar,b,d*(.5 if "'" in m else 1.06 if '-' in m else .94),v+.13*m.count('^')-.13*m.count('_'),pan,**k)
        b+=d
def play(bus,ins,phrases,v=.6,pan=0,**k):
    for b,t in phrases.items(): ln(bus,ins,b,t,v,pan,**k)
def strum(bus,ch,bar,beat,d,v,up=False,gap=.011,pan=0,ins=('steel','ac')):
    """across the strings, low to high or back"""
    for j,p in enumerate(ch[::-1] if up else ch):
        for i in ins: s.n(bus,i,p,bar,beat+j*gap/s.spb,d,v*(1-.04*j)*(1 if i==ins[0] else .8),pan,hum=.002)

GOLD='E5:.5 A5:.5 B5:1.5^ G5:.5 A5:1'; UNDER='C5:.5 E5:.5 G5:1.5^ D5:.5 C5:1'; OVER='G5:.5 C6:.5 D6:1.5^ B5:.5 C6:1'  # the gold, a voice under it, a voice over it
GOLDS=(3,11,15,35,39)
CALL='A2:1.5^ A2:.5 E3:1 G3:1 A3:1.5^ G3:.5 E3:2-'; CALL2='C3:1.5^ C3:.5 F3:1 A3:1'  # the rider's theme, low on the baritone guitar

# ---- 1: the empty town. Low strings and a tremolo line over them, a far bell, the gold whistled a long way off, an ocarina calling, the saloon's piano playing to nobody
TL=[76,76,79,76,81,76,76,76, 76,76,79,76,81,77,76,76, 76,81,76,79,76,77,77,80, 0,0,0,0,0,0,0,0, 76,76,79,76,81,79,76,76]
DY={24:(69,76),25:(69,76),26:(69,77),27:(69,77),28:(72,81),29:(74,79),30:(71,80),31:(74,80)}
for b in range(40):
    c=H[b].split('/')[0]; r=ROOT[c]; sec=b//8
    s.n('1p','cb',r-12 if r-12>=30 else r,b,0,4,.42,.1,.3,.9); s.n('1p','vc',[r,r+7],b,0,4,.3,.3,.3,.9)
    if sec==2: s.n('1p','vla',[p-12 for p in PAD[c][1:]],b,0,4,.22,-.2,.3,.9); s.n('1t','vln',TL[b],b,0,4,.16,-.35,.4,.9)
    elif sec==3: s.n('1t','vlnT',DY[b],b,0,4,.16+.02*(b-24),-.3,.3,.9); s.n('1t','vlaT',DY[b][0]-12,b,0,4,.14+.02*(b-24),.3,.3,.9)
    else: s.n('1t','vlnT',TL[b],b,0,4,.2,-.3,.3,.9)
for b,p,v in ((0,69,.5),(8,69,.4),(24,69,.4),(26,69,.36),(28,69,.38),(30,71,.4),(32,69,.5)): s.n('1b','chimes',p,b,0,8,v,.35)
for b in (4,16,0): s.n('1b','chimes',84 if b==4 else 88,b,0,4,.22,-.3)  # the glint: E, or C over the F
for b in (3,15,39): ln('1m','whist',b,GOLD,.5,.15,tr=12,att=.03)
CALLS={1:'G5:.25 A5:.25 E6:1.5',5:'G5:.25 A5:.25 E6:1.5',7:'D5:.25 E5:.25 B5:1.5',9:'G5:.25 A5:.25 E6:1.5',13:'C5:.25 D5:.25 A5:1.5',21:'E5:.25 F5:.25 C6:1.5',
       25:'G5:.25 A5:.25 E6:1.5',27:'A5:.25 C6:.25 F6:1.5',29:'B5:.25 D6:.25 G6:1.5',33:'G5:.25 A5:.25 E6:1.5',37:'D5:.25 E5:.25 B5:1.5'}
for b,t in CALLS.items(): ln('1o','oca',b,t,.5,-.25,2)
ln('1o','oca',18,'G5:.5 C6:.5 D6:1.5 B5:.5 C6:1',.45,-.25)  # the gold in the major
TOWN='E5:1.5 G5:.5 C6:1 G5:1 A5:1.5 G5:.5 F5:1 A5:1 G5:1 E5:.5 D5:1 B4:.5 C5:1 D5:2.5'  # the town's tune; its third bar ends as the gold does
ln('1h','honk',16,TOWN,.42,.2)
for b in range(16,23):
    c=H[b]; r=ROOT[c]
    if b<20 or b%2==0: s.n('1h','honk',r,b,0,.9,.36,.2); s.n('1h','honk',PAD[c],b,1,.45,.3,.2); s.n('1h','honk',r-5 if r>43 else r+7,b,2,.9,.33,.2); s.n('1h','honk',PAD[c],b,3,.45,.3,.2)

# ---- 2: riders coming. A galloping guitar, bass, rim and brushed snare, shaker, timpani and a jaw harp; hooves and a banjo in town; a clock ticking at the showdown
BASS=['A2:1.5 A2:.5_ E2:1.5 C3:.5_','A2:1.5 A2:.5_ E2:1.5 A2:.5_','G2:1.5 G2:.5_ D2:1.5 B2:.5_','A2:1 G2:1 E2:1_ A2:1','F2:1.5 F2:.5_ A2:1.5 B2:.5_','C3:1.5 C3:.5_ G2:1.5 C3:.5_','E2:1.5 E2:.5_ B2:1.5 E2:.5_','E2:1.5 E2:.5_ E2:1.5 G#2:.5',
      'A2:1.5 A2:.5_ E2:1.5 C3:.5_','A2:1.5 A2:.5_ E2:1.5 A2:.5_','G2:1.5 G2:.5_ D2:1.5 B2:.5_','E2:.5 A2:.5 B2:1.5^ G2:.5 A2:1','F2:1.5 F2:.5_ A2:1.5 E2:.5_','D2:1.5 D2:.5_ A2:1.5 A2:.5_','E2:1.5 E2:.5_ B2:1.5 G#2:.5','A2:1 G2:1 E2:1_ A2:1',
      "C3:1 r:1 G2:1 r:.5 G2:.5_","F2:1 r:1 C3:1 r:.5 C3:.5_","C3:1 r:1 G2:1 r:.5 A2:.5_","G2:1 r:1 D3:1 r:.5 G2:.5_","A2:1 r:1 E2:1 r:.5 G2:.5_","F2:1 r:1 C3:1 r:.5 A2:.5_","G2:1 r:1 D3:1 r:.5 F2:.5_",'E2:3.5',
      'A1:3.5','A1:3 r:.5 A1:.5_','D2:3.5','D2:3 r:.5 E2:.5_','F2:3.5','G2:3 r:.5 F2:.5_','E2:1 E2:1_ E2:1 E2:1_','E2:.5 E2:.5_ E2:.5 E2:.5_ E2:.5^ E2:.5 E2:.5^ G#2:.5^',
      'A2:1.5 A2:.5_ E2:1.5 C3:.5_','A2:1.5 A2:.5_ C3:1.5 A2:.5_','G2:1.5 G2:.5_ D2:1.5 B2:.5_','E2:.5 A2:.5 B2:1.5^ G2:.5 A2:1','F2:1.5 F2:.5_ C3:1.5 C3:.5_','G2:1.5 G2:.5_ D3:1.5 F2:.5_','E2:1.5 E2:.5_ B2:1.5 G#2:.5','A2:1 G2:1 E2:1_ A2:1']
TIMP={0:'A2:4',4:'F2:4_',7:'r:3 E2:.5_ E2:.5',8:'A2:4^',12:'F2:4_',15:'r:3 E2:.5_ E2:.5',11:'E2:.5 A2:.5 B2:1.5^ G2:.5 A2:1',23:'E2:4_',24:'A2:.75 A2:3.25_',25:'A2:.75 A2:3.25_',26:'D3:.75 D3:3.25_',27:'D3:.75 D3:3.25_',28:'F2:.75 F2:3.25_',29:'G2:.75 G2:3.25_',
      31:'r:2 E2:.5_ E2:.5_ E2:.5 E2:.5^',32:'A2:4^^',34:'G2:4_',35:'E2:.5 A2:.5 B2:1.5^ G2:.5 A2:1',36:'F2:4',38:'E2:2 E2:1_ E2:.5 E2:.5',39:'A2:3 E2:.5_ E2:.5'}
for b in range(40):
    sec=b//8; ride=sec in(0,1,4); gv=(.85,1,0,0,1.1)[sec]; ln('2b','abass',b,BASS[b],.62,.05,hum=.004)
    for c,t,n in segs(b):
        g=GT[c]
        if ride:
            for k in range(t,t+n): a=gv*(1.08,.94,1.02,.94)[k]*(.97,.99,1.01,1.04)[b%4]; strum('2g',g[:4],b,k,.45,.6*a,pan=-.3); strum('2g',g[2:],b,k+.5,.2,.32*a,True,pan=-.3); strum('2g',g[1:],b,k+.75,.22,.42*a,pan=-.3)
            j=45 if c in('Am','F','Dm') else 43 if c in('G','C') else 0
            if j and b%2 and n==4: s.n('2j','jaw',j,b,2.5,.4,.5,.4); s.n('2j','jaw',j,b,3.5,.4,.42,.4)
        elif sec==2 and b<23:
            for k in (1,3): strum('2g',g[1:],b,k,.3,.4,pan=-.3); strum('2g',g[2:],b,k+.5,.15,.24,True,pan=-.3)
            if b==18: ln('2n','banjo',b,'G4:.5 C5:.5 D5:1.5^ B4:.5 C5:1',.56,.35)  # the gold, picked
            else:
                for k,j in enumerate((0,2,3,1,2,3,0,3)):
                    s.n('2n','banjo',BJ[c][j],b,k/2,.45,.5 if k in(0,3,6) else .36,.35,hum=.004)
                    if k%2: s.n('2n','banjo',67,b,k/2+.25,.3,.27,.35,hum=.004)  # the fifth string, which makes the roll a gallop
        elif b<30:  # one slow strum, then the strings one at a time
            strum('2g',g,b,0,3.6,.5,gap=.032,pan=-.3)
            if b>=26:
                for k,j in enumerate((1,2,3,4,3,2)): strum('2g',g[j:j+1],b,1+k/2,.7,.3+.02*(b-26),pan=-.3)
        else:  # and a roll of the hand
            for k in range(16): strum('2g',g[1:],b,k/4,.2,.3+.4*(k+16*(b-30))/32,k%2==1,gap=.007,pan=-.3)
    if ride:
        s.pat('2d','tap',b,'..oo..oo..oo..oo' if b%8<7 else '..oo..oo..ooxoxx',.5,pan=.2); s.pat('2d','rim',b,'....X.......X...',.5,pan=.25)
        s.pat('2d','shk',b,'o.x.o.x.o.x.o.x.',.34,pan=.45)
        if sec: s.pat('2d','tamb',b,'....x.......x.o.',.3,pan=-.45)
    elif sec==2 and b<23:
        s.pat('2d','clip',b,'X...X...X...X...',.55,pan=.3); s.pat('2d','clip',b,'..x...x...x...x.',.45,pan=.2,pitch=.8); s.pat('2d','rim',b,'....x.......x...',.5,pan=.25); s.pat('2d','tamb',b,'..o...x...o...x.',.3,pan=-.45)
    else:
        s.pat('2d','rim',b,'x...x...x...x...' if b<28 else 'x.o.x.o.x.o.x.o.',.42,pan=.25)
play('2t','timp',TIMP,.6,-.1,rel=1.2); s.n('2d','sroll',60,30,0,8,.43,.2,att=3.6); s.n('2t','troll',40,30,0,8,.5,0,att=3.6)  # under the ride it breaks into, so the ride lands

# ---- 3: the showdown. The baritone guitar has the theme and a trumpet answers, then they swap; harmonica and whistle around them
play('3g','twang',{0:CALL,2:'.5|G2:3',3:'r:3 A2:.5 B2:.5',4:CALL2+' C4:1.5^ B3:.5 G3:2-',6:'.5|E2:3',7:'r:2 E3:.5 D3:.5 C3:.5 B2:.5^',
    8:'.56|A2:1 A2:.5 B2:.5 C3:1 E3:1 A2:1 C3:.5 B2:.5 A2:2',10:'r:1 B2:.5 D3:.5 G3:1.5^ F3:.5 E3:1 G3:1.5 E3:.5 C3:1',12:'.56|F2:1 F2:.5 G2:.5 A2:1 C3:1 D3:1.5 A2:.5 D3:2',14:'.56|E2:2 r:.5 E3:.5 D3:.5 B2:.5 A2:1 D3:1.5 r:.5 E3:1',
    16:'.44|C3:1.5 E3:.5 C3:1 E3:1 F3:1.5 C3:.5 F3:1 A2:1 C3:1.5 G2:.5 G2:1 C3:1 G2:1.5 D3:.5 G2:1 B2:1 A2:1.5 E3:.5 A2:1 C3:1 F2:1.5 C3:.5 F2:1 C3:1 G2:1.5 D3:.5 G2:1 B2:1 E2:3.5',
    24:'.55|A2:4 A2:2 E3:.5 G3:.5 A3:1^ D3:4 D3:2 A3:.5 C4:.5 D4:1^',
    32:'.72|'+CALL,34:'G2:1 G2:.5 A2:.5 B2:1 D3:1 A2:1 G2:1 r:1 A2:.5 B2:.5',36:'.72|'+CALL2+' B3:1.5^ A3:.5 G3:1 D3:1',38:'.72|E2:1.5 E2:.5 G#2:1 B2:1 E3:.5 A3:.5 B3:1.5^ G3:.5 A3:1'},.64,-.2,rel=.3)
for b,(p,v0,v1) in {28:(41,.3,.45),29:(43,.4,.55),30:(40,.45,.65),31:(40,.6,.85)}.items():  # picked fast and climbing
    for k in range(24): s.n('3g','twang',p,b,k/6,.2,v0+(v1-v0)*k/24,-.2,hum=.003)
play('3t','tpt1',{2:'r:1 B4:.5 D5:.5 G5:1.5^ F5:.5 E5:1 G5:1.5 E5:.5 A4:1',6:"r:.5 E5:.5 F5:.5 E5:.5 G#5:1 B5:1^ A5:.5 G#5:.5 F5:.5 E5:2",
    8:'.7|A4:1.5^ A4:.5 E5:1 G5:1 A5:1.5^ G5:.5 E5:2',12:'.7|C5:1.5^ C5:.5 F5:1 A5:1 A5:1 G5:.5 F5:.5 D5:2 E5:2 r:.5 G#4:.5 B4:.5 D5:.5 '+GOLD,
    20:'.52|A4:1.5 C5:.5 E5:1 C5:1 A4:1.5 G4:.5 F4:1 A4:1 B4:.5 D5:.5 F5:1.5 D5:.5 B4:1 r:1 E5:.5 G#5:.5 B5:2^',
    24:'.66|r:.5 E5:2 F5:.5 E5:.5 D5:.5 E5:1 C5:1 A4:2 F5:2.5 G5:.5 F5:.5 E5:.5 F5:1 D5:1 F5:1 G5:1 A5:3^ G5:.5 A5:.5 G5:2 B5:1.5^ A5:.5 G#5:3^ E5:.5 G#5:.5 B5:3^',
    32:'.74|A4:1.5^ A4:.5 E5:1 G5:1 A5:1.5^ G5:.5 E5:2',36:'.74|C5:1.5^ C5:.5 F5:1 A5:1 B5:1.5^ A5:.5 G5:1 D5:1 B5:1.5^ A5:.5 G#5:1 E5:.5 D5:.5 '+GOLD},.62,.15,att=.01)
play('3h','harm',{10:'B4:3 A4:1 C5:1 B4:2 A4:1',12:'A4:3 G4:.5 A4:.5 F4:2 A4:1.5 G4:.5 G#4:4',
    16:'.78|'+TOWN+' r:.5 G4:.5 B4:.5 C5:1.5 E5:.5 A5:1 E5:1 A5:1.5 C6:.5 A5:1 F5:1 D5:.5 G5:.5 A5:1.5^ F5:.5 G5:1 E5:2',
    26:'.4|A4:4 A4:4 C5:4 B4:4 B4:4 D5:4',34:'r:1 G4:.5 B4:.5 D5:1.5 D5:.5 C5:1 D5:1.5 C5:.5 C5:1',36:'F4:2 A4:2 D5:2 B4:2 D5:2 B4:2 '+UNDER},.46,-.4,att=.02)
play('3w','whist',{8:'r:2 E6:2 C6:1.5 D6:.5 E6:2',15:OVER,19:'r:1 G5:.5 B5:.5 D6:1.5',34:'.5|r:1 B5:.5 D6:.5 G6:1.5 F6:.5 E6:1 G6:1.5 E6:.5 A5:1',36:'A5:2 C6:2 D6:4',39:OVER},.42,.4,att=.03)

# ---- 4: the gold rush. Strings at the gallop, brass, a choir and a soprano over it, trumpets in thirds and tubular bells on the gold, whip and anvil, the saloon piano, snare rolls
DESC='r:2 A5:2 C6:2 A5:2 B5:3 D6:1 C6:1 D6:2 C6:1 A5:2 C6:2 '; DESCS={0:DESC+'E5:2 G5:1 C6:1 B5:4 D6:2 B5:2',8:DESC+'D6:3 C6:.5 D6:.5 B5:2 D6:2 C6:1 D6:2 C6:1',32:DESC[:-10]+'C6:2 A5:2 D6:3 C6:.5 B5:.5 B5:2 D6:2 C6:1 D6:2 C6:1'}  # sung over the theme
LICK={1:'r:2 D#6:.1_ E6:.15 C6:.25 A5:.25 E5:.25 A5:.25 C6:.25 E6:.5',5:'r:2 G6:.25 E6:.25 C6:.25 G5:.25 A5:.25 C6:.25 E6:.5',9:'r:2 A5+C6:.5 E6:.25 C6:.25 A5+E6:.5 C6:.25 A5:.25',13:'r:2 A5:.25 D6:.25 F6:.25 A6:.25 F6:.25 D6:.25 A5:.5',
      17:'r:2 C6+A6:.5 A5+F6:.5 C6+A6:.25 A5+F6:.25 F5+C6:.5',19:'r:2 D6+B6:.5 B5+G6:.25 G5+D6:.25 B5+G6:.5 D6:.5',21:'r:2 F6:.25 C6:.25 A5:.25 C6:.25 F6:.25 A6:.25 C7:.5',23:'r:2 B5:.5 G#5:.5 E5:.5 B4:.5',
      33:'r:2 D#6:.1_ E6:.15 C6:.25 A5:.25 E5:.25 A5+C6:.5 E6:.5',37:'r:2 D6:.25 B5:.25 G5:.25 D5:.25 G5:.25 B5:.25 D6:.5'}
play('4h','honk',LICK,.6,.3)
for b in range(40):
    sec=b//8; ride=sec in(0,1,4); i=b%8; last=sec==4; up=.85 if sec<2 else 1.
    for c,t,n in segs(b):
        p=pad(b,c); r=ROOT[c]; lo=r if r>=41 else r+12
        if ride:
            for k in range(4*t,4*(t+n)):
                if k%4!=1:
                    q=(p[2],0,p[0],p[1])[k%4]; a=.62 if k%4==0 else .45
                    s.n('4v','vlnS',q+12,b,k/4,.22,a*up,-.4,hum=.004); s.n('4v','vlaS',q,b,k/4,.22,a*up,.3,hum=.004); s.n('4l','vcS',lo,b,k/4,.22,a*up,.25,hum=.004)
            s.n('4c','choir',p,b,t,n*.97,.7*up,0,.05); s.n('4c','choir',[q-12 for q in p[1:]],b,t,n*.97,.6*up,.1,.05)
            for k in (t,t+2)[:1 if n<3 else 2]: s.n('4l','tuba',r,b,k,1.4,.75*up); s.n('4b','tbnS',[lo+12,lo+19] if lo<45 else [lo,lo+7],b,k,.5,.7*up,.3)
            if sec: s.n('4b','horn',[q-12 for q in p[:2]],b,t,n*.95,.6,-.3,.03)
        elif sec==2:
            s.n('4s','vla',[q-12 for q in p[1:]],b,0,3.9,.5,.2,.08); s.n('4s','vc',r,b,0,3.9,.5,.3,.08); s.n('4c','ooh',p,b,0,3.9,.5,0,.1)
            if b<23:
                for k in (1,3): s.n('4v','vlnP',[q+12 for q in p[1:]],b,k,.5,.5,-.4); s.n('4h','honk',p,b,k,.4,.42,.3)
                for k,q in ((0,r),(2,r-5 if r>43 else r+7)): s.n('4h','honk',[q-12,q] if q>=41 else [q,q+12],b,k,.9,.55,.3); s.n('4l','tuba',q,b,k,.8,.7)
            else: s.n('4h','honk',[28,40],b,0,3.5,.6,.3); s.n('4l','tuba',40,b,0,3.5,.7)
        else:
            a=.38+.06*(b-24); s.n('4s','vlnT',[q+12 for q in p[1:]],b,0,4,a,-.35,.3,.4); s.n('4s','vlaT',p[0],b,0,4,a,.3,.3,.4); s.n('4s','vcT',lo,b,0,4,a,.3,.3,.4)
            s.n('4c','choir',[q-12 for q in p],b,0,3.95,.4+.06*(b-24),0,.3); s.n('4l','cb',r-12 if r-12>=30 else r,b,0,3.9,.7,.1,.05)
            if b>=28: s.n('4b','horn',[q-12 for q in p],b,0,3.9,.5+.1*(b-28),-.3,1.2); s.n('4b','tbn',[lo,lo+7],b,0,3.9,.5+.1*(b-28),.3,1.2); s.n('4c','choir',p,b,0,3.95,.4+.1*(b-28),0,.5)
    if ride:
        s.pat('4d','bd',b,'X.......X.......',.85); s.pat('4d','taiko',b,'X..x....x..x....',.55,pan=-.2)
        s.pat('4r','rope',b,'X.xxX.xxX.xxX.xx' if i<7 else 'X.xxX.xxXxxxXXXX',.5,pan=.15); s.pat('4r','tamb',b,'x.oox.oox.oox.oo',.3,pan=-.4)
        if last or i>=4: s.pat('4f','anvil',b,'....X.......X...',.4 if last else .3,pan=.4)
        if i==0: s.h('4f','clash',b,0,.45 if sec!=1 else .38)
        if i==7: s.n('4r','sroll',60,b,2,2,.75,.15,att=.85); s.h('4f','slap',b,3.5,.55,-.3)
        if last and i in(1,5): s.h('4f','slap',b,3,.4,-.3)
    elif sec==2:
        s.pat('4d','bd',b,'X.......X.......',.6); s.pat('4d','clap',b,'....X.......X...',.5,pan=.1); s.pat('4r','tamb',b,'x.x.x.x.x.x.x.x.',.3,pan=-.4); s.pat('4r','ropel',b,'..o...o...o...o.',.4,pan=.15)
    else:
        s.pat('4d','bd',b,'X...............' if b<30 else 'X.......X.......',.9); s.n('4k','chimes',69 if b<29 else 71,b,0,4,.6,.3)
        if b>=28: s.pat('4f','anvil',b,'....X.......X...' if b<30 else 'X...X...X...X...',.32+.04*(b-28),pan=.4); s.pat('4r','rope',b,('X...X...X...X...','X.x.X.x.X.x.X.x.','X.xxX.xxX.xxX.xx','XxxxXxxxXxxxXXXX')[b-28],.3+.1*(b-28),pan=.15)
s.h('4f','cresc4',30,2.1,.6); s.h('4f','slap',31,3.5,.7,-.3); s.n('4l','troll',40,30,0,8,.8,0,att=3.6)
play('4s','sop',DESCS,.5,-.1,att=.06); play('4s','vln',DESCS,.5,-.35,att=.05,tr=-12)
play('4s','vln',{16:'.55|G5:3 A5:.5 B5:.5 C6:4 E6:2 D6:1 C6:1 B5:2 D6:2 C6:2 E6:2 F6:2 C6:2 D5:.5 G5:.5 A5:1.5^ F5:.5 G5:1 G#5:2 B5:2'},.55,-.35,att=.05)
play('4b','horn',{0:'A3:1.5^ A3:.5 E4:1 G4:1 A4:1.5^ G4:.5 E4:2',4:'C4:1.5^ C4:.5 F4:1 A4:1 C5:1.5^ B4:.5 G4:2'},.7,-.3)
for o,a in ((0,.75),(-12,.6)): play('4s','vln' if o==0 else 'vla',{8:'A4:1.5^ A4:.5 E5:1 G5:1 A5:1.5^ G5:.5 E5:2',12:'C5:1.5^ C5:.5 F5:1 A5:1 A5:1 G5:.5 F5:.5 D5:2',32:'A4:1.5^ A4:.5 E5:1 G5:1 A5:1.5^ G5:.5 E5:2',36:'C5:1.5^ C5:.5 F5:1 A5:1 B5:1.5^ A5:.5 G5:1 D5:1'},a,-.3 if o==0 else .25,att=.02,tr=o)
for b in GOLDS: o=b in(11,35); ln('4T','tpt',b,OVER if o else GOLD,.8,.25,tr=-12*o); ln('4T','tpt',b,'E5:4' if o else UNDER,.7,-.2,tr=-12*o); ln('4k','chimes',b,GOLD,.6,.3); s.n('4k','chimes',88 if b in(15,39) else 84,(b+1)%40,0,4,.5,.3)
ln('4k','chimes',22,'D5:.5 G5:.5 A5:1.5 F5:.5 G5:1',.55,.3)
play('4T','tpt',{6:'r:.5 B4:.5 D5:.5 B4:.5 E5:1 G#5:1^ E5:.5 E5:.5 D5:.5 B4:2',12:'A4:1.5^ A4:.5 C5:1 F5:1 F5:1 E5:.5 D5:.5 A4:2',36:'A4:1.5^ A4:.5 C5:1 F5:1 D5:1.5^ F5:.5 D5:1 B4:1 G#5:1.5^ F5:.5 E5:1 B4:.5 B4:.5'},.7,-.2)  # a third under the solo trumpet

# ---- the mix: far things wet and dark, near things dry, the theme in front
g=s.get; whole=lambda f:round(f*s.len)/s.len
def echo(x,beats,fb=.45,n=4,cut=2600):
    """repeats, each darker and from the other side"""
    o=x.copy(); k=int(beats*s.spb*SR); y=x
    for i in range(1,n+1): y=lp(y,cut)[:,::-1]*fb; o[k*i:]+=y[:len(o)-k*i]
    return o
def trem(x,f,depth): return x*(1-depth*(.5+.5*np.sin(2*np.pi*whole(f)*np.arange(len(x))/SR)))[:,None].astype('f4')
def wind(L,seed=5,F=2*SR):
    """down Main Street: noise through a whistling filter, in gusts, its end faded into its start so that it loops"""
    r=np.random.default_rng(seed); t=(np.arange(L+F)%L)/L*2*np.pi
    gust=.4+.6*np.clip(.5+.5*np.sin(5*t+1)+.35*np.sin(13*t),0,1.3)**2; fc=520+260*np.sin(3*t)+170*np.sin(11*t+2)+90*np.sin(23*t)
    x=hp(sweep(r.standard_normal((L+F,2)).astype('f4')*.25,fc,2.6),150)*gust[:,None].astype('f4'); q=np.linspace(0,np.pi/2,F)[:,None]
    y=x[:L].copy(); y[:F]=y[:F]*np.sin(q)+x[L:]*np.cos(q); return y.astype('f4')
def twangy(x):
    """the amp: a bite at two thousand, tremolo, a spring and a slap behind it"""
    y=trem(np.tanh(bell(hp(x,70),2300,6,1.)*2.4)*.5,5.3,.28); k=int(.115*SR); z=y+.4*reverb(y,1.7,.03,3600,220); z[k:]+=.22*lp(y,3000)[:-k]; return z
def rms(x): return np.sqrt((x**2).mean())
def tame(x,over=16):
    """the layer as it loops, tails brought round, with whatever stands this many dB over its level rounded off: a last chord ringing into the next downbeat is where the layers pile up"""
    L=int(round(m.len*SR)); o=np.zeros((L,2),'f4')
    for i in range(0,len(x),L): o[:min(L,len(x)-i)]+=x[i:i+L]
    a=rms(o)*10**(over/20); return np.tanh(o/a)*a
def layers(s):
    dry=g('1p')*.85+lp(g('1t'),3500)*1.1; S1=dry+.5*reverb(dry,3.6,.04,4200,200)
    f=echo(g('1m'),1.5,.4,3)*.72+echo(g('1o'),1,.5,4)*.7+g('1b')*.7+lp(g('1h'),2400)*.5; S1=S1+f*.5+1.1*reverb(f,3.6,.04,4200,200)
    w=wind(int(round(s.len*SR))); i=int(PRE*SR); S1[i:i+len(w)]+=w*rms(S1[i:i+len(w)])/rms(w)*.4
    S2=lp(shelf(hp(g('2g'),90),3500,3),7500)*.5+comp(lp(g('2b'),1500),-18,3)*1.0+g('2d')*.8+g('2n')*.8+comp(bell(g('2j'),1500,3),-22,4,.002,.08)*.6; S2=S2+.2*reverb(S2,1.6)+g('2t')*.7+.5*reverb(g('2t'),2.6)
    t=g('3t'); t=echo(t,.75,.16,2,3000)+.5*reverb(t,2.8,.05); h=trem(shelf(g('3h'),4000,-6),6.1,.22); h=h+.4*reverb(h,2.4); w=g('3w'); w=echo(w,1.5,.3,2)*.7+.7*reverb(w,3.2,.04,4500)
    S3=twangy(g('3g'))*1.0+t*.95+h*.8+w*.64
    dr=np.tanh(comp(bell(bell(g('4d'),65,4),3500,3),-14,4,.012,.12)*1.6)*.5
    S4=dr+g('4r')*.9+np.tanh(g('4b')*1.4)*.7+np.tanh(g('4T')*1.3)*1.0+hp(g('4s'),130)*.9+hp(g('4c'),160)*.55+shelf(g('4v'),3000,3)*.8+g('4l')*.85+g('4k')*1.2+g('4h')*1.0+g('4f')*1.4
    return [S1,tame(S2),tame(S3),tame(bell(shelf(S4+.4*reverb(S4,2.6),4000,4),420,-2),13)]
m=s; st=layers(s)
# ---- the ending: two steps up under a trumpet, the last chord and its bell, and one guitar left
s=Loop(126,4,4)
for k,c in enumerate('FG'):
    r=ROOT[c]; p=PAD[c]; s.n('a','tbn',[r,r+7],0,k,.95,.9,.3); s.n('a','horn',[q-12 for q in p],0,k,.95,.9,-.3); s.n('a','vln',[q+12 for q in p],0,k,.95,.8,-.4,.01); s.n('a','choir',p,0,k,.95,.8); s.n('a','tuba',r,0,k,.95,.9)
    s.h('f','bd',0,k,1); s.n('a','timp',r,0,k,1,.8); s.n('a','vlnS',[q+12 for q in p],0,k,.4,.8,-.4)
s.h('f','clash',0,0,.45)
ln('t','tpt1',0,'A4:1/3 C5:1/3 F5:1/3 B4:1/3 D5:1/3 G5:1/3 A5:2.2^',.8,.1,att=.01); ln('t','tpt',0,'r:2 E5:2',.7,-.2)
s.n('a','tbn',[45,52],0,2,2,.9,.3); s.n('a','horn',[57,64],0,2,2,.9,-.3); s.n('a','tuba',33,0,2,2,.9); s.n('a','choir',[57,60,64,69],0,2,2.1,.85); s.n('a','vln',[69,76,81],0,2,2.1,.8,-.3); s.n('a','timp',45,0,2,3,.9)
s.h('f','bd',0,2,1); s.h('f','clash',0,2,.6); s.h('f','slap',0,1.75,.6,-.3); s.n('k','chimes',[69,76],0,2,8,.75,.3)
strum('g',GT['Am'],1,0,8,.7,gap=.04,pan=-.2); s.n('3g','twang',45,1,0,8,.75,-.1); s.n('k','chimes',88,1,1,6,.4,.3)
x=np.tanh(s.get('a')*1.2)+s.get('f')*.7+s.get('t'); end=shelf(x+.55*reverb(x,3),4000,3)+s.get('k')*.9+.8*reverb(s.get('k'),3.6,.04,4200)+shelf(s.get('g'),3500,5)*.9+twangy(s.get('3g'))*.9+.3*reverb(s.get('g'),2.4)
finish(m,'fistful-of-paint',st,end)
