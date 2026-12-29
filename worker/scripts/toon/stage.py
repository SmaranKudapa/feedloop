"""What a shot's code can use: actors who act, sets, props, camera, drawn words and sounds. Everything a shot makes is seen in that shot only.
A shot's code is the body of shot(s). Times are seconds since the shot began."""
import json, os, sys, ast
HERE = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(HERE, 'kit.py'), encoding='utf-8').read(), 'kit.py', 'exec'))
from bpy_extras.object_utils import world_to_camera_view

SHOT = [None]
# ---- how a body stands and what a face does ----
_st = dict(hip=(0,0,0), thL=(0,-3,0), knL=(0,0,0), ftL=(0,0,0), thR=(0,3,0), knR=(0,0,0), ftR=(0,0,0))
_si = dict(hip=(0,0,0), thL=(-88,-9,0), knL=(88,0,0), ftL=(0,0,0), thR=(-88,9,0), knR=(88,0,0), ftR=(0,0,0))
_ar = dict(shL=(4,-10,0), elL=(-16,0,0), wrL=(0,0,0), shR=(4,10,0), elR=(-16,0,0), wrR=(0,0,0))
_z = dict(torso=(0,0,0), head=(0,0,0))
POSES = {
 'stand': {**_st, **_ar, **_z}, 'sit': {**_si, **_z, 'shL': (-26,-8,0), 'elL': (-46,0,0), 'shR': (-26,8,0), 'elR': (-46,0,0), 'wrL': (0,0,0), 'wrR': (0,0,0)},
 'slump': {**_st, **_ar, 'torso': (16,0,0), 'head': (22,0,0)}, 'arms_up': {**_st, **_z, 'shL': (-160,-22,0), 'elL': (-14,0,0), 'shR': (-160,22,0), 'elR': (-14,0,0), 'wrL': (0,0,0), 'wrR': (0,0,0)},
 'shrug': {**_st, **_z, 'shL': (-14,-34,0), 'elL': (-96,0,-50), 'shR': (-14,34,0), 'elR': (-96,0,50), 'wrL': (0,0,0), 'wrR': (0,0,0), 'head': (0,10,0)},
 'hips': {**_st, **_z, 'shL': (20,-48,0), 'elL': (-70,0,78), 'shR': (20,48,0), 'elR': (-70,0,-78), 'wrL': (0,0,0), 'wrR': (0,0,0)},
 'beg': {**_z, 'hip': (0,0,0), 'thL': (0,-6,0), 'knL': (92,0,0), 'ftL': (40,0,0), 'thR': (0,6,0), 'knR': (92,0,0), 'ftR': (40,0,0), 'shL': (-62,16,0), 'elL': (-78,0,-26), 'shR': (-62,-16,0), 'elR': (-78,0,26), 'wrL': (0,0,0), 'wrR': (0,0,0)},
 'point': {**_st, **_ar, **_z, 'shR': (-86,4,0), 'elR': (-4,0,0)}, 'run': {**_z, 'hip': (0,0,0), 'torso': (18,0,0), 'thL': (-58,0,0), 'knL': (70,0,0), 'ftL': (0,0,0), 'thR': (34,0,0), 'knR': (58,0,0), 'ftR': (20,0,0), 'shL': (46,-6,0), 'elL': (-88,0,0), 'shR': (-52,6,0), 'elR': (-88,0,0), 'wrL': (0,0,0), 'wrR': (0,0,0)},
}
FACES = {  # eyes (width, open), pupils (x, z, size), mouth (wide, open), brows (up, angry -/worried +)
 'neutral': ((1,1),(0,0,.95),(.62,.14),(0,0)), 'happy': ((1,1),(0,0,1),(1.05,.6),(.014,2)), 'smug': ((1,.55),(0,0,.95),(.8,.12),(.012,-4)), 'sad': ((1,.9),(0,-.008,.95),(.6,.12),(.006,20)),
 'panic': ((1.18,1.45),(0,0,.55),(1.0,1.15),(.04,14)), 'scream': ((1.15,1.35),(0,0,.5),(1.25,1.75),(.045,12)), 'angry': ((1.05,.8),(0,0,.85),(.85,.16),(-.016,-18)), 'dead': ((1,.62),(0,0,.7),(.6,.10),(-.004,0)),
 'shock': ((1.12,1.4),(0,0,.6),(.5,.62),(.04,6)), 'tired': ((1,.42),(0,-.004,.95),(.55,.12),(-.004,8)), 'stern': ((1,.72),(0,0,.9),(.62,.10),(-.014,-12)), 'closed': ((1.05,.09),(0,0,.9),(.6,.12),(.0,4)), 'worried': ((1.05,1.1),(0,0,.8),(.7,.2),(.018,18)),
}
def act(C, t, how=None, face=None, loc=None, turn=None, look=None, hair=None, **j):
    """A key pose at time t: how = a POSES name, face = a FACES name, loc = (x, y, z) of the feet, turn = degrees (0 faces us, + to the right), look = (x, z) of the pupils (-1 to 1). Joints given by name win."""
    J = {**(POSES[how] if how else {}), **j}; a = {}
    if face: e, p, m, b = FACES[face]; a = dict(eye=e, pup=p, mouth=m, brow=b)
    if look is not None: p = a.get('pup', (0,0,.9)); a['pup'] = (look[0]*.015, look[1]*.014, p[2])
    for k in ('eye','pup','mouth','brow'):
        if j.get(k) is not None: a[k] = j[k]
        j.pop(k, None); J.pop(k, None)
    j.pop('rot', None); J.pop('rot', None)
    if loc is not None: C['at'] = tuple(loc)
    pose(C, t, loc=loc, rot=(0,0,turn) if turn is not None else None, hair=hair, **a, **J)
