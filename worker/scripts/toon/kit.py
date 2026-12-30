"""The cast and prop shop of the comic channels: people, sofas, legs with too many knees, lights and cameras, all built from code (Blender as a Python module).
Times are seconds since the shot began. Units are metres, z is up, people face -y (towards the camera)."""
import bpy,math,random
from mathutils import Vector,Matrix,noise,Euler
D=math.radians;FPS=24
S=bpy.data.scenes.new("IDC");col=S.collection;rnd=random.Random(7)
if bpy.context.window:bpy.context.window.scene=S
IDX=[0]
CUR=[]
def add(o,par=None):
    col.objects.link(o)
    if o.type!='EMPTY' and o.type!='CAMERA':CUR.append(o)
    if par:o.parent=par
    return o
def empty(n,loc=(0,0,0),par=None):
    o=bpy.data.objects.new("L_"+n,None);o.location=loc;return add(o,par)
def obj(n,v,f,m,par=None,smooth=True,idx=None):
    me=bpy.data.meshes.new(n);me.from_pydata([tuple(p) for p in v],[],f)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    me.materials.append(m);o=bpy.data.objects.new("L_"+n,me);IDX[0]+=1;o.pass_index=idx or IDX[0];return add(o,par)
class Bag:
    def __init__(s):s.v=[];s.f=[]
    def box(s,c,d,M=None):
        M=M or Matrix.Identity(3);b=len(s.v)
        for x in(-.5,.5):
            for y in(-.5,.5):
                for z in(-.5,.5):s.v.append(Vector(c)+M@Vector((x*d[0],y*d[1],z*d[2])))
        for q in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)):s.f.append([b+i for i in q])
        return s
    def cyl(s,a,b,r0,r1=None,n=14,cap=True):
        r1=r0 if r1 is None else r1;a=Vector(a);b=Vector(b);q=(b-a).normalized().to_track_quat('Z','Y').to_matrix();k=len(s.v)
        for p,r in((a,r0),(b,r1)):
            for i in range(n):t=2*math.pi*i/n;s.v.append(p+q@Vector((r*math.cos(t),r*math.sin(t),0)))
        for i in range(n):s.f.append([k+i,k+(i+1)%n,k+n+(i+1)%n,k+n+i])
        if cap:s.f.append([k+i for i in range(n)][::-1]);s.f.append([k+n+i for i in range(n)])
        return s
    def ball(s,c,r,sq=(1,1,1),n=20,m=12):
        k=len(s.v);c=Vector(c)
        for j in range(m+1):
            ph=math.pi*j/m
            for i in range(n):t=2*math.pi*i/n;s.v.append(c+Vector((r*sq[0]*math.sin(ph)*math.cos(t),r*sq[1]*math.sin(ph)*math.sin(t),r*sq[2]*math.cos(ph))))
        for j in range(m):
            for i in range(n):s.f.append([k+j*n+i,k+(j+1)*n+i,k+(j+1)*n+(i+1)%n,k+j*n+(i+1)%n])
        return s
    def loft(s,secs,n=22):
        """secs: (z,rx,ry,cx,cy)"""
        k=len(s.v)
        for z,rx,ry,cx,cy in secs:
            for i in range(n):t=2*math.pi*i/n;s.v.append(Vector((cx+rx*math.cos(t),cy+ry*math.sin(t),z)))
        for j in range(len(secs)-1):
            for i in range(n):s.f.append([k+j*n+i,k+j*n+(i+1)%n,k+(j+1)*n+(i+1)%n,k+(j+1)*n+i])
        s.f.append([k+i for i in range(n)][::-1]);s.f.append([k+(len(secs)-1)*n+i for i in range(n)]);return s
    def make(s,n,m,par=None,smooth=True,idx=None):return obj(n,s.v,s.f,m,par,smooth,idx)
def mat(n,c,rough=.6,metal=0,emit=0):
    m=bpy.data.materials.new("L_"+n)
    try:m.use_nodes=True
    except Exception:pass
    b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');b.inputs["Base Color"].default_value=(*c,1);b.inputs["Roughness"].default_value=rough;b.inputs["Metallic"].default_value=metal
    if emit:b.inputs["Emission Color"].default_value=(*c,1);b.inputs["Emission Strength"].default_value=emit
    return m
def curves(i):
    a=i.animation_data.action if i.animation_data else None
    return [fc for l in a.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves] if a else []
def interp(i,mode):
    for fc in curves(i):
        for k in fc.keyframe_points:k.interpolation=mode
