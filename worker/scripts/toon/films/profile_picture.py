EP={'title':'x','channels':[{'no':1,'name':'x','look':'tape','sky':'rays_red'}],'cast':{},'lines':[],'shots':[{'id':'tv','ch':1,'say':[],'min':1.0}]}
# ---- shots
def shot_tv(s):
    lights('show'); e = prop((0,0,0), 8)
    def soft(c, d, q, col):
        b = Bag(); x, y, z = c; a, f, h = [v/2 for v in d]
        for sx in (-1,1):
            for sz in (-1,1): b.cyl((x+sx*(a-q),y-f+.004,z+sz*(h-q)),(x+sx*(a-q),y+f-.004,z+sz*(h-q)),q,n=20)
        b.box(c,(d[0]-2*q,d[1],d[2])); b.box(c,(d[0],d[1]-.004,d[2]-2*q)); return b.make('tv', m_[col], e, False)
    soft((0,0,1.1),(1.7,.7,1.4),.18,'orange'); soft((-.16,-.33,1.12),(1.14,.10,1.04),.16,'black'); soft((-.16,-.375,1.12),(.98,.06,.88),.16,'cyan')
    for z in (1.45,1.12): rod((.62,-.34,z),(.62,-.44,z),.10,'gold',e); box((.62,-.45,z),(.03,.02,.16),'black',e,(0,30 if z>1.3 else -40,0))
    for i in range(4): box((.62,-.36,.86-.07*i),(.24,.03,.03),'dark',e)
    for sx,l in ((-1,.62),(1,.55)): rod((0,0,1.78),(sx*.42,0,1.78+l),.022,'steel',e); ball((sx*.42,0,1.78+l),.06,'red',e)
    for sx in (-1,1): rod((sx*.5,0,.42),(sx*.62,0,.0),.06,'brown',e,.04)
    for sx,r in ((-1,.20),(1,.25)):
        x=-.16+sx*.23; ball((x,-.42,1.20),r,'white',e,(1,.45,1.1)); ball((x+.03,-.42-r*.42,1.17),r*.42,'void',e,(1,.4,1.1)); ball((x-.01,-.44-r*.55,1.25),r*.12,'white',e)
    b=Bag().ball((0,0,0),.30,(1,.25,.62)).make('m',m_['void'],e); b.location=(-.14,-.41,.84); ball((-.14,-.455,.76),.15,'red',e,(1,.3,.5)); box((-.14,-.475,.965),(.34,.03,.07),'white',e)
    s.camera([(0,(.1,-4.1,1.25),(0,0,1.36),-6),(1,(.1,-4.1,1.25),(0,0,1.36),-6)],32)
