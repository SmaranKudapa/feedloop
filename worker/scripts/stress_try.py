import sys,json,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np, soundfile as sf, tts_clone as T; from stress import *; from human import Human
T.SR=48000; V=sys.argv[1]; R=os.path.join(os.path.dirname(__file__),'../assets/voices/cast/'); v=T.Vox(R+'mighty/calm.wav',None); ear,hum=T.Ear(),Human()
L=[("*Who* ate all the *food?* It was *not* Bhima. *Ha!* It *was* Bhima.","laughing, big and warm"),("The *bird!* And some *very* ripe *fruit.*","loud, cheerful, hungry"),("I have *never* lost a fight, and I will not lose *this* one.","proud, booming")]
f={'plain':lambda s,h:(s.replace('*',''),h),'caps':lambda s,h:(re.sub(r'\*([^*]+)\*',lambda m:m[1].upper(),s),h),'nohow':lambda s,h:(s.replace('*',''),None),'capsnohow':lambda s,h:(re.sub(r'\*([^*]+)\*',lambda m:m[1].upper(),s),None),'note':lambda s,h:(s.replace('*',''),h+', stressing '+', '.join(re.sub(r'\W','',x) for x in re.findall(r'\*([^*]+)\*',s)))}[V]
os.makedirs('../said',exist_ok=True); out=[]
for i,(s,h) in enumerate(L):
    t,on=unmark(s); say,how=f(s,h); say=say.replace('Bhima','भीम').replace('BHIMA','भीम')
    for k in range(5):
        a=T.trim(v.say(say,None,how)); same,w=ear(a,t); g=leaning(a,48000,w,on) if len(w)==len(t.split()) else 0; z=weight(a,48000,w) if len(w)==len(t.split()) else []
        out.append(dict(v=V,line=i,take=k,right=round(same,2),lean=round(g,2),human=round(hum(a,48000),2),z=[round(float(q),1) for q in z])); print(json.dumps(out[-1]),flush=True); sf.write(f'../said/{V}-{i}-{k}.flac',a,48000)
json.dump(out,open(f'../said/{V}.json','w'))