def key(o,path,frames,idx=-1,mode=None):
    for f,v in frames:
        if idx>=0:getattr(o,path)[idx]=v
        else:setattr(o,path,v)
        o.keyframe_insert(path,index=idx,frame=f)
    if mode:
        for fc in curves(o):
            if fc.data_path==path and(idx<0 or fc.array_index==idx):
                for k in fc.keyframe_points:k.interpolation=mode
def show(objs,rng):
    """visible only inside the frame ranges"""
    for o in objs:
        o.hide_render=True;o.keyframe_insert("hide_render",frame=0)
        for a,b in rng:
            o.hide_render=False;o.keyframe_insert("hide_render",frame=a);o.hide_render=True;o.keyframe_insert("hide_render",frame=b+1)
        interp_h(o)
def interp_h(o):
    for fc in curves(o):
        if fc.data_path=="hide_render":
            for k in fc.keyframe_points:k.interpolation='CONSTANT'
def light(n,kind,loc,look,e,c,size=1,par=None):
    l=bpy.data.lights.new("L_"+n,kind);l.energy=e;l.color=c
    if kind=='AREA':l.size=size
    elif kind=='SPOT':l.spot_size=size;l.shadow_soft_size=.08;l.spot_blend=.4
    else:l.shadow_soft_size=size
    o=add(bpy.data.objects.new("L_"+n,l),par);o.location=loc;o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
