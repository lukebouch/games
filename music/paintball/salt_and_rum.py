from stems import *
# Salt and Rum: a jig of a shanty. D minor, 12/8 at 110 (counted in eighths), 32 bars
s=Loop(330,12,32)
I.update(acc=SF(21,rel=.12),fid=SF(110,rel=.12),banjo=SF(105,rel=.1),tuba=SF(58,rel=.08),men=SF(52,rel=.4))
def waves(seconds,seed=3):
    """the sea against the hull: noise in slow swells, whole cycles in the loop"""
    L=int(round(seconds*SR)); r=np.random.default_rng(seed); x=r.standard_normal((2*L,2)).astype('f4')
    x=hp(lp(x,700,4),90)[L:]
    t=np.arange(L)/L; e=.25+.75*np.clip(.5+.5*np.sin(2*np.pi*8*t)+.3*np.sin(2*np.pi*3*t+1),0,1.4)**2
    return x*e[:,None].astype('f4')
CH=dict(Dm=[38,50,57,62,65],C=[36,48,55,60,64],A=[33,45,52,61,64],F=[41,53,57,60,65],Am=[33,45,52,60,64])
HA='Dm Dm C C Dm Dm A Dm'.split(); HB='F C Dm A F C Dm Dm'.split()
A=['A4:2 A4:1 A4:2 D5:1 C5:2 A4:1 F4:3','G4:2 F4:1 E4:2 D4:1 F4:3 A4:3','G4:2 G4:1 G4:2 C5:1 E5:3 C5:3','D5:2 C5:1 A#4:2 A4:1 G4:3 E4:3',
   'A4:2 A4:1 A4:2 D5:1 C5:2 A4:1 F4:3','G4:2 A4:1 A#4:2 C5:1 D5:3 A4:3','C#5:2 D5:1 E5:2 C#5:1 A4:3 G4:3','F4:2 E4:1 D4:3 D4:6']
B=['C5:3 C5:3 A4:2 C5:1 F5:3','E5:2 D5:1 C5:2 A#4:1 C5:6','D5:3 F5:3 E5:2 D5:1 A4:3','C#5:2 D5:1 E5:2 F5:1 E5:6',
   'F5:3 E5:2 D5:1 C5:2 A4:1 F4:3','G4:2 A4:1 A#4:2 C5:1 E5:3 C5:3','D5:2 F5:1 E5:2 D5:1 C#5:3 E5:3','D5:9 r:3']
# a harmony a third or sixth under the tune, for the fiddle
def under(txt,ch):
    out=[]
    for w in txt.split():
        p,d=w.split(':')
        if p=='r': out.append(w); continue
        n=nm(p); pcs={x%12 for x in ch}; q=max(x for x in range(n-9,n-2) if x%12 in pcs)
        out.append('%s:%s'%(['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][q%12]+str(q//12-1),d))
    return ' '.join(out)
for b in range(32):
    i=b%8;sec=b//8;chorus=sec==2;h=(HB if chorus else HA)[i];c=CH[h];r=c[0];m=(B if chorus else A)[i]
    # 1: the sea, a held fifth, a ship's bell
    if b%2==0: s.n('1','cb',38,b,0,24,.4,.1,.4,.6); s.n('1','vc',[38,45],b,0,24,.32,.3,.4,.6)
    s.n('1a','acc',c[2:4],b,0,12,.28,-.3,.5,.5)
    if i==0: s.n('1b','chimes',74,b,0,9,.35,.4); s.n('1b','chimes',74,b,1.5,9,.22,.4)
    # 2: bodhrán, stamping feet, squeezebox on the off-beats, plucked bass
    s.pat('2d','frL',b,'X.ox.oX.ox.o' if i<7 else 'X.oX.oX.oXxx',.65,1); s.pat('2d','frm',b,'..o..o..o..o',.35,1,pan=.35)
    s.pat('2d','bd2',b,'X.....x.....',.55,1)
    for k in(0,6): s.n('2','acc',c[1],b,k,1.6,.5,-.25,hum=.004)
    for k in(3,9): s.n('2','acc',c[2:5],b,k,1.6,.42,-.25,hum=.004)
    s.n('2','cbP',r if r<40 else r-12,b,0,2,.6,.1); s.n('2','cbP',r+7 if r+7<45 else r-5,b,6,2,.55,.1)
    # 3: the tune: whistle, then fiddle, the chorus on squeezebox and voices, then whistle and fiddle together
    if sec==0: s.mel('3','whist',b,m,.55,.1,tr=12,att=.02)
    elif sec==1: s.mel('3','fid',b,m,.6,-.1)
    elif sec==2: s.mel('3','acc',b,m,.55,-.1); s.n('3v','ooh',c[2:5],b,0,12,.4,0,.3)
    else: s.mel('3','whist',b,m,.5,.2,tr=12,att=.02); s.mel('3','fid',b,under(m,c),.45,-.2)
    # 4: every hand on deck
    s.pat('4d','bd',b,'X..x..X..x..',.85,1); s.pat('4d','clap',b,'...X.....X..',.6,1,pan=.1); s.pat('4d','tamb',b,'x.ox.ox.ox.o',.45,1,pan=-.35)
    if i==7: s.pat('4d','taiko',b,'......X.xX.X',.8,1)
    s.mel('4v','men',b,m,.8,0,tr=-12,att=.03); s.mel('4v','ooh',b,under(m,c),.55,.2,att=.03)
    s.mel('4m','fid',b,m,.75,-.25,tr=12 if sec==2 else 0); s.mel('4m','whist',b,m,.4,.3,tr=12)
    for k in range(0,12,3): s.n('4m','banjo',[c[2],c[3],c[4]][k//3%3] + 12 if k else c[1]+12,b,k,.9,.5,.4)
    s.n('4b','tuba',r if r>=33 else r+12,b,0,2.5,.8,0); s.n('4b','tuba',r+7 if r+7<45 else r-5,b,6,2.5,.7,0)
    s.n('4s','vln',c[3:5],b,0,11.6,.55,-.4,.1)
    if i in(0,4): s.h('4f','clash',b,0,.55)
g=s.get
sea=np.zeros_like(g('1')); w=waves(s.len); i0=int(PRE*SR); sea[i0:i0+len(w)]+=w
S1=g('1')*.8+g('1a')*.7+g('1b')*.7; S1=S1+.6*reverb(S1,3)+sea*.35
S2=g('2d')*.6+g('2')*.8; S2=S2+.25*reverb(S2,1.6)
S3=g('3')+g('3v')*.5; S3=S3+.5*reverb(S3,2.2)
S4=comp(g('4d'),-14,3)*.8+g('4v')*.9+g('4m')*.8+g('4b')*.8+g('4s')*.6+g('4f')*1.1; S4=shelf(S4+.35*reverb(S4,2.4),4000,3)
def ending(e):
    e.h('f','bd',0,0,1);e.h('f','clash',0,0,.6);e.n('a','chimes',74,0,0,12,.5)
    e.n('a','acc',[50,57,62,65],0,0,12,.8,-.2);e.n('a','men',[38,45,50],0,0,12,.8);e.n('a','fid',74,0,0,12,.7,.3);e.n('a','tuba',38,0,0,12,.8)
    x=e.get('a')+e.get('f')*.7; return x+.6*reverb(x,3)
e=Loop(330,12,4); finish(s,'salt-and-rum',[S1,S2,S3,S4],ending(e))
