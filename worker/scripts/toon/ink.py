"""The comic look: ink lines, dots, lettering, bursts, impact frames. Works on 720 x 1280 pictures."""
import OpenEXR,numpy as np,cv2,sys,os,math
from PIL import Image,ImageDraw,ImageFont
W,H=720,1280
SH=[(1,50),(51,88),(89,138),(139,192),(193,220),(221,262),(263,330)]
def load(p):
    f=OpenEXR.File(p);d={}
    for pt in f.parts:
        for k,v in pt.channels.items():
            if 'Normal.' in k:d.setdefault('_n',{})[k[-1]]=v.pixels
            elif 'Normal' in k:d['Normal']=v.pixels
            elif 'Combined' in k:d['Combined']=v.pixels
            elif 'Depth' in k:d['Depth']=v.pixels
            elif 'Index' in k:d['Index']=v.pixels
    if '_n' in d:n=d.pop('_n');d['Normal']=np.stack([n[c] for c in'XYZ'],-1)
    return d
def pick(d,*names):return d[{'IndexOB':'Index'}.get(names[0],names[0])]
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def tone(x):
    x=np.maximum(x,0)*1.05;return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
def ink(d):
    z=pick(d,'Depth','.Z','Z');z=z[...,0] if z.ndim==3 else z;n=pick(d,'Normal');ix=pick(d,'Index','IndexOB');ix=ix[...,0] if ix.ndim==3 else ix
    z=np.minimum(z.astype(np.float32),300);lz=np.log(np.maximum(z,.05));h,w=z.shape
    def lap(a):return np.abs(cv2.Laplacian(a,cv2.CV_32F,ksize=1))
    e=np.clip(lap(lz)*9-.35,0,1)
    n=n[...,:3].astype(np.float32);gn=sum(np.abs(n-np.roll(n,1,a)).sum(-1) for a in(0,1));e=np.maximum(e,np.clip(gn*.95-.62,0,1)*.9)
    di=((ix!=np.roll(ix,1,0))|(ix!=np.roll(ix,1,1))).astype(np.float32);e=np.maximum(e,di)
    fade=np.clip(1.25-z/38,.0,1);e=e*fade
    e=cv2.resize(e,(W,H),interpolation=cv2.INTER_CUBIC)
    return np.clip(cv2.GaussianBlur(e,(0,0),.8)*1.35,0,1),cv2.resize(z,(W,H))
def halftone(l,ang,p,):
    a=math.radians(ang);u=(xx*math.cos(a)+yy*math.sin(a))/p;v=(-xx*math.sin(a)+yy*math.cos(a))/p
    dist=np.hypot(u-np.floor(u)-.5,v-np.floor(v)-.5);rad=np.sqrt(np.clip(l,0,1)/math.pi)*1.05;return np.clip((rad-dist)*p*.8+.5,0,1)
