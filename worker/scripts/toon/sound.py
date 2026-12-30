"""Everything heard: the voices, a sound effect library and a music bed per kind of channel, all made here (no samples, nothing to license)."""
import json, wave, sys
import numpy as np
from timeline import audible, room
import tvset as TV
from scipy.signal import butter, sosfilt, resample_poly
import soundfile as sf
sr = 44100
bp = lambda x,a,b: sosfilt(butter(2,[a,b],'band',fs=sr,output='sos'),x)
lp = lambda x,a: sosfilt(butter(2,a,'low',fs=sr,output='sos'),x)
hp = lambda x,a: sosfilt(butter(2,a,'high',fs=sr,output='sos'),x)
nm = lambda x: x/max(1e-9,np.max(np.abs(x))); hz = lambda m: 440*2**((m-69)/12)
q_ = lambda d: np.arange(int(d*sr))/sr
rg = np.random.default_rng(5)
sine = lambda f, q: np.sin(2*np.pi*np.cumsum(np.broadcast_to(f, q.shape))/sr)
def thump(f0,f1,d): q = q_(d*8); return np.sin(2*np.pi*(f1*q+(f0-f1)*d*(1-np.exp(-q/d))))*np.exp(-q/(d*2.5))
def noise(lo,hi,d,a=0.002): q = q_(d*8); return nm(bp(rg.standard_normal(len(q)),lo,hi))*np.exp(-q/d)*np.minimum(1,q/a)
def metal(f,d,parts=(1,2.76,5.4,8.93)): q = q_(d*5); return sum(np.sin(2*np.pi*f*p*q)*np.exp(-q*(1+i*.9)/d)/(1+i*.6) for i,p in enumerate(parts))/1.8
def glide(f0,f1,d,decay=6): q = q_(d); return sine(np.linspace(f0,f1,len(q)),q)*np.exp(-q*decay)*np.minimum(1,q*200)*np.minimum(1,(d-q)*60)
def swell(lo,hi,d,peak=.6): q = q_(d); return nm(bp(rg.standard_normal(len(q)),lo,hi))*np.interp(q,[0,d*peak,d],[0,1,0])**1.5
def mix(*xs):
    n = max(int(o*sr)+len(x) for o,x in xs); y = np.zeros(n)
    for o,x in xs: i = int(o*sr); y[i:i+len(x)] += x
    return y
def voices(n, lo, hi, d, up=0, seed=1):   # a crowd without words
    g = np.random.default_rng(seed); q = q_(d); y = np.zeros(len(q))
    for i in range(n):
        f = g.uniform(lo,hi)*(1+up*q/d)*(1+.02*np.sin(2*np.pi*g.uniform(4,7)*q)); s = sum(sine(f*k,q)/k for k in range(1,9)); w = g.uniform(550,900); y += (bp(s,w,w*1.5)+.6*bp(s,w*2,w*2.8))*np.interp(q,[0,g.uniform(.03,.10),d*.6,d],[0,1,.7,0])
    return nm(y)