def actor(name, smile=(), alive=1.0, **look):
    """A person. look: skin, top, trim, pants, shoes, hairc = colours; hair bowl quiff bun tufts bob none; eyes 1 2 3; stache; tie = colour; nose size; bare=True no clothes drawn (put towel(C) on). smile = [(from, to)] a closed smile instead of a mouth."""
    bare = look.pop('bare', False)
    if bare: look['top'] = look['pants'] = look['shoes'] = look.get('skin', 'peach')
    C = person(name, **look); s = SHOT[0]
    if bare:
        for o in [o for o in C['m'] if o.name.split('.')[0] in ('L_btn','L_collar','L_belt','L_cuff')]: C['m'].remove(o); CUR.remove(o); bpy.data.objects.remove(o)
    s.people.append((C, alive)); C['smile'].hide_render = True
    C['smile_at'] = list(smile); return C
def beard(C, colour='hairb', long=1.0):
    b = Bag()
    for i in range(46): a = rnd.uniform(-1.25, 1.25); d = rnd.random(); b.ball((math.sin(a)*.135*(1-d*.55), -.118*math.cos(a)-.02, .055-d*.30*long), .040*(1-d*.45), n=8, m=6)
    return b.make('beard', m_[colour], C['head'])
def cap(C, colour='sky'):
    b = Bag().ball((0,.02,.235), .185, (1,1,.82), 24, 14)
    for i in range(20): a = i*math.pi/10; b.ball((math.cos(a)*.172, .02+math.sin(a)*.166, .185), .026, n=8, m=6)
    return b.make('cap', m_[colour], C['head'])
def foam(C):
    b = Bag()
    for i in range(16): a = rnd.uniform(0, 6.28); r = rnd.random()*.12; b.ball((r*math.cos(a), .02+r*math.sin(a), .31+rnd.random()*.10), rnd.uniform(.05,.085), n=12, m=8)
    return b.make('foam', m_['white'], C['head'])
def towel(C, colour='white'):
    return Bag().loft([(.27,.158,.124,0,0),(.10,.160,.130,0,0),(-.10,.182,.150,0,0),(-.40,.205,.180,0,0)], 28).make('towel', m_[colour], C['torso'])
def sweat(C, a, b, n=5):
    for i in range(n):
        o = Bag().ball((0,0,0), .018, (.8,.8,1.4), 10, 8).make('sweat', m_['sky'], C['head']); sd = -1 if i%2 else 1; t = a+(b-a)*i/n
        while t < b-.1: move(o, 'location', [(t,(sd*.15,-.06,.24)),(t+.34,(sd*.30,-.12,.30)),(t+.5,(sd*.34,-.14,.12))]); t += (b-a)/2+.2
def on_head(C, side, dx=.17, dy=-.03, dz=.26):
    """For hand(): a point on the side of the head, to pull hair or hold it in panic."""
    return lambda t: C['head'].matrix_world@Vector((dx if side == 'L' else -dx, dy, dz))
