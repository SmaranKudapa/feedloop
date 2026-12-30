"""Everyone in eight hard poses on one sheet: look at it after any change to the figures. Jewellery stays on its own bone, nothing lies over the wrong limb, faces are whole.
    python3 poses.py out.jpg [names,with,commas]"""
import sys
from studio import *
who=(sys.argv[2].split(',') if len(sys.argv) > 2 else [k for k in WHO]); poses=[dict(handL=V(.40,1.02,.34),handR=V(-.24,1.00,.30)),dict(handL=V(.16,1.05,.42),handR=V(-.16,1.05,.42)),dict(handL=V(.30,1.45,.25),handR=V(-.30,1.45,.25)),dict(handL=V(.55,1.2,.0),handR=V(-.55,1.2,.0)),dict(handL=V(.25,.80,.10),handR=V(-.25,.80,.10)),dict(handL=V(.10,1.18,.35),handR=V(-.50,.95,-.15)),dict(yaw=.9,handL=V(.35,1.1,.35),handR=V(.25,.95,.3)),dict(yaw=-1.3,handL=V(-.3,1.2,.2),handR=V(-.25,1.4,-.1)),'bow-1.4','bow-.5','bow.6','bow1.3']
w=300;h=300;s=skia.Surface(w*len(poses),h*len(who)); c=s.getCanvas()
for r,k in enumerate(who):
    for i,q in enumerate(poses):
        c.save(); c.translate(i*w,r*h); c.clipRect(skia.Rect.MakeWH(w-2,h-2)); c.drawPaint(paint('#5f9a94')); c.scale(.42,.42); c.translate(357-540,357-960); bow_=isinstance(q,str); y=.1 if bow_ else q.get('yaw',.1); H0=WHO[k]; p=archer(Soft(c),0,0,float(q[3:]),h=.75) if bow_ else stand(0,0,y,**{a:b for a,b in q.items() if a!='yaw'},gripL='relax',gripR='relax',**({} if H0.legs else dict(tail=slither(0,0))))
        H0.draw(Soft(c),Cam((0,1.15,1.9),(0,1.1,0),1.0),{**p,**({} if H0.legs else dict(tail=slither(0,0)))},1.); c.restore()
s.makeImageSnapshot().save(sys.argv[1],skia.kJPEG,90)
