"""The reference episode: three ordinary problems, told as television. Every joke starts from something everybody has lived through."""
EP = {
 'title': 'He slapped both knees', 'end': '',
 'channels': [
  {'no': 9, 'name': 'Dad Planet', 'look': 'documentary', 'sky': 'dusk'},
  {'no': 44, 'name': 'Buy It Now TV', 'look': 'sale', 'sky': 'rays_yellow'},
  {'no': 2, 'name': 'Tiny Crimes Court', 'look': 'court', 'sky': 'dark'}],
 'cast': {
  'nature': 'Elderly British man narrating a wildlife documentary, warm, breathy, close to the microphone, unhurried, full of quiet wonder, received pronunciation.',
  'announcer': 'American man in his forties, 1990s TV infomercial announcer, deep booming radio voice, huge fake enthusiasm, big smile in the voice, fast.',
  'worker': 'Young American man in his twenties, light tenor voice, stressed office worker, desperate and out of breath.',
  'printer': 'Male, extremely low, gravelly, bored and unimpressed, slow monotone, like a clerk who has hated his job for thirty years.',
  'judge': 'Older American woman, sixty, stern courtroom judge, low husky voice, sharp, dry, commanding, slight Southern accent, not in the mood.',
  'texter': 'Young American man, soft mumbling voice, guilty, embarrassed, small.',
  'bailiff': 'Big American man, deep, flat, polite, completely deadpan.'},
 'lines': [
  {'id': 'd1', 'who': 'nature', 'text': 'He has slapped both knees.', 'tone': 'hushed and excited, as if a rare animal just moved'},
  {'id': 'd2', 'who': 'nature', 'text': 'This means he is leaving.', 'tone': 'hushed, explaining, sure of himself'},
  {'id': 'd3', 'who': 'nature', 'text': 'Two hours later, he has reached the door.', 'tone': 'quiet pride, as if after a long migration'},
  {'id': 'd4', 'who': 'nature', 'text': 'Experts call this... halfway.', 'tone': 'dry, deadpan, a pause before the last word'},
  {'id': 'p1', 'who': 'announcer', 'text': 'Late for work? Need to print one page?', 'tone': 'shouting with joy, fast'},
  {'id': 'p2', 'who': 'announcer', 'text': 'Meet the printer that can smell fear!', 'tone': 'huge dramatic reveal, shouting'},
  {'id': 'p3', 'who': 'worker', 'text': "Please. It's one page.", 'tone': 'begging, close to tears'},
  {'id': 'p4', 'who': 'printer', 'text': "I'm out of cyan.", 'tone': 'slow, bored, final'},
  {'id': 'p5', 'who': 'worker', 'text': "But it's black and white!", 'tone': 'screaming in despair'},
  {'id': 'p6', 'who': 'printer', 'text': 'Cyan.', 'tone': 'even slower, enjoying it'},
  {'id': 'c1', 'who': 'judge', 'text': 'You texted: on my way.', 'tone': 'reading evidence aloud, disgusted'},
  {'id': 'c2', 'who': 'judge', 'text': 'Where were you?', 'tone': 'slow, dangerous'},
  {'id': 'c3', 'who': 'texter', 'text': 'In the shower.', 'tone': 'tiny, ashamed, almost a whisper'},
  {'id': 'c4', 'who': 'judge', 'text': 'Where is the jury?', 'tone': 'tired, impatient'},
  {'id': 'c5', 'who': 'bailiff', 'text': 'Five minutes away.', 'tone': 'flat, polite'},
  {'id': 'c6', 'who': 'judge', 'text': 'Welp.', 'tone': 'a sigh, giving up, about to stand and go home'}],
 'shots': [
  {'id': 'slap', 'ch': 9, 'say': ['d1'], 'pre': .75, 'post': .25},
  {'id': 'sitback', 'ch': 9, 'say': ['d2'], 'pre': .35, 'post': 1.15, 'whip': [0, .5]},
  {'id': 'door', 'ch': 9, 'say': ['d3'], 'pre': .30, 'post': .25, 'whip': [1, 0]},
  {'id': 'halfway', 'ch': 9, 'say': ['d4'], 'pre': .15, 'post': 1.1},
  {'id': 'late', 'ch': 44, 'say': ['p1'], 'pre': .10, 'post': .15},
  {'id': 'reveal', 'ch': 44, 'say': ['p2'], 'pre': .10, 'post': .95, 'whip': [1, 0]},
  {'id': 'beg', 'ch': 44, 'say': ['p3', 'p4'], 'pre': .15, 'gap': .55, 'post': .35, 'sky': 'rays_red'},
  {'id': 'scream', 'ch': 44, 'say': ['p5'], 'pre': .05, 'post': .20, 'sky': 'rays_red'},
  {'id': 'cyan', 'ch': 44, 'say': ['p6'], 'pre': .65, 'post': 1.75, 'sky': 'rays_red'},
  {'id': 'evidence', 'ch': 2, 'say': ['c1'], 'pre': .15, 'post': .25},
  {'id': 'towel', 'ch': 2, 'say': ['c2', 'c3'], 'pre': .10, 'gap': .60, 'post': 1.05, 'whip': [1, 0]},
  {'id': 'jury', 'ch': 2, 'say': ['c4', 'c5'], 'pre': .10, 'gap': .45, 'post': .35, 'whip': [1, 0]},
  {'id': 'showers', 'ch': 2, 'say': [], 'min': 1.75, 'whip': [1, 0]},
  {'id': 'welp', 'ch': 2, 'say': ['c6'], 'pre': .45, 'post': .42}],
}
# ---- shots
DAD = dict(skin='peach', top='green', trim='white', pants='navy', hair='tufts', hairc='brown', stache=True, nose=.030)
MUM = dict(skin='peach', top='red', pants='navy', hair='bob', hairc='hairo', shoes='red')
HOST = dict(skin='tan', top='yellow', pants='teal', hair='bun', hairc='hairb', shoes='white')
GUY = dict(skin='lemon', top='white', trim='blue', pants='navy', hair='quiff', hairc='hairo', tie='red')
JUDGE = dict(skin='mint', top='black', trim='gold', pants='black', hair='bun', hairc='hairw', nose=.028)
KID = dict(skin='pinkc', bare=True, hair=None, nose=.026)
def living():
    room('teal', 'teal2', 'brown', None, 7, 1.7); lights('warm'); box((0,-.4,.01), (3.4,2.2,.02), 'maroon'); lamp((-1.45,.9,0)); frame((-.55,1.62,2.05), .75, .95, 'gold', 'orange'); window((1.35,1.62,1.95)); plant((1.75,1.1,0), 1.2)
