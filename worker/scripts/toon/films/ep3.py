"""The reference episode: three stations from other dimensions, each about something true. Aliens film phone zombies, the news covers a man who read the terms, a game show nobody survives."""
EP = {
 'title': 'He looked up', 'end': '',
 'channels': [
  {'no': 64, 'name': 'Wildlife Documentary', 'look': 'documentary', 'sky': 'deep'},
  {'no': 7, 'name': 'Breaking News', 'look': 'news', 'sky': 'rays_blue'},
  {'no': 88, 'name': 'Game Show', 'look': 'sale', 'sky': 'dark'}],
 'cast': {
  'alien': 'Elderly British man, presenter of a wildlife documentary, whispering close to the microphone from a hiding place, breathy, full of wonder, received pronunciation.',
  'walker': 'Young American man, twenties, tenor, loud, confused, just woken up, outraged.',
  'anchor': 'American woman, forties, evening news anchor, crisp, urgent, polished, very serious broadcast voice.',
  'reporter': 'Young American man, news reporter in the field, breathless, urgent, shouting over wind.',
  'reader': 'Very old man, ancient, thin cracked trembling voice, haunted, like a hermit who has seen too much.',
  'toaster': 'Male, extremely deep, slow, calm, menacing villain, regal, resonant, enjoys his power.',
  'host': 'American man, fifties, game show host, big showman voice, huge excitement, wide smile, fast.',
  'player': 'American man, thirties, relaxed, cocky, casual.',
  'thought': 'Small nasal high voice of a gleeful little imp, whispering, teasing, sing-song, delighted by embarrassment.'},
 'lines': [
  {'id': 'w1', 'who': 'alien', 'text': 'Shhh. Wild humans.', 'tone': 'whispered with awe'},
  {'id': 'w2', 'who': 'alien', 'text': 'They feed on the glowing rectangle.', 'tone': 'whispered, explaining, fascinated'},
  {'id': 'w3', 'who': 'alien', 'text': 'Oh no. His battery died.', 'tone': 'hushed dread, as if an animal is about to be eaten'},
  {'id': 'w4', 'who': 'alien', 'text': 'Such simple creatures.', 'tone': 'tender, superior, a little sad'},
  {'id': 'h1', 'who': 'walker', 'text': 'Who left that on?', 'tone': 'yelling at the sun, outraged and confused'},
  {'id': 'n1', 'who': 'anchor', 'text': 'Breaking news! A man has read the terms and conditions!', 'tone': 'urgent, shocked, as if announcing a disaster'},
  {'id': 'n2', 'who': 'reporter', 'text': 'Sir! What did we all agree to?', 'tone': 'shouting, desperate'},
  {'id': 'n3', 'who': 'reader', 'text': 'We belong... to a toaster.', 'tone': 'trembling, horrified, a long pause before the last words'},
  {'id': 'n4', 'who': 'toaster', 'text': 'Kneel.', 'tone': 'one slow command'},
  {'id': 'n5', 'who': 'toaster', 'text': 'And now, the weather. Golden brown.', 'tone': 'calm and smug, a pause before the last two words'},
  {'id': 'g1', 'who': 'host', 'text': 'Win ten million dollars! Just sit alone with your thoughts!', 'tone': 'huge excitement'},
  {'id': 'g5', 'who': 'host', 'text': 'One second! A new record!', 'tone': 'thrilled, applauding'},
  {'id': 'g2', 'who': 'player', 'text': 'Easy.', 'tone': 'cocky, relaxed'},
  {'id': 'g3', 'who': 'thought', 'text': 'Hey. Remember when you waved back at that guy?', 'tone': 'whispering in an ear, sweetly evil'},
  {'id': 'g4', 'who': 'thought', 'text': "He wasn't waving at you.", 'tone': 'slow, delighted, twisting the knife'}],
 'shots': [
  {'id': 'bonk', 'ch': 64, 'say': ['w1'], 'pre': .95, 'post': .25, 'air': 'day', 'sky': 'day'},
  {'id': 'crew', 'ch': 64, 'say': ['w2'], 'pre': .20, 'post': .20, 'air': 'day', 'sky': 'day', 'whip': [1, 0]},
  {'id': 'battery', 'ch': 64, 'say': ['w3'], 'pre': .68, 'post': .20, 'air': 'day', 'sky': 'day'},
  {'id': 'sun', 'ch': 64, 'say': ['h1'], 'pre': 1.05, 'post': .45, 'air': 'day', 'sky': 'rays_yellow'},
  {'id': 'simple', 'ch': 64, 'say': ['w4'], 'pre': .15, 'post': 2.15, 'air': 'day', 'sky': 'day'},
  {'id': 'news', 'ch': 7, 'say': ['n1'], 'pre': .15, 'post': .60},
  {'id': 'hill', 'ch': 7, 'say': ['n2', 'n3'], 'pre': .10, 'gap': .45, 'post': .45, 'sky': 'night', 'air': 'dusk', 'whip': [1, 0]},
  {'id': 'kneel', 'ch': 7, 'say': ['n4'], 'pre': 1.20, 'post': .75},
  {'id': 'weather', 'ch': 7, 'say': ['n5'], 'pre': .15, 'post': 1.0},
  {'id': 'show', 'ch': 88, 'say': ['g1'], 'pre': .15, 'post': .15},
  {'id': 'easy', 'ch': 88, 'say': ['g2'], 'pre': .20, 'post': .45},
  {'id': 'thought', 'ch': 88, 'say': ['g3', 'g4'], 'pre': .75, 'gap': .40, 'post': .50},
  {'id': 'launch', 'ch': 88, 'say': ['g5'], 'pre': 1.35, 'post': .60}],
}
# ---- shots
MAN = dict(skin='peach', top='red', trim='white', pants='navy', hair='messy', hairc='brown', shoes='white')
WOMAN = dict(skin='tan', top='yellow', trim='white', pants='teal', hair='long', hairc='hairb', shoes='red')
KID = dict(skin='peach', top='blue', trim='white', pants='brown', hair='curly', hairc='hairo')
ANCHOR = dict(skin='tan', top='red', trim='gold', pants='navy', hair='bob', hairc='hairb')
MATE = dict(skin='peach', top='navy', pants='navy', hair='short', hairc='hairw', tie='yellow')
FIELD = dict(skin='lemon', top='orange', trim='white', pants='navy', hair='quiff', hairc='brown')
READER = dict(skin='peach', top='grey', trim='white', pants='brown', hair='tufts', hairc='hairw', nose=.032)
PLAYER = dict(skin='peach', top='teal', trim='white', pants='navy', hair='short', hairc='hairo', shoes='white')
SHOWMAN = dict(skin='tan', top='maroon', pants='maroon', hair='quiff', hairc='hairb', tie='yellow', stache=True)
def zombies(s, who, y, x0, step, speed, face='tired', side='R'):
    """People who walk along and look at their phones."""
    out = []
    for i, w in enumerate(who):
        C = actor('z%d' % i, **w); x = x0+step*i; walk(C, 0, s.dur, (x,y,0), (x+speed*s.dur,y,0), face, arms=False); act(C, 0, head=(26,0,0), look=(0,-1), shL=(6,-8,0), elL=(-20,0,0)); act(C, s.dur, head=(28,0,0)); texting(C, 0, s.dur, side, glow=False); out.append(C)
    return out
