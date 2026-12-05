from derby import *
# Pile-Up Funk: 112, A dorian, 32 bars. Slap bass, clavinet, a real horn section, congas.
P.update(fk=SFPerc(36,0),fs=SFPerc(38,0),fx=SFPerc(37,0),fch=SFPerc(42,0),foh=SFPerc(46,0),fcr=SFPerc(49,0))
s=Loop(112,4,32)
A=45
SLAP=['A1:.25 r:.25 A2:.25 r:.25 A1:.25 A1:.25 G2:.25 A2:.25 r:.5 E2:.25 G2:.25 A2:.5 C3:.25 B2:.25',
      'D2:.25 r:.25 D3:.25 r:.25 D2:.25 D2:.25 C3:.25 D3:.25 r:.5 F#2:.25 A2:.25 C3:.5 B2:.25 A2:.25']
SLAPB=['F1:.25 r:.25 F2:.25 r:.25 F1:.25 F1:.25 E2:.25 F2:.25 r:.5 C2:.25 E2:.25 F2:.5 A2:.25 G2:.25',
       'E1:.25 r:.25 E2:.25 r:.25 E1:.25 E1:.25 D2:.25 E2:.25 r:.5 B1:.25 D2:.25 E2:.5 G#2:.25 B2:.25']
CHA=[[55,60,64,67],[54,57,60,64]]   # Am7, D9
CHB=[[53,57,60,64],[52,56,59,62]]   # Fmaj7, E7
HORN=['r:2.5 E5:.25 G5:.25 A5:.5 r:.5','r:.5 A5:.25 r:.25 G5:.25 E5:.25 D5:.5 r:2',
      'r:2.5 E5:.25 G5:.25 A5:.5 C6:.5','B5:.25 A5:.25 G5:.5 E5:1 r:2',
      'r:2.5 E5:.25 G5:.25 A5:.5 r:.5','r:.5 A5:.25 r:.25 G5:.25 E5:.25 D5:.5 r:2',
      'C6:.5 B5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:.5','B4:1 r:.5 G#5:.25 A5:.25 B5:1 r:1']
HB=['A5:1.5 G5:.5 E5:2','r:2 C5:.5 D5:.5 E5:1','G5:1.5 E5:.5 D5:2','r:1 B4:.5 C5:.5 D5:.5 E5:.5 G#5:1',
    'A5:1.5 G5:.5 E5:2','r:2 C6:.5 B5:.5 A5:1','G5:.75 A5:.25 G5:.5 E5:.5 D5:1 B4:1','r:4']
for b in range(32):
    i=b%8; sec=b//8; bsec=sec==1
    # drums: tight and busy, ghost notes
    s.pat('d','fk',b,'X..x..X...X..x..' if i!=7 else 'X..x..X...X.X...',.95)
    s.pat('d','fs',b,'....X..o.o..X..o' if i!=7 else '....X..o.o..XoXX',.85)
    s.pat('d','fch',b,'xoxoxoxoxoxoxoxo',.5,pan=-.3); s.pat('d','foh',b,'..............x.' if i%2 else '................',.45,pan=-.3)
    if i==0: s.h('d','fcr',b,0,.7,.35)
    # slap bass
    s.mel('b','slap',b,(SLAPB if bsec else SLAP)[i%2],.85,0,rel=.03,hum=.003)
    # clav, sixteenth chops
    ch=(CHB if bsec else CHA)[i%2]
    for k,c in enumerate('x.ox.x.ox.oxx.o.'):
        if c!='.': s.n('c','clav',ch,b,k/4,.15,{'x':.7,'o':.45}[c],.4,rel=.02,hum=.003)
    # horns: trumpet, sax and trombone together
    line=(HB if bsec else HORN)[i]
    if sec!=3 or i>=4:
        s.mel('h','tptS' if not bsec else 'tpt',b,line,.8,-.25,rel=.06); s.mel('h','saxS' if not bsec else 'sax',b,line,.75,.25,rel=.06,tr=-12)
        s.mel('h','tbnS' if not bsec else 'tbn',b,line,.7,0,rel=.06,tr=-17)
    else: s.n('o','rorg',ch,b,0,3.9,.55,0,.1)
    # hurry: congas, bongos, tambourine, cowbell, screaming trumpet
    s.pat('u','conga',b,'..x.x..x..x.x.x.',.6,pan=.4); s.pat('u','tumba',b,'x.....x.....x...',.6,pan=.3)
    s.pat('u','bongH',b,'.x.x.x.x.x.x.xxx' if i==7 else '.x...x...x...x..',.5,pan=-.4)
    s.pat('u','tamb',b,'x.x.x.x.x.x.x.x.',.4,pan=-.2); s.pat('u','cb',b,'x...x...x...x...',.45,pan=.2)
    if i%4==3: s.mel('u','tpt',b,'r:3 E5:.5 A5:.5',.8,-.1)
    if i%4==0 and b: s.n('u','tpt',[81],b,0,1.5,.85,-.1,rel=.25)
g=s.get
dr=comp(bell(g('d'),3500,2),-16,3,.006,.1)
base=at(dr,-18)+at(np.tanh(comp(g('b'),-18,3)*1.5),-19.5)+at(g('c'),-23)+at(bell(g('h'),2500,2),-20)+(at(g('o'),-25) if np.abs(g('o')).max()>0 else 0)
base=base+.18*reverb(base,1.5)
hu=g('u'); hu=at(hu,-20.5); hu=hu+.2*reverb(hu,1.6)
def ending(e):
    e.h('f','fk',0,0,1); e.h('f','fcr',0,0,.9); e.mel('h','tptS',0,'A5:.25 G5:.25 E5:.25 D5:.25',.8)
    for k in(1,1.25,1.5,1.75): e.h('f','fs',0,k,.6+k/5)
    e.h('f','fk',0,2,1); e.h('f','fcr',0,2,1)
    e.n('h','tpt',[69,76,79,83],0,2,4,.9,-.2,rel=.4); e.n('h','sax',[60,64,67],0,2,4,.85,.2,rel=.4); e.n('h','tbn',[45,52,55],0,2,4,.85,0,rel=.4); e.n('b','slap',[33],0,2,3,.9)
    x=at(e.get('f'),-18)+at(e.get('h'),-17)+at(e.get('b'),-20); return x+.3*reverb(x,2.2)
e=Loop(112,4,4); finish(s,'pile-up-funk',base,hu,ending(e))
