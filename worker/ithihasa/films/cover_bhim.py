"""Sample THUMBNAIL of a Short (tall): Bhim happily eating the poisoned sweets, his cousin watching.
    python3 studio.py films/cover_bhim.py still out.png eats:.5"""
from studio import *
GREEN = '#7ed321'
def eats(c, t, d):
    """His whole happy face, two glowing sweets, and over his shoulder the one who knows."""
    cam = Cam((.05, 1.18, 1.12), (.04, 1.13, 0), 1.18, -.04); pen = Soft(c, (.6, -.8)); tone(c, lambda: bank(c, cam, t), '#123a5a', .45, .75); glow(c, cam((.25, 1.25, -.5)), 1300, '#6adf3a', .55); ray(c, cam((.25, 1.25, -1)), 2400, 18, '#d8ff9a', .16, .1)
    WHO['young_duryodhana'].draw(pen, cam, {**stand(-.43, -.50, .35, .82), 'head': (.42, .02, -.12), 'look': (.6, 0), 'face': {**MOOD['sly'], 'smile': 1.}, 'handL': V(-.36, 1.02, -.24), 'handR': V(-.50, 1.03, -.24), 'gripL': 'flat', 'gripR': 'flat'}, t)
    lad = lambda J: [laddu(pen, cam(q := J[f'H3{sd}'][-1] + V(0, .055, .03)), .062 * cam(q)[2], 1.) for sd in 'L']
    J = WHO['young_bhim'].draw(pen, cam, {**stand(.10, .05, -.05, .78), 'head': (.30, -.02, .06), 'face': {**MOOD['laugh'], 'mo': 1.}, 'handL': V(.27, 1.20, .36), 'handR': ('rel', -.2, -.8, .2), 'gripL': 'hold', 'held': held(lad, L='hold')}, t)
    q = cam(J['H3L'][-1] + V(0, .055, .03)); [glow(c, q, z, GREEN, a) for z, a in ((420, .55),)]; motes(c, cam, t, 50, (1.4, 1.2, .8), V(0, 1.1, .3), '#b8ff5a', 3, .007, .9)
    cover(c, ['it was', 'poison'], 'bottom', key='poison', keycol='#a8f040')
SHOTS = [(1., eats)]