def newsroom():
    room('teal2', None, 'navy', None, 8, 2.4, 4.6, None); lights('office'); Lt('AREA', (.3,-3.2,2.6), (0,.5,1.3), 200, (1,.80,.60), 1.4)
    for x in (-2.0,2.0): box((x,2.24,2.0), (1.1,.06,3.4), 'orange')
    ball((0,2.30,2.20), .92, 'cyan', None, (1,.12,1)); b = Bag(); [b.ball((x,2.21,z), r, (sx,.10,sz), 14, 10) for x,z,r,sx,sz in ((-.42,2.62,.24,1.3,.8),(-.30,2.42,.20,1,1),(-.24,1.95,.18,.8,1.5),(-.20,1.68,.10,.7,1.5),(.26,2.62,.17,1.4,.8),(.30,2.20,.22,1.1,1),(.36,1.92,.15,.7,1.4),(.60,2.50,.16,1,1.2))]; b.make('land', m_['green'], None, False)
def showroom(spot_only=False):
    floor('maroon', 'red', .8, y1=3.2, w=10); box((0,3.0,2.4), (10,.2,4.8), 'navy'); k = Bag(); q = Bag()
    for i in range(12):
        for j in range(6): (k if (i+j)%2 else q).ball((-4.4+.8*i, 2.86, .5+.72*j), .075, (1,.5,1), 10, 8)
    k.make('bulb', m_['glow']); q.make('bulb2', m_['red']); lights('court' if spot_only else 'show')
def shot_bonk(s):
    street(); sun((.35,.8,-.8), 3.4, (1,.80,.55)); sun((-.8,.25,-.2), 1.2, (.1,.5,1)); hit_ = .96; P = lamp_post((.42,0,0)); A = actor('man', **MAN); v = .92
    act(A, 0, 'stand', 'tired', (0,0,0), 90, look=(0,-1), torso=(8,0,0), head=(24,0,0)); nose = where(A, 'head', (0,-.172,.142), 0); stop = .42-.05-nose.x+.012
    walk(A, 0, hit_, (stop-v*hit_,0,0), (stop,0,0), 'tired', 90, 8, arms=False); act(A, 0, head=(24,0,0), look=(0,-1), shL=(4,-8,0), elL=(-20,0,0)); act(A, hit_, head=(24,0,0)); ph, l = texting(A, 0, s.dur, 'R', .26, .20, .19)
    act(A, hit_+.10, None, 'shock', (stop-.10,0,0), 90, torso=(-10,0,0), head=(-22,0,0), look=(0,-.2), shL=(-30,-30,0), elL=(-50,0,0), thL=(-22,-3,0), knL=(18,0,0), thR=(6,3,0), knR=(4,0,0)); act(A, hit_+.34, None, 'shock', (stop-.24,0,0), torso=(-6,0,0), head=(-12,0,0)); act(A, hit_+.62, 'stand', 'tired', (stop-.24,0,0), torso=(6,0,0), head=(24,0,0), look=(0,-1), shL=(4,-8,0), elL=(-20,0,0)); rattle(P, hit_, 3.4, 1.0); again = [hit_+1.35, hit_+2.65]
    for q in again:       # he does not learn: the same post again, and again
        act(A, q-.42, None, 'tired', (stop-.24,0,0), 90, head=(24,0,0), look=(0,-1), torso=(6,0,0)); walk(A, q-.40, q, (stop-.24,0,0), (stop,0,0), 'tired', 90, 8, arms=False); act(A, q, head=(24,0,0), look=(0,-1)); act(A, q+.09, None, 'closed', (stop-.08,0,0), 90, torso=(-4,0,0), head=(-8,0,0)); act(A, q+.34, None, 'closed', (stop-.22,0,0), torso=(-2,0,0), head=(-4,0,0)); act(A, q+.60, 'stand', 'tired', (stop-.24,0,0), torso=(6,0,0), head=(24,0,0), look=(0,-1), shL=(4,-8,0), elL=(-20,0,0))
        rattle(P, q, 2.0, .8); s.burst(q, r=110, near=(.37,0,1.60)); s.word('bonk.', q+.02, x=470, y=430, w=250, colour='white', tilt=-5, small=True, dur=.7); s.sfx('hit', q, 1.1); s.sfx('bell', q, .6)
    act(A, s.dur, 'stand', 'tired', (stop-.24,0,0), torso=(6,0,0), head=(24,0,0), look=(0,-1), shL=(4,-8,0), elL=(-20,0,0)); zombies(s, [WOMAN, KID], 1.9, .9, 1.5, .40)
    s.impact(hit_, 'yel', near=(.37,0,1.55)); s.burst(hit_+.045, r=230, near=(.37,0,1.60)); s.word('BONK!', hit_+.045, x=390, y=420, w=520, colour='red', tilt=-8, dur=.85); s.word('bonnnnng', hit_+.45, x=540, y=560, w=230, colour='white', small=True, dur=.7, shake=5); s.sfx('hit', hit_, 1.5); s.sfx('bell', hit_, 1.1); s.finder(0, s.dur)
    s.camera([(0,(-.12,-3.0,1.35),(-.12,0,1.30),0),(hit_,(.10,-2.4,1.38),(.10,0,1.34),0),(s.dur,(.16,-2.15,1.36),(.16,0,1.34),0)], 30, hits=[(hit_,.35)])