OFF=[0.0]
T=lambda t:int(round(1+(t+OFF[0])*24))       # seconds since the shot began -> frame
R=lambda f:(f-1)/24-OFF[0]                       # frame -> seconds since the shot began
M_=dict(white=((.95,.95,.92),.4),black=((.012,.012,.02),.5),gold=((1,.55,.05),.4),red=((.85,.02,.02),.4),teal=((.0,.33,.42),.6),teal2=((.0,.12,.22),.6),orange=((1,.25,.02),.6),yellow=((1,.70,.03),.55),navy=((.02,.05,.20),.7),blue=((.03,.18,.75),.6),green=((.05,.42,.10),.7),green2=((.02,.20,.09),.7),cream=((.95,.80,.55),.6),brown=((.20,.06,.02),.6),grey=((.35,.40,.48),.6),dark=((.06,.06,.10),.7),brick=((.45,.07,.05),.8),sand=((.95,.50,.14),.9),sand2=((.75,.28,.06),.9),mint=((.20,.80,.55),.6),lime=((.50,.85,.10),.6),sky=((.25,.65,1),.6),cyan=((.0,.42,.85),.5),beige=((.62,.50,.34),.6),lemon=((1,.82,.22),.6),peach=((.95,.55,.36),.6),tan=((.55,.27,.13),.6),pinkc=((1,.35,.30),.6),maroon=((.30,.01,.03),.7),lip=((.8,.01,.03),.4),steel=((.45,.52,.60),.35),hairb=((.03,.02,.05),.5),hairo=((.85,.20,.02),.5),hairw=((.85,.85,.80),.6))
MM={k:mat(k,c,r) for k,(c,r) in M_.items()};MM['void']=mat('void',(.012,0,.004),1);next(n for n in MM['void'].node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value=0
MM['glow']=mat('glow',(1,.65,.15),.4,emit=6);MM['glowc']=mat('glowc',(.1,.8,1),.4,emit=5);MM['sun']=mat('sun',(1,.62,.10),.5,emit=3.2);m_=MM
JN=["hip","torso","head","shL","elL","wrL","shR","elR","wrR","thL","knL","ftL","thR","knR","ftR"]
UID=[400]
def hairdo(style,k):
    """Hair that sits on the skull: a scalp with a hairline, a side parting and locks. short quiff messy bob long bun curly tufts."""
    C=Vector((0,.004,.168));AX=(.150,.147,.175);bump=lambda x,c,w:math.exp(-((x-c)/w)**2);wrap=lambda a:(a+math.pi)%(2*math.pi)-math.pi
    def pt(a,ph,th):return C+Vector((AX[0]*(1+th)*math.sin(ph)*math.sin(a),-AX[1]*(1+th)*math.sin(ph)*math.cos(a),AX[2]*(1+th)*math.cos(ph)))
    def shell(a0,a1,top,low,thick,n=64,m=16,drop=None):
        """a: 0 is the face, round the head; from the angle top(a) to low(a) down from the crown; drop(a): how far it hangs below"""
        b=len(k.v);closed=a1-a0>6.28;N=n if closed else n+1;rows=[]
        for i in range(N):
            a=a0+(a1-a0)*i/n;w=wrap(a);r=[]
            for j in range(m+1):q=j/m;ph=top(w)+(low(w)-top(w))*q;r.append(pt(w,ph,thick(w,ph)*min(1,((1-q)*7+.25))**.5))
            if drop and drop(w)>0:
                e=r[-2]
                r=r[:-1]
                for j in range(1,8):u=j/7;o=1+.10*math.sin(u*2.4)-.10*u**4;r.append(Vector((e.x*o,(e.y-C.y)*o+C.y,e.z-drop(w)*u)))
                l=r[-1];r.append(Vector((l.x*.90,l.y*.90,l.z-.004)))
                for u in (.7,.35,0):r.append(Vector((e.x*.93,e.y*.93,e.z-drop(w)*u)))
            r.append(pt(w,low(w),-.10));rows.append(r)
        L=max(len(r) for r in rows)
        for r in rows:
            while len(r)<L:r.insert(-1,r[-1].copy())
            k.v+=r
        for i in range(n):
            i2=(i+1)%N
            for j in range(L-1):k.f.append([b+i*L+j,b+i*L+j+1,b+i2*L+j+1,b+i2*L+j])
    def lock(path,w,flat=.55,n=9):
        """a tapered lock along points, fat in the first half"""
        P=[Vector(p) for p in path];M=len(P)-1;b=len(k.v);S_=14
        def at(u):i=min(M-1,int(u*M));f=u*M-i;p0,p1,p2,p3=P[max(0,i-1)],P[i],P[i+1],P[min(M,i+2)];return .5*((2*p1)+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f**3)
        for j in range(S_+1):
            u=j/S_;c=at(u);d=(at(min(1,u+.03))-at(max(0,u-.03))).normalized();o=(c-C).normalized();x=d.cross(o).normalized();y=x.cross(d);r=w*(math.sin(math.pi*min(1,u*.75+.22))**.8 if u<.96 else .12)
            for i in range(n):t=2*math.pi*i/n;k.v.append(c+x*(r*math.cos(t))+y*(r*flat*math.sin(t)))
        for j in range(S_):
            for i in range(n):k.f.append([b+j*n+i,b+j*n+(i+1)%n,b+(j+1)*n+(i+1)%n,b+(j+1)*n+i])
        k.f.append([b+i for i in range(n)][::-1]);k.f.append([b+S_*n+i for i in range(n)])
    on=lambda a,ph,th=.10:pt(D(a),D(ph),th)
    zero=lambda a:.001
    # the hairline: high over the forehead, in front of the ears, low in the neck
    line=lambda a:D(50+34*(1-math.cos(min(abs(a),1.45)/1.45*math.pi))/2+(26*(1-math.cos(min(1,(abs(a)-1.45)/.7)*math.pi))/2 if abs(a)>1.45 else 0))
    if style in('short','bowl','quiff','messy'):
        base=lambda a,ph:.085+.035*bump(ph,.3,.6)+.010*math.cos(a*13+ph*3)*(ph>.3)
        up={'quiff':.34,'messy':.06}.get(style,.10);th=lambda a,ph:base(a,ph)+up*bump(a,.10,.75)*bump(ph,.62,.36)
        shell(-math.pi,math.pi,zero,line,th)
        if style=='quiff':
            for i,a in enumerate((-34,-17,0,17,34)):h=.30-.10*abs(a-5)/34;lock([on(a,54,.02),on(a*.95,46,h*.85),on(a*.9+4,34,h*1.12),on(a*.7+8,16,h*.72),on(a+10,-6,.12)],.040,.62)
        elif style=='messy':
            g=random.Random(5)
            for a,ph,t in ((-52,48,20),(-30,40,-26),(-8,36,24),(14,36,28),(36,42,22),(58,50,18),(100,48,30),(-100,48,-30),(150,52,20),(-150,52,-20),(180,46,10),(60,16,40),(-60,16,-40),(180,14,30)):lock([on(a*.6,ph*.45,.06),on(a*.85,ph*.8,.20),on(a+t*.6,ph+10,.22),on(a+t,ph+20+g.uniform(-3,6),.13)],.044,.5)
        else:       # a side parting: the fringe is combed over from one side
            for i in range(6):lock([on(-46+4*i,30-4*i,.10),on(-24+13*i,37-2*i,.20),on(0+13*i,47-i,.17),on(26+11*i,58+3*i,.08)],.036,.5)
            for i in range(2):lock([on(-46,28+10*i,.09),on(-58,42+8*i,.15),on(-72,62+8*i,.09)],.032,.5)
    elif style in('bob','long'):
        cut=.235 if style=='bob' else .40;fr=lambda a:D(50+38*min(1,(abs(a)/1.05)**2));low=lambda a:fr(a) if abs(a)<1.0 else D(88)
        shell(-math.pi,math.pi,zero,low,lambda a,ph:.12+.05*bump(ph,.4,.6)+.012*math.cos(a*17),n=84,drop=lambda a:cut*min(1,max(0,(abs(a)-1.0)/.12))*(1+.03*math.cos(a*17)))
        for i in range(5):lock([on(-34+4*i,22-3*i,.13),on(-10+14*i,38-i,.22),on(16+13*i,52+2*i,.19),on(44+9*i,76+3*i,.13)],.040,.5)
        for i in range(2):lock([on(-34,22+8*i,.13),on(-52,44+6*i,.20),on(-66,78+4*i,.13)],.038,.5)
    elif style=='bun':
        shell(-math.pi,math.pi,zero,line,lambda a,ph:.080+.012*math.cos(a*16))
        c=Vector((0,.085,.355))
        k.ball(c,.078,(1,1,.88),24,14)
        for i in range(3):lock([c+Vector((-.075,-.02+.03*i,-.03)),c+Vector((-.04,-.055+.05*i,.045)),c+Vector((.03,-.05+.05*i,.062)),c+Vector((.078,-.01+.03*i,-.01))],.022,.7)
        k.cyl(c+Vector((0,-.02,-.075)),c+Vector((0,-.01,-.045)),.055,.060,16)
    elif style=='curly':
        shell(-math.pi,math.pi,zero,line,lambda a,ph:.10);g=random.Random(4);n=95
        for i in range(n):
            ph=math.acos(1-1.45*(i+.5)/n);a=wrap(i*2.39996)
            if ph<line(a)-.02:k.ball(pt(a,ph,.22+g.uniform(-.03,.05)),g.uniform(.038,.050),n=10,m=8)
    elif style=='tufts':
        shell(D(68),D(292),lambda a:D(66+8*math.cos(a)),lambda a:D(112),lambda a,ph:.11+.02*math.cos(a*14),n=48,m=8)
def person(name,skin='peach',top='blue',trim='gold',pants='navy',hair='short',hairc='hairb',eyes=2,stache=False,legs=True,tie=None,nose=.024,shoes='black'):
    UID[0]+=5;u=UID[0];r=empty(name);P={"root":r,"m":[],"smile":None};P["hip"]=empty("hip",(0,0,.90),r);t=P["torso"]=empty("torso",(0,0,0),P["hip"]);m=P["m"];SK=m_[skin];TP=m_[top];HC=m_[hairc]
    m.append(Bag().loft([(-.08,.150,.118,0,0),(-.02,.150,.115,0,0),(.10,.142,.115,0,-.004),(.24,.150,.115,0,-.006),(.35,.150,.108,0,-.004),(.42,.125,.092,0,0),(.455,.07,.065,0,0),(.48,.052,.052,0,0)],28).make("top",TP,t,True,u));m.append(Bag().loft([(-.10,.145,.114,0,0),(-.05,.154,.121,0,0)],28).make("belt",m_['black'],t));m.append(Bag().loft([(.42,.078,.076,0,-.008),(.475,.063,.062,0,-.002)],20).make("collar",m_['white'],t))
    if tie:m.append(Bag().loft([(.10,.012,.012,0,-.128),(.15,.040,.014,0,-.130),(.40,.018,.014,0,-.100),(.43,.026,.018,0,-.085)],12).make("tie",m_[tie],t))
    else:
        k=Bag()
        for z in(.06,.15,.24,.33):k.ball((0,-.116-.004*(z>.1),z),.014,n=10,m=8)
        m.append(k.make("btn",m_[trim],t))
    h=P["head"]=empty("head",(0,0,.485),t);m.append(Bag().ball((0,0,.165),.152,(.98,.95,1.14),30,20).ball((0,-.150,.142),nose,(1,1.1,.95)).ball((-.150,0,.15),.030,(.5,1,1.25)).ball((.150,0,.15),.030,(.5,1,1.25)).cyl((0,.01,-.05),(0,.005,.06),.042).make("face",SK,h,True,u+1));k=Bag()
    P["hair"]=None;P["bald"]=hair in(None,"tufts")
    if hair:hairdo(hair,k)
    if k.v:m.append(k.make("hair",HC,h,True,u+2))
    if stache:
        k=Bag()
        for s in(-1,1):
            for i in range(6):k.ball((s*(.012+.017*i),-.152+.004*i*i*.6,.108-.0035*i*i*.5+.004*i),.021-.0022*i,(1.1,.8,.9),10,8)
        m.append(k.make("stache",HC,h))
    P["eyes"]=[];P["pup"]=[];P["brow"]=[];P["lid"]=[]
    ex={1:[(0,.056)],2:[(-.056,.041),(.056,.041)],3:[(-.080,.035),(0,.038),(.080,.035)]}[eyes]
    for x,rr in ex:
        z=.185+(.030 if eyes==3 and x==0 else 0);y=-.130+abs(x)*.12*(eyes==3)
        e=empty("eye",(x,y,z),h);P["eyes"].append(e);m.append(Bag().ball((0,0,0),rr,(.95,.5,1.2),18,12).make("eye",m_['white'],e));p=empty("pup",(0,-rr*.42,0),e);P["pup"].append(p);m.append(Bag().ball((0,0,0),rr*.42,(1,.6,1.2),14,10).make("pupil",m_['void'],p));m.append(Bag().ball((-rr*.14,-rr*.24,rr*.2),rr*.13,n=8,m=6).make("glint",m_['white'],p));b_=empty("brow",(x,y-.016,z+rr*1.2+.022),h);b_["x"]=x;b_["z"]=z+rr*1.2+.022;P["brow"].append(b_);m.append(Bag().cyl((-rr*.8,0,0),(rr*.8,0,0),.010,n=8).make("brow",HC,b_))
    mo=P["mouth"]=empty("mouth",(0,-.140,.075),h);m.append(Bag().ball((0,.004,0),.044,(1,.26,1)).make("lips",m_['lip'] if hair in('bob','bun','long') else SK,mo));m.append(Bag().ball((0,-.004,0),.038,(1,.27,1.02)).make("mouthi",m_['void'],mo));m.append(Bag().box((0,-.0105,.024),(.040,.008,.012)).make("teeth",m_['white'],mo,False));k=Bag();pp=None
    for i in range(15):
        a=-1+2*i/14;q=Vector((a*.062,-.146+a*a*.026,.066+.034*a*a))
        if pp:k.cyl(pp,q,.0085-.002*abs(a),n=8)
        k.ball(q,.0085-.002*abs(a),n=8,m=6);pp=q
    P["smile"]=k.make("smile",m_['void'],h);P["smile"]['own']=1
    for n,s in(("L",1),("R",-1)):
        a=P["sh"+n]=empty("sh",(s*.145,0,.385),t);m.append(Bag().loft([(.045,.030,.030,0,0),(.025,.055,.052,0,0),(-.02,.060,.056,0,0),(-.13,.050,.048,0,0),(-.25,.044,.044,0,0),(-.275,.030,.030,0,0)],18).make("ua",TP,a,True,u));e=P["el"+n]=empty("el",(0,0,-.25),a);m.append(Bag().loft([(.03,.028,.028,0,0),(.0,.045,.045,0,0),(-.10,.042,.041,0,0),(-.19,.040,.038,0,0)],18).make("fa",TP,e,True,u));m.append(Bag().loft([(-.18,.044,.042,0,0),(-.21,.045,.043,0,0)],18).make("cuff",m_['white'],e))
        w=P["wr"+n]=empty("wr",(0,0,-.225),e);k=Bag().ball((0,0,-.034),.040,(1,.72,1.05))
        for i in range(4):x=-.030+.020*i;k.cyl((x,-.020,-.055),(x,-.046,-.062),.0115,.0115,8);k.ball((x,-.046,-.062),.0118,n=8,m=6);k.cyl((x,-.046,-.062),(x,-.050,-.034),.0112,.010,8);k.ball((x,-.050,-.034),.0105,n=8,m=6)
        k.cyl((-s*.030,-.01,-.020),(-s*.012,-.058,-.046),.0125,.011,8);m.append(k.make("hand",SK,w,True,u+3))
        if legs:
            g=P["th"+n]=empty("th",(s*.072,0,-.03),P["hip"]);m.append(Bag().loft([(.03,.05,.06,0,0),(.0,.078,.080,0,0),(-.2,.070,.070,0,0),(-.40,.058,.058,0,0),(-.44,.035,.035,0,0)],16).make("thigh",m_[pants],g,True,u+4));q=P["kn"+n]=empty("kn",(0,0,-.41),g);m.append(Bag().loft([(.03,.035,.035,0,0),(0,.057,.057,0,0),(-.13,.056,.057,0,.004),(-.36,.055,.058,0,0)],16).make("shin",m_[pants],q,True,u+4));f=P["ft"+n]=empty("ft",(0,0,-.40),q);m.append(Bag().ball((0,-.055,-.022),.058,(.75,1.75,.66)).make("shoe",m_[shoes],f))
    return P
def pose(C,t,loc=None,rot=None,eye=None,pup=None,mouth=None,brow=None,hair=None,**j):
    f=T(t)
    if loc is not None:C["root"].location=loc;C["root"].keyframe_insert("location",frame=f)
    if rot is not None:C["root"].rotation_euler=[D(a) for a in rot];C["root"].keyframe_insert("rotation_euler",frame=f)
    for n,a in j.items():
        if n in C:C[n].rotation_euler=[D(x) for x in a];C[n].keyframe_insert("rotation_euler",frame=f)
    if eye is not None:
        for i,e in enumerate(C["eyes"]):e.scale=(eye[0],1,eye[1+min(i,len(eye)-2)]);e.keyframe_insert("scale",frame=f)
    if pup is not None:
        for e in C["pup"]:e.location[0]=pup[0];e.location[2]=pup[1];e.scale=(pup[2],)*3;e.keyframe_insert("location",frame=f);e.keyframe_insert("scale",frame=f)
    if mouth is not None:C["mouth"].scale=(mouth[0],1,mouth[1]);C["mouth"].keyframe_insert("scale",frame=f)
    if brow is not None:
        for b in C["brow"]:s=(b["x"]>.01)-(b["x"]<-.01);z=b["z"]+brow[0]*(.55 if C['bald'] else 1);b.location[2]=z;b.location[1]=(-.144*math.sqrt(max(0,1-((z-.165)/.173)**2-(b['x']/.149)**2))-.008) if C['bald'] else b.location[1];b.rotation_euler=(0,D(s*brow[1]),0);b.keyframe_insert("location",frame=f);b.keyframe_insert("rotation_euler",frame=f)
    if hair is not None and C["hair"]:C["hair"].value=hair;C["hair"].keyframe_insert("value",frame=f)
def tidy(C):
    for e in [C["root"]]+[C[j] for j in JN if j in C]+C["eyes"]+C["pup"]+C["brow"]+[C["mouth"]]:
        for fc in curves(e):
            for k in fc.keyframe_points:k.interpolation='BEZIER';k.handle_left_type=k.handle_right_type='AUTO_CLAMPED'
import numpy as np
def ik(C,s,target,pole=None):
    t=C["torso"].matrix_world;sh=t@C["sh"+s].location;d=t.to_3x3().inverted()@(Vector(target)-sh);L1,L2=.25,.265;Dn=min(d.length,L1+L2-.004);u=d.normalized();sg=1 if s=="L" else -1
    p=Vector(pole or(sg*.8,.25,-.8));p=(p-u*p.dot(u)).normalized();a=(L1*L1-L2*L2+Dn*Dn)/(2*Dn);h=math.sqrt(max(0,L1*L1-a*a));el=u*a+p*h;e1=el.normalized();e2=(u*Dn-el).normalized();n=e1.cross(e2);n=n.normalized() if n.length>1e-4 else Vector((1,0,0));z=-e1;y=z.cross(n);M=Matrix((n,y,z)).transposed();v=M.transposed()@e2;return M.to_euler(),(math.atan2(v.y,-v.z),0,0)
def grip(C,s,a,b,fn,pole=None,wr=(0,0,0)):
    pe=None
    for f in range(T(a),T(b)):
        S.frame_set(f);g=fn(R(f))
        e,q=ik(C,s,g,pole)
        if pe:e.make_compatible(pe)
        pe=e.copy();A,B=C["sh"+s],C["el"+s];A.rotation_euler=e;A.keyframe_insert("rotation_euler",frame=f);B.rotation_euler=q;B.keyframe_insert("rotation_euler",frame=f);C["wr"+s].rotation_euler=[D(x) for x in wr];C["wr"+s].keyframe_insert("rotation_euler",frame=f)
class Knees:
    """a leg made of any number of knees; jf(t,side)->list of joint positions"""
    def __init__(k,nm,pants='teal',pad='yellow',shoe='red',nmax=8,sides=(1,-1),r=.072):
        k.nmax=nmax;k.sides=sides;k.seg={};k.bal={};k.sho={};UID[0]+=3;u=UID[0]
        for s in sides:
            k.seg[s]=[Bag().cyl((0,0,0),(0,0,1),r,r*.92,14).make(nm+"seg",m_[pants],None,True,u) for i in range(nmax)];k.bal[s]=[Bag().ball((0,0,0),r*1.36,(1,1,1),16,12).make(nm+"kn",m_[pad]) for i in range(nmax-1)];k.sho[s]=Bag().ball((0,-.065,-.005),.070,(.78,1.8,.72)).make(nm+"sh",m_[shoe])
            for o in k.seg[s]+k.bal[s]+[k.sho[s]]:o.rotation_mode='QUATERNION'
    def bake(k,a,b,jf,shoe=None):
        for f in range(T(a),T(b)):
            t=R(f)
            for s in k.sides:
                J=[Vector(p) for p in jf(t,s)];n=len(J)-1
                for i,o in enumerate(k.seg[s]):
                    if i<n:d=J[i+1]-J[i];o.location=J[i];o.rotation_quaternion=d.to_track_quat('Z','Y') if d.length>1e-5 else (1,0,0,0);o.scale=(1,1,max(d.length,1e-3))
                    else:o.scale=(1e-4,)*3;o.location=J[-1]
                    for p in("location","rotation_quaternion","scale"):o.keyframe_insert(p,frame=f)
                for i,o in enumerate(k.bal[s]):
                    ok=i+1<n;o.location=J[i+1] if ok else J[-1];o.scale=(1,)*3 if ok else(1e-4,)*3;o.keyframe_insert("location",frame=f);o.keyframe_insert("scale",frame=f)
                o=k.sho[s];o.location=J[-1];q=shoe(t,s) if shoe else Euler((0,0,0)).to_quaternion();o.rotation_quaternion=q;o.keyframe_insert("location",frame=f);o.keyframe_insert("rotation_quaternion",frame=f)
def zig(H,F,n,L,bend,floor=None):
    H=Vector(H);F=Vector(F);d=(H-F).length;w=math.sqrt(max(0,L*L-(d/n)**2));b=Vector(bend).normalized();J=[]
    for i in range(n+1):
        p=H.lerp(F,i/n)
        if 0<i<n:p=p+b*(w*(.55 if i%2 else -.45))
        if floor is not None:p.z=max(p.z,floor)
        J.append(p)
    return J
def sofa(n,body='teal',trim='gold',cush='orange'):
    P={"root":empty(n)};r=P["b"]=empty("sb",(0,0,0),P["root"]);UID[0]+=4;u=UID[0]
    def rb(b,c,d,q=.07):   # soft box
        x,y,z=c;a,e,h=[v/2 for v in d]
        for sx in(-1,1):
            for sy in(-1,1):b.cyl((x+sx*(a-q),y+sy*(e-q),z-h+q),(x+sx*(a-q),y+sy*(e-q),z+h-q),q,n=12);b.ball((x+sx*(a-q),y+sy*(e-q),z+h-q),q,n=12,m=8);b.ball((x+sx*(a-q),y+sy*(e-q),z-h+q),q,n=12,m=8)
        for sz in(-1,1):
            for s in(-1,1):b.cyl((x-a+q,y+s*(e-q),z+sz*(h-q)),(x+a-q,y+s*(e-q),z+sz*(h-q)),q,n=12);b.cyl((x+s*(a-q),y-e+q,z+sz*(h-q)),(x+s*(a-q),y+e-q,z+sz*(h-q)),q,n=12)
        b.box(c,(d[0],d[1]-2*q,d[2]-2*q));b.box(c,(d[0]-2*q,d[1],d[2]-2*q));b.box(c,(d[0]-2*q,d[1]-2*q,d[2]));return b
    b=Bag();rb(b,(0,.06,.36),(1.75,.86,.26));rb(b,(0,.42,.80),(1.70,.24,.78),.10)
    for s in(-1,1):rb(b,(s*.92,.03,.52),(.24,.92,.62),.10)
    b.make("sofa",m_[body],r,True,u);Bag().box((0,-.02,.487),(1.52,.66,.012)).make("gum",m_['maroon'],r,False);k=Bag();g=random.Random(3)
    for i in range(15):k.cyl((-.70+.10*i,-.31,.485),(-.70+.10*i,-.33,.58+.03*(i%2)),.046,.006,8)
    k.make("tee",m_['white'],r);k=Bag()
    for i in range(9):k.cyl((g.uniform(-.6,.6),g.uniform(-.2,.2),.495),(g.uniform(-.6,.6),g.uniform(-.2,.2),.50),.035,n=12)
    k=Bag()
    for i in range(9):x,y=g.uniform(-.6,.6),g.uniform(-.2,.2);k.cyl((x,y,.492),(x+.01,y,.508),.036,n=14)
    k.make("coins",m_['gold'],r);Bag().box((.25,.02,.51),(.10,.24,.035),Euler((0,0,.5)).to_matrix()).make("remote",m_['black'],r,False)
    j=P["jaw"]=empty("jaw",(0,.28,.50),r);b=Bag();rb(b,(-.395,-.28,.085),(.775,.68,.17),.065);rb(b,(.395,-.28,.085),(.775,.68,.17),.065);b.make("cush",m_[cush],j,True,u+1);k=Bag()
    for i in range(14):k.cyl((-.65+.10*i,-.585,.01),(-.65+.10*i,-.60,-.075-.025*(i%2)),.042,.006,8)
    k.make("tee2",m_['white'],j);k=Bag()
    for s in(-1,1):
        for z in(.72,.98):k.ball((s*.40,.295,z),.030,n=12,m=8)
    k.make("btn",m_[trim],r);P["eye"]=[]
    for s in(-1,1):e=empty("se",(s*.40,.285,.90),r);Bag().ball((0,0,0),.115,(1,.45,1),20,14).make("sew",m_['white'],e);p=empty("sp",(0,-.048,0),e);Bag().ball((0,0,0),.050,(.55,.45,1.35),14,10).make("spu",m_['void'],p);l=empty("sl",(0,-.02,.10),e);Bag().box((0,-.03,0),(.27,.06,.055)).make("slid",m_[body],l,False);l.rotation_euler=(0,D(s*20),0);P["eye"].append((e,p,l))
    P["leg"]=[]
    for sx in(-1,1):
        for sy in(-1,1):e=empty("sleg",(sx*.74,.06+sy*.32,.26),r);Bag().cyl((0,0,0),(0,0,-.25),.050,.030,12).ball((0,0,-.245),.035,n=10,m=8).make("sleg",m_['brown'],e);P["leg"].append(e)
    return P
def Lt(kind,loc,look,e,c,size=1,par=None):return light("l%d"%rnd.randrange(10**6),kind,loc,look,e,c,D(size) if kind=='SPOT' else size,par)
def sun(d,e,c,ang=.05):o=Lt('SUN',(0,0,0),d,e,c);o.data.angle=ang;return o
def puff(c,r,seed,n=9,m='white'):
    g=random.Random(seed);b=Bag()
    for i in range(n):b.ball(Vector(c)+Vector((g.uniform(-1.4,1.4)*r,g.uniform(-.6,.6)*r,g.uniform(-.35,.35)*r)),r*g.uniform(.45,.85),(1.25,1,.72),16,10)
    return b.make("puff",m_[m])
def cam(n,a,b,keys,lens,shake=lambda t:0,twos=False):
    rng=(T(a),T(b)-1);c=bpy.data.cameras.new("C_"+n);o=add(bpy.data.objects.new("C_"+n,c));c.sensor_width=36;c.sensor_fit='VERTICAL';c.sensor_height=36;c.clip_start=.02;c.clip_end=1500;o.rotation_mode='QUATERNION';last=None;K_=[(T(k[0]),)+tuple(k[1:]) for k in keys]
    for f in range(rng[0],rng[1]+1):
        fq=min(max(f,K_[0][0]),K_[-1][0])
        for p0,p1 in zip(K_,K_[1:]):
            if p0[0]<=fq<=p1[0]:
                s=(fq-p0[0])/max(1,p1[0]-p0[0]);e=p1[4] if len(p1)>4 else 's';s={'s':s*s*(3-2*s),'in':s*s,'in3':s**3,'out':1-(1-s)**2,'l':s}[e];p=Vector(p0[1]).lerp(Vector(p1[1]),s);t=Vector(p0[2]).lerp(Vector(p1[2]),s);r=p0[3]+(p1[3]-p0[3])*s;break
        k=shake(R(f));p=p+Vector([noise.noise(Vector((f*.61,i*7.7,2))) for i in range(3)])*k;q=(t-p).to_track_quat('-Z','Y')@Euler((0,0,D(r)+noise.noise(Vector((f*.55,1,4)))*k*.5)).to_quaternion()
        if last and q.dot(last)<0:q=-q
        last=q.copy();o.location=p;o.rotation_quaternion=q;o.keyframe_insert("location",frame=f);o.keyframe_insert("rotation_quaternion",frame=f)
    c.lens=lens;m=S.timeline_markers.new(n,frame=rng[0]);m.camera=o
hit=lambda t0,a,d:(lambda t:a*math.exp(-(t-t0)/d) if t>=t0 else 0)