def hand(C, side, a, b, to, elbow=None):
    """The palm of that hand ('L' is on our right) is at a point of the world from a to b: a point, or a function of t. Never use it together with shL/elL keys in the same stretch."""
    f = to if callable(to) else (lambda t: to); tidy(C); grip(C, side, a, b, f, elbow)
def move(o, path, keys, ease='s'):
    """keys = [(t, value)]: location, rotation (degrees) or scale (a number or three) of an object or empty."""
    for t, v in keys:
        if path == 'rotation': o.rotation_euler = [D(x) for x in v]; o.keyframe_insert('rotation_euler', frame=T(t))
        else: setattr(o, path, (v,)*3 if path == 'scale' and isinstance(v, (int, float)) else v); o.keyframe_insert(path, frame=T(t))
    n = 'rotation_euler' if path == 'rotation' else path
    for fc in curves(o):
        if fc.data_path == n:
            for k in fc.keyframe_points:
                if ease == 's': k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
                else: k.interpolation = {'line': 'LINEAR', 'hold': 'CONSTANT'}[ease]
def jump(o, times, h=.08):
    """Something hops when a blow lands."""
    p = o.location.copy()
    for t in times: move(o, 'location', [(t, p), (t+.09, p+Vector((0,0,h))), (t+.2, p), (t+.27, p+Vector((0,0,h*.25))), (t+.34, p)])
def letters(text, size, colour, loc, rot=(90,0,0), par=None, font='lucky.ttf'):
    """Real letters standing in the scene (on a sign, a page, a screen)."""
    c = bpy.data.curves.new('txt', 'FONT'); c.body = text; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = size*.03; c.font = bpy.data.fonts.load(os.path.join(HERE, font), check_existing=True)
    o = bpy.data.objects.new('txt', c); c.materials.append(m_[colour]); IDX[0] += 1; o.pass_index = IDX[0]; add(o, par); o.location = loc; o.rotation_euler = [D(x) for x in rot]; return o
def box(c, d, colour, par=None, rot=(0,0,0)): return Bag().box(c, d, Euler([D(x) for x in rot]).to_matrix()).make('box', m_[colour], par, False)
def rod(a, b, r, colour, par=None, r1=None): return Bag().cyl(a, b, r, r1, 18).make('rod', m_[colour], par)
def ball(c, r, colour, par=None, squash=(1,1,1)): return Bag().ball(c, r, squash).make('ball', m_[colour], par)
# ---- places ----
def floor(a='cream', b=None, cell=.6, y0=-7, y1=3, w=9):
    if not b: return box((0,(y0+y1)/2,-.05), (w,y1-y0,.1), a)
    p, q = Bag(), Bag(); n = int(w/cell/2)
    for i in range(-n, n+1):
        for j in range(int(y0/cell), int(y1/cell)+1): (p if (i+j)%2 else q).box((i*cell, j*cell, -.05), (cell,cell,.1))
    p.make('fa', m_[a], None, False); q.make('fb', m_[b], None, False)
def room(wall='teal', stripe='teal2', a='brown', b=None, w=7, back=2.2, high=4.2, dado='cream'):
    floor(a, b, y1=back, w=w); box((0,back+.1,high/2), (w,.2,high), wall); k = Bag()
    if stripe:
        for i in range(int(w/.8)): k.box((-w/2+.4+i*.8, back-.02, high/2), (.30,.04,high))
        k.make('str', m_[stripe], None, False)
    for sx in (-1,1): box((sx*w/2,back/2-2,high/2), (.2,back+6,high), wall)
    if dado: box((0,back-.05,.12), (w,.08,.24), dado)