def shot_crew(s):
    street(); sun((-.35,.85,-.7), 3.0, (1,.80,.55)); sun((.8,.25,-.2), 1.2, (.1,.5,1)); H_ = alien('host'); C_ = alien('cam', skin='sky', top='yellow'); B_ = alien('boom', skin='pinkc', top='sand2', eyes=1)
    for i, x in enumerate((-1.15,.05,1.2)): bush((x,-.62 if i != 1 else -.72,0), 1.5, .86, i+1)
    act(H_, 0, 'stand', 'shock', (-.42,-.18,-.10), 12, torso=(12,0,0), head=(-4,0,0)); act(H_, s.at('w2'), 'stand', 'neutral', torso=(16,0,0), head=(0,0,-6)); act(H_, s.at('w2',3), torso=(18,0,0), head=(2,0,24), look=(1,0)); act(H_, s.end('w2'), torso=(16,0,0), head=(0,0,-4), look=(0,0)); act(H_, s.dur, torso=(18,0,0)); s.talk(H_, 'w2', .7, .9)
    mic(H_, 'R', 0, s.dur, lambda t: H_['torso'].matrix_world@Vector((-.09,-.29,.40)), 'red', None, (-.9,.1,-.5)); act(H_, 0, shL=(-20,-14,0), elL=(-60,0,0))
    film_camera((.50,.30,0), 122, 1.32); act(C_, 0, 'stand', 'neutral', (.13,.62,0), 122, torso=(10,0,0), head=(4,0,0)); act(C_, s.dur, 'stand', 'neutral', torso=(12,0,0), head=(6,0,0)); hand(C_, 'R', 0, s.dur, (.33,.33,1.22), (-.5,.4,-.8)); act(C_, 0, shL=(-30,-16,0), elL=(-70,0,0))
    act(B_, 0, 'stand', 'neutral', (-1.05,.95,0), 100, head=(-6,0,0)); act(B_, s.dur, 'stand', 'neutral', head=(-10,0,0)); boom_mic((-1.34,1.17,1.60), (.62,1.34,2.32)); hand(B_, 'L', 0, s.dur, (-.86,1.21,1.775), (.3,.6,-.6)); hand(B_, 'R', 0, s.dur, (-1.16,1.185,1.665), (-.3,.6,-.6))
    zombies(s, [WOMAN, MAN, KID], 3.4, .3, 1.15, .5)
    for i in range(3): s.word('scroll', .3+i*.5, x=(560,470,610)[i], y=(560,620,680)[i]-60, w=130, colour='cyan', small=True, dur=.5, rise=50)
    s.word('PSST', .02, x=180, y=430, w=180, colour='white', tilt=-10, small=True, dur=.5)
    s.camera([(0,(.10,-2.9,1.42),(-.02,0,1.36),0),(s.dur,(-.18,-2.15,1.44),(-.18,0,1.42),0)], 28)
def shot_battery(s):
    street(); sun((.35,.85,-.75), 2.6, (1,.80,.55)); sun((-.8,.25,-.2), 1.2, (.1,.5,1)); A = actor('man', **MAN); off_ = .62
    act(A, 0, 'stand', 'tired', (0,0,0), 0, torso=(6,0,0), head=(24,0,0), look=(0,-1), shL=(2,-8,0), elL=(-14,0,0)); act(A, off_, head=(26,0,0)); act(A, off_+.12, 'stand', 'shock', torso=(2,0,0), head=(18,0,0), look=(0,-1), shL=(2,-8,0), elL=(-14,0,0)); act(A, s.dur, 'stand', 'panic', torso=(4,0,0), head=(16,0,0), look=(0,-1), shL=(2,-8,0), elL=(-14,0,0))
    ph, l = texting(A, 0, s.dur, 'R', .29, .25, .05, 1.5); l.data.energy = 7; dim(l, [(0,7),(off_-.22,1.5),(off_-.12,7),(off_,0)])
    zombies(s, [WOMAN, KID], 2.6, -1.9, 2.3, .5); s.word('1%', .02, x=570, y=560, w=170, colour='red', tilt=8, dur=.6, small=True); s.word('0%', off_+.02, x=570, y=560, w=170, colour='red', tilt=8, dur=.9, small=True); s.word('bwoop.', off_, x=170, y=700, w=200, colour='white', small=True, dur=.8, tilt=-6); s.sfx('fall', off_, .9); s.music(off_, s.dur, .0); s.finder(0, s.dur)
    s.camera([(0,(.10,-1.55,1.22),(0,0,1.44),0),(off_,(.06,-1.35,1.22),(0,0,1.46),0),(s.dur,(0,-1.05,1.26),(0,0,1.50),0)], 30)
def shot_sun(s):
    lights('day'); box((0,2,-.05), (14,12,.1), 'green'); A = actor('man', **MAN); a, e = s.at('h1'), s.end('h1'); ball((.95,3.4,4.0), .62, 'sun'); b = Bag()
    for i in range(12): t = i*math.pi/6; b.cyl((.95+.78*math.cos(t),3.4,4.0+.78*math.sin(t)), (.95+1.10*math.cos(t),3.4,4.0+1.10*math.sin(t)), .075, .01, 8)
    b.make('ray', m_['sun']); act(A, 0, 'stand', 'panic', (-.18,0,0), 10, head=(24,0,0), look=(0,-1), torso=(8,0,0))
    for i in range(6): act(A, .10+i*.13, None, None, head=(24-7*(i+1),0,0), torso=(8-2*i,0,0)); act(A, .19+i*.13, None, None, head=(24-7*(i+1)+1,0,0))
    act(A, .5, look=(.2,.4)); act(A, .92, 'stand', 'scream', turn=10, head=(-22,0,8), look=(.8,1), torso=(-6,0,0)); act(A, a+.02, 'stand', 'scream', head=(-20,0,10), look=(.8,1), torso=(-4,0,0), shR=(12,20,0), elR=(-30,0,0)); act(A, e, 'stand', 'scream', head=(-22,0,14), look=(.8,1), torso=(-8,0,0), shR=(12,20,0), elR=(-30,0,0)); act(A, s.dur, 'stand', 'scream', head=(-20,0,12), look=(.8,1), shR=(12,20,0), elR=(-30,0,0)); s.talk(A, 'h1', 1.2, 2.0); hand(A, 'L', a-.12, s.dur, lambda t: Vector((.20,-.10,1.0)).lerp(Vector((.46,-.10+.02*math.sin(t*20),1.82)), min(1, max(0, (t-a+.12)/.2))), (.9,-.1,-.5))
    for i in range(3): s.sfx('creak', .08+i*.26, .6)
    s.word('crrrk', .15, x=190, y=620, w=170, colour='white', small=True, dur=.7, shake=3); s.sfx('gasp', .85, .8); s.focus(.95, s.dur, 500, 420, .6); s.music(0, .9, .0)
    s.camera([(0,(.02,-1.30,1.30),(-.08,0,1.52),0),(.72,(.05,-1.45,1.05),(-.05,0,1.60),0),(1.05,(.10,-1.85,.95),(.10,0,1.74),-4,'out'),(s.dur,(.10,-1.65,.98),(.10,0,1.74),-6)], 28)
