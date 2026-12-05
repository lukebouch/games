from derby import *
# Junkyard Stomp: 100, D minor blues, 32 bars. Stomp and clap on scrap metal, a fuzz bass riff, low horns, a growling sax.
s=Loop(100,4,32)
RA='D2:.75 D2:.25 r:.5 F2:.5 G2:.5 G#2:.5 G2:.5 F2:.5'
RB='D2:.5 r:.5 D2:.5 C2:.5 r:.5 A1:.5 C2:1'
TURN='A1:1 r:.5 A1:.5 G1:1 G#1:1'
# the twelve bar shape, squeezed into eight: I I IV I V IV I turn
FORM=[0,0,5,0,7,5,0,'t']
SAX=['r:1 A3:.5 C4:.5 D4:1.5 C4:.5','A3:1 G3:.5 F3:.5 D3:2','r:1 G3:.5 A#3:.5 C4:1 D4:1','F4:2 D4:1 C4:1',
     'E4:1.5 D4:.5 C4:1 A3:1','G4:1 F4:.5 D4:.5 C4:1 A#3:1','A3:1 C4:.5 D4:2.5','r:1 C#4:1 E4:1 G4:1']
for b in range(32):
    i=b%8; sec=b//8; f=FORM[i]
    # the stomp
    s.pat('d','bd',b,'X.X.....X.X.....' if i!=7 else 'X.X.....X.X.X.X.',.95); s.pat('d','taiko',b,'x.x.....x.x.....',.55,pan=-.2)
    s.pat('d','clap',b,'....X.......X...',.85,pan=.1); s.pat('d','anvil',b,'....x.......x...',.5,pan=-.35)
    s.pat('d','brake',b,'x.o.x.o.x.oox.o.' if sec%2 else 'x...x...x...x.o.',.5,pan=.4)
    if sec>=2: s.pat('d','tamb',b,'..x...x...x...x.',.4,pan=-.4)
    if i==0: s.h('d','clash',b,0,.55,.3)
    # fuzz bass and its riff, moved to each chord
    if f=='t': s.mel('b','bass',b,TURN,.85,0,rel=.04,tr=12)
    else: s.mel('b','bass',b,RA if b%2==0 else RB,.85,0,rel=.04,tr=12+f)
    # low horns on the accents
    root=50+(0 if f=='t' else f)
    if f=='t': 
        for k,c in((0,45),(1.5,45),(2,43),(3,44)): s.n('h','tbnS',[c,c+7],b,k,.4,.75,.25)
    else:
        s.n('h','tbnS',[root-12,root-5],b,0,.6,.8,.25); s.n('h','tbnS',[root-12,root-5],b,2,.5,.65,.25)
        if sec>=1: s.n('h','saxS',[root+3,root+7],b,1.5,.4,.6,-.3); s.n('h','saxS',[root+3,root+7],b,3.5,.4,.6,-.3)
    # a guitar, chopping
    if sec in(1,3) and f!='t': s.n('g','clean',[root-12,root-5,root],b,1,.3,.7,-.6,rel=.03); s.n('g','clean',[root-12,root-5,root],b,3,.3,.7,.6,rel=.03)
    # the sax tune, every other time round
    if sec in(1,3): s.mel('l','sax',b,SAX[i],.75 if sec==3 else .65,.05,att=.02)
    # hurry: drums go to double time, gong and all
    s.pat('u','taiko',b,'X..xX..xX..xX.xx',.75,pan=.3); s.pat('u','tomL',b,'..x...x...x.x.xx',.6,pan=-.3)
    s.pat('u','anvil',b,'x.x.x.x.x.x.x.x.',.35,pan=.45)
    if i==0: s.h('u','gong',b,0,.5)
    if sec in(0,2): s.mel('u','sax',b,SAX[i],.7,.05,att=.02,tr=12)
g=s.get
dr=np.tanh(comp(bell(g('d'),80,4),-16,3,.01,.15)*1.5)
bs=amp(g('b'),6,2600)+lp(g('b'),180)*1.5
base=at(dr,-17.5)+at(bs,-20)+at(g('h'),-22)+at(guitar(g('g'),7),-24)+at(g('l'),-21.5); base=base+.2*reverb(base,1.8)
hu=g('u'); hu=np.tanh(comp(hu,-16,3)*1.3); hu=at(hu,-20); hu=hu+.25*reverb(hu,2)
def ending(e):
    e.h('f','bd',0,0,1); e.h('f','clash',0,0,.8); e.h('f','anvil',0,0,.9); e.h('f','gong',0,0,.6)
    for k in(1,1.5,2,2.5): e.h('f','anvil',0,k,.5+k/6)
    e.h('f','bd',0,3,1); e.h('f','clash',0,3,.8); e.h('f','taiko',0,3,1)
    e.n('h','tbn',[38,45,50],0,3,5,.9,.25); e.n('h','sax',[53,57],0,3,5,.8,-.25); e.n('b','bass',26,0,3,5,.9)
    x=at(e.get('f'),-17)+at(e.get('h'),-19)+at(amp(e.get('b'),6,2600),-20); return x+.35*reverb(x,2.4)
e=Loop(100,4,4); finish(s,'junkyard-stomp',base,hu,ending(e))