def lights(kind='warm'):
    """warm (home), day, office (cold), court (dramatic from above), night, show (bright and colourful)."""
    P = {'warm': [((-2.4,-3.6,3.4),420,(1,.70,.42),1.5),((2.8,-1.4,2.4),230,(.08,.55,1),1.1),((0,1.6,3.6),150,(1,.42,.12),1.2)], 'office': [((-2,-3.6,3.6),190,(.88,.94,1),1.6),((2.8,-1.2,2.2),170,(.05,.55,1),1.1),((-2.6,1,2.6),130,(1,.45,.12),1)],
         'court': [((-1.6,-3.2,4.2),470,(1,.78,.50),1.1),((2.8,-1.0,2.4),240,(.06,.45,1),1.1),((0,1.8,3.8),200,(1,.35,.10),1.2)], 'night': [((-2.4,-3,3.2),150,(.35,.5,1),1.4),((2.6,-1,1.8),210,(1,.42,.10),.9)], 'show': [((-2.5,-4,3.8),470,(1,.74,.44),1.6),((2.8,-1.5,2.5),360,(.05,.6,1),1.2),((0,2.4,3.4),280,(1,.25,.05),1.4)]}
    if kind == 'day': sun((.5,.8,-.75), 3.2, (1,.74,.45)); sun((-.8,.25,-.2), 1.2, (.1,.5,1)); sun((.1,1,-.1), .6, (1,.8,.65)); return
    for l, e, c, z in P[kind]: Lt('AREA', l, (0,0,1.1), e, c, z)
def spot(at, frm=(-.5,-3.0,2.6), power=260, colour=(1,.86,.66), wide=26): o = Lt('SPOT', frm, at, power, colour, wide); o.data.spot_blend = .8; return o
# ---- props: an empty you can move, with everything on it ----
def prop(loc=(0,0,0), turn=0): e = empty('prop', loc); e.rotation_euler = (0,0,D(turn)); return e
def couch(loc=(0,0,0), body='teal', cush='orange', turn=0):
    P = sofa('couch', body, 'gold', cush); P['root'].location = loc; P['root'].rotation_euler = (0,0,D(turn))
    for o in list(P['b'].children_recursive):
        if o.name.split('.')[0] in ('L_tee','L_coins','L_remote','L_sew','L_spu','L_slid','L_tee2','L_gum'): bpy.data.objects.remove(o)
    CUR[:] = [o for o in CUR if _ok(o)]; return P
def _ok(o):
    try: return bool(o.name)
    except ReferenceError: return False
def monster_couch(loc=(0,0,0), body='teal', cush='orange', turn=0):
    """A couch with eyes and teeth under its cushions: move(P['jaw'], 'rotation', [(t, (-40,0,0))]) opens it. Use lids(P, t, how open)."""
    P = sofa('wild', body, 'gold', cush); P['root'].location = loc; P['root'].rotation_euler = (0,0,D(turn)); return P
def lamp(loc, colour='orange'): e = prop(loc); rod((0,0,0),(0,0,.04),.16,'black',e); rod((0,0,.04),(0,0,1.35),.022,'black',e); rod((0,0,1.30),(0,0,1.66),.27,'glow',e,.17); return e
def table(loc, w=1.0, d=.6, h=.48, colour='brown'):
    e = prop(loc); box((0,0,h), (w,d,.06), colour, e)
    for x in (-1,1):
        for y in (-1,1): rod((x*(w/2-.07),y*(d/2-.07),h), (x*(w/2-.05),y*(d/2-.05),0), .032, colour, e, .024)
    return e
def chair(loc, turn=0, colour='brown'):
    e = prop(loc, turn); box((0,0,.46), (.52,.50,.07), colour, e); box((0,.24,.86), (.52,.06,.62), colour, e)
    for x in (-1,1):
        for y in (-1,1): rod((x*.21,y*.20,.44), (x*.23,y*.22,0), .028, colour, e)
    return e
def frame(loc, w=.7, h=.9, colour='gold', inside='sky'): e = prop(loc); box((0,0,0), (w,.05,h), colour, e); box((0,-.03,0), (w-.14,.03,h-.14), inside, e); return e
def window(loc, w=1.2, h=1.3, glass='glow'): e = frame(loc, w, h, 'white', glass); box((0,-.05,0), (.05,.03,h-.1), 'white', e); box((0,-.05,0), (w-.1,.03,.05), 'white', e); return e
def plant(loc, s=1.0):
    e = prop(loc); rod((0,0,0), (0,0,.34*s), .15*s, 'orange', e, .20*s); b = Bag()
    for i in range(11): a = i*2.4; l = (.42+.05*(i%4))*s; q = Vector((math.cos(a)*l*.55, math.sin(a)*l*.45, .34*s+l)); b.cyl((0,0,.32*s), q*.62+Vector((0,0,.16*s)), .018*s, .035*s, 7); b.cyl(q*.62+Vector((0,0,.16*s)), q, .035*s, .004, 7)
    b.make('leaf', m_['green'], e); return e