FONT={n:os.path.join(os.path.dirname(os.path.abspath(__file__)),n+'.ttf') for n in('bangers','lucky')}
def lettering(text,size,fill,edge=(12,8,30),deep=(12,8,30),font='bangers',arc=0,jit=0,seed=1,grow=0,drip=None):
    """comic lettering with per-letter jitter, fat outline and an extruded shadow; returns RGBA float"""
    rg=np.random.default_rng(seed);S=2;fs=int(size*S);pad=fs;glyph=[];x=0
    for i,c in enumerate(text):
        f=ImageFont.truetype(FONT[font],int(fs*(1+grow*i/max(1,len(text)-1))*(1+jit*rg.uniform(-.18,.18))));w=f.getlength(c);glyph.append((c,f,x,rg.uniform(-1,1)*jit*14,rg.uniform(-1,1)*jit*fs*.10));x+=w*1.09
    cw,chh=int(x+2*pad),int(fs*(2.4+grow)+pad);base=Image.new('L',(cw,chh),0)
    for i,(c,f,gx,rot,dy) in enumerate(glyph):
        t=(gx+f.getlength(c)/2)/x*2-1;im=Image.new('L',(int(f.size*2),int(f.size*2)),0);ImageDraw.Draw(im).text((f.size*1,f.size*1),c,font=f,fill=255,anchor='mm');im=im.rotate(rot-t*arc*22,Image.BICUBIC)
        cx=pad+gx+f.getlength(c)/2;cy=chh/2+dy+arc*fs*.38*t*t;base.paste(255,(int(cx-im.width/2),int(cy-im.height/2)),im)
    m=np.asarray(base).astype(np.float32)/255;o=max(3,int(fs*.055));el=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
    ed=cv2.dilate(m,el(o));wh=cv2.dilate(m,el(int(o*1.75)));sh=wh.copy();q=int(fs*.10)
    for s in range(0,q,2):sh=np.maximum(sh,np.roll(np.roll(wh,s,0),int(s*.7),1))
    out=np.zeros((chh,cw,4),np.float32);yyg=np.linspace(0,1,chh)[:,None]
    def lay(mask,col):
        c=np.asarray(col,np.float32)/255;c=c if c.ndim==3 else np.broadcast_to(c,(chh,cw,3));a=mask[...,None];out[...,:3]=out[...,:3]*(1-a)+c*a;out[...,3]=np.maximum(out[...,3],mask)
    lay(sh,deep);lay(wh,(255,255,255));lay(ed,edge)
    a,b=np.asarray(fill[0],np.float32),np.asarray(fill[1],np.float32);t=np.clip((yyg-.30)/.42,0,1)[...,None];g=a*(1-t)+b*t;g=np.broadcast_to(g,(chh,cw,3)).copy()
    Y,Xx=np.mgrid[0:chh,0:cw];pp=fs*.055;dots=(np.hypot((Xx/pp)%1-.5,(Y/pp)%1-.5)<np.clip((t[...,0]-.25)*.55,0,.42));g[dots]=g[dots]*.55+np.asarray(b)*.10+np.array([40,0,10])*.35
    lay(m,g);hi=np.clip(m-np.roll(np.roll(m,int(fs*.03),0),int(fs*.03),1),0,1);lay(hi*.85,(255,255,255))
    return cv2.resize(out,(cw//S,chh//S),interpolation=cv2.INTER_AREA)
_c={}
def put(img,key,args,cx,cy,sc=1,rot=0,sx=1,sy=1,alpha=1,persp=None):
    if key not in _c:_c[key]=lettering(**args)
    l=_c[key];h,w=l.shape[:2]
    a=math.radians(rot);c,s=math.cos(a),math.sin(a);A=np.array([[c*sc*sx,-s*sc*sy,0],[s*sc*sx,c*sc*sy,0],[0,0,1]],np.float32)
    T=np.array([[1,0,-w/2],[0,1,-h/2],[0,0,1]],np.float32);P=np.eye(3,dtype=np.float32)
    if persp:P[2,0],P[2,1]=persp
    M=np.array([[1,0,cx],[0,1,cy],[0,0,1]],np.float32)@P@A@T
    pm=l.copy();pm[...,:3]*=pm[...,3:];wv=cv2.warpPerspective(pm,M,(W,H),flags=cv2.INTER_LINEAR);al=wv[...,3:]*alpha
    return img*(1-al)+wv[...,:3]*alpha
def pop(f,f0,over=.35,d=5):
    """scale: slams in big, overshoots, settles"""
    t=f-f0
    if t<0:return 0
    return [2.1,.86,1.12,.97][t] if t<4 else 1+.008*min(t-4,10)
def burst(cx,cy,r0,r1,n,seed,jit=.35):
    rg=np.random.default_rng(seed);p=[]
    for i in range(n*2):
        a=math.pi*i/n+rg.uniform(-.05,.05);r=(r1*(1+rg.uniform(-jit,jit)) if i%2 else r0);p.append((cx+r*math.cos(a)*1.25,cy+r*math.sin(a)))
    return np.array(p,np.int32)
def poly(img,p,col,a=1):
    m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[p],255,cv2.LINE_AA);m=(m/255.*a)[...,None].astype(np.float32);return img*(1-m)+np.asarray(col,np.float32)/255*m
def starburst(img,cx,cy,r,seed,cols=((12,8,30),(255,214,0),(255,110,10),(255,255,255))):
    for k,c in zip((1.12,1,.74,.46),cols):img=poly(img,burst(cx,cy,r*k*.52,r*k,13,seed),c)
    return img
def radial(img,cx,cy,n,seed,col=(255,255,255),inner=.45,a=.9,wid=.011):
    rg=np.random.default_rng(seed);m=np.zeros((H,W),np.uint8);R=900
    for i in range(n):
        t=rg.uniform(0,2*math.pi);r=rg.uniform(inner,inner+.45)*H;w=rg.uniform(.3,1)*wid
        cv2.fillPoly(m,[np.array([(cx+r*1.35*math.cos(t),cy+r*math.sin(t)),(cx+R*1.4*math.cos(t-w),cy+R*1.4*math.sin(t-w)),(cx+R*1.4*math.cos(t+w),cy+R*1.4*math.sin(t+w))],np.int32)],255,cv2.LINE_AA)
    m=(m/255.*a)[...,None].astype(np.float32);return img*(1-m)+np.asarray(col,np.float32)/255*m
def vlines(img,n,seed,col=(255,255,255),a=.55,x0=0,x1=W):
    rg=np.random.default_rng(seed);m=np.zeros((H,W),np.uint8)
    for i in range(n):
        x=int(rg.uniform(x0,x1));y=int(rg.uniform(-200,H));l=int(rg.uniform(120,460));w=rg.uniform(1,5)
        cv2.fillPoly(m,[np.array([(x-w,y+l*.4),(x,y),(x+w,y+l*.4),(x,y+l)],np.int32)],255,cv2.LINE_AA)
    m=(m/255.*a)[...,None].astype(np.float32);return img*(1-m)+np.asarray(col,np.float32)/255*m
def sparks(img,cx,cy,ang,spread,n,l,seed,cols=((255,250,210),(255,200,40),(255,110,10))):
    rg=np.random.default_rng(seed);lay=np.zeros((H,W,3),np.float32)
    for i in range(n):
        t=math.radians(ang+rg.normal(0,spread));d=rg.uniform(.05,1)**1.2*l;q=rg.uniform(.05,.22)*l;g=(d/l)**2*l*.25;c=np.array(cols[int(rg.integers(0,3))],np.float32)/255
        p0=(int(cx+d*math.cos(t)),int(cy+d*math.sin(t)+g));p1=(int(cx+(d+q)*math.cos(t)),int(cy+(d+q)*math.sin(t)+g*1.35));cv2.line(lay,p0,p1,c.tolist(),int(rg.integers(2,6)),cv2.LINE_AA)
    gl=cv2.GaussianBlur(lay,(0,0),9)*1.3;m=np.clip(lay.max(-1,keepdims=True)*1.2,0,1);return np.clip(img+gl,0,1)*(1-m)+lay*m
def impact(e,img,kind,f,cx,cy):
    """full-screen impact frame: flat colour, black shapes, thick ink"""
    g=img@np.array([.3,.59,.11],np.float32);g=cv2.GaussianBlur(g,(0,0),1.4);t=np.clip((g-np.percentile(g,58))*14+.5,0,1)[...,None]
    pal={'bw':((8,6,14),(255,255,255)),'inv':((255,255,255),(8,6,14)),'red':((20,4,16),(255,38,20)),'yel':((16,8,40),(255,214,0)),'cy':((6,14,50),(20,220,255))}[kind];a,b=[np.asarray(c,np.float32)/255 for c in pal]
    o=a*(1-t)+b*t;o=radial(o,cx,cy,70,f,np.asarray(pal[1] if kind!='inv' else pal[1]),.30,1,.02);ln=cv2.dilate(e,np.ones((3,3)))[...,None];return o*(1-ln)+(a if kind!='inv' else b)*ln
YE=((255,244,90),(255,140,0));RE=((255,150,60),(235,20,20));CY=((190,255,255),(0,150,255));GR=((240,255,120),(40,190,60));WH=((255,255,255),(255,225,120))
def grade(d,f,shot):
    c=pick(d,'Combined')[...,:3].astype(np.float32);c=cv2.resize(c,(W,H),interpolation=cv2.INTER_CUBIC) if c.shape[1]!=W else c
    b=np.maximum(c-.9,0);b=np.minimum(b,4);gl=cv2.GaussianBlur(b,(0,0),7)*.35+cv2.GaussianBlur(b,(0,0),30)*.42;c=c+gl
    x=tone(c*.95);x=np.power(x,1/1.72);x=np.clip(x+(x-.42)*.16*(1-np.abs(2*x-1)),0,1)
    l=(x@np.array([.3,.59,.11],np.float32))[...,None];x=np.clip(l+(x-l)*1.42,0,1)
    l=x.max(-1,keepdims=True);q=l*6;st=(np.floor(q)+np.clip((q-np.floor(q)-.5)*5+.5,0,1))/6;x=x*(1-.55+.55*st/np.maximum(l,1e-3))
    lum=x@np.array([.3,.59,.11],np.float32);lum=cv2.GaussianBlur(lum,(0,0),2)
    ht=halftone(np.clip((.40-lum)*1.5,0,.55),45,7)[...,None];x=x*(1-ht*.38)+np.array([.03,.02,.20],np.float32)*ht*.38
    hl=halftone(np.clip((lum-.66)*1.3,0,.4),20,8)[...,None];x=x*(1-hl*.30)+np.array([1,.97,.80],np.float32)*hl*.30
    return np.clip(x,0,1)
def misreg(x,a,ang=0):
    if a<.3:return x
    dx,dy=a*math.cos(ang),a*math.sin(ang);o=x.copy();o[...,0]=cv2.warpAffine(x[...,0],np.float32([[1,0,dx],[0,1,dy]]),(W,H),borderMode=cv2.BORDER_REPLICATE);o[...,2]=cv2.warpAffine(x[...,2],np.float32([[1,0,-dx],[0,1,-dy]]),(W,H),borderMode=cv2.BORDER_REPLICATE);return o
def smear(x,kx,ky):
    n=int(max(abs(kx),abs(ky)));
    if n<3:return x
    k=np.zeros((n,n),np.float32);cv2.line(k,(int(n/2-kx/2),int(n/2-ky/2)),(int(n/2+kx/2),int(n/2+ky/2)),1,1);return cv2.filter2D(x,-1,k/k.sum())

_b={};_in={}
def capbox(s):
    if s in _b:return _b[s]
    S=2;fs=78*S;f=ImageFont.truetype(FONT['bangers'],fs);w=f.getlength(s)*1.0+len(s)*3
    if w>620*S:fs=int(fs*620*S/w);f=ImageFont.truetype(FONT['bangers'],fs)
    xs=[];x=0
    for c in s:xs.append(x);x+=f.getlength(c)+3
    w=int(x);h=int(fs*1.32);px=int(fs*.36);im=Image.new('RGBA',(w+2*px+24,h+24),(0,0,0,0));d=ImageDraw.Draw(im);d.rectangle([12,12,w+2*px+22,h+22],fill=(12,8,30,255));d.rectangle([0,0,w+2*px+8,h+8],fill=(12,8,30,255));d.rectangle([7,7,w+2*px+1,h+1],fill=(255,226,60,255))
    for c,q in zip(s,xs):d.text((px+4+q,h/2+4),c,font=f,fill=(16,10,36,255),anchor='lm')
    a=np.asarray(im.resize((im.width//S,im.height//S),Image.LANCZOS)).astype(np.float32)/255;_b[s]=a;return a
def word(x,key,text,cx,cy,width,fill,sc=1,rot=0,alpha=1,**k):
    if sc<=0 or alpha<=0:return x
    a=dict(text=text,size=k.pop('size',150),fill=fill);px={q:k.pop(q) for q in('persp','sx','sy') if q in k};a.update(k)
    if key not in _c:_c[key]=lettering(**a)
    inner=_in.get(key) or _in.setdefault(key,float(np.ptp(np.where(_c[key][...,3].max(0)>.5)[0])));return put(x,key,a,cx,cy,sc*width/inner,rot,alpha=alpha,**px)
YV=np.linspace(0,1,H,dtype=np.float32)[:,None,None];XX,YY=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
c3=lambda *q:np.array(q,np.float32)
def rays(f,cx,cy,a,b,n=14,sp=.004):
    th=np.arctan2(YY-cy,XX-cx);m=np.clip(np.sin(th*n+f*sp*n)*14+.5,0,1)[...,None];r=np.clip(np.hypot(XX-cx,YY-cy)/900,0,1)[...,None];g=a*(1-m)+b*m;dots=halftone((r[...,0]-.25)*.7,30,12)[...,None];return g*(1-dots*.18)
def grad(a,b,p=1):g=a*(1-YV**p)+b*YV**p;g=np.broadcast_to(g,(H,W,3)).copy();d=halftone(np.clip(.5-YV[...,0]*np.ones((1,W),np.float32),0,.5),30,11)[...,None];return g*(1-d*.16)
def static(x,f,a=1):
    rg=np.random.default_rng(f);n=cv2.resize(rg.random((128,72)).astype(np.float32),(W,H),interpolation=cv2.INTER_NEAREST);ln=cv2.resize(rg.random((90,1)).astype(np.float32),(W,H),interpolation=cv2.INTER_NEAREST);v=np.clip(n*.75+ln*.4-.1,0,1);m=halftone(v*.8,45,10)[...,None];g=c3(.05,.04,.12)*(1-m)+c3(.92,.95,1)*m
    for i in range(3):y=int(rg.uniform(0,H-120));h=int(rg.uniform(30,110));g[y:y+h]=g[y:y+h]*.35+c3(*[(1,.2,.25),(.1,.85,1),(1,.85,.1)][i])*.65
    return x*(1-a)+g*a
def glitch(x,f,k):
    rg=np.random.default_rng(f*7)
    for i in range(int(6*k)+2):y=int(rg.uniform(0,H-140));h=int(rg.uniform(20,130));x[y:y+h]=np.roll(x[y:y+h],int(rg.uniform(-190,190)*k),1)
    return misreg(x,14*k,f)
