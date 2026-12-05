from derby import *
# Scrap Heap: hard rock, 152, E minor, 32 bars. A riff, a chorus, the riff with a lead, a stomping bridge.
s=Loop(152,4,32)
E,G,A,B,C,D=40,43,45,47,48,50
R1=[(0,.5,E,'m'),(.5,.5,E,'m'),(1,.5,E,'m'),(1.5,.5,G,'p'),(2,.5,E,'m'),(2.5,.5,E,'m'),(3,1,A,'p')]
R2=[(0,.5,E,'m'),(.5,.5,E,'m'),(1,.5,D,'p'),(1.5,1.5,C,'p'),(3,.5,E,'m'),(3.5,.5,E,'m')]
R3=[(0,.5,E,'m'),(.5,.5,E,'m'),(1,.5,E,'m'),(1.5,.5,G,'p'),(2,.5,E,'m'),(2.5,.5,A,'p'),(3,.5,B,'p'),(3.5,.5,D,'p')]
END=[(0,2,C,'p'),(2,2,D,'p')]
CH=[C,G,D,A,C,G,B,B]
LEADB=['G4:1.5 E4:.5 G4:1 A4:1','B4:3 A4:.5 G4:.5','A4:1.5 F#4:.5 D4:2','E4:2 r:1 E4:.5 F#4:.5',
       'G4:1.5 E4:.5 G4:1 C5:1','B4:2 D5:2','D#5:3 B4:1','E5:2 F#5:1 D#5:1']
LEADA=['E5:.5 D5:.5 B4:1 G4:.5 A4:1.5','r:4','E5:.5 D5:.5 B4:1 D5:.5 E5:1.5','r:2 G5:.5 F#5:.5 E5:.5 D5:.5',
       'E5:.5 D5:.5 B4:1 G4:.5 A4:1.5','r:2 B4:1 D5:1','E5:1.5 G5:.5 F#5:1 D5:1','E5:4']
ROCK='X.x.o.x.X.x.o.x.'; KICK='X......XX.X.....'; SNR='....X.......X...'
for b in range(32):
    i=b%8; sec=b//8
    # drums, always
    if sec==3 and i<6:  # bridge: floor toms stomp
        s.pat('d','k',b,'X..X..X...X.....',.95); s.pat('d','s',b,'....X.......X..o',.9); s.pat('d','t3',b,'X.xX.xX.x.X.x...',.7,pan=.2); s.pat('d','ch',b,'x.x.x.x.x.x.x.x.',.45,pan=-.3)
    else:
        s.pat('d','k',b,KICK if sec!=1 else 'X.....X.X.X.....',.95); s.pat('d','s',b,SNR if i!=7 else '....X...XoXoXXXX',.9)
        s.pat('d','ch' if sec!=1 else 'oh',b,ROCK if sec!=1 else 'x.x.x.x.x.x.x.x.',.5 if sec!=1 else .4,pan=-.3)
    if i==0: s.h('d','cr',b,0,.75,.3)
    if sec==1 and i in(2,4,6): s.h('d','cr2',b,0,.55,-.3)
    # guitars, double tracked
    for pan,v in((-.75,.8),(.75,.78)):
        if sec in(0,2): riff(s,'g','clean',b,(R1,R2,R1,R3)[i%4] if i!=7 else END,v,pan)
        elif sec==1:
            r=CH[i]; s.n('g','clean',pc(r),b,0,1.9,v,pan,rel=.06); s.n('g','clean',pc(r),b,2,1.9,v*.9,pan,rel=.06)
        else:
            if i<6: riff(s,'g','clean',b,[(0,.5,E,'m'),(.75,.5,E,'m'),(1.5,.5,E,'m'),(2,.5,G,'p'),(3,.5,46,'p'),(3.5,.5,E,'m')],v,pan)
            else: riff(s,'g','clean',b,[(0,2,C,'p'),(2,2,C,'p')] if i==6 else [(0,.5,D,'p'),(.5,.5,D,'p'),(1,.5,D,'p'),(1.5,.5,D,'p'),(2,.5,B,'p'),(2.5,.5,B,'p'),(3,.5,B,'p'),(3.5,.5,B,'p')],v,pan)
    # bass with the guitar's roots, in eighths
    root=CH[i] if sec==1 else (E if not(sec==3 and i>=6) else (C if i==6 else B))
    for k in range(8):
        r=root
        if sec in(0,2) and i==7: r=C if k<4 else D
        s.n('b','bass',r-12 if r-12>=28 else r,b,k/2,.45,.75 if k%2==0 else .6,0,rel=.04)
    # lead: over the chorus, and over the riff the second time
    if sec==1: s.mel('l','od',b,LEADB[i],.75,.1,rel=.15)
    if sec==2: s.mel('l','od',b,LEADA[i],.7,-.1,rel=.12)
    # hurry: ride and crash, a racing kick, the lead an octave up
    s.pat('h','rd',b,'x.x.x.x.x.x.x.x.',.55,pan=.35); s.pat('h','k',b,'..x...x...x...x.',.6)
    if i%2==0: s.h('h','cr',b,0,.6,-.4)
    s.pat('h','t1',b,'............x.x.' if i==7 else '................',.6,pan=.3)
    if sec==0: s.mel('h','od',b,LEADB[i],.6,.15,tr=12,rel=.15)
    if sec==1: s.n('h','choir',[CH[i]+24,CH[i]+31],b,0,3.8,.5,0,.1)
    if sec==3: s.mel('h','od',b,LEADA[i],.6,.15,rel=.12)
g=s.get
dr=np.tanh(comp(bell(bell(g('d'),70,4),4000,3),-14,4,.01,.12)*1.6)*.55
gt=guitar(g('g'),10); bs=np.tanh(lp(g('b'),2200)*2.2)*.6; ld=guitar(g('l'),6,5500)
base=at(dr,-18)+at(gt,-20.5)+at(bs,-21)+at(ld,-23); base=base+.15*reverb(base,1.4)
hu=g('h'); hu=np.tanh(comp(hu,-16,3)*1.4)*.6; hu=at(hu,-20); hu=hu+.25*reverb(hu,1.6)
def ending(e):
    e.h('f','cr',0,0,1,.3); e.h('f','cr2',0,0,1,-.3); e.h('f','k',0,0,1); e.h('f','s',0,0,1)
    for t,v in((1.5,.7),(1.75,.75),(2,.8),(2.25,.85),(2.5,.9),(2.75,.95)): e.h('f','t1' if t<2 else 't3',0,t,v)
    e.h('f','cr',0,3,1,.3); e.h('f','k',0,3,1); e.h('f','cr2',0,3,1,-.3)
    e.n('g','clean',pc(E),0,0,2.8,.9,-.6,rel=.06); e.n('g','clean',pc(E),0,0,2.8,.9,.6,rel=.06)
    e.n('g','clean',pc(E),0,3,8,.9,-.6,rel=.3); e.n('g','clean',pc(E),0,3,8,.9,.6,rel=.3); e.n('b','bass',E-12,0,3,8,.9)
    x=at(e.get('f'),-18)+at(guitar(e.get('g'),10),-19)+at(np.tanh(e.get('b')*2),-21); return x+.3*reverb(x,2)
e=Loop(152,4,4); finish(s,'scrap-heap',base,hu,ending(e))