def shot_simple(s):
    street(); sun((-.35,.85,-.7), 3.0, (1,.80,.55)); sun((.8,.25,-.2), 1.2, (.1,.5,1)); H_, C_, B_ = alien('host'), alien('cam', skin='sky', top='yellow'), alien('boom', skin='pinkc', top='sand2', eyes=1); e = s.end('w4'); bz = e+.35; dn = bz+.42; go = dn+.42; hit_ = go+.86; P = lamp_post((1.02,-.28,0)); bush((-1.15,1.6,0), 1.6, .8, 3); film_camera((-.30,.80,0), 8, 1.42)
    T_ = [(H_,-.02,-.28,0),(C_,-.66,-.02,8),(B_,.62,.42,-10)]
    for i, (C, x, y, tn) in enumerate(T_):
        act(C, 0, 'stand', 'happy' if i else 'sad', (x,y,0), tn, head=(0,8*(-1)**i,0), look=(0,0)); act(C, bz, 'stand', 'happy' if i else 'smug', turn=tn, head=(0,4*(-1)**i,0), look=(0,0)); act(C, bz+.08, 'stand', 'shock', head=(-4,0,0), look=(0,0)); act(C, dn, 'stand', 'tired', torso=(8,0,0), head=(26,0,0), look=(0,-1)); act(C, s.dur, None, None, torso=(8,0,0), head=(28,0,0), look=(0,-1), turn=tn if i else None)
        ph = phone((-.16,-.27,.21), '', C['torso'], 1.35); ph.rotation_euler = (D(-48),0,0); move(ph, 'scale', [(0,.001),(bz+.16,1.35)], 'hold')
        g = (lambda C: (lambda t: C['torso'].matrix_world@(Vector((-.21,-.03,-.10)).lerp(Vector((-.172,-.235,.155)), min(1, max(0, (t-bz-.10)/.26))))))(C); hand(C, 'R', 0, s.dur, g, (-.9,.2,-.6))
    s.talk(H_, 'w4', .7, .9); act(H_, go, 'stand', None, (-.02,-.28,0), 0, torso=(8,0,0), head=(26,0,0)); act(H_, go+.02, turn=0)
    act(H_, go+.16, turn=90, torso=(8,0,0), head=(24,0,0)); p_ = where(H_, 'head', (0,-.265,.268), go+.16); stop = 1.02-.05-(p_.x+.02)+(-.02)+.03; walk(H_, go+.16, hit_, (-.02,-.28,0), (stop,-.28,0), 'tired', 90, 8, arms=False); act(H_, hit_, head=(24,0,0), look=(0,-1)); act(H_, hit_+.10, None, 'shock', (stop-.10,-.28,0), 90, torso=(-10,0,0), head=(-20,0,0), shL=(-30,-30,0), elL=(-50,0,0)); act(H_, hit_+.4, 'stand', 'dead', (stop-.20,-.28,0), 90, torso=(2,0,0), head=(6,0,0)); act(H_, s.dur, 'stand', 'tired', (stop-.20,-.28,0), 90, torso=(8,0,0), head=(26,0,0), look=(0,-1)); rattle(P, hit_, 3.4, 1.3)
    for i in range(3): s.word('bzzt', bz+.03*i, x=(360,170,560)[i], y=(800,740,700)[i], w=130, colour='cyan', small=True, dur=.42, shake=6)
    s.sfx('vibrate', bz, 1.6); s.music(bz-.1, s.dur, .0); s.sfx('crickets', dn, .5); s.impact(hit_, 'yel', near=(.95,-.28,1.6)); s.burst(hit_+.045, r=210, near=(.95,-.28,1.66)); s.word('BONK!', hit_+.045, x=430, y=440, w=460, colour='red', tilt=-8, dur=.9); s.sfx('hit', hit_, 1.5); s.sfx('bell', hit_, 1.1)
    s.camera([(0,(0,-2.35,1.50),(-.02,0,1.42),0),(dn,(0,-2.55,1.48),(0,0,1.38),0),(go+.2,(.05,-2.6,1.46),(.05,0,1.36),0),(hit_,(.42,-2.6,1.44),(.42,0,1.36),0),(s.dur,(.42,-2.5,1.44),(.42,0,1.36),0)], 28, hits=[(hit_,.3)])
def shot_news(s):
    newsroom(); desk((0,0,0), 2.3, .96, 'maroon', 'gold', 'NEWS'); A, B = actor('anchor', **ANCHOR), actor('mate', **MATE); e = s.end('n1'); r = s.at('n1',5)
    act(A, 0, 'stand', 'stern', (-.42,.52,0), 6, torso=(8,0,0), head=(0,0,0)); act(A, s.at('n1',2), 'stand', 'shock', torso=(14,0,0), head=(-4,0,0)); act(A, r, torso=(16,0,0), head=(0,6,0)); act(A, e, 'stand', 'stern', torso=(12,0,0), head=(4,0,0)); act(A, e+.35, 'stand', 'shock', torso=(4,0,0), head=(0,0,34), look=(1,0)); act(A, s.dur, 'stand', 'worried', torso=(4,0,0), head=(6,0,34), look=(1,-.4)); s.talk(A, 'n1', .95, 1.4)
    pg = prop((0,0,0)); box((0,0,0), (.23,.006,.30), 'white', pg); hand(A, 'L', 0, s.dur, lambda t: (-.24,.17,1.115+.02*math.sin(t*9)), (.8,.1,-.4)); hand(A, 'R', 0, s.dur, lambda t: (-.58,.17,1.115-.02*math.sin(t*9)), (-.8,.1,-.4)); pg.location = (-.41,.14,1.16); pg.rotation_euler = (D(-14),0,0); s.touch(A, pg)
    act(B, 0, 'stand', 'neutral', (.46,.54,0), -6, head=(0,0,-16), look=(-.6,0), shL=(-34,-8,0), elL=(-62,0,0), shR=(-34,8,0), elR=(-62,0,0)); act(B, r+.1, 'stand', 'neutral', head=(0,0,-16), shL=(-34,-8,0), elL=(-62,0,0), shR=(-34,8,0), elR=(-62,0,0)); act(B, r+.35, 'stand', 'panic', head=(-10,0,0), torso=(-6,0,0), look=(0,0), shL=(-120,-20,0), elL=(-70,0,0), shR=(-120,20,0), elR=(-70,0,0)); act(B, e, 'stand', 'closed', (.46,.54,0), torso=(-8,0,0), head=(-20,0,0), shL=(-60,-20,0), elL=(-30,0,0), shR=(-60,20,0), elR=(-30,0,0)); act(B, e+.42, 'stand', 'closed', (.52,1.05,-1.30), torso=(-30,0,0), head=(-34,0,0), shL=(-150,-20,0), elL=(-10,0,0), shR=(-150,20,0), elR=(-10,0,0)); act(B, s.dur, loc=(.52,1.05,-1.45))
    s.banner('MAN READS TERMS & CONDITIONS', .75, s.dur); s.word('GASP!', r+.34, x=520, y=430, w=250, colour='yellow', tilt=8, dur=.6); s.sfx('gasp', r+.28, .8); s.word('thud', e+.42, x=560, y=690, w=170, colour='white', small=True, dur=.6); s.sfx('boom', e+.40, .7)
    s.camera([(0,(0,-2.15,1.52),(0,.4,1.34),0),(e,(-.05,-1.62,1.52),(-.02,.4,1.36),0),(s.dur,(-.02,-1.56,1.52),(.02,.4,1.34),0)], 28, hits=[(e+.42,.12)])