def mug(loc, colour='white', par=None): e = prop(loc); rod((0,0,0), (0,0,.11), .045, colour, e, .05); Bag().ball((.062,0,.055), .026, (1,.4,1), 10, 8).make('ear', m_[colour], e); e.parent = par; return e
def door(loc, colour='red', w=1.0, h=2.15, open=0):
    """returns the part that swings: move(d, 'rotation', [(t, (0,0,80))])"""
    e = prop(loc)
    for x in (-1,1): box((x*(w/2+.06),0,h/2), (.12,.24,h), 'white', e)
    box((0,0,h+.06), (w+.24,.24,.12), 'white', e); d = empty('hinge', (-w/2,0,0), e); box((w/2,0,h/2), (w,.07,h), colour, d)
    for z in (.28,.70): box((w/2,-.045,h*z), (w*.62,.03,h*.30), colour, d)
    ball((w*.88,-.09,h*.47), .045, 'gold', d); d.rotation_euler = (0,0,D(open)); return d
def clock(loc, hour, minute, r=.22, hurry=0):
    e = prop(loc); Bag().cyl((0,0,0),(0,-.05,0),r*1.14,n=40).make('rim', m_['gold'], e); Bag().cyl((0,-.05,0),(0,-.06,0),r,n=40).make('face', m_['cream'], e); b = Bag()
    for i in range(12): a = i*math.pi/6; b.box((math.sin(a)*r*.84,-.066,math.cos(a)*r*.84), (r*.05,.01,r*.16), Matrix.Rotation(a,3,'Y'))
    for a, l, w in ((math.radians(hour*30+minute*.5), .5, .09), (math.radians(minute*6), .78, .06)): b.box((math.sin(a)*r*l/2,-.072,math.cos(a)*r*l/2), (r*w,.012,r*l), Matrix.Rotation(a,3,'Y'))
    b.make('hands', m_['black'], e, False); return e
def phone(loc, words='', par=None, s=1.0, turn=0):
    """A phone with one message on it, s = 1 is a real one."""
    e = prop(loc, turn); e.parent = par; e.scale = (s,s,s); Bag().box((0,0,0), (.085,.010,.17)).make('ph', m_['black'], e, False); box((0,-.0056,0), (.076,.002,.152), 'glowc', e)
    if words: box((.002,-.0075,.012), (.068,.002,.062), 'blue', e); letters(words, .021, 'white', (.002,-.0092,.012), (90,0,0), e)
    return e
def printer(loc, body='beige', dark='grey', turn=0):
    """An office printer with a face. P: root, b (its body, move or squash it), eye [(eye, pupil, lid)], page (slides out of the mouth: location y 0 hidden to -.55 out), lamp. lids(P, t, 0 to 1 open, look x, z)."""
    P = {'root': empty('printer', loc)}; P['root'].rotation_euler = (0,0,D(turn)); b = P['b'] = empty('pb', (0,0,0), P['root']); UID[0] += 4; u = UID[0]
    def soft(c, d, q, col, i): g = Bag(); x, y, z = c; a, e, h = [v/2 for v in d]; [g.cyl((x+sx*(a-q),y+sy*(e-q),z-h),(x+sx*(a-q),y+sy*(e-q),z+h),q,n=14) for sx in (-1,1) for sy in (-1,1)]; g.box(c,(d[0],d[1]-2*q,d[2])); g.box(c,(d[0]-2*q,d[1],d[2])); return g.make('pr', m_[col], b, True, i)
    soft((0,0,.20), (1.10,.80,.40), .07, dark, u); soft((0,.02,.62), (1.16,.84,.48), .09, body, u+1); soft((0,.05,.90), (1.02,.70,.10), .07, dark, u+2)
    box((0,-.405,.49), (.78,.03,.11), 'void', b); box((0,-.52,.425), (.80,.30,.03), dark, b, (-8,0,0)); k = Bag()
    for i in range(3): k.ball((.36+.075*i,-.41,.80), .024, (1,.5,1), 10, 8)
    k.make('btn', m_['gold'], b); P['lamp'] = ball((-.44,-.41,.80), .030, 'glow', b, (1,.5,1)); P['page'] = empty('page', (0,0,0), b); box((0,-.16,.475), (.56,.46,.010), 'white', P['page']); P['eye'] = []
    for sx in (-1,1): e = empty('pe', (sx*.20,-.405,.70), b); Bag().ball((0,0,0), .100, (1,.42,1), 22, 14).make('w', m_['white'], e); p = empty('pp', (0,-.036,0), e); Bag().ball((0,0,0), .045, (.9,.45,1), 14, 10).make('q', m_['void'], p); l = empty('pl', (0,-.012,0), e); Bag().box((0,-.02,.100), (.23,.070,.20)).make('lid', m_[body], l, False); l.rotation_euler = (0,D(sx*4),0); P['eye'].append((e,p,l))
    return P
