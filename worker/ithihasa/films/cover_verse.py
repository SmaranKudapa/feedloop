"""Sample THUMBNAIL of a Hanuman Chalisa Short: the words are always the series and the verse.
    python3 studio.py films/cover_verse.py still out.png sun:.5"""
from studio import *
def sun(c, t, d):
    """The hungry child and the sun he takes for a fruit."""
    cam = Cam((-.04, .92, 1.28), (.05, .87, 0), 1.12, .05); pen = Soft(c, (.7, -.6)); c.drawPaint(paint('#f58a1e')); tone(c, lambda: cloudsea(c, cam, t, 'dawn'), '#2a1a6a', .35, .75); q = cam((.95, 1.72, -1.6)); R = 470
    glow(c, q, R * 2.6, '#ff8a1e', .9); ray(c, q, 2600, 20, '#ffd86a', .20, .1); c.drawCircle(float(q[0]), float(q[1]), R, paint(shader=rad((q[0] - 120, q[1] - 150), R * 1.3, (0, '#fff6b0'), (.45, '#ffb52a'), (1, '#e8431a')))); c.drawPath(oval((q[0] - 190, q[1] - 230), 120, 62), paint('#ffffff', .55))
    WHO['bal_hanuman'].draw(pen, cam, {**stand(-.12, .1, .75, .56), 'tilt': rotZ(-.18), 'handL': V(.20, 1.31, .24), 'gripL': 'open', 'handR': V(-.30, 1.26, .16), 'gripR': 'open', 'head': (.55, -.28, -.05), 'face': {**MOOD['happy'], 'mo': .9}, 'wind': (-.6, .3, 0), 'hairlift': .3}, t)
    motes(c, cam, t, 40, (3, 2.4, 2), V(0, 1.4, .2), '#fff0a0', 3, .009, 1.); cover(c, ['Hanuman', 'Chalisa', 'Verse 18'], 'bottom', key='Verse')
SHOTS = [(1., sun)]