def shot_hill(s):
    box((0,3,-.05), (30,20,.1), 'brown'); lights('court'); paper_hill((.15,.42,0), 1.8, 1.55); R_, O = actor('field', **FIELD), actor('reader', **READER); beard(O, 'hairw', 1.9); a, b, e = s.at('n2'), s.at('n3'), s.end('n3'); tw = s.at('n3',2)
    act(O, 0, 'sit', 'dead', (.12,.10,.80), 0, head=(18,0,0), look=(0,-1)); act(O, s.end('n2'), 'sit', 'dead', head=(18,0,0), look=(0,-1)); act(O, b-.12, 'sit', 'tired', head=(4,0,0), look=(0,0)); act(O, tw-.15, 'sit', 'sad', head=(8,0,0), look=(0,0)); act(O, tw, 'sit', 'panic', head=(-4,0,0), torso=(10,0,0), look=(0,0)); act(O, s.dur, 'sit', 'panic', head=(-2,0,0), torso=(14,0,0), look=(0,0)); s.talk(O, 'n3', .9, 1.2)
    pg = prop((0,0,0)); box((0,0,0), (.22,.006,.29), 'white', pg); f_ = lambda t: Vector((.33,-.42,1.86+.012*math.sin(t*31))); move(pg, 'location', [(i/12, tuple(f_(i/12)+Vector((0,0,.10)))) for i in range(int(s.dur*12)+2)]); pg.rotation_euler = (D(-16),0,D(8)); hand(O, 'L', 0, s.dur, f_, (.8,.1,-.5)); hand(O, 'R', 0, s.dur, lambda t: O['torso'].matrix_world@Vector((-.20,-.28,.06)), (-.9,.2,-.4)); s.touch(O, pg)
    act(R_, 0, 'stand', 'panic', (-.80,-.68,0), 58, torso=(6,0,0), head=(-14,0,0), look=(.4,.5)); act(R_, a, 'stand', 'panic', torso=(10,0,0), head=(-16,0,0)); act(R_, s.end('n2'), 'stand', 'worried', torso=(8,0,0), head=(-14,0,0)); act(R_, tw+.1, 'stand', 'shock', torso=(-4,0,0), head=(-14,0,0)); act(R_, s.dur, 'stand', 'shock', torso=(-6,0,0), head=(-12,0,0)); s.talk(R_, 'n2', 1.1, 1.7)
    q0 = s.end('n2'); g = lambda u: u*u*(3-2*u); mv = lambda t: g(min(1, max(0, (t-q0)/.3))); mic(R_, 'L', 0, s.dur, lambda t: Vector((-.55,-.80,1.30)).lerp(Vector((-.33,-.60,1.56)), mv(t)), 'red', lambda t: (R_['head'].matrix_world@Vector((0,-.15,.05))).lerp(O['head'].matrix_world@Vector((0,-.15,.05)), mv(t)), (.3,-.5,-.8)); act(R_, 0, shR=(14,18,0), elR=(-40,0,0))
    sheets(0, s.dur, 16, 2.2, .9, 2.6); s.banner('WHAT DID WE AGREE TO?', .1, s.dur, 'LIVE'); s.sfx('wind', 0, .8); s.sfx('sting', tw, .9); s.music(b-.3, tw, .0)
    s.camera([(0,(-.55,-2.9,1.25),(-.35,0,1.52),0),(q0,(-.40,-2.55,1.35),(-.22,0,1.62),0),(b,(.10,-1.75,1.85),(.10,0,1.98),0,'s'),(tw,(.12,-1.45,1.92),(.12,0,2.04),0),(s.dur,(.12,-1.12,1.98),(.12,0,2.08),-3)], 28)
def shot_kneel(s):
    newsroom(); d_ = desk((0,0,0), 2.3, .96, 'maroon', 'gold', 'NEWS'); A, B = actor('anchor', **ANCHOR), actor('mate', **MATE); hit_, k, e = .50, s.at('n4'), s.end('n4'); P = toaster((0,-.02,1.01), 'mint', 0, s=.86); r = P['root']; b = P['b']
    move(r, 'location', [(0,(0,-.02,4.6)),(hit_-.24,(0,-.02,3.4)),(hit_,(0,-.02,1.01))], 'line'); move(b, 'scale', [(0,(.92,.92,1.16)),(hit_,(.92,.92,1.16)),(hit_+.05,(1.16,1.12,.70)),(hit_+.16,(.95,.95,1.10)),(hit_+.28,1)]); lids(P, 0, .1); lids(P, hit_+.35, .1); lids(P, hit_+.55, .55); lids(P, e, .55); lids(P, e+.12, .55, -.9, 0); lids(P, e+.40, .55, .9, 0); lids(P, e+.62, .45, 0, 0)
    v = s.lines['n4']['env']; [move(P['mouth'], 'scale', [(k+i/24, (1,1,.12+.9*w))]) for i, w in enumerate(v+[0])]; jump(d_, [hit_], .05)
    for C, x, tn, sg in ((A,-.86,10,-1),(B,.86,-10,1)):
        act(C, 0, 'stand', 'worried', (x,.56,0), tn, head=(-10,0,0), look=(0,1)); act(C, hit_-.05, 'stand', 'panic', turn=tn, head=(-26,0,0), look=(0,1)); act(C, hit_+.12, 'stand', 'scream', (x+.10*sg,.66,.05), torso=(-10,0,0), head=(-4,0,-34*sg), shL=(-100,-40,0), elL=(-70,0,0), shR=(-100,40,0), elR=(-70,0,0), look=(-sg,-.2)); act(C, k, 'stand', 'panic', (x+.08*sg,.66,0), turn=tn, torso=(-6,0,0), head=(0,0,-34*sg), shL=(-60,-20,0), elL=(-90,0,0), shR=(-60,20,0), elR=(-90,0,0), look=(-sg,-.2)); act(C, e-.05, None, 'panic', (x+.08*sg,.66,0), look=(-sg,-.2)); act(C, e+.13, 'stand', 'panic', (x+.08*sg,.80,-1.25)); act(C, s.dur, loc=(x+.08*sg,.80,-1.30))
    s.impact(hit_, 'bw', near=(0,-.1,1.2)); s.burst(hit_+.045, r=300, near=(0,-.1,1.15)); s.word('KA-CHUNK!', hit_+.045, y=430, w=640, colour='yellow', tilt=-5, dur=.62); s.sfx('fall', 0, .8); s.sfx('boom', hit_, 1.4); s.sfx('crash', hit_, .6); s.sfx('steps', e, .7); s.banner('WE BELONG TO A TOASTER', .05, s.dur); s.word('fwip', e+.05, x=130, y=560, w=140, colour='white', small=True, dur=.4); s.word('fwip', e+.10, x=600, y=560, w=140, colour='white', small=True, dur=.4); s.music(k-.35, s.dur, .0)
    s.camera([(0,(0,-2.55,1.50),(0,.3,1.44),0),(hit_,(0,-2.45,1.46),(0,.3,1.38),0),(k,(0,-2.25,1.36),(0,.2,1.32),0),(s.dur,(0,-1.75,1.36),(0,.1,1.30),0)], 28, hits=[(hit_,.45)])