def lids(P, t, open=1.0, x=0, z=0):
    """Eyes of a printer or a couch at time t: open 0 to 1, looking x, z (-1 to 1)."""
    for e, p, l in P['eye']:
        y = p.location[1]; p.location = (x*.045, y, z*.04); p.keyframe_insert('location', frame=T(t)); l.location[2] = -.10+.19*open; l.keyframe_insert('location', frame=T(t))
def shower(loc, colour='sky'):
    e = prop(loc); box((0,.55,1.7), (1.05,.05,3.4), colour, e); b = Bag()
    for i in range(9): b.box((0,.52,.2+i*.4), (1.05,.02,.02))
    for i in range(5): b.box((-.42+.21*i,.52,1.7), (.02,.02,3.4))
    b.make('tiles', m_['white'], e, False)
    for x in (-1,1): box((x*.54,.1,1.7), (.05,1.0,3.4), 'white', e)
    rod((.30,.50,2.05), (.12,.18,2.22), .022, 'steel', e); Bag().cyl((.12,.18,2.24), (.10,.14,2.14), .10, .13, 18).make('head', m_['steel'], e)
    for i in range(16):
        o = rod((0,0,0), (0,0,.20), .007, 'white', e); x, y = .10+rnd.uniform(-.13,.13), .14+rnd.uniform(-.12,.12); o0 = rnd.random()
        for q in range(0, int(SHOT[0].dur*24)+3, 1): f = (q/24*2.8+o0)%1; o.location = (x+(x-.1)*f*.8, y, 2.1-2.1*f); o.keyframe_insert('location', frame=T(q/24))
        interp(o, 'CONSTANT')
    return e
def bench(loc=(0,0,0), colour='brown', w=2.2, h=1.25): e = prop(loc); box((0,0,h/2), (w,.7,h), colour, e); box((0,-.02,h+.03), (w+.16,.86,.09), 'gold', e); [box((x*w/4,-.37,h/2), (w/5,.04,h*.66), 'maroon', e) for x in (-1.45,0,1.45)]; return e
def gavel(par, loc=(0,-.05,-.05)): e = empty('gavel', loc, par); rod((0,0,0), (0,-.30,0), .015, 'brown', e); rod((-.07,-.31,0), (.07,-.31,0), .045, 'brown', e); return e
def crowd(n, x0, x1, y, seed=1, z=0, sit=False, face='neutral', t0=0):
    """People in a row who watch; returns them so you can make them all gasp."""
    g = random.Random(seed); out = []; sk = ['lemon','sky','mint','peach','tan','pinkc','lime']; tp = ['red','blue','green','orange','teal','yellow','maroon']
    for i in range(n):
        C = actor('cr%d' % i, skin=sk[(i*3+seed)%7], top=tp[(i*2+seed)%7], pants='navy', hair=['bowl','quiff','bun','tufts','bob'][(i+seed)%5], hairc=['hairb','hairo','hairw','brown'][(i*3+seed)%4], stache=(i+seed)%4 == 0); x = x0+(x1-x0)*(i+.5)/n
        act(C, t0, 'sit' if sit else 'stand', face, (x, y+g.uniform(-.06,.06), z-(.42 if sit else 0)), g.uniform(-10,10)); out.append(C)
    return out