def blah(s, a, b, x, y, w=120):
    t = a; i = 0
    while t < b: s.word(('blah','blah blah','and THEN','blah')[i%4], t, x=x+(i%3)*46-40, y=y-(i%2)*52, w=w+(i%4 == 1)*70, colour=('white','yellow','cyan')[i%3], tilt=(-8,7,-4)[i%3], dur=.55, small=True, rise=60); t += .30; i += 1
def courtroom():
    room('maroon', 'brown', 'cream', 'brown', 8, 2.2, 4.6); lights('court')
    for x in (-2.3,2.3): rod((x,1.8,0),(x,1.8,4.4),.20,'cream')
def office():
    room('blue', 'navy', 'grey', None, 7, 1.7, 3.8, 'white'); lights('office'); window((-1.35,1.62,1.95), 1.1, 1.2, 'glowc'); table((0,.35,0), 1.5, .95, .62, 'white')
def shot_slap(s):
    living(); couch((0,.45,0), 'orange', 'yellow'); D_ = actor('dad', **DAD)
    act(D_, 0, 'sit', 'stern', (0,.25,-.36), 0, torso=(20,0,0), head=(-10,0,0)); act(D_, .10, torso=(30,0,0), head=(-14,0,0)); act(D_, .35, torso=(20,0,0), head=(-10,0,0)); act(D_, 1.0, 'sit', 'stern', torso=(16,0,0), head=(-8,0,0), look=(-.6,0)); act(D_, 1.5, look=(.6,0)); act(D_, s.dur, torso=(24,0,0), head=(-14,0,0), look=(0,0))
    k = lambda sg: (lambda t: (sg*.17, -.24, .60+(.34*(1-min(1,max(0,t-.02)/.06)) if t < .09 else .07*math.exp(-(t-.09)*9)*abs(math.cos((t-.09)*22)))))
    hand(D_, 'L', 0, s.dur, k(1), (.9,.1,.3)); hand(D_, 'R', 0, s.dur, k(-1), (-.9,.1,.3))
    tb = table((.95,-.55,0), .7, .5, .44); m = mug((.95,-.55,.47)); jump(m, [.09], .22); jump(tb, [.09], .05); lp_ = lamp((-1.45,.4,0), 'orange'); jump(lp_, [.10], .12)
    s.impact(.08, 'yellow' if False else 'yel', near=(0,-.24,.62)); s.burst(.125, r=330, near=(0,-.24,.60)); s.word('THWAP!', .125, y=330, w=660, colour='red', tilt=-7, dur=.95); s.sfx('slap', .08, 1.5); s.sfx('boom', .08, .8); s.sfx('rattle', .2, .5); s.music(0, .75)
    s.camera([(0,(0,-1.35,.70),(0,-.1,.86),0),(.12,(0,-1.22,.66),(0,-.1,.84),0,'in'),(.8,(.05,-1.45,.76),(0,-.05,.92),-2,'out'),(s.dur,(.08,-1.25,.86),(0,0,1.0),2)], 26, hits=[(.08,.4)])
