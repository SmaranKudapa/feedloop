"""Sample THUMBNAIL in the wide picture (episode 1, "The Boy Who Said Stay"). A thumbnail is its own picture, not a frame of the film: one face, one danger, a few huge words.
    FILM=wide python3 studio.py films/cover_stay.py still out.png stay:.5"""
from studio import *
BOY = person(dict(skin='#b87a50', build='child', face=dict(eyes='round', tilak='u'), hair=dict(style='topknot', color='#17100e'), crown=dict(type='none'), outfit=dict(lower='#f0c85a', sash='#f2e6cc', length='knee')))
def stay(c, t, d):
    """The boy, close, his palm up; the snake king hangs over him, a hand's breadth from the fire."""
    cam = Cam((.50, .98, 1.42), (.60, 1.16, 0), 1.20, .05); pen = Soft(c, (.8, -.2)); tone(c, lambda: battlefield(c, cam, t, 'night', armies=False, banners=0), '#3a1450', .55, .62); H_ = V(.98, 1.44, .06)
    glow(c, cam((1.2, .7, -1.)), 1300, '#ff5a1e', .95); ray(c, cam((1.1, 1.1, -1.)), 2200, 16, '#ffb04a', .12, .2); [fire(c, cam, (x, -.05, z), h, t + x, 9, w, i) for i, (x, z, h, w) in enumerate(((1.25, -.9, 1.7, 2.6), (1.45, -.45, 1.15, 2.2), (1.30, .05, .72, 1.7)))]
    snake(pen, cam, [(1.6, 6.0, -.6), (2.5, 4.8, -.6), (2.95, 3.5, -.55), (2.75, 2.45, -.4), (2.0, 1.92, -.18), H_], '#d8283c', '#ffd98a', .27, .95, t)
    BOY.draw(pen, cam, {**stand(-.02, .30, .70, .56), 'handL': V(.36, 1.13, .50), 'gripL': 'flat', 'handR': ('rel', -.15, -.85, .1), 'head': (.80, -.10, -.05), 'face': {**MOOD['angry'], 'mo': .9}, 'wind': (-.5, .2, 0), 'hairwind': (-.3, .1)}, t)
    motes(c, cam, t, 70, (3.4, 2.4, 2), V(.8, 1.2, .3), '#ffb04a', 3, .010, 1.); cover(c, ['Mahabharata', 'Episode 1'], 'bottom left', key='Episode')
SHOTS = [(1., stay)]