def shot_weather(s):
    newsroom(); desk((0,0,0), 2.3, .96, 'maroon', 'gold', 'NEWS'); P = toaster((-.12,-.02,1.01), 'mint', 0, s=.92); a, e = s.at('n5'), s.end('n5'); g = s.at('n5',4); pop_ = e+.22; v = s.lines['n5']['env']; lids(P, 0, .5); lids(P, g-.35, .5); lids(P, g-.2, .3); lids(P, g, .62); lids(P, pop_-.04, .62); lids(P, pop_+.04, .95, 0, 0); lids(P, pop_+.55, .42, .9, 0); lids(P, s.dur, .42, 0, 0)
    [move(P['mouth'], 'scale', [(a+i/24, (1,1,.12+.95*w))]) for i, w in enumerate(v+[0])]; move(P['b'], 'rotation', [(0,(0,0,0)),(a+.3,(0,3,0)),(g-.1,(0,-3,0)),(g+.3,(4,2,0)),(pop_-.05,(0,0,0))]); move(P['b'], 'scale', [(pop_-.10,1),(pop_-.02,(1.08,1.08,.84)),(pop_+.06,(.95,.95,1.12)),(pop_+.2,1)]); move(P['lever'], 'location', [(0,(.445,0,.22)),(pop_-.02,(.445,0,.22)),(pop_+.03,(.445,0,.48))]); L_ = s.cut+.1
    move(P['slices'][1], 'location', [(0,(0,.095,-.12)),(pop_,(0,.095,-.12)),(pop_+.10,(0,.095,.32)),(pop_+.22,(0,.095,.20))]); land = pop_+.62; f0 = P['slices'][0]; x1, z1 = .62, 1.415; f1 = lambda u: (x1/.92*0+ (.74/.92)*u, -.095*(1-u), -.12+.346*u+2.6*u*(1-u))
    move(f0, 'location', [(0,(0,-.095,-.12)),(pop_,(0,-.095,-.12))]+[(pop_+(land-pop_)*i/12, f1(i/12)) for i in range(1,13)], 'line'); move(f0, 'rotation', [(pop_,(0,0,0)),(land,(0,360,0))], 'line')
    B = actor('mate', **MATE); act(B, 0, 'stand', 'worried', (.64,.62,-1.30), 0); up = pop_+.05; act(B, up, 'stand', 'worried', (.64,.62,-1.30), 0, head=(-20,0,0)); act(B, up+.3, 'stand', 'worried', (.64,.48,-.40), 0, head=(-10,0,-10), look=(-.6,.6)); act(B, land, 'stand', 'worried', (.64,.48,-.40), head=(-6,0,-6), look=(-.5,.2)); act(B, land+.3, 'stand', 'happy', (.64,.48,-.40), head=(8,0,0), look=(0,-.5)); act(B, s.dur, 'stand', 'happy', (.64,.48,-.40), head=(4,0,-14), look=(-.6,0))
    pl = prop((.62,.02,1.10)); Bag().cyl((0,0,0),(0,0,.02),.12,.21,28).make('plate', m_['white'], pl); move(pl, 'location', [(0,(.62,.62,.55)),(up,(.62,.62,.55)),(up+.2,(.62,.50,1.30)),(up+.34,(.62,.10,1.397)),(land,(.62,.02,1.397)),(land+.07,(.62,.02,1.357)),(land+.2,(.62,.02,1.397))]); hand(B, 'L', 0, s.dur, lambda t: pl.matrix_world@Vector((.17,.06,-.005)), (.8,.2,-.4)); hand(B, 'R', 0, s.dur, lambda t: pl.matrix_world@Vector((-.17,.06,-.005)), (-.8,.2,-.4)); s.touch(B, pl); s.touch(B, P)
    move(f0, 'location', [(land+.07,(.74/.92,0,.226-.043)),(land+.2,(.74/.92,0,.226))], 'line')
    s.banner('TODAY: GOLDEN BROWN', .05, s.dur, 'WEATHER'); s.word('DING!', pop_, x=250, y=440, w=330, colour='yellow', tilt=-10, dur=.7); s.sfx('ding', pop_, 1.4); s.sfx('spring', pop_, .5); s.sfx('pop', land, .7); s.music(g-.4, pop_, .15)
    s.camera([(0,(.0,-1.95,1.42),(-.10,0,1.36),0),(g,(-.05,-1.45,1.40),(-.10,0,1.36),0),(pop_,(-.02,-1.55,1.42),(-.06,0,1.38),0),(pop_+.35,(.18,-2.25,1.50),(.16,0,1.48),0,'out'),(s.dur,(.18,-2.1,1.48),(.18,0,1.46),0)], 28, hits=[(pop_,.10)])
