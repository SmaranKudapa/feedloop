#!/usr/bin/env python3
"""
A Roblox place file with one skit in it, ready to be opened, played and recorded in Roblox Studio:

  place.py skit out.rbxlx        skit = the code of the recording request (worker_state studio:record:<post>), as plain Luau or as the
                                 saved answer of the Supabase tool to: select value->>'code' code from worker_state where key='...'

It holds the same set, characters and light as the owner's place (copied Dec 30 2026), SkitKit (kit.luau), SkitRun, and the skit as SkitFilm. So no
code has to be typed into Studio, his own place stays as it is, and the kit in it is always the one the skit was made with.
"""
import json, os, re, sys
from xml.sax.saxutils import escape
HERE = os.path.dirname(os.path.abspath(__file__))
ref = 0


def read(f):
    t = open(f).read()
    if t.lstrip().startswith('{"result"'): t = json.loads(re.search(r'<untrusted-data-[^>]+>\n(\[.*\])\n</untrusted', json.loads(t)['result'], re.S)[1])[0]['code']
    bare = re.sub(r'--[^\n]*', '', re.sub(r'"(?:\\.|[^"\\\n])*"', '""', t)); bad = re.search(r'\b(game|require|HttpService|loadstring|getfenv|setfenv)\b', bare)
    if bad or not re.search(r'^return \{dur=', t, re.M): sys.exit(f'this is not a skit ({bad[0] if bad else t[:40]!r}): don\'t record it, tell the owner')
    return t


def el(cls, props, kids=''):
    global ref; ref += 1
    return f'<Item class="{cls}" referent="R{ref}"><Properties>{"".join(props)}</Properties>{kids}</Item>\n'


S = lambda n, v: f'<string name="{n}">{escape(v)}</string>'
B = lambda n, v: f'<bool name="{n}">{"true" if v else "false"}</bool>'
N = lambda n, v: f'<float name="{n}">{v}</float>'
T = lambda n, v: f'<token name="{n}">{v}</token>'
V = lambda n, v: f'<Vector3 name="{n}"><X>{v[0]}</X><Y>{v[1]}</Y><Z>{v[2]}</Z></Vector3>'
C3 = lambda n, v: f'<Color3 name="{n}"><R>{v[0]}</R><G>{v[1]}</G><B>{v[2]}</B></Color3>'
U = lambda n, v: f'<Content name="{n}"><url>{escape(v)}</url></Content>' if v else f'<Content name="{n}"><null></null></Content>'
SRC = lambda v: f'<ProtectedString name="Source">{escape(v)}</ProtectedString>'
MAT = {'Plastic': 256, 'Wood': 512}


def part(name, size, pos, hexa, studs=False, mat='Plastic', tr=0, kids='', anchored=True):
    cf = ''.join(f'<R{i}{j}>{int(i == j)}</R{i}{j}>' for i in range(3) for j in range(3))
    return el('Part', [S('Name', name), V('size', size), f'<CoordinateFrame name="CFrame"><X>{pos[0]}</X><Y>{pos[1]}</Y><Z>{pos[2]}</Z>{cf}</CoordinateFrame>', f'<Color3uint8 name="Color3uint8">{0xff000000 | int(hexa, 16)}</Color3uint8>', B('Anchored', anchored), B('CanCollide', False), T('Material', MAT[mat]), N('Transparency', tr), T('TopSurface', 3 if studs else 0), T('BottomSurface', 0), T('shape', 1)], kids)


def mesh(kind, mid='', tex='', scale=1): return el('SpecialMesh', [S('Name', 'Mesh'), T('MeshType', kind), U('MeshId', mid), U('TextureId', tex), V('Scale', (scale,) * 3), V('Offset', (0, 0, 0)), V('VertexColor', (1, 1, 1))])