def shot_sitback(s):
    living(); couch((0,.45,0), 'orange', 'yellow'); D_, M, H = actor('dad', **DAD), actor('mum', **MUM), actor('host', **HOST); up = s.end('d2')-.45
    act(D_, 0, 'sit', 'neutral', (-.45,.25,-.36), 0, torso=(26,0,0), head=(-10,0,0)); act(D_, up, 'sit', 'neutral', (-.45,.12,-.20), torso=(34,0,0), head=(-20,0,0)); act(D_, up+.22, torso=(34,0,0), head=(-14,0,34), look=(1,0), loc=(-.45,.12,-.20)); act(D_, up+.55, 'sit', 'tired', (-.45,.12,-.20), torso=(34,0,0), head=(0,0,34)); act(D_, up+1.35, 'sit', 'dead', (-.45,.25,-.36), torso=(2,0,0), head=(10,0,0))
    act(M, 0, 'sit', 'happy', (.42,.25,-.36), 42, head=(0,0,0))
    for i in range(int(s.dur/.24)+1): act(M, i*.24, 'sit', 'happy', torso=(4+5*(i%2),0,0), head=(6*(i%2),4*(-1)**i,0), shL=(-50-26*(i%2),-10,0), elL=(-70+20*(i%2),0,0), shR=(-34-20*((i+1)%2),10,0), elR=(-80,0,0), mouth=None)
    for i in range(int(s.dur/.10)): act(M, i*.10); M['mouth'].scale = (1,1,.3+.9*(i%2)); M['mouth'].keyframe_insert('scale', frame=T(i*.10))
    chair((1.25,-.45,0), 118, 'yellow'); act(H, 0, 'sit', 'happy', (1.22,-.45,-.40), -62)
    for i in range(int(s.dur/.4)+1): act(H, i*.4, 'sit', 'happy', head=(10*(i%2),0,0))
    blah(s, .1, s.dur-.1, 510, 430); s.sfx('creak', up-.3, .8); s.sfx('creak', up+.7, .9); s.word('fwump.', up+1.25, x=200, y=700, w=190, colour='white', small=True, dur=.6); s.sfx('hit', up+1.25, .45)
    s.camera([(0,(.05,-3.0,1.25),(.10,0,.98),0),(up,(-.05,-2.6,1.22),(.02,0,1.02),0),(s.dur,(-.15,-2.05,1.15),(-.10,0,.98),0)], 30)