def shot_show(s):
    showroom(); letters('$10,000,000', .78, 'yellow', (0,2.40,2.72), (90,0,0), None, 'bangers.ttf'); H_, A = actor('host', **SHOWMAN), actor('player', **PLAYER); e = s.end('g1'); j = s.at('g1',4); ch = chair((.52,.55,.24), -8, 'gold'); rod((.52,.50,0),(.52,.50,.24),.62,'white',None,.58); s.touch(A, ch)
    act(A, 0, 'sit', 'smug', (.52,.40,.24-.40), -8, head=(0,0,-10), look=(-.6,0)); act(A, j, 'sit', 'happy', (.52,.40,-.16), -8, head=(-6,0,0), look=(0,0)); act(A, s.dur, 'sit', 'smug', (.52,.40,-.16), -8, head=(0,6,0), look=(0,0))
    act(H_, 0, 'stand', 'happy', (-.50,-.10,0), 8, torso=(6,0,0), head=(-6,0,0)); act(H_, s.at('g1',1), torso=(12,0,0), head=(-10,6,0)); act(H_, j-.1, torso=(-6,0,0), head=(-4,-6,0)); act(H_, j+.3, turn=26, torso=(6,0,0), head=(0,0,10)); act(H_, e, turn=26, torso=(4,0,0), head=(0,0,-24)); s.talk(H_, 'g1', 1.1, 1.7); mic(H_, 'R', 0, s.dur, lambda t: H_['head'].matrix_world@Vector((-.05,-.27,-.045)), 'yellow', None, (-.9,.1,-.5)); g = lambda u: u*u*(3-2*u); hand(H_, 'L', 0, s.dur, lambda t: H_['torso'].matrix_world@Vector((.30,-.12,.62)).lerp(Vector((.42,-.22,.34)), g(min(1, max(0, (t-j)/.3)))), (.8,.2,-.5))
    confetti(0, s.dur, 46); s.sfx('tada', .02, .9); s.word('$$$', .25, x=590, y=450, w=170, colour='green', tilt=12, dur=.9, small=True); s.word('$$$', .55, x=130, y=520, w=150, colour='green', tilt=-12, dur=.9, small=True); s.sfx('ding', .25, .7)
    s.camera([(0,(-.02,-3.0,1.2),(.02,.3,1.50),0),(j,(-.12,-2.35,1.3),(-.02,.2,1.42),-3),(s.dur,(.12,-2.1,1.35),(.06,.2,1.36),0)], 28)
def shot_easy(s):
    showroom(True); ch = chair((0,.15,.24), 0, 'gold'); rod((0,.10,0),(0,.10,.24),.62,'white',None,.58); A = actor('player', **PLAYER); s.touch(A, ch); e = s.end('g2'); spot((0,0,1.2), (-.4,-2.2,3.2), 300)
    act(A, 0, 'sit', 'smug', (0,0,-.16), 0, torso=(-4,0,0), head=(-6,0,0), look=(0,0)); act(A, s.at('g2'), 'sit', 'smug', torso=(0,0,0), head=(-2,8,0)); act(A, e+.1, 'sit', 'smug', torso=(-6,0,0), head=(-6,0,0)); act(A, e+.30, 'sit', 'closed', torso=(-6,0,0), head=(2,0,0)); act(A, s.dur, 'sit', 'closed', torso=(-6,0,0), head=(4,0,0)); s.talk(A, 'g2', 1.0, 1.0)
    scoreboard('10', (.42,1.5,2.36), .56); s.sfx('stamp', e+.32, 1.0); s.music(e+.25, s.dur, .0); s.word('CLUNK', e+.32, x=560, y=470, w=190, colour='white', small=True, dur=.4)
    s.camera([(0,(.12,-2.1,1.32),(0,0,1.30),0),(s.dur,(0,-1.45,1.36),(0,0,1.32),0)], 30)
def shot_thought(s):
    showroom(True); ch = chair((0,.15,.24), 0, 'gold'); rod((0,.10,0),(0,.10,.24),.62,'white',None,.58); A = actor('player', **PLAYER); s.touch(A, ch); a, b, c, e = s.at('g3'), s.end('g3'), s.at('g4'), s.end('g4'); w = s.at('g3',3); spot((0,0,1.2), (-.4,-2.2,3.2), 260)
    act(A, 0, 'sit', 'closed', (0,0,-.16), 0, head=(4,0,0)); act(A, .5, 'sit', 'smug', head=(2,0,0), look=(0,0)); act(A, a+.15, 'sit', 'neutral', head=(0,0,6), look=(.9,.1)); act(A, w, 'sit', 'worried', head=(0,0,14), look=(1,.1)); act(A, b, 'sit', 'worried', head=(0,0,0), look=(.6,0)); act(A, c, 'sit', 'worried', head=(2,0,0), look=(0,0)); act(A, s.at('g4',2), 'sit', 'panic', head=(-4,0,0), look=(0,0)); act(A, e, 'sit', 'panic', torso=(-6,0,0), head=(-8,0,0), look=(0,0)); act(A, s.dur, 'sit', 'scream', torso=(-10,0,0), head=(-12,0,0), look=(0,0))
    I = actor('imp', **{**PLAYER, 'top': 'pinkc', 'pants': 'pinkc', 'shoes': 'pinkc'}); z = .30; I['root'].scale = (z,z,z); X, Y, Z = .37, -.06, 1.24; cl = puff((X,Y,Z-.03), .070, 5, 12); s.touch(I, A); k = Bag(); [k.cyl((x*.075,-.02,.31), (x*.115,-.03,.44), .030, .004, 10) for x in (-1,1)]; k.make('horn', m_['red'], I['head']); [Bag().ball((.20*q,.10,.30), .19, (1.1,.16,1.2), 14, 10).make('wing', m_['sky'], I['torso']) for q in (-1,1)]
    act(I, 0, 'stand', 'smug', (.12,-.02,1.40), -40); act(I, .30, 'stand', 'smug', (.12,-.02,1.40), -40); act(I, .62, 'stand', 'happy', (X,Y,Z), -48); move(I['root'], 'scale', [(0,.001),(.28,.001),(.44,z*1.15),(.60,z)]); move(cl, 'scale', [(0,.001),(.36,.001),(.60,1)]); cl.location = (0,0,0)
    act(I, a, 'stand', 'happy', turn=-52, torso=(16,0,0), head=(0,0,0)); act(I, b, 'stand', 'happy', turn=-52, torso=(10,0,0)); act(I, c, 'stand', 'smug', turn=-52, torso=(22,0,0), head=(-6,0,0)); act(I, e, 'stand', 'happy', turn=-30, torso=(4,0,0), head=(-6,0,0)); act(I, s.dur, 'stand', 'happy', turn=-20, torso=(0,0,0)); s.talk(I, 'g3', .95, 1.4); s.talk(I, 'g4', 1.0, 1.6)
    for i in range(int((b-w)/.13)): act(I, w+i*.13, shL=(-165,-18+36*(i%2),0), elL=(-10,0,0))
    act(I, b+.2, shL=(4,-10,0), elL=(-16,0,0)); s.word('pop', .30, x=520, y=440, w=130, colour='white', small=True, dur=.5); s.sfx('pop', .30, 1.4)
    for i in range(2): s.sfx('tick', .05+i*.5, 1.0)
    s.sfx('heartbeat', c+.2, 1.0); s.sfx('heartbeat', e+.05, 1.4); s.music(0, s.dur, .0); s.focus(e, s.dur, 330, 560, .9); s.sfx('rise', e+.05, .8)
    scoreboard('10', (.42,1.5,2.36), .56); s.camera([(0,(.02,-1.60,1.44),(.10,0,1.42),0),(a,(.14,-1.35,1.48),(.17,0,1.44),0),(b,(.14,-1.22,1.48),(.17,0,1.45),0),(e,(.10,-1.12,1.46),(.13,0,1.44),0),(s.dur,(.02,-.92,1.42),(.02,0,1.42),-5,'in')], 30)
