"""The television everything is watched on: a real-looking old TV in a dark living room, a hand with a remote that types the channel number and presses OK.
Not drawn as a comic: only what is ON the screen is. Rendered once per episode; the picture on the screen is put in later (screen.py).

  plan(tl, ep) says which picture of the room belongs to which frame of the film; render(keys, out) draws them (two each: the lamps, and the light of the screen)."""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 24
# ---- when things happen, in frames ----
HOLD, ZOOM = 5, 16                                  # the opening: the TV, then into it (under a second)
OUT, RISE, PRESS, GAP, DROP, IN = 9, 5, 5, 2, 5, 13   # a switch: out of the picture, remote up, one press each, remote away, into the next channel
def presses(no): return list(str(no))+['OK']
def off(no): return OUT+RISE+len(presses(no))*(PRESS+GAP)       # frames from the start of a switch to the static
def switch(no): return off(no)+DROP+1                            # the old channel's part of a switch; the new channel then has IN frames of zoom
def smooth(x): x = min(1, max(0, x)); return x*x*(3-2*x)
def zoom_key(u): return f'z{round(u*32):02d}'                    # 0 the whole TV, 32 inside the picture
def state(k, no):
    """Frame k of a switch to channel no -> (room picture, digits on the screen, static or not, what was just pressed)."""
    P = presses(no); n = off(no)
    if k < OUT: return zoom_key(1-smooth((k+1)/OUT)), '', False, None
    k2 = k-OUT
    if k2 < RISE: return f'r{k2}-{P[0]}', '', False, None
    k3 = k2-RISE; i, j = divmod(k3, PRESS+GAP)
    if i < len(P):
        typed = ''.join(P[:i+(1 if j >= 1 else 0)]).replace('OK', ''); nxt = P[min(i+1, len(P)-1)]
        return f'p{j}-{P[i]}-{nxt}', typed, P[i] == 'OK' and j >= 2, P[i] if j == 1 else None
    return f'd{min(DROP, k-n)}', str(no), True, None