SFX = {
 'boom': lambda: mix((0,thump(120,27,.30)*1.4),(0,noise(60,2500,.18))),
 'hit': lambda: mix((0,thump(170,48,.08)*1.1),(0,noise(300,5000,.05)*.8)), 'slap': lambda: mix((0,noise(700,7000,.022)*1.3),(0,thump(260,90,.04)*.9),(.012,noise(1200,8000,.03)*.6)),
 'crunch': lambda: mix(*[(i*.035+rg.uniform(0,.012),noise(500,6000,.02)*rg.uniform(.5,1)) for i in range(9)],(0,thump(140,60,.05)*.6)), 'snap': lambda: mix((0,noise(900,8000,.016)),(0,thump(420,160,.02)*.7)),
 'pop': lambda: glide(420,1300,.09,14)*.7, 'boing': lambda: (lambda q: np.sin(2*np.pi*(190*q)+6*np.sin(2*np.pi*15*q)*np.exp(-q*4))*np.exp(-q*4))(q_(.9))*.7, 'whoosh': lambda: swell(500,4500,.42)*.7, 'whip': lambda: swell(900,7000,.2,.7)*.7,
 'creak': lambda: (lambda q: np.sign(np.sin(2*np.pi*(24+34*q)*q))*np.sin(2*np.pi*(500+170*np.sin(q*8))*q)*np.minimum(1,q*20)*np.minimum(1,(.6-q)*12))(q_(.6))*.22, 'growl': lambda: (lambda q: nm(bp(np.sign(sine(52+9*np.sin(2*np.pi*2.1*q),q))*(1+.6*np.sign(np.sin(2*np.pi*27*q))),70,600))*np.interp(q,[0,.2,1.0,1.3],[0,1,1,0]))(q_(1.3))*.7,
 'ding': lambda: metal(1318,.9,(1,2,3.01))*.7, 'bell': lambda: metal(740,1.2,(1,2.0,2.7,4.1))*.6, 'click': lambda: mix((0,noise(2000,9000,.006)*.6),(0,thump(900,400,.008)*.4)), 'tick': lambda: mix((0,noise(2500,8000,.004)*.5),(0,thump(1900,1500,.008)*.4)),
 'gasp': lambda: mix((0,swell(900,5200,.5,.75)*.7),(.02,voices(6,190,420,.42,.35,3)*.35)), 'laugh': lambda: mix(*[(i*.17,voices(7,170+12*(i%2),380,.15,-.12,9+i)*(1-.09*i)) for i in range(7)])*.6, 'groan': lambda: voices(8,110,260,1.0,-.25,5)*.6, 'aww': lambda: voices(8,220,440,1.1,-.15,7)*.5, 'boo': lambda: voices(9,120,240,1.2,-.05,8)*.55,
 'squeak': lambda: glide(1500,2300,.10,8)*.35, 'sniff': lambda: mix((0,swell(1400,6500,.16,.7)*.6),(.24,swell(1500,7000,.22,.7)*.8)), 'splash': lambda: mix((0,noise(400,7000,.14)),(.05,noise(1500,9000,.2)*.4)), 'shower': lambda: (lambda q: nm(bp(rg.standard_normal(len(q)),1200,9000))*np.interp(q,[0,.05,1.9,2.2],[0,1,1,0]))(q_(2.2))*.22,
 'rattle': lambda: mix(*[(i*.055,noise(900,5000,.012)*.6) for i in range(12)]), 'stamp': lambda: mix((0,thump(150,60,.05)),(0,noise(200,1800,.03)*.7)), 'typing': lambda: mix(*[(i*.09+rg.uniform(0,.03),noise(1800,7000,.007)*.5) for i in range(9)]), 'gavel': lambda: mix((0,noise(500,3500,.02)),(0,thump(330,190,.04)),(.21,noise(500,3500,.02)*.9),(.21,thump(330,190,.04)*.9)),
 'drumroll': lambda: mix(*[(i*.036,noise(250,3200,.022)*(.35+.65*i/30)) for i in range(30)])*.6, 'tada': lambda: mix((0,sum(brass(m,.16) for m in (60,64,67))),(.19,sum(brass(m,.7) for m in (60,64,67,72))))*.35, 'womp': lambda: mix(*[(i*.33,brass(m,.32 if i < 3 else .9)) for i,m in enumerate((58,57,56,55))])*.55, 'sting': lambda: mix((0,brass(43,1.1)),(0,brass(49,1.1)),(0,thump(90,40,.3)))*.5,
 'crickets': lambda: (lambda q: nm(np.sin(2*np.pi*4300*q)*(np.sin(2*np.pi*34*q)>0)*(np.sin(2*np.pi*1.7*q)>.1))*np.minimum(1,q*8)*np.minimum(1,(1.8-q)*6))(q_(1.8))*.16, 'scratch': lambda: mix((0,glide(1000,200,.16,2)*.5),(.12,glide(300,1500,.12,2)*.4),(0,noise(700,6000,.06)*.6)), 'steps': lambda: mix(*[(i*.27,thump(150,60,.05)*.6) for i in range(4)],*[(i*.27,noise(300,2000,.02)*.3) for i in range(4)]), 'run': lambda: mix(*[(i*.13,mix((0,thump(170,70,.035)*.6),(0,noise(400,2600,.014)*.4))) for i in range(9)]),
 'door': lambda: mix((0,thump(120,50,.09)),(0,noise(200,2500,.05)*.8),(.09,metal(520,.06)*.2)), 'crash': lambda: mix((0,noise(200,9000,.25)),*[(rg.uniform(0,.5),metal(rg.uniform(400,2400),.12)*.35) for i in range(12)],(0,thump(120,40,.12))), 'buzz': lambda: (lambda q: nm(lp(np.sign(np.sin(2*np.pi*155*q)),1500))*np.minimum(1,q*60)*np.minimum(1,(.4-q)*40))(q_(.4))*.35, 'vibrate': lambda: (lambda q: nm(lp(np.sign(np.sin(2*np.pi*165*q)),900))*(np.sin(2*np.pi*2.2*q)>0))(q_(.45))*.3, 'heartbeat': lambda: mix((0,thump(90,45,.09)),(.2,thump(80,42,.08)*.8)),
 'printer': lambda: mix(*[(i*.13,mix((0,noise(500,3200,.03)*.5),(0,(lambda q: np.sign(np.sin(2*np.pi*(210+50*(i%2))*q))*.12*np.minimum(1,(.1-q)*50))(q_(.1))))) for i in range(9)]), 'paper': lambda: mix((0,swell(1800,9000,.22,.3)*.5),(.1,swell(2500,9000,.16,.4)*.4)), 'tear': lambda: swell(900,8000,.5,.8)*.7, 'gulp': lambda: mix((0,glide(320,130,.12,6)*.7),(.13,glide(160,300,.08,8)*.5)), 'siren': lambda: (lambda q: sine(700+250*np.sin(2*np.pi*1.2*q),q)*np.minimum(1,(1.7-q)*6))(q_(1.7))*.25, 'spring': lambda: SFX['boing'](), 'fall': lambda: glide(1500,280,.7,1.2)*.35, 'rise': lambda: glide(260,1500,.5,1)*.3, 'wind': lambda: swell(300,1600,1.8,.5)*.4, 'silence': lambda: np.zeros(10),
}
def brass(m,d): q = q_(d); f = hz(m); return sum(np.sin(2*np.pi*k*f*q+.35*np.sin(2*np.pi*5*q))/k for k in range(1,7))*np.minimum(1,q*50)*np.minimum(1,(d-q)*16)*.5
def pluck(m,d=.3): q = q_(d); f = hz(m); return sum(np.sin(2*np.pi*f*k*q)*np.exp(-q*(5+4*k))/k for k in (1,2,3,4))*np.minimum(1,q*400)
def mallet(m,d=.5): q = q_(d); f = hz(m); return (np.sin(2*np.pi*f*q)+.35*np.sin(2*np.pi*f*3.93*q)*np.exp(-q*14))*np.exp(-q*4.5)*np.minimum(1,q*300)
def bass(m,d=.4): q = q_(d); f = hz(m); return (np.sin(2*np.pi*f*q)+.4*np.sin(4*np.pi*f*q))*np.exp(-q*5)*np.minimum(1,q*250)
def pad(m,d): q = q_(d); f = hz(m); return sum(np.sin(2*np.pi*f*k*(1+.0015*j)*q)/k for k in (1,2,3) for j in (-1,1))*np.minimum(1,q*2.5)*np.minimum(1,(d-q)*2.5)*.25
def bed(kind, d, seed=0):
    """A music bed of d seconds."""
    n = int(d*sr)+sr*2; L = np.zeros((n,2)); g = np.random.default_rng(100+seed); up = int(g.integers(-3,4))
    def P(t,x,a,pan=0):
        i = int(t*sr); m = min(len(x),n-i)
        if m > 0: L[i:i+m,0] += x[:m]*a*(1-pan*.4); L[i:i+m,1] += x[:m]*a*(1+pan*.4)
    if kind == 'documentary':
        b = .27; pat = (57,None,64,60,None,64,62,None,57,None,64,67,None,64,60,62)
        for i in range(int(d/b)):
            m = pat[i%16]; m and P(i*b,mallet(m+up),.10,(-1)**i*.6); i%8 in (0,5) and P(i*b,thump(110,60,.06),.16)
        for i in range(int(d/4.3)+1): [P(i*4.3,pad(m+up,4.3),.05) for m in ((45,52,60),(43,50,59))[i%2]]
    elif kind in ('sale','cartoon'):
        b = .25 if kind == 'sale' else .22; pr = [(48,(64,67,72)),(45,(64,69,72)),(53,(65,69,72)),(55,(65,67,71))]; tune = (79,76,79,84,None,81,79,None,77,81,84,86,None,83,79,None)
        for i in range(int(d/b)):
            r, c = pr[(i//8)%4]; i%4 == 0 and P(i*b,bass(r-12+up),.20); i%4 == 2 and (P(i*b,bass(r-5+up),.13), P(i*b,noise(1500,6000,.02),.09)); i%2 and [P(i*b+j*.008,pluck(m+up,.22),.075,-.5) for j,m in enumerate(c)]; m = tune[(i+seed*4)%16]; m and P(i*b,mallet(m+up,.3),.045,.5)
    elif kind == 'court':
        b = .5
        for i in range(int(d/b)): i%4 == 0 and [P(i*b,pad(m+up,2.1),.10) for m in ((38,45,53),(37,44,52),(36,43,51),(41,45,50))[(i//4)%4]]; P(i*b,thump(95,48,.07),.20 if i%2 == 0 else .10); i%2 and P(i*b+.25,pluck((62,61,65,64)[(i//2)%4]+up),.06,.4)
    elif kind == 'news':
        [P(t,sum(brass(m+o+up,.14 if j < 2 else .4) for o in (0,-12,-5)),.07) for j,(t,m) in enumerate(((0,67),(.16,67),(.32,74)))]
        for i in range(int(d/.125)): P(.7+i*.125,pluck((86,79)[i%2]+up,.12),.05); i%8 == 0 and P(.7+i*.125,bass((43,43,46,41)[(i//8)%4]+up),.20)
    elif kind == 'horror':
        for i in range(int(d/3)+1): [P(i*3,pad(m,3.4),.13) for m in (33,34,46+(i%2))]
        for i in range(int(d/1.1)): P(i*1.1,SFX['heartbeat'](),.25); i%3 == 1 and P(i*1.1+.4,mallet(84-(i%2),.9),.05,.7)
    elif kind == 'tape':
        for i in range(int(d/.4)): i%2 == 0 and P(i*.4,bass((45,45,48,43)[(i//4)%4]+up),.17); P(i*.4+.2,mallet((69,72,76,74)[i%4]+up,.7),.05,(-1)**i*.5)
        q = q_(d); L[:len(q)] += (hp(rg.standard_normal(len(q)),3000)*.004)[:,None]
    L = L[:int(d*sr)]; f = min(len(L), int(.12*sr)); L[-f:] *= np.linspace(1,0,f)[:,None]; return L
def build(ep, tl, fx, vdir, out):
    n = int((tl['end']+.02)*sr); E = np.zeros((n,2)); B = np.zeros((n,2)); V = np.zeros(n); gate = np.ones(n); ch = {c['no']: c for c in ep['channels']}
    def P(t,x,a,pan=0): i = max(0,int(t*sr)); m = min(len(x),n-i); m > 0 and (np.add(E[i:i+m,0],x[:m]*a*(1-pan*.6),out=E[i:i+m,0]), np.add(E[i:i+m,1],x[:m]*a*(1+pan*.6),out=E[i:i+m,1]))
    runs = []
    for q in tl['shots']:
        if not runs or q['flip']: runs.append([q['t0'],q['t1'],q['ch']])
        else: runs[-1][1] = q['t1']
    for j,(a,b,c) in enumerate(runs):
        a2 = a+(.10 if j else 0); m = bed(ch[c].get('music') or ch[c].get('look'), b-a2-(.12 if j < len(runs)-1 else 0), j); i = int(a2*sr); k = min(len(m),n-i); B[i:i+k] += m[:k]
    snow = np.zeros(n); far = np.zeros(tl['frames']+2); hiss = lp(hp(rg.standard_normal(n), 500), 9000); hum = np.sin(2*np.pi*120*np.arange(n)/sr)+.4*np.sin(2*np.pi*60*np.arange(n)/sr); st = np.zeros(tl['frames']+2)
    for f in range(1, tl['frames']+1):       # the room: buttons, static, and the television heard from the sofa
        r = room(tl, f)
        if not r: continue
        k, _, noise_, press = r; far[f] = 1-(int(k[1:])/32 if k[0] == 'z' else 0); st[f] = float(noise_); T0 = (f-1)/24
        if press: P(T0, mix((0,noise(1500,8000,.010)*.9),(0,thump(520,210,.014)*.8),(.055,noise(2500,9000,.006)*.35)), 1.1 if press != 'OK' else 1.5); press != 'OK' and P(T0, (lambda q: np.sin(2*np.pi*(1180+90*int(press))*q)*np.minimum(1,q*300)*np.minimum(1,(.09-q)*90))(q_(.09)), .16); press == 'OK' and P(T0+.04, mix((0,thump(150,55,.05)),(0,noise(300,3000,.02)*.5)), 1.0)
        if k == 'r0': P(T0, SFX['whoosh'](), .30)
        if k[0] == 'z' and f > 1 and 0 < far[f] < 1 and (far[f-1] == 0 or (far[f-1] == 1)): P(T0-.04, SFX['whoosh'](), .55)
    tt = np.arange(n)/sr*24+1; ax = np.arange(len(far)); far = np.interp(tt, ax, far); snow = np.interp(tt, ax, st)*(hiss/np.std(hiss)*.10); E += (snow+hum*.006*far)[:,None]; B = B*(1-far)[:,None]+lp(B.T, 1500).T*(far*.55)[:,None]
    t = np.arange(n)/sr
    for e in audible(tl, [x for x in fx if x['k'] != 'sfx' or x['name'] in SFX]): P(e['t'], SFX[e['name']](), .85*min(1.3, float(e.get('gain',1))), float(e.get('pan',0)))
    for e in fx:
        if e['k'] == 'music': gate *= np.interp(t,[e['t']-.03,e['t'],e['b'],e['b']+.08],[1,e['level'],e['level'],1])
    for id,l in tl['lines'].items():
        try: a, r = sf.read(f'{vdir}/{id}.wav')
        except Exception: continue
        a = resample_poly(a,sr,r); a = a/np.sqrt(np.mean(a[np.abs(a) > .02*np.abs(a).max()]**2))*.17; i = int(l['t']*sr); m = min(len(a),n-i); V[i:i+m] += a[:m]
    V = hp(V,75); e = sosfilt(butter(1,6,'low',fs=sr,output='sos'),np.abs(V)); dk = 1/(1+np.clip(e/.045,0,1.6)*1.1)
    L = (np.tanh(E*.8)*.62+B*.85*gate[:,None])*dk[:,None]; X = L+np.tanh(V*1.5)[:,None]*.84; X = np.tanh(X*1.12); X *= .94/max(1e-6,np.abs(X).max())
    w = wave.open(out,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((X*32767).astype('<i2').tobytes()); w.close()
    rms = lambda x: 20*np.log10(np.sqrt(np.mean(x**2))+1e-6)
    return {id: round(rms(np.tanh(V*1.5)[int(l['t']*sr):int((l['t']+l['dur'])*sr)]*.84)-rms(L[int(l['t']*sr):int((l['t']+l['dur'])*sr)]),1) for id,l in tl['lines'].items()}
