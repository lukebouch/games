"""Crumple Zone's songs, made with paintball's sampler. Each is a loop in two layers, the match and the last stretch on top, and an ending."""
import os,sys
H=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,os.path.join(H,'..','paintball'))
import stems
from stems import *
I.update(dist=SF(30,rel=.08),od=SF(29,rel=.08),slap=SF(36,rel=.06),clav=SF(7,rel=.08),rorg=SF(18,rel=.12),brass=SF(61,rel=.15),
  tsax=SF(66,rel=.1),harm=SF(22,rel=.1),banjo=SF(105,rel=.1),sbass=SF(38,rel=.06),saw=SF(81,rel=.1),sq=SF(80,rel=.1),uprt=SF(32,rel=.08),hammond=SF(16,rel=.1),
  sbrass=SF(62,rel=.15),stab=SF(55,rel=.3))
P.update(k8=SFPerc(36,25),s8=SFPerc(38,25),cl8=SFPerc(39,25),ch8=SFPerc(42,25),cb=SFPerc(56,0),tmb=SFPerc(54,0),ek=SFPerc(36,24),es=SFPerc(40,24))
OUT=os.path.join(H,'out','')
def guitar(x,drive=10,hi=4800): return amp(x,drive,hi)
def finish(s,name,base,hurry,end):
    """base always plays; hurry joins it for the last stretch"""
    os.makedirs(OUT,exist_ok=True); p=int(stems.PAD*SR)
    a=s.fold(hp(base,28)); b=s.fold(hp(hurry,28))
    a=a*10**((-17-lufs(a))/20); b=b*10**((-20-lufs(b))/20)
    def tame(y):
        pk=np.abs(y).max(); return (np.tanh(y/.6)*.6 if pk<1.2 else np.tanh(y/.7)*.7).astype('f4') if pk>.6 else y
    a=tame(a); b=tame(b); full=a+b; g=min(1,.97/np.abs(full).max())
    for i,y in enumerate((a,b)): enc(np.vstack([y[-p:],y,y[:p]])*g,OUT+'%s-%d'%(name,i+1))
    e=end[int((stems.PRE-.05)*SR):]; e=e[:int(6.5*SR)].copy(); k=int(3*SR); e[-k:]*=(np.linspace(1,0,k)**1.5)[:,None].astype('f4'); e=np.tanh(e*10**((-15-lufs(e))/20)*g)
    enc(e,OUT+name+'-end')
    print(name,'loop %.5fs'%(len(a)/SR),'LUFS base %.1f full %.1f'%(lufs(a*g),lufs(full*g)),'peak %.2f'%(np.abs(full).max()*g))
    # a listen: once through as the match, once with the last stretch, then the ending
    pr=np.vstack([a*g,full*g]); n=int(.05*SR); pr[-n:]*=np.linspace(1,0,n)[:,None]; pr=np.vstack([pr,e])
    enc(np.clip(pr,-.99,.99),OUT+name+'-preview',2)
def pc(r,oct=True): return [r,r+7]+([r+12] if oct else [])
def riff(s,bus,ins,bar,hits,v=.75,pan=0,oct=True):
    """hits: (beat, beats, root, 'm' muted chug or 'p' power chord)"""
    for b,d,r,k in hits:
        if k=='m': s.n(bus,ins,[r,r+7],bar,b,min(d,.22),v*.9,pan,rel=.04)
        else: s.n(bus,ins,pc(r,oct),bar,b,d*.95,v,pan,rel=.06)
def levels(**parts):
    """loudness of each part, to balance a mix by"""
    print('  '+'  '.join('%s %.1f'%(k,lufs(x)) for k,x in parts.items()))
def at(x,l):
    """a part set to a loudness, so a mix is balanced by numbers"""
    return (x*10**((l-lufs(x))/20)).astype('f4')