class Shot:
    """s.dur, s.at('line id', word number) when it is said, s.end('line id'), and what the page draws over the picture (720 x 1280, x right, y down; or near=(x, y, z) a point of the scene)."""
    def __init__(s, d, T0, dur, lines):
        s.id, s.d, s.T0, s.dur, s.lines, s.fx, s.people, s.cams = d['id'], d, T0, dur, lines, [], [], []
    def at(s, id, word=0): l = s.lines[id]; w = l['words']; return l['t']-s.T0+(w[word][1] if w and word else 0)
    def end(s, id, word=None): l = s.lines[id]; return l['t']-s.T0+(l['words'][word][2] if word is not None and l['words'] else l['dur'])
    def _f(s, k, at, **a): s.fx.append({'k': k, 't': float(at), **a})
    def word(s, text, at, x=360, y=200, w=400, colour='yellow', tilt=-5, dur=.7, near=None, small=False, shake=0, rise=0): s._f('word', at, text=text, x=x, y=y, w=w, colour=colour, tilt=tilt, dur=dur, near=near, small=bool(small), shake=shake, rise=rise)
    def impact(s, at, kind='bw', n=1, near=None): s._f('impact', at, kind=kind, n=n, near=near)
    def burst(s, at, x=360, y=600, r=300, near=None, dur=.14): s._f('burst', at, x=x, y=y, r=r, near=near, dur=dur)
    def sparks(s, at, x=360, y=600, near=None, n=30): s._f('sparks', at, x=x, y=y, near=near, n=n)
    def focus(s, a, b, x=360, y=560, strong=.6, near=None): s._f('focus', a, b=float(b), x=x, y=y, strong=strong, near=near)
    def rush(s, a, b): s._f('rush', a, b=float(b))
    def sfx(s, name, at, gain=1.0, pan=0.0): s._f('sfx', at, name=name, gain=gain, pan=pan)
    def music(s, a, b, level=0.0): s._f('music', a, b=float(b), level=level)
    def camera(s, keys, lens=28, shake=0, hits=()):
        """keys = [(t, where, looks at, tilt degrees, ease)], ease s | in | out | l. lens 20 wide, 28 normal, 50 close. hits = [(t, how hard .1 to .4)]."""
        K = [tuple(k)+((0,) if len(k) < 4 else ()) for k in keys]
        cam('cam_'+s.id, 0, s.dur+.02, K, lens, lambda t: shake+sum(a*math.exp(-(t-h)/.13) for h, a in hits if t >= h)); s.cams.append(1)
    def talk(s, C, id, wide=.95, big=1.5):
        l = s.lines[id]; e = l['env']; t0 = l['t']-s.T0
        for i, r in enumerate(e+[0,0]): C['mouth'].scale = (wide-.18*r, 1, .12+big*.62*r**.8); C['mouth'].keyframe_insert('scale', frame=T(t0)+i)

def _noise(e, amp, sp):
    for fc in curves(e):
        if fc.data_path == 'rotation_euler' and len(fc.keyframe_points):
            m = fc.modifiers.new('NOISE'); m.strength = D(amp); m.scale = sp; m.phase = rnd.random()*100
def build(ep, tl):
    """Builds every shot of the episode. Returns the drawn words and sounds with their frame positions."""
    out = []; ns = {k: v for k, v in globals().items() if not k.startswith('__') and k not in ('bpy','os','sys','json','ast','build','show','OFF','render','setup','scrap','check','HERE','SHOT','S','col')}
    ns['__builtins__'] = {k: getattr(__import__('builtins'), k) for k in 'abs all any bool dict enumerate float int isinstance len list map max min print range reversed round set sorted str sum tuple zip Exception True False None'.split() if hasattr(__import__('builtins'), k)}
    check(ep.get('helpers') or '')
    exec(compile(ep.get('helpers') or '', 'helpers', 'exec'), ns)
    global CUR
    for d, T_ in zip(ep['shots'], tl['shots']):
        if d.get('_skip'): continue
        OFF[0] = T_['t0']; CUR[:] = []; s = SHOT[0] = Shot(d, T_['t0'], T_['t1']-T_['t0'], tl['lines']); code = d['code']; check(code)
        loc = {}; exec(compile('def shot(s):\n'+'\n'.join('    '+l for l in code.split('\n'))+'\n    return None', 'shot '+d['id'], 'exec'), ns, loc); loc['shot'](s)
        if not s.cams: s.camera([(0,(0,-4,1.4),(0,0,1.1),0)])
        for C, alive in s.people:
            tidy(C)
            if C['smile_at']: show([C['smile']], [(T(a), T(b)-1) for a, b in C['smile_at']]); C['smile']['own'] = 1; mo = [o for o in C['mouth'].children]; show(mo, _not(C['smile_at'], s.dur)); [o.__setitem__('own', 1) for o in mo]
            if alive: _noise(C['torso'], 2.6*alive, 11); _noise(C['head'], 4.2*alive, 9)
        show([o for o in CUR if _ok(o) and not o.get('own') and not (o.name.startswith('L_smile'))], [(T(0), T(s.dur)-1)])
        camo = bpy.data.objects['C_cam_'+s.id] if 'C_cam_'+s.id in bpy.data.objects else None
        for e in s.fx:
            if e.get('near') is not None and camo:
                S.frame_set(T(e['t'])); v = world_to_camera_view(S, camo, Vector(e['near'])); e['x'], e['y'] = round(v.x*720), round((1-v.y)*1280)
            e.pop('near', None); e['t'] = round(e['t']+T_['t0'], 4)
            if 'b' in e: e['b'] = round(e['b']+T_['t0'], 4)
            e['shot'] = d['id']; out.append(e)
    OFF[0] = 0; w = bpy.data.worlds.new('W'); S.world = w
    try: w.use_nodes = True
    except Exception: pass
    b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); amb = {'day': ((.45,.60,1),.5), 'dusk': ((1,.55,.30),.45), 'night': ((.05,.08,.25),.6)}
    for d, T_ in zip(ep['shots'], tl['shots']): c, v = amb.get(d.get('air') or '', ((.30,.40,.75),.55)); b.inputs[0].default_value = (*c,1); b.inputs[0].keyframe_insert('default_value', frame=T(T_['t0'])); b.inputs[1].default_value = v; b.inputs[1].keyframe_insert('default_value', frame=T(T_['t0']))
    interp(w.node_tree, 'CONSTANT'); return out
