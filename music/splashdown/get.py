"""Fetches the samples bank.py needs into dl/, beside this file. See README.md."""
import json,os,urllib.request,urllib.parse,concurrent.futures as cf
HERE=os.path.dirname(os.path.abspath(__file__)); B=os.environ.get('DL', HERE+'/dl')+'/'
W={'VSCO-2-CE':['Brass/F Horn/sus','Brass/Tenor Trombone/sus','Brass/Trumpet/susvib','Brass/Tuba/stac','Strings/Cello Section/pizzT','Strings/Cello Section/spic','Strings/Violin Section/Pizz','Strings/Violin Section/susVib','Strings/Viola Section/susvib','Strings/Cello Section/susvib','Strings/Solo Violin/Arco Vib','Woodwinds/Flute/susvib','Woodwinds/Clarinet/susLong','Woodwinds/Bassoon/stac','VSCO 1 Percussion/varMetal/Gong','VSCO 1 Percussion/varMetal/Cymbals/susp','VSCO 1 Percussion/drums/other/ethnic/giant'],
'VCSL':['Aerophones/Edge-blown Aerophones/Baroque Soprano Recorder/Sustain','Aerophones/Edge-blown Aerophones/Baroque Alto Recorder/SusVib','Aerophones/Edge-blown Aerophones/Renaissance Organ/Full','Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib','Aerophones/Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib','Chordophones/Composite Chordophones/Folk Harp','Chordophones/Composite Chordophones/Strumstick/Finger','Chordophones/Zithers/Dan Tranh/Vibrato','Chordophones/Zithers/Dan Tranh/Normal','Idiophones/Struck Idiophones/Marimba','Idiophones/Struck Idiophones/Balafon/Soft Mallet','Idiophones/Struck Idiophones/Hand Chimes','Idiophones/Struck Idiophones/Hand Bells','Idiophones/Struck Idiophones/Gong 1','Idiophones/Struck Idiophones/Shaker','Idiophones/Struck Idiophones/Cabasa','Idiophones/Struck Idiophones/Woodblock','Idiophones/Struck Idiophones/Claves','Idiophones/Struck Idiophones/Tambourine 1','Idiophones/Struck Idiophones/Triangles/T','Idiophones/Struck Idiophones/Slit Drum','Idiophones/Struck Idiophones/Suspended Cymbal 1','Idiophones/Struck Idiophones/Mark Trees','Idiophones/Struck Idiophones/Finger Cymbals','Idiophones/Struck Idiophones/Cajon','Idiophones/Struck Idiophones/Flexatone','Idiophones/Struck Idiophones/Guiro','Idiophones/Struck Idiophones/Sleigh','Membranophones/Other Membranophones/Ocean Drum','Membranophones/Struck Membranophones/Frame Drum','Membranophones/Struck Membranophones/Conga','Membranophones/Struck Membranophones/Bongos','Membranophones/Struck Membranophones/Darbuka','Membranophones/Struck Membranophones/Bass Drum 1','Membranophones/Struck Membranophones/Tom 1/Mallet','Membranophones/Struck Membranophones/Tom 2/Mallet','Membranophones/Struck Membranophones/Snare Drum, Rope Tension','Membranophones/Struck Membranophones/Timpani 1/Hit','Idiophones/Plucked Idiophones/Kalimba, Kenya']}
jobs=[]
for r,ps in W.items():
    for t in json.load(open(B+r+'.json'))['tree']:
        p=t['path']
        if p.lower().endswith('.wav') and any(p.startswith(x) for x in ps): jobs.append((r,p,t['size']))
print(len(jobs),sum(j[2] for j in jobs)//1e6,flush=True)
def g(j):
    r,p,s=j;d=B+r+'/'+p
    assert '..' not in p
    if os.path.exists(d) and os.path.getsize(d)==s: return
    os.makedirs(os.path.dirname(d),exist_ok=True)
    for k in range(4):
        try: urllib.request.urlretrieve('https://raw.githubusercontent.com/sgossner/%s/HEAD/%s'%(r,urllib.parse.quote(p)),d);return
        except Exception as e: err=e
    print('FAIL',p,err,flush=True)
with cf.ThreadPoolExecutor(24) as x: list(x.map(g,jobs))
print('done',flush=True)