def shot_door(s):
    room('teal', 'teal2', 'brown', None, 7, 1.2); lights('warm'); door((0,1.05,0), 'red'); frame((-1.35,1.12,1.9), .6, .8, 'gold', 'sky'); plant((1.5,.8,0), 1.3); D_, M, H = actor('dad', **DAD), actor('mum', **MUM), actor('host', **HOST); beard(D_, 'hairw', 1.25)
    act(D_, 0, 'stand', 'dead', (-.52,.25,0), 0, head=(6,0,0), shR=(-40,8,0), elR=(-92,0,0)); act(D_, s.dur, 'stand', 'dead', (-.52,.25,0), head=(9,4,0), shR=(-40,8,0), elR=(-92,0,0))
    coat = Bag().loft([(0,.13,.05,0,0),(-.25,.17,.06,0,0),(-.62,.20,.07,0,0)], 16).make('coat', m_['blue'], D_['elR']); coat.location = (0,-.05,-.14); coat.rotation_euler = (D(118),0,0)
    web = Bag(); [web.cyl((-.52+.13*math.cos(a), .20, 1.62+.16*math.sin(a)), (-1.02, .95, 2.05+.12*i), .004, n=5) for i, a in enumerate((.4,1.2,2.0,2.8))]; web.make('web', m_['white']); sp = ball((-.80,.55,1.72), .035, 'black'); move(sp, 'location', [(0,(-.80,.55,1.95)),(s.dur,(-.80,.55,1.45))]); rod((-.80,.55,1.2),(-.80,.55,2.4),.003,'white')
    act(M, 0, 'stand', 'happy', (.28,.1,0), 52); act(H, 0, 'stand', 'happy', (1.05,-.15,0), -56)
    for i in range(int(s.dur/.24)+1): act(M, i*.24, torso=(4+5*(i%2),0,0), head=(6*(i%2),5*(-1)**i,0), shL=(-50-30*(i%2),-14,0), elL=(-70,0,0), shR=(-30-24*((i+1)%2),14,0), elR=(-84,0,0)); act(H, i*.24, head=(9*((i+1)%2),0,0), shL=(-20-30*((i//2)%2),-10,0), elL=(-80,0,0))
    for i in range(int(s.dur/.10)): M['mouth'].scale = (1,1,.3+.9*(i%2)); M['mouth'].keyframe_insert('scale', frame=T(i*.10)); H['mouth'].scale = (1,1,.3+.7*((i//3)%2)); H['mouth'].keyframe_insert('scale', frame=T(i*.10))
    s.word('2 HOURS LATER', .02, y=330, w=560, colour='white', tilt=-3, dur=1.1); blah(s, .3, s.dur-.1, 500, 420); s.sfx('bell', 0, .6)
    s.camera([(0,(.15,-3.3,1.4),(.18,0,1.18),0),(s.dur,(-.05,-2.6,1.4),(.02,0,1.24),0)], 30)
def shot_halfway(s):
    room('teal', 'teal2', 'brown', None, 7, 1.2); lights('warm'); door((.62,1.05,0), 'red'); D_ = actor('dad', **DAD); beard(D_, 'hairw', 1.25); e = s.end('d4')
    act(D_, 0, 'stand', 'tired', (0,.25,0), 0, head=(8,0,0)); act(D_, s.at('d4',3), 'stand', 'tired', head=(6,0,0)); act(D_, e+.12, 'stand', 'dead', head=(0,0,0), look=(0,0)); act(D_, e+.30, 'stand', 'panic', head=(-6,0,0)); act(D_, e+.62, 'stand', 'panic', head=(-6,0,-26), look=(-1,0)); act(D_, s.dur, 'stand', 'scream', head=(-12,0,-26), look=(-1,0))
    sp = ball((.10,-.02,1.95), .030, 'black'); move(sp, 'location', [(0,(.13,-.02,2.05)),(e,(.13,-.02,1.58)),(e+.2,(.13,-.02,2.2))]); st = rod((0,0,0),(0,0,1),.003,'white'); st.location = (.13,-.02,2.0)
    s.word('OH! ONE MORE THING!', e+.16, y=260, w=670, colour='yellow', tilt=-5, dur=1.0, shake=3); s.sfx('sting', e+.16, .9); s.music(e+.05, s.dur)
    s.camera([(0,(.05,-1.15,1.55),(0,0,1.50),0),(e,(.02,-.85,1.55),(0,0,1.53),0),(e+.25,(0,-1.0,1.52),(0,0,1.56),-4,'out'),(s.dur,(0,-.92,1.52),(0,0,1.56),-5)], 30, hits=[(e+.16,.10)])
def shot_late(s):
    lights('show'); floor('blue', 'sky', .7); G_ = actor('guy', **GUY); sweat(G_, .2, s.dur, 6); mv = s.dur
    for i in range(int(s.dur/.17)+2):
        r = i%2; P_ = POSES['run']; q = {k[:2]+('R' if k[2] == 'L' else 'L'): v for k, v in P_.items() if len(k) == 3} if r else {k: v for k, v in P_.items() if len(k) == 3}; act(G_, i*.17, None, 'panic', (0,.0,.10*(i%2)), 0, torso=(16,6*(-1)**i,0), head=(-12,5*(-1)**i,0), **{k: v for k, v in q.items() if k[:2] not in ('sh','el','wr')}); 
    hand(G_, 'L', 0, s.dur, on_head(G_, 'L'), (.95,.1,.2)); hand(G_, 'R', 0, s.dur, on_head(G_, 'R'), (-.95,.1,.2))
    c = clock((-.95,1.0,2.35), 8, 59, .42); [move(c, 'rotation', [(i*.12,(0,9*(-1)**i,0))]) for i in range(int(s.dur/.12)+1)]
    for i in range(7):
        o = box((0,0,0), (.22,.006,.30), 'white'); x = -1.1+.37*i; move(o, 'location', [(0,(x,.4,2.9+.3*(i%3))),(s.dur,(x+.3,.2,.1+.3*(i%2)))], 'line'); move(o, 'rotation', [(0,(0,0,40*i)),(s.dur,(300,200+30*i,90))], 'line')
    for i in range(int(s.dur/.36)): s.word('RING!' if i%2 == 0 else 'AAA!', .15+i*.36, x=(170,560)[i%2], y=(330,430)[i%2], w=190, colour=('yellow','red')[i%2], tilt=(-10,9)[i%2], dur=.34, small=True)
    s.sfx('run', 0, .5); s.sfx('run', 1.1, .5); s.sfx('bell', .15, .35)
    s.camera([(0,(.1,-2.7,.8),(-.05,0,1.42),4),(s.dur,(-.1,-1.8,.95),(-.03,0,1.47),-4)], 27, shake=.03)
def shot_reveal(s):
    lights('show'); floor('red', 'yellow', .7); rod((0,0,0),(0,0,.42),1.05,'gold',None,.95); rod((0,0,.42),(0,0,.50),.98,'white'); P_ = printer((0,0,.50)); b = P_['b']; e = s.end('p2'); sn = s.at('p2',5)
    move(b, 'scale', [(0,(.1,.1,.1)),(.16,(1.18,1.18,.8)),(.30,(.92,.92,1.15)),(.42,1)]); lids(P_, .0, .0); lids(P_, .75, .0); lids(P_, .95, .45, 0, 0); lids(P_, e, .45, 0, 0); lids(P_, e+.10, .45, -.9, 0); lids(P_, e+.45, .45, .9, 0); lids(P_, e+.60, .38, 0, 0)
    for t in (e+.02, e+.30): move(b, 'rotation', [(t,(0,0,0)),(t+.12,(-9,0,0)),(t+.24,(0,0,0))])
    for i in range(10): a = i*.628; o = rod((1.5*math.cos(a),.9+.2*math.sin(a*2),0),(1.5*math.cos(a),.9+.2*math.sin(a*2),.02),.05,'white')
    s.focus(0, e, 360, 700, .6); s.sfx('tada', .02, 1); s.word('NEW!', .25, x=170, y=390, w=220, colour='green', tilt=-14, dur=1.5); s.word('sniff', e+.02, x=210, y=520, w=190, colour='white', small=True, dur=.4); s.word('sniff', e+.30, x=520, y=470, w=190, colour='white', small=True, dur=.5); s.sfx('sniff', e+.0, 1.2); s.music(e-.05, s.dur)
    s.camera([(0,(0,-4.4,1.9),(0,0,1.05),0),(.45,(.0,-3.2,1.2),(0,0,1.05),0,'out'),(e,(-.25,-2.7,1.15),(0,0,1.05),-3),(s.dur,(0,-1.75,1.2),(0,0,1.12),0)], 27)
def shot_beg(s):
    office(); P_ = printer((0,.38,.65)); G_ = actor('guy', **GUY); a, b, e = s.end('p3'), s.at('p4'), s.end('p4')
    act(G_, 0, 'beg', 'worried', (-.42,-.62,-.44), 158, head=(-16,0,0)); act(G_, .3, 'beg', torso=(8,0,0), head=(-24,0,0)); act(G_, a, 'beg', torso=(-2,0,0), head=(-18,6,0)); act(G_, e, 'beg', torso=(-6,0,0), head=(-14,0,0))
    lids(P_, 0, .5, -.6, -.6); lids(P_, a+.12, .5, -.6, -.6); lids(P_, a+.32, .3, -.6, -.7); lids(P_, b, .5, 0, -.5); lids(P_, e, .5, 0, -.5); lids(P_, s.dur, .3, 0, -.6); r = s.lines['p4']['env']
    for i in range(len(r)): v = r[i]; P_['b'].scale = (1+.02*v,1,1+.07*v); P_['b'].keyframe_insert('scale', frame=T(b+i/24))
    move(P_['lamp'], 'scale', [(b-.05,1),(b,1.6),(b+.2,1),(b+.4,1.6),(b+.6,1)]); s.sfx('buzz', b-.32, .8); s.word('beep.', b-.32, x=180, y=470, w=150, colour='red', small=True, dur=.45); s.music(a, s.dur, .12)
    s.camera([(0,(.95,-1.95,1.42),(-.12,.1,1.05),0),(a,(.80,-1.75,1.35),(-.12,.1,1.08),0),(b-.05,(.12,-1.35,1.28),(0,.3,1.18),0,'out'),(s.dur,(.05,-1.12,1.24),(0,.3,1.18),0)], 28)
def shot_scream(s):
    lights('show'); G_ = actor('guy', **GUY); sweat(G_, 0, s.dur, 6); e = s.dur
    act(G_, 0, 'stand', 'scream', (0,0,0), 0, head=(-10,0,0))
    for i in range(int(s.dur/.09)): act(G_, i*.09, torso=(6,4*(-1)**i,0), head=(-12,6*(-1)**i,0))
    hand(G_, 'L', 0, s.dur, on_head(G_, 'L'), (.95,.1,.2)); hand(G_, 'R', 0, s.dur, on_head(G_, 'R'), (-.95,.1,.2)); s.talk(G_, 'p5', 1.35, 2.3); s.focus(0, s.dur, 360, 470, .8); s.sfx('hit', 0, .5)
    s.camera([(0,(0,-1.7,1.35),(0,0,1.50),0),(s.dur,(0,-.85,1.42),(0,0,1.53),-6,'in')], 28, shake=.03)
def shot_cyan(s):
    office(); P_ = printer((0,.38,.65)); a, e = s.at('p6'), s.end('p6'); lids(P_, 0, .45, 0, -.6); lids(P_, a-.14, .45, 0, -.6); lids(P_, a-.06, .0, 0, -.6); lids(P_, a+.03, .52, 0, -.6); lids(P_, e, .52, 0, -.6); lids(P_, e+.35, .40, 0, -1); lids(P_, e+1.0, .40, 0, -1); lids(P_, e+1.2, .62, 0, -.3); r = s.lines['p6']['env']
    for i in range(len(r)): v = r[i]; P_['b'].scale = (1+.02*v,1,1+.08*v); P_['b'].keyframe_insert('scale', frame=T(a+i/24))
    letters('NO.', .30, 'cyan', (0,-.20,.487), (0,0,0), P_['page'], 'bangers.ttf'); p0 = e+.22; move(P_['page'], 'location', [(0,(0,0,0)),(p0,(0,0,0)),(p0+.18,(0,-.16,0)),(p0+.30,(0,-.16,0)),(p0+.48,(0,-.34,0)),(p0+.60,(0,-.34,0)),(p0+.80,(0,-.47,0))])
    for i in range(10): move(P_['b'], 'location', [(p0+i*.08,(.012*(-1)**i,0,0))])
    s.sfx('printer', p0, .9); s.sfx('ding', p0+.86, .9); s.music(0, s.dur, .0); s.sfx('crickets', 0, .7)
    s.camera([(0,(.0,-1.05,1.30),(0,.3,1.22),0),(e,(0,-.85,1.32),(0,.3,1.22),0),(p0+.75,(0,-.95,1.78),(0,-.05,1.12),0),(s.dur,(0,-.90,1.80),(0,-.06,1.12),0)], 30)
def shot_evidence(s):
    courtroom(); bench((0,.9,.0), 'brown', 2.3, 1.35); J = actor('judge', **JUDGE); act(J, 0, 'stand', 'stern', (-.35,1.35,.42), 0, head=(8,0,0)); act(J, s.at('c1',2), head=(8,0,16), look=(.8,0)); act(J, s.end('c1'), head=(4,0,-6), look=(0,-.6)); s.talk(J, 'c1')
    ph = phone((.42,.42,1.95), 'ON MY\nWAY!', None, 7.0); move(ph, 'rotation', [(0,(0,0,-40)),(.4,(0,0,-8)),(s.dur,(0,0,4))]); move(ph, 'location', [(0,(1.6,.30,1.95)),(.35,(.42,.30,1.92)),(s.dur,(.40,.30,1.94))]); hand(J, 'L', .0, s.dur, lambda t: ph.matrix_world@Vector((-.045,0,-.05)))
    s.word('EXHIBIT A', s.at('c1',1), x=360, y=770, w=420, colour='white', tilt=-4, dur=1.3); s.sfx('whoosh', 0, .6); s.sfx('stamp', s.at('c1',1), 1)
    s.camera([(0,(-.2,-2.2,1.7),(-.05,.6,1.86),0),(s.dur,(.10,-1.35,1.80),(.10,.6,1.90),2)], 28)
def shot_towel(s):
    courtroom(); K_ = actor('kid', **KID); towel(K_, 'white'); foam(K_); g = crowd(5, -2.0, 2.0, 1.5, 4, face='stern'); a, b, e = s.end('c2'), s.at('c3'), s.end('c3'); box((0,-.42,.42), (1.5,.10,.84), 'brown'); box((0,-.44,.87), (1.62,.20,.07), 'gold')
    act(K_, 0, 'stand', 'worried', (0,0,0), 0, head=(6,0,0), look=(0,.4)); act(K_, a, look=(-.8,.2), head=(6,0,-8)); act(K_, a+.3, look=(.8,.2), head=(6,0,8)); act(K_, b, 'stand', 'worried', head=(16,0,0), look=(0,-.7)); act(K_, e, head=(18,0,0), look=(0,-.7)); act(K_, s.dur, 'stand', 'closed', head=(26,0,0)); s.talk(K_, 'c3', .6, .7)
    duck = ball((.48,-.42,.97), .07, 'yellow'); ball((.43,-.44,1.06), .045, 'yellow'); rod((.40,-.47,1.055),(.34,-.50,1.05),.016,'orange')
    for i in range(6): o = ball((0,0,0), .016, 'sky', None, (.8,.8,1.4)); x = (-.16,.15,-.10,.18,.02,-.18)[i]; t = i*.37; move(o, 'location', [(t,(x,-.16,1.45)),(t+.5,(x*1.3,-.2,.9))]); t < .6 and move(o, 'location', [(t+1.7,(x,-.16,1.45)),(t+2.2,(x*1.3,-.2,.9))])
    for i, C in enumerate(g): t = e+.06+.03*i; act(C, 0, 'stand', 'stern'); act(C, t, head=(0,0,0), torso=(0,0,0)); act(C, t+.14, 'stand', 'shock', head=(-14,0,0), torso=(-10,0,0), shL=(-128,14,0), elL=(-120,0,0), shR=(-128,-14,0), elR=(-120,0,0))
    C = g[3]; act(C, e+.45, rot=None, torso=(-10,0,0)); move(C['root'], 'rotation', [(0,(0,0,0)),(e+.45,(0,0,0)),(e+.85,(0,78,0))]); s.word('GASP!', e+.08, y=300, w=560, colour='yellow', dur=.8); s.sfx('gasp', e+.04, 1.3); s.sfx('hit', e+.85, .7); s.music(b-.15, e+.05); s.sfx('squeak', b-.35, .8)
    s.camera([(0,(-.5,-2.7,1.35),(0,0,1.28),0),(a,(-.15,-2.0,1.30),(0,0,1.28),0),(b,(0,-1.45,1.36),(0,0,1.36),0),(e,(0,-1.30,1.36),(0,0,1.38),0),(e+.2,(0,-2.6,1.40),(0,.4,1.36),0,'out'),(s.dur,(0,-2.5,1.40),(0,.4,1.36),0)], 28)
def shot_jury(s):
    courtroom(); box((0,.55,.40), (3.6,.10,.80), 'brown'); box((0,.52,.83), (3.7,.24,.07), 'gold'); [chair((-1.35+.54*i,1.15,.12), 0, 'red') for i in range(6)]; B_ = actor('bailiff', skin='tan', top='blue', trim='gold', pants='navy', hair='bowl', hairc='hairb', stache=True, nose=.03); a, b, e = s.end('c4'), s.at('c5'), s.end('c5')
    act(B_, 0, 'stand', 'neutral', (-.95,-.45,0), 40, head=(0,0,0), look=(.9,0)); act(B_, a, 'stand', 'neutral', head=(0,0,20), look=(.9,0)); act(B_, b-.1, 'stand', 'dead', turn=4, head=(0,0,0), look=(0,0)); act(B_, s.dur, 'stand', 'dead', head=(2,0,0)); s.talk(B_, 'c5', .8, .9); letters('JURY', .26, 'gold', (0,.49,.42))
    w = ball((0,0,0), .13, 'sand'); move(w, 'location', [(0,(1.7,.0,.14)),(s.dur,(-.3,-.2,.14))], 'line'); move(w, 'rotation', [(0,(0,0,0)),(s.dur,(0,-700,0))], 'line'); s.sfx('wind', .1, .9); s.sfx('crickets', .2, .8); s.music(.1, s.dur, .25)
    s.camera([(0,(1.5,-3.1,1.4),(.5,.6,.9),0),(a,(.7,-2.9,1.4),(.0,.6,1.0),0),(b,(-.45,-2.1,1.45),(-.70,0,1.30),0),(s.dur,(-.6,-1.75,1.48),(-.80,0,1.36),0)], 28)
def shot_showers(s):
    lights('office'); floor('white', 'sky', .4); sk = ['lemon','mint','tan','pinkc','peach']; cp = ['red','yellow','orange','green','blue']
    for i in range(5):
        x = -2.3+1.15*i; shower((x,0,0), ('teal','sky')[i%2]); C = actor('jr%d' % i, skin=sk[i], bare=True, hair=None, stache=i%2 == 1); towel(C, ('white','yellow')[i%2]); cap(C, cp[i])
        act(C, 0, 'stand', 'happy', (x,0,0), 0)
        for j in range(9): act(C, j*.24+.03*i, torso=(0,7*(-1)**(j+i),0), head=(-8,8*(-1)**(j+i),0), shR=(-52,-4,0), elR=(-92,0,0)); 
        hand(C, 'L', 0, s.dur, (lambda C: lambda t: C['head'].matrix_world@Vector((.10+.05*math.sin(t*16), -.02, .40)))(C), (.95,.1,.2))
        for j in range(0): pass
        for j in range(19): C['mouth'].scale = (1,1,.4+.9*((j+i)%2)); C['mouth'].keyframe_insert('scale', frame=T(j*.10))
        phone((x-.10,-.34,1.22), 'ON MY\nWAY!', None, 1.9)
        s.word('OMW!', .18+.26*i, x=(140,560,250,600,360)[i], y=(330,300,440,470,250)[i], w=190, colour=('green','cyan','yellow')[i%3], tilt=(-8,8)[i%2], dur=1.0, small=True); s.sfx('pop', .18+.26*i, .9)
    s.sfx('shower', 0, 1.2); s.music(0, s.dur, .0)
    for i, m in enumerate((67,69,71,72,71,69)): pass
    s.camera([(0,(-1.7,-1.9,1.30),(-1.7,0,1.22),0),(s.dur,(1.6,-2.2,1.30),(1.6,0,1.20),0)], 30)
def shot_welp(s):
    courtroom(); chair((0,.35,.0), 0, 'maroon'); J = actor('judge', **JUDGE); a = s.at('c6'); act(J, 0, 'sit', 'tired', (0,.12,-.40), 0, torso=(4,0,0), head=(14,0,0)); act(J, a-.1, head=(14,0,0), torso=(4,0,0)); act(J, a+.12, 'sit', 'stern', torso=(-6,0,0), head=(-6,0,0)); act(J, s.dur, torso=(-10,0,0), head=(-12,0,0)); s.talk(J, 'c6', .9, 1.0)
    up = lambda sg: (lambda t: (sg*(.17+.10*min(1,max(0,(t-a)/.35))), -.30, .60+.52*min(1,max(0,(t-a)/.35))-(.50*max(0,(t-s.dur+.07)/.07) if t > s.dur-.07 else 0)))
    hand(J, 'L', 0, s.dur, up(1), (.9,.1,.1)); hand(J, 'R', 0, s.dur, up(-1), (-.9,.1,.1)); s.sfx('whip', s.dur-.22, .8); s.music(a-.1, s.dur)
    s.camera([(0,(.2,-2.2,1.15),(0,0,1.0),0),(s.dur,(0,-1.55,.70),(0,-.1,.92),0,'in')], 27)
