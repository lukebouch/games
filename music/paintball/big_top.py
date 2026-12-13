from stems import *
# Big Top: a circus galop on a steam calliope. C major, 4/4 at 152, 32 bars
s=Loop(152,4,32)
I.update(call=SF(82,rel=.08),glock=SF(9,rel=.3),xyl=SF(13,rel=.15),mbox=SF(10,rel=.4),picc=SF(72,rel=.08),tubaF=SF(58,rel=.06),brass=SF(61,rel=.08),org=SF(16,rel=.1))
CH={'C':[36,48,55,60,64],'G7':[43,50,55,59,65],'F':[41,48,53,57,60],'D7':[38,50,54,60,62],'Am':[45,52,57,60,64]}
HA='C C G7 C F C G7 C'.split(); HB='F F C C D7 G7 C C'.split()
A=['E5:.5 D#5:.5 E5:.5 G5:.5 C6:1 G5:1','A5:.5 G5:.5 F#5:.5 G5:.5 E5:1 C5:1','D5:.5 C#5:.5 D5:.5 F5:.5 B5:1 G5:1','G5:.5 F5:.5 E5:.5 D5:.5 C5:1 G4:1',
   'A5:.5 G#5:.5 A5:.5 C6:.5 F6:1 C6:1','G5:.5 F#5:.5 G5:.5 E5:.5 C5:1 E5:1','D5:.5 E5:.5 F5:.5 G5:.5 A5:.5 B5:.5 D6:1','C6:1 G5:1 C5:2']
B=['F5:1.5 A5:.5 C6:1 A5:1','G#5:.5 A5:.5 C6:.5 A5:.5 F5:2','E5:1.5 G5:.5 C6:1 G5:1','F#5:.5 G5:.5 E5:.5 G5:.5 C5:2',
   'F#5:.5 G5:.5 A5:.5 C6:.5 D6:1 A5:1','B5:.5 A5:.5 G5:.5 F5:.5 D5:1 B4:1','C5:.5 E5:.5 G5:.5 C6:.5 B5:1 D6:1','C6:2 r:2']
def slide(bus,b,beat,lo=62,hi=86,d=.9,v=.25):
    """a slide whistle up"""
    n=int(d*s.spb*SR); t=np.arange(n)/SR; f=hz(lo+(hi-lo)*(np.arange(n)/n)**.7)*(1+.006*np.sin(2*np.pi*6*t))
    y=np.sin(2*np.pi*np.cumsum(f)/SR)*np.minimum(1,t/.03)*np.minimum(1,(n-np.arange(n))/(.05*SR))*v
    s.tk(bus).put(np.stack([y,y],1).astype('f4'),s.T(b,beat),1,.2)
for b in range(32):
    i=b%8;sec=b//8;two=sec==2;c=CH[(HB if two else HA)[i]];r=c[0];m=(B if two else A)[i]
    # 1: a music box turning, the tent's soft organ
    for k,j in enumerate([1,2,3,4,3,2,3,4]): s.n('1','mbox',c[j]+24,b,k/2,1,.4 if k%2==0 else .3,(-.3,.3)[k%2])
    s.n('1o','org',c[2:5],b,0,4,.25,0,.2)
    if i==0: s.h('1','bell',b,0,.25,.3)
    # 2: oom-pah: tuba on one and three, brass on two and four, a light snare and bass drum
    s.n('2','tubaF',r if r>=36 else r+12,b,0,.8,.75); s.n('2','tubaF',r+7 if r+7<48 else r-5,b,2,.8,.7)
    s.n('2','brass',c[2:5],b,1,.45,.5,.2); s.n('2','brass',c[2:5],b,3,.45,.5,.2)
    s.pat('2d','bd2',b,'X.......X.......',.55); s.pat('2d','snrl',b,'....x.......x...',.5,pan=.25)
    # 3: the tune on calliope, on xylophone, the trio on trumpets and glockenspiel, calliope again
    if sec in(0,3): s.mel('3','call',b,m,.6,0)
    elif sec==1: s.mel('3','xyl',b,m,.7,-.2,tr=-12); s.mel('3','glock',b,m,.35,.3)
    else: s.mel('3','tpt',b,m,.6,-.1,tr=-12,att=.01); s.mel('3','glock',b,m,.4,.3)
    # 4: the whole show
    s.pat('4d','bd',b,'X...X...X...X...',.85); s.pat('4d','snr',b,'..x...x...x...x.' if i<7 else 'x.x.x.x.xxxxXXXX',.65,pan=.2)
    s.pat('4d','hh',b,'x.x.x.x.x.x.x.x.',.35,pan=-.3)
    if i in(0,4): s.h('4f','clash',b,0,.6)
    s.mel('4m','call',b,m,.75,-.15); s.mel('4m','picc',b,m,.5,.3); s.mel('4m','tpt',b,m,.7,0,tr=-12)
    if sec!=2:
        for k in range(8): s.n('4x','xyl',[c[2],c[3],c[4],c[3]][k%4]+12,b,k/2,.3,.55,.4)
    else: s.n('4x','vln',[c[3]+12,c[4]+12],b,0,3.9,.6,-.3,.05)
    s.n('4b','tbn',[c[1],c[2]],b,1,.45,.7,.3); s.n('4b','tbn',[c[1],c[2]],b,3,.45,.7,.3); s.n('4b','tuba',r if r>=36 else r+12,b,0,.8,.7); s.n('4b','tuba',r+7 if r+7<48 else r-5,b,2,.8,.7)
    if i==6 and sec!=2: slide('4f',b,2)
g=s.get
S1=g('1')*.8+g('1o')*.6; S1=S1+.5*reverb(S1,2.6)
S2=g('2')*.8+g('2d')*.5; S2=S2+.25*reverb(S2,1.6)
S3=g('3'); S3=S3+.4*reverb(S3,2)
S4=comp(g('4d'),-14,3)*.7+g('4m')*.8+g('4x')*.7+np.tanh(g('4b')*1.3)*.7+g('4f')*1.1; S4=shelf(S4+.3*reverb(S4,2.2),4000,3)
def ending(e):
    e.pat('f','snr',0,'xxxxxxxxxxxxxxxx',.5);e.h('f','bd',1,0,1);e.h('f','clash',1,0,.7)
    e.mel('a','call',0,'G5:.5 A5:.5 B5:.5 C6:.5 D6:.5 E6:.5 F6:.5 F#6:.5',.7);e.n('a','call',[72,76,79,84],1,0,3,.8);e.n('a','tpt',[60,64,67],1,0,3,.8);e.n('a','tuba',36,1,0,3,.9);e.n('a','glock',84,1,0,3,.6)
    x=e.get('a')+e.get('f')*.6; return x+.4*reverb(x,2.4)
e=Loop(152,4,4); finish(s,'big-top',[S1,S2,S3,S4],ending(e))