# ---- drawing (inside Blender) ----
def scene(label=''):
    import bpy
    from mathutils import Vector
    D = math.radians; S = bpy.data.scenes.new('TV'); col = S.collection; T = {}
    if bpy.context.window: bpy.context.window.scene = S
    def link(o, par=None): col.objects.link(o); o.parent = par; return o
    def mat(n, c, rough=.5, metal=0, emit=0, coat=0, sss=0, wood=False, bump=0):
        m = bpy.data.materials.new(n)
        try: m.use_nodes = True
        except Exception: pass
        N, L = m.node_tree.nodes, m.node_tree.links; b = next(x for x in N if x.type == 'BSDF_PRINCIPLED'); I = b.inputs
        I['Base Color'].default_value = (*c,1); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal
        if coat: I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .08
        if sss: I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (.012,.02,.006); I['Subsurface Scale'].default_value = 1
        if emit: I['Emission Color'].default_value = (*c,1); I['Emission Strength'].default_value = emit
        if wood:
            tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2,9,9); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5; nz.inputs['Detail'].default_value = 8; nz.inputs['Distortion'].default_value = 1.2; cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .32; cr.color_ramp.elements[1].position = .68; cr.color_ramp.elements[0].color = (*[v*.35 for v in c],1); cr.color_ramp.elements[1].color = (*[min(1,v*1.35) for v in c],1)
            L.new(tc.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], nz.inputs['Vector']); L.new(nz.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], I['Base Color'])
        if bump:
            nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bump; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .002; L.new(nz.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], I['Normal'])
        return m
    M = dict(body=mat('body',(.72,.13,.015),.28,coat=.6,bump=300), cream=mat('cream',(.62,.50,.33),.38,coat=.3), black=mat('black',(.012,.012,.014),.32), rubber=mat('rubber',(.05,.05,.058),.55), glass=mat('glass',(.006,.007,.008),.10,coat=1), chrome=mat('chrome',(.8,.8,.82),.16,1), wood=mat('wood',(.30,.12,.045),.36,coat=.35,wood=True), wall=mat('wall',(.028,.075,.085),.85,bump=60), stripe=mat('stripe',(.040,.105,.115),.8), skin=mat('skin',(.16,.46,.10),.42,sss=.35,bump=500), nail=mat('nail',(.40,.62,.30),.25,coat=.5), sleeve=mat('sleeve',(.10,.12,.34),.9,bump=250), sleeve2=mat('sleeve2',(.70,.62,.48),.9,bump=250), white=mat('white',(.86,.86,.84),.5), ok=mat('ok',(.75,.035,.02),.35,coat=.4), shade=mat('shade',(1,.52,.20),.8,emit=2.6), leaf=mat('leaf',(.03,.13,.035),.5), pot=mat('pot',(.42,.16,.07),.7), b1=mat('b1',(.35,.05,.04),.7), b2=mat('b2',(.05,.12,.30),.7), b3=mat('b3',(.50,.36,.10),.7), bulb=mat('bulb',(1,.62,.25),.5,emit=14), ink=mat('ink',(.9,.9,.88),.5), plate=mat('plate',(.05,.006,.008),.3,coat=.5), name=mat('name',(1,.66,.16),.4,emit=.9))
    def rbox(c, d, m, r=.02, par=None, seg=5, rot=None):
        me = bpy.data.meshes.new('b'); a, b, e = [v/2 for v in d]; V = [(x,y,z) for x in (-a,a) for y in (-b,b) for z in (-e,e)]; me.from_pydata(V, [], [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); me.materials.append(M[m]); o = link(bpy.data.objects.new('b', me), par); o.location = c
        if rot: o.rotation_euler = [D(v) for v in rot]
        q = o.modifiers.new('bev','BEVEL'); q.width = min(r, min(d)/2.05); q.segments = seg
        for p in me.polygons: p.use_smooth = True
        return o
    def cyl(a, b, r0, m, r1=None, par=None, n=40, bev=0):
        a, b = Vector(a), Vector(b); r1 = r0 if r1 is None else r1; q = (b-a).normalized().to_track_quat('Z','Y').to_matrix(); V = []; [V.append(p+q@Vector((r*math.cos(2*math.pi*i/n), r*math.sin(2*math.pi*i/n), 0))) for p, r in ((a,r0),(b,r1)) for i in range(n)]
        me = bpy.data.meshes.new('c'); me.from_pydata([tuple(v) for v in V], [], [[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)]+[list(range(n))[::-1], list(range(n,2*n))]); me.materials.append(M[m]); o = link(bpy.data.objects.new('c', me), par)
        for p in me.polygons: p.use_smooth = len(p.vertices) == 4
        if bev: k = o.modifiers.new('bev','BEVEL'); k.width = bev; k.segments = 3; k.limit_method = 'ANGLE'
        return o
    def ballo(c, r, m, sq=(1,1,1), par=None):
        n, k = 28, 16; V = [(sq[0]*r*math.sin(math.pi*j/k)*math.cos(2*math.pi*i/n), sq[1]*r*math.sin(math.pi*j/k)*math.sin(2*math.pi*i/n), sq[2]*r*math.cos(math.pi*j/k)) for j in range(k+1) for i in range(n)]; F = [(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n) for j in range(k) for i in range(n)]
        me = bpy.data.meshes.new('s'); me.from_pydata(V, [], F); me.materials.append(M[m]); [setattr(p,'use_smooth',True) for p in me.polygons]; o = link(bpy.data.objects.new('s', me), par); o.location = c; return o
    def text(t, size, loc, par, m='ink', font='DejaVuSans-Bold.ttf'):
        c = bpy.data.curves.new('t','FONT'); c.body = t; c.size = size; c.align_x = c.align_y = 'CENTER'; c.extrude = .00025; p = font if os.path.isabs(font) else f'/usr/share/fonts/truetype/dejavu/{font}'; os.path.exists(p) and setattr(c, 'font', bpy.data.fonts.load(p, check_existing=True)); c.materials.append(M[m]); o = link(bpy.data.objects.new('t', c), par); o.location = loc; return o
    # the room
    rbox((0,1.10,1.4), (6,.1,3.4), 'wall', .001)
    for i in range(-9,10): rbox((i*.26,1.045,1.4), (.11,.008,3.4), 'stripe', .001)
    rbox((0,.36,.50), (2.5,.80,.10), 'wood', .02); rbox((0,.40,-.10), (2.4,.70,1.12), 'wood', .02); [rbox((x,.045,.12), (.70,.02,.56), 'wood', .012) for x in (-.74,0,.74)]; [ballo((x,.02,.30), .020, 'chrome') for x in (-.45,.28,.45)]
    # the television: screen .80 x .60, centre (0, 0, 1.0), facing -y
    W2, H2 = .40, .30
    up = .150 if label else 0                          # with a name on it the set is that much taller, above the screen
    rbox((0,.392,1.0+up/2), (1.02,.52,.86+up), 'body', .07, seg=8)
    def ring(a, b, y0, y1, m, r_o, r_i, n=14):       # a rounded frame around the screen
        def loop(w, h, r, y): return [Vector((sx*(w-r)+r*math.cos(t), y, 1.0+dz+sz*(h-r)+r*math.sin(t))) for sx, sz, t0 in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for t in [D(t0+90*i/n) for i in range(n+1)]]
        dz = 0; L = [loop(a[0], a[1], r_o, y0+.03), loop(a[0], a[1], r_o, y0+.006), loop(a[0]-.008, a[1]-.008, r_o-.004, y0), loop(b[0]+.008, b[1]+.008, r_i+.004, y0), loop(b[0], b[1], r_i, y0+.006), loop(b[0], b[1], r_i, y1)]; k = len(L[0]); me = bpy.data.meshes.new('r'); me.from_pydata([tuple(v) for l in L for v in l], [], [(j*k+i, j*k+(i+1)%k, (j+1)*k+(i+1)%k, (j+1)*k+i) for j in range(len(L)-1) for i in range(k)]); me.materials.append(M[m]); [setattr(p,'use_smooth',True) for p in me.polygons]; return link(bpy.data.objects.new('r', me))
    ring((.485,.385), (.445,.345), .080, .10, 'cream', .075, .060); ring((.447,.347), (W2,H2), .072, .125, 'black', .060, .055)
    n = 24; V = []; F = []
    for j in range(n+1):
        for i in range(n+1): x, z = -1+2*i/n, -1+2*j/n; V.append((x*(W2+.01), .112-.022*(1-(x*x+z*z)/2), 1.0+z*(H2+.01)))
    F = [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(n) for i in range(n)]; me = bpy.data.meshes.new('g'); me.from_pydata(V, [], F); me.materials.append(M['glass']); [setattr(p,'use_smooth',True) for p in me.polygons]; T['glass'] = link(bpy.data.objects.new('glass', me))
    for sx in (-1,1): cyl((sx*.34,.30,.60),(sx*.38,.28,.548),.026,'wood',.018); cyl((sx*.05,.34,1.42+up),(sx*.36,.40,1.98+up),.005,'chrome',.003); ballo((sx*.36,.40,1.98+up),.011,'chrome')
    ballo((0,.34,1.425+up),.085,'black',(1,.8,.42))
    if label:                                          # the name of the channel on a plate, like the maker's name on an old set
        rbox((0,.130,1.468), (.925,.030,.148), 'chrome', .012); rbox((0,.118,1.468), (.900,.022,.124), 'plate', .008)
        o = text(label.upper(), .118, (0,.1045,1.466), None, 'name', os.path.join(HERE, 'bangers.ttf')); o.rotation_euler = (D(90),0,0); o.data.extrude = .0025; o.data.space_character = 1.10
        bpy.context.view_layer.update(); w = o.dimensions.x; k = min(1, .840/w) if w else 1; o.scale = (k,k,1)
    for i in range(9): rbox((-.30+.026*i,.092,.597), (.011,.012,.020), 'black', .004)
    for x in (.22,.33): cyl((x,.105,.597),(x,.075,.597),.020,'chrome',bev=.003)
    # what stands around it
    cyl((.92,.52,.55),(.92,.52,.60),.075,'chrome'); cyl((.92,.52,.60),(.92,.52,1.02),.010,'chrome'); cyl((.92,.52,1.0),(.92,.52,1.36),.19,'shade',.12)
    cyl((-.80,.40,.55),(-.80,.40,.74),.075,'pot',.10)
    for i in range(16):
        a = i*2.4; h = .26+.05*(i%5); b = Vector((-.80+math.cos(a)*.03,.40+math.sin(a)*.03,.72)); q = b+Vector((math.cos(a)*(.10+.05*(i%3)), math.sin(a)*.12, h)); m_ = (b+q)/2+Vector((-math.cos(a)*.02,0,.06)); cyl(b, m_, .008, 'leaf', .024, n=8); cyl(m_, q, .024, 'leaf', .002, n=8)
    for i in range(12): x = -1.5+3.0*i/11; ballo((x,1.0,2.20-.16*math.cos(x*2.2)), .013, 'bulb')
    for i, m in enumerate(('b1','b2','b3')): rbox((.67,.30,.575+.045*i), (.20,.26,.040), m, .005, rot=(0,0,6-7*i))
    # lights: 'A' the room, 'B' the screen
    def light(kind, loc, look, e, c, size=.4): l = bpy.data.lights.new('l', kind); l.energy = e; l.color = c; kind == 'AREA' and setattr(l, 'size', size); o = link(bpy.data.objects.new('l', l)); o.location = loc; o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
    T['A'] = [light('AREA',(1.3,-1.1,2.1),(0,.2,1),17,(1,.66,.36),.7), light('POINT',(.92,.52,1.2),(0,0,0),7,(1,.55,.22)), light('AREA',(-1.7,-.9,1.7),(0,.1,.9),8,(.25,.42,1),.8), light('AREA',(.45,-1.75,1.35),(0,-1.1,.72),3.0,(1,.80,.60),.45)]
    q = light('AREA',(0,.055,1.0),(0,-1,.98),16,(1,1,1),.6); q.data.shape = 'RECTANGLE'; q.data.size = .78; q.data.size_y = .58; T['B'] = [q]; T['A'][3].visible_glossy = T['A'][0].visible_glossy = False
    # the remote, in its own little world: x right, y up the remote (towards the TV), z out of its face; it is held towards us
    R = T['R'] = link(bpy.data.objects.new('remote', None)); rbox((0,0,-.012), (.070,.215,.024), 'black', .012, R, 6); rbox((0,-.0005,.0002), (.062,.205,.002), 'rubber', .001, R); T['btn'] = {}
    def button(k, x, y, w, h, m, size):
        e = link(bpy.data.objects.new('k', None), R); e.location = (x,y,0); rbox((0,0,.0022), (w,h,.0062), m, .0026, e, 4); text(k, size, (0,0,.0055), e, 'ink'); T['btn'][k] = (e, x, y)
    for i, k in enumerate('123456789'): button(k, -.0195+.0195*(i%3), .052-.0215*(i//3), .0165, .0168, 'white' if False else 'rubber', .0125)
    button('0', 0, .052-.0215*3, .0165, .0168, 'rubber', .0125); button('OK', 0, -.046, .043, .021, 'ok', .0140); cyl((-.022,.085,0),(-.022,.085,.004),.0062,'ok',par=R,bev=.001)
    for i in range(3): rbox((.004+.012*i,.085,.0015), (.009,.006,.004), 'white', .001, R)
    # the hand of whoever is watching: metaballs, so that it is one soft piece
    mb = bpy.data.metaballs.new('hand'); mb.resolution = .0045; mb.render_resolution = .0036; mb.threshold = .6; ho = T['hand'] = link(bpy.data.objects.new('hand', mb), R); mb.materials.append(M['skin']); el = T['el'] = []
    def blob(p, r): e = mb.elements.new(); e.co = p; e.radius = r*1.62; e.stiffness = 2; return e
    def tube(ps, rs, k=6): return [blob(Vector(ps[i]).lerp(Vector(ps[i+1]), u/k), rs[i]+(rs[i+1]-rs[i])*u/k) for i in range(len(ps)-1) for u in range(k+(i == len(ps)-2))]
    tube([(.030,-.085,-.046),(.012,-.040,-.046),(-.005,.000,-.044)], [.030,.030,.026], 5); tube([(.045,-.090,-.040),(.046,-.055,-.030)], [.026,.022], 4); tube([(.055,-.150,-.050),(.034,-.090,-.046)], [.026,.030], 5)
    for y, r in ((.030,.0110),(-.002,.0118),(-.036,.0112)): tube([(-.010,y-.004,-.046),(-.040,y,-.042),(-.0475,y+.002,-.018),(-.0385,y+.004,.0045)], [r*1.15,r*1.1,r,r*.92], 6)
    T['thumb'] = [blob((0,0,0), .012) for i in range(17)]; T['nail'] = ballo((0,0,0), .0085, 'nail', (.72,1,.28), R); T['nail'].rotation_mode = 'QUATERNION'
    for i in range(7): cyl((.056+.0025*i,-.137-.018*i,-.052-.002*i),(.0585+.0025*i,-.155-.018*i,-.054-.002*i),.041+.0012*i,('sleeve','sleeve2')[i%2],.0422+.0012*i,R)
    # camera
    c = bpy.data.cameras.new('cam'); cam = T['cam'] = link(bpy.data.objects.new('cam', c)); c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = 35; c.clip_start = .01; cam.rotation_euler = (D(90),0,0); S.camera = cam; c.dof.use_dof = True; c.dof.aperture_fstop = 5.6
    w = bpy.data.worlds.new('w'); S.world = w; w.color = (.01,.012,.02)
    r = S.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = 720, 1280; k = S.cycles; k.samples = 14; k.use_denoising = True; k.max_bounces = 3; k.use_adaptive_sampling = True; k.adaptive_threshold = .06; k.sample_clamp_indirect = 4; k.caustics_reflective = k.caustics_refractive = False; S.view_settings.view_transform = 'Standard'; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '16'; r.use_persistent_data = True
    T['S'] = S; T['M'] = M; return T
CAM0, CAM1 = (0, -1.86, .13), (0, -.42, 0)     # far: distance and how much the picture is shifted down; near: inside the screen
def camera_at(u):
    """u 0 the whole TV, 1 inside the screen: (y of the camera, shift). Distances shrink evenly, so the zoom feels steady."""
    a, b = -CAM0[1]+.09, -CAM1[1]+.09; d = a*(b/a)**u; return .09-d, CAM0[2]*(1-u)**1.0
def pose(T, key):
    import bpy
    from mathutils import Vector, Euler, Matrix
    u = int(key[1:])/32 if key[0] == 'z' else 0; y, sh = camera_at(u); T['cam'].location = (0,y,1.0); T['cam'].data.shift_y = -sh; T['cam'].data.dof.focus_distance = .09-y; T['cam'].data.dof.aperture_fstop = 5.6 if key[0] == 'z' else 22
    R = T['R']; up = key[0] != 'z'; k = 'x'
    for o in [R]+list(R.children_recursive): o.hide_render = not up
    for e, x, yy in T['btn'].values(): e.location[2] = 0
    if not up: return
    at = lambda b: Vector((T['btn'][b][1], T['btn'][b][2]-.003, .0125)); hover = lambda b: at(b)+Vector((.002,-.003,.016)); off_ = 0; down = 0
    if key[0] == 'r': i, b = key[1:].split('-'); s = (int(i)+1)/RISE; off_ = (1-smooth(s))*.34-.012*math.sin(math.pi*s); tip = hover(b)
    elif key[0] == 'd': i = int(key[1:]); off_ = .36*(i/DROP)**1.7; tip = hover('OK')
    else:
        i, b, nx = key[1:].split('-'); i = int(i); d = [.40,0,0,.30,.85,1,1][i]; down = [0,1,1,.3,0,0,0][i]; tip = at(b).lerp(hover(b), d)-Vector((0,0,.0030*down)); T['btn'][b][0].location[2] = -.0030*down
        if i >= 5: tip = hover(b).lerp(hover(nx), (i-4)/3)
    R.location = (.010,-1.385,.805-off_*.8); R.rotation_euler = Euler((math.radians(62-6*down*.4),math.radians(0),math.radians(5)), 'XYZ')
    # the thumb: two bones from the ball of the hand to the button
    base = Vector((.048,-.060,-.020)); L1, L2 = .047, .044; d = tip-base; n = min(d.length, L1+L2-.001); q = d.normalized(); a = (L1*L1-L2*L2+n*n)/(2*n); h = math.sqrt(max(0, L1*L1-a*a)); side = Vector((.45,0,.9)); side = (side-q*side.dot(q)).normalized(); J = [base, base+q*a+side*h, base+q*n]
    for i, e in enumerate(T['thumb']): s = i/16*2; j = min(1, int(s)); e.co = J[j].lerp(J[j+1], s-j); e.radius = (.0165-.0050*min(1, s)+(.0008 if s > 1.6 else 0))*1.62
    dr = (J[2]-J[1]).normalized(); nm = (side-dr*side.dot(dr)).normalized(); T['nail'].location = J[2]+nm*.0098-dr*.001; x = dr.cross(nm); T['nail'].rotation_quaternion = Matrix((x, dr, nm)).transposed().to_quaternion()
def outline(T, key, n=10):
    """Where the edge of the screen is in the picture (720 x 1280), and its four corners."""
    u = int(key[1:])/32 if key[0] == 'z' else 0; y, sh = camera_at(u); f = 35/36*1280
    def px(x, z, yy=.080): d = yy-y; return [360+x/d*f, 640-(z/d*f)-sh*1280]
    r = .055; W2, H2 = .40, .30; o = [px(sx*(W2-r)+r*math.cos(t), sz*(H2-r)+r*math.sin(t)) for sx, sz, t0 in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for t in [math.radians(t0+90*i/n) for i in range(n+1)]]
    return {'edge': o, 'box': [px(-W2,H2), px(W2,-H2)]}
def render(keys, out, part=(0,1), pct=75, label='', have=()):
    import time
    os.makedirs(out, exist_ok=True); keys = sorted(set(keys)); json.dump({k: outline(None, k) for k in keys}, open(f'{out}/screen.json', 'w')); keys = [k for k in keys if k not in have]
    if not keys[part[0]::part[1]]: return
    T = scene(label); S = T['S']; S.render.resolution_percentage = pct; import bpy
    for k in keys[part[0]::part[1]]:
        if all(os.path.exists(f'{out}/{k}-{q}.exr') for q in 'AB'): continue
        pose(T, k); t = time.time()
        for q in 'AB':
            S.cycles.samples = 14 if q == 'A' else 8
            for g in 'AB': [setattr(o, 'hide_render', g != q) for o in T[g]]
            for m, v in (('shade',2.6),('bulb',14)): next(x for x in T['M'][m].node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = v if q == 'A' else 0
            S.render.filepath = f'{out}/.{k}-{q}.exr'; bpy.ops.render.render(write_still=True, scene=S.name); os.replace(f'{out}/.{k}-{q}.exr', f'{out}/{k}-{q}.exr')
        print('ROOM', k, round(time.time()-t, 1), flush=True)
if __name__ == '__main__': render(sys.argv[2].split(','), sys.argv[1], pct=int(sys.argv[3]) if len(sys.argv) > 3 else 75)