def man(name, x, skin, torso, leg, head, hat, extra=''):
    y, z = 2.5, 1; face = el('Decal', [S('Name', 'face'), U('Texture', 'rbxasset://textures/face.png'), T('Face', 5)])
    hname, hsize, hoff, hmesh = hat
    k = part('Torso', (2, 2, 1), (x, y, z), torso) + part('Left Arm', (1, 2, 1), (x - 1.5, y, z), skin) + part('Right Arm', (1, 2, 1), (x + 1.5, y, z), skin) + part('Left Leg', (1, 2, 1), (x - .5, .5, z), leg) + part('Right Leg', (1, 2, 1), (x + .5, .5, z), leg)
    k += part('HumanoidRootPart', (2, 2, 1), (x, y, z), 'a3a2a5', tr=1) + part('Head', (2, 1, 1), (x, 4, z), skin, kids=head + face) + el('Accessory', [S('Name', hname)], part('Handle', hsize, (x, 4 + hoff[0], z + hoff[1]), 'a3a2a5', kids=hmesh))
    col = lambda n, h: C3(n, [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    k += el('BodyColors', [S('Name', 'Body Colors'), col('HeadColor3', skin), col('TorsoColor3', torso), col('LeftArmColor3', skin), col('RightArmColor3', skin), col('LeftLegColor3', leg), col('RightLegColor3', leg)]) + el('Humanoid', [S('Name', 'Humanoid'), T('RigType', 0), T('DisplayDistanceType', 2), T('HealthDisplayType', 2)])
    return el('Model', [S('Name', name)], k + extra)


def stage():
    o = part('Platform', (56, 1, 34), (0, .5, 2), '0d69ac', True) + ''.join(part('Post', (1, 4, 1), (-27 + i * 6, 3, 18.5), 'f5cd30', True) for i in range(10)) + ''.join(part('Rail', (56, .6, .6), (0, y, 18.5), 'f5cd30') for y in (2.8, 4.4))
    for x, z, w, t, col, wx, rows in ((-38, 62, 24, 24, 'da8541', (-46, -40, -34), 3), (-6, 74, 22, 34, '6e99ca', (-13, -7, -1), 4), (26, 64, 26, 22, 'd7c59a', (17, 23, 29, 35), 2), (58, 72, 24, 30, 'c4281c', (50, 56, 62), 4), (-70, 74, 24, 30, 'd7c59a', (-78, -72, -66), 4)):
        o += part('House', (w, t, 16), (x, t / 2, z), col) + part('Roof', (w + 3, 2, 19), (x, t + 1, z), '7b2e2f', True) + part('Roof', (w - 3, 2, 13), (x, t + 3, z), '7b2e2f', True)
        o += ''.join(part('Win', (3, 3.6, .4), (a, 5 + 7 * r, z - 8.1), '9fc3e9') + part('Frame', (3.8, 4.4, .3), (a, 5 + 7 * r, z - 8.05), 'f2f3f3') for r in range(rows) for a in wx)
    for x, z, s in ((-22, 34, 1.1), (12, 36, 1), (44, 38, 1.3), (-48, 40, 1.3), (30, 30, .8)):
        o += part('Trunk', (1.6 * s, 7 * s, 1.6 * s), (x, 3.5 * s, z), '694028') + part('Leaf', (8 * s, 5 * s, 8 * s), (x, 8.5 * s, z), '4b974b', True) + part('Leaf', (5 * s, 4 * s, 5 * s), (x, 12 * s, z), '4b974b', True)
    o += man('Nooby', -4, 'f5cd30', '4b974b', '0d69ac', mesh(0, scale=1.25), ('Robloxclassicred', (1, 1, 2), (.55, -.0997), mesh(5, 'http://www.roblox.com/asset/?id=46834172', 'http://www.roblox.com/asset/?id=47991609', 1.05)))
    clothes = el('Shirt', [S('Name', 'Shirt'), U('ShirtTemplate', 'http://www.roblox.com/asset/?id=18672402031')]) + el('Pants', [S('Name', 'Pants'), U('PantsTemplate', 'http://www.roblox.com/asset/?id=730003798')])
    o += man('Diggy', 3, '111111', '111111', '111111', mesh(5, 'rbxassetid://109475967782707', 'rbxassetid://119233132019306'), ('Agonizingly Happy Bucket', (2.484, 2.114, 1.644), (.6, 0), mesh(5, 'rbxassetid://17517175653', 'rbxassetid://17517186420')), clothes)
    return el('Folder', [S('Name', 'Skit')], o)


def place(code):
    light = el('ColorCorrectionEffect', [S('Name', 'ColorCorrection'), N('Brightness', 0), N('Contrast', .08), N('Saturation', .05), C3('TintColor', (1, .968627, .917647)), B('Enabled', True)]) + el('BloomEffect', [S('Name', 'Bloom'), N('Intensity', .25), N('Size', 20), N('Threshold', 1.8), B('Enabled', True)])
    light += el('DepthOfFieldEffect', [S('Name', 'DepthOfField'), N('FarIntensity', .22), N('FocusDistance', 16), N('InFocusRadius', 22), N('NearIntensity', 0), B('Enabled', True)]) + el('Atmosphere', [S('Name', 'Atmosphere'), N('Density', .22), N('Offset', .1), C3('Color', (.803922, .862745, .941176)), C3('Decay', (1, .839216, .666667)), N('Glare', .1), N('Haze', .8)])
    scripts = el('ModuleScript', [S('Name', 'SkitKit'), SRC(open(f'{HERE}/kit.luau').read())]) + el('ModuleScript', [S('Name', 'SkitFilm'), SRC(code)]) + el('LocalScript', [S('Name', 'SkitRun'), SRC('-- plays the skit in SkitFilm (written by Feedloop) with SkitKit\nlocal here=script.Parent\ntask.spawn(function() for i=1,50 do if pcall(function() game:GetService("StarterGui"):SetCore("TopbarEnabled",false) end) then break end task.wait(.2) end end)\nrequire(here:WaitForChild("SkitKit")).run(require(here:WaitForChild("SkitFilm")))\n')])
    return '<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" version="4">\n' + \
        el('Workspace', [S('Name', 'Workspace')], part('Baseplate', (512, 20, 512), (0, -10, 0), '4b974b') + stage()) + \
        el('Players', [S('Name', 'Players'), B('CharacterAutoLoads', False)]) + \
        el('Lighting', [S('Name', 'Lighting'), C3('Ambient', (.27451, .282353, .337255)), C3('OutdoorAmbient', (.407843, .423529, .501961)), N('Brightness', 2.6), S('TimeOfDay', '09:00:00'), N('GeographicLatitude', -30), N('ExposureCompensation', .1), N('EnvironmentDiffuseScale', .5), N('EnvironmentSpecularScale', .4), B('GlobalShadows', True), N('ShadowSoftness', .25), N('FogEnd', 100000), T('Technology', 4), B('PrioritizeLightingQuality', True)], light) + \
        el('StarterPlayer', [S('Name', 'StarterPlayer')], el('StarterPlayerScripts', [S('Name', 'StarterPlayerScripts')], scripts)) + '</roblox>\n'


if __name__ == '__main__':
    code = read(sys.argv[1]); x = place(code); open(sys.argv[2], 'w').write(x)
    import xml.dom.minidom; d = xml.dom.minidom.parseString(x.encode()); f = [i for i in d.getElementsByTagName('ProtectedString')][1].firstChild.data; assert f == code, 'the skit changed on the way in'
    print(f'{sys.argv[2]}: {len(x) // 1024} KB, {len(d.getElementsByTagName("Item"))} objects, the skit has {len(code)} characters')