def scrap():
    """A shot that failed leaves nothing behind."""
    for o in CUR:
        if _ok(o): o.hide_render = True; o.animation_data_clear()
def _not(rs, dur):
    out, a = [], 0
    for x, y in sorted(rs):
        if x > a: out.append((T(a), T(x)-1))
        a = y
    if a < dur: out.append((T(a), T(dur)-1))
    return out
BAD = {'eval','exec','open','compile','globals','locals','vars','getattr','setattr','delattr','input','breakpoint','bpy','os','sys','subprocess','socket','build','check'}
def check(code):
    """Shot code only stages: no imports, no files, no reaching into Python."""
    for n in ast.walk(ast.parse(code)):
        if isinstance(n, (ast.Import, ast.ImportFrom, ast.Global, ast.Nonlocal, ast.ClassDef, ast.AsyncFunctionDef)): raise ValueError(f'line {n.lineno}: {type(n).__name__} is not allowed')
        if isinstance(n, ast.Attribute) and (n.attr.startswith('_') or n.attr in ('f_globals','gi_frame','cr_frame','func_globals','bpy_struct','libraries','load','save')): raise ValueError(f'line {n.lineno}: .{n.attr} is not allowed')
        if isinstance(n, ast.Name) and (n.id in BAD or n.id.startswith('__')): raise ValueError(f'line {n.lineno}: {n.id} is not allowed')
def setup(end, pc=100, samples=8):
    S.frame_start = 1; S.frame_end = end; r = S.render; r.engine = 'CYCLES'; r.fps = FPS; r.resolution_x = 720; r.resolution_y = 1280; r.resolution_percentage = pc; c = S.cycles; c.samples = samples; c.use_denoising = True; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 3; c.sample_clamp_direct = 12
    S.view_settings.view_transform = 'Standard'; v = S.view_layers[0]; v.use_pass_z = True; v.use_pass_normal = True; v.use_pass_object_index = True; r.image_settings.media_type = 'MULTI_LAYER_IMAGE'; r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '16'
def render(frames, out):
    import time
    os.makedirs(out, exist_ok=True); marks = sorted(S.timeline_markers, key=lambda m: m.frame)
    for f in frames:
        p = f'{out}/{f:04d}.exr'
        if os.path.exists(p): continue
        S.frame_set(f); S.camera = max([m for m in marks if m.frame <= f] or marks[:1], key=lambda m: m.frame).camera; t = time.time(); S.render.filepath = f'{out}/.{f:04d}.exr'; bpy.ops.render.render(write_still=True, scene=S.name); os.replace(f'{out}/.{f:04d}.exr', p); print('FRAME', f, round(time.time()-t, 1), flush=True)