def shot_launch(s):
    showroom(); go = .30; up = go+.42; H_ = actor('host', **SHOWMAN); ch = chair((.45,.55,.24), 0, 'gold'); rod((.45,.50,0),(.45,.50,.24),.62,'white',None,.58); A = actor('player', **PLAYER); s.touch(A, ch); a, e = s.at('g5'), s.end('g5'); R_ = [(0,0),(go,0),(go+.10,.10),(go+.22,.75),(up,3.4),(up+.12,5.2)]
    box((-1.80,1.2,3.62), (3.4,5.0,.12), 'maroon'); box((2.75,1.2,3.62), (3.4,5.0,.12), 'maroon'); box((.45,2.50,3.62), (1.2,2.5,.12), 'maroon'); box((.45,-.75,3.62), (1.2,1.3,.12), 'maroon'); lid_ = [box((0,0,0), (.36,.34,.10), 'grey') for i in range(6)]; g = random.Random(8)
    for i, o in enumerate(lid_): x, y = .45+(-.40+.40*(i%3)), .30+.62*(i//3)-.02; move(o, 'location', [(0,(x,y,3.62)),(up-.02,(x,y,3.62)),(up+.16,(x+g.uniform(-.4,.4),y,4.6)),(up+.55,(x+.25+.12*i,y+.1,2.6)),(up+.90,(x+.35+.16*i,y-.25-.12*i,.06 if x+.35+.16*i > 1.15 or y < .2 else .30))], 'line'); move(o, 'rotation', [(up,(0,0,0)),(up+.90,(g.uniform(200,400),0,g.uniform(-90,90)))], 'line')
    act(A, 0, 'sit', 'scream', (.45,.40,-.16), 0, torso=(-6,0,0), head=(-10,0,0)); [act(A, t, loc=(.45,.40,-.16+z)) for t, z in R_]; [hand(A, sd, 0, s.dur, (lambda k: lambda t: A['torso'].matrix_world@Vector((k*(.36+.03*math.sin(t*40)),-.10,.74)))(k), (k*.9,.2,-.3)) for sd, k in (('L',1),('R',-1))]; move(ch, 'location', [(t,(.45,.55,.24+z)) for t, z in R_]); fl = empty('fl', (0,0,0), ch); [rod((x,0,.02),(x,0,-.55),.10,c,fl,.01) for x, c in ((-.14,'glow'),(.14,'glow'),(0,'red'))]; move(fl, 'scale', [(0,.001),(go,1)], 'hold')
    for i in range(7): o = puff((0,0,0), .22, i+3, 8); t = go+.03+i*.03; p = (.45+(-1)**i*.12*i, .35-.05*i, .30); move(o, 'location', [(0,p),(t,p),(s.dur,(p[0]*1.25-.1,p[1],p[2]+.5))]); move(o, 'scale', [(0,.001),(t,.001),(t+.22,1.0),(t+1.1,.001)])
    act(H_, 0, 'stand', 'happy', (-.62,.0,0), 40, head=(0,0,20), look=(.8,0)); act(H_, go+.1, 'stand', 'shock', turn=40, head=(0,0,20), look=(.8,0)); act(H_, up, 'stand', 'shock', turn=36, head=(-34,0,10), torso=(-8,0,0), look=(.4,1)); act(H_, a-.12, 'stand', 'shock', turn=30, head=(-30,0,10), torso=(-6,0,0), look=(.4,1)); act(H_, a+.08, 'stand', 'happy', turn=8, head=(-6,0,0), torso=(8,0,0), look=(0,0)); act(H_, s.at('g5',2), 'stand', 'happy', turn=8, head=(-10,6,0), torso=(-4,0,0)); act(H_, e, 'stand', 'happy', turn=8, head=(-6,0,0), torso=(4,0,0)); act(H_, s.dur, 'stand', 'happy', turn=8, head=(-4,0,0)); s.talk(H_, 'g5', 1.1, 1.7); mic(H_, 'R', 0, s.dur, lambda t: H_['head'].matrix_world@Vector((-.05,-.27,-.045)), 'yellow', None, (-.9,.1,-.5)); g_ = lambda u: u*u*(3-2*u); hand(H_, 'L', 0, s.dur, lambda t: H_['torso'].matrix_world@Vector((.24,-.05,-.10)).lerp(Vector((.34,-.10,.78)), g_(min(1, max(0, (t-a)/.25)))), (.8,.2,-.5))
    confetti(a, s.dur, 70, top=3.3); scoreboard('9', (.42,1.9,2.42), .62); s.impact(go+.06, 'yel', near=(.45,.4,.5)); s.word('AAAAAAH!', go+.10, x=470, y=430, w=430, colour='yellow', tilt=-10, dur=.7, rise=300); s.word('KRASH!', up, x=420, y=400, w=480, colour='red', tilt=6, dur=.6); s.burst(up, r=230, near=(.45,.3,3.5)); s.sfx('boom', go+.03, 1.4); s.sfx('whoosh', go+.05, 1.2); s.sfx('crash', up, 1.2); s.sfx('hit', up+.90, .8); s.sfx('tada', a-.05, .8); s.music(0, a-.1, .0)
    s.camera([(0,(.05,-3.1,1.25),(.0,.3,1.35),0),(go,(.05,-3.3,1.15),(.0,.3,1.40),0),(up,(.05,-3.7,.95),(.0,.3,2.05),0,'out'),(a-.05,(.0,-3.1,1.05),(-.02,.3,1.65),0),(e,(-.12,-2.25,1.30),(-.14,.2,1.46),0),(s.dur,(-.12,-2.15,1.30),(-.14,.2,1.46),0)], 26, hits=[(go+.05,.4),(up,.35)])
