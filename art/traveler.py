"""Build the island scout in metres. Blender +Y is forward, Z is up.

Each moving part has an empty at its pivot, and one mesh in local space.
All parts share the same vertex-painted material so GLB stays inexpensive.
"""
from functools import lru_cache
from math import cos, sin, sqrt, pi, tau


@lru_cache(maxsize=None)
def _rgba(code):
    channels = [int(code[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + .055) / 1.055) ** 2.4
                 for c in channels) + (1.,)


def _cross(a, b):
    return tuple(a[i - 2] * b[i - 1] - a[i - 1] * b[i - 2] for i in range(3))


def _unit(a):
    length = sqrt(sum(v * v for v in a))
    return tuple(v / length for v in a)


def _power(v, p):
    return abs(v) ** p * (1 if v > 0 else -1)


class _Part:
    """Sweep closed cross sections, oriented counterclockwise as seen from the tip."""
    def __init__(self, name, pivot):
        self.name, self.pivot = name, pivot
        self.positions, self.colors, self.faces, self.smooth = [], [], [], []

    def loft(self, rows, smooth=True, cap=True):
        n = len(rows[0][1])
        start = len(self.positions)
        for k, (color, ring) in enumerate(rows):
            a = len(self.positions)
            self.positions.extend(ring)
            self.colors.extend([_rgba(color)] * n)
            if k:
                for i in range(n):
                    j = (i + 1) % n
                    self.faces.append((a - n + i, a - n + j, a + j, a + i))
                    self.smooth.append(smooth)
        if cap:
            end = len(self.positions)
            self.faces.extend([tuple(reversed(range(start, start + n))),
                               tuple(range(end - n, end))])
            self.smooth.extend([False, False])

    def turn(self, pos, profile, n=12, power=1., rot=(0, 0, 0)):
        """A profile is a list of (height, radii X and Y, colour, optional Y/X offsets)."""
        sx, sy, sz = map(sin, rot)
        cx, cy, cz = map(cos, rot)
        def point(u, v, w):
            v, w = v * cx - w * sx, v * sx + w * cx
            u, w = u * cy + w * sy, w * cy - u * sy
            return (pos[0] + u * cz - v * sz, pos[1] + v * cz + u * sz, pos[2] + w)
        ring = [(_power(cos(tau * i / n), power), _power(sin(tau * i / n), power))
                for i in range(n)]
        self.loft([(c, [point(u * rx + (off[1] if len(off) > 1 else 0.),
                              v * ry + (off[0] if off else 0.), w) for u, v in ring])
                   for w, rx, ry, c, *off in profile])

    def oval(self, pos, size, color, n=10, m=6, rot=(0., 0., 0.)):
        x, y, z = size
        profile = []
        for i in range(m + 1):
            t = (i / m - .5) * pi
            r = max(.095, cos(t))
            profile.append((z * sin(t), x * r, y * r, color))
        self.turn(pos, profile, n, rot=rot)

    def band(self, pos, size, color, rot=(0., 0., 0.), power=1., n=12):
        x, y, z = size
        self.turn(pos, [(-z, x * .92, y * .92, color), (-.66*z, x, y, color),
                        (.66*z, x, y, color), (z, x * .92, y * .92, color)], n, power, rot)

    def cord(self, points, r, color, reference=(0., 1., 0.), n=6):
        rows = []
        for i, p in enumerate(points):
            a, b = points[max(i - 1, 0)], points[min(i + 1, len(points) - 1)]
            axis = _unit([b[j] - a[j] for j in range(3)])
            u = _unit(_cross(reference, axis))
            v = _cross(axis, u)
            rows.append((color, [tuple(p[j] + r * (cos(tau*k/n) * u[j] + sin(tau*k/n) * v[j])
                                       for j in range(3)) for k in range(n)]))
        self.loft(rows)


_CREAM, _SAND, _GOLD = 'fff2c7', 'e8b972', 'ffbc37'
_HIDE, _BOOT, _TAN = '552d2b', '873d25', 'c86c32'
_SEA, _FOAM, _DEEP = '1b9995', '8ee9cf', '153e50'
_HAIR, _SKIN = '482329', 'ffb77d'
_RED, _SCARLET = 'c41c2a', 'ff4432'


def _face(p):
    p.turn((0,.018,0), [
        (.972,.088,.098,'dd8054',.04), (.993,.172,.166,'f39b69',.035),
        (1.040,.240,.226,_SKIN,.012), (1.107,.278,.248,'ffc188'),
        (1.184,.286,.249,'ffcb91'), (1.263,.274,.240,_SKIN),
        (1.358,.217,.2,_SKIN), (1.405,.10,.09,_SKIN)], 24, .9)
    # Chestnut hair with a row of curls peeking out under the brim.
    p.oval((0,-.081,1.225),(.313,.242,.247),_HAIR,20,10)
    for i in range(11):
        t = (i - 5) * .315
        p.oval((.265*sin(t),-.045-.206*cos(t),1.129 + .013*cos(i*2.4)),
               (.076,.076,.100+.018*cos(i*1.7)),('572928','42202a','62302a')[i%3],
               rot=(.13,.17*cos(i),t))
    for s in (-1, 1):
        p.oval((s*.275,.023,1.097),(.049,.041,.060),_SKIN)
        p.oval((s*.292,.055,1.099),(.025,.014,.035),'ed845d')
        p.oval((s*.252,.129,1.182),(.059,.058,.102),'55262a',rot=(-.2,-.18*s,0))
        # Inset pupils, reflected sky, little cheeks.
        t = -.28*s
        p.oval((s*.112,.251,1.131),(.026,.016,.045),'391e27',12,8,rot=(0,0,t))
        p.oval((s*.112,.262,1.109),(.017,.007,.017),'883e26',rot=(0,0,t))
        p.oval((s*.112-.006,.266,1.147),(.008,.005,.010),'fffcde',8,4)
        p.oval((s*.179,.216,1.087),(.041,.010,.020),'fa8c6e',rot=(.1,0,-.62*s))
        p.cord([(s*.081,.259,1.205),(s*.109,.254,1.214),(s*.138,.241,1.211)],
               .009,_HAIR)
    p.oval((0,.266,1.099),(.020,.014,.014),'ed905d')
    p.cord([(-.035,.266,1.064),(-.02,.267,1.055),(0,.267,1.053),
            (.02,.267,1.055),(.035,.266,1.064)],.005,'9c4833')
    for i, x in enumerate((-.21,-.146,-.072,.013,.101,.182,.223)):
        p.oval((x,.247-.105*(x/.24)**2,1.295+.018*sin(1.8*i)),
               (.062,.053,.069+.018*cos(i)),('502429','67302a')[i%2],rot=(0,-.42,-.5*x))


def _hat(p):
    # Upturned brim, rolled binding and a tall crown with a stitched welt.
    rows = []
    for rx, ry, z, c in [
            (.27,.252,1.274,'803328'), (.365,.346,1.266,'a14125'),
            (.435,.387,1.267,'ce481e'), (.451,.40,1.277,'ff802b'),
            (.45,.399,1.288,'ffb330'), (.437,.389,1.296,'ff7926'),
            (.35,.333,1.303,'ee4116'), (.277,.262,1.329,'c52d17')]:
        ring = []
        for i in range(32):
            t = tau * i / 32
            h = z + .016 * sin(t) + (.025*cos(2*t)+.009*sin(3*t)) * (rx - .27)/.18
            ring.append((rx*cos(t), -.012+ry*sin(t), h))
        rows.append((c, ring))
    p.loft(rows, cap=False)
    crown = [
        (1.266,.337,.317,'bf2b11'), (1.335,.340,.321,'ec3613'),
        (1.41,.327,.309,'ff4918'), (1.477,.299,.28,'ff5b1a'),
        (1.532,.254,.239,'ff641d'), (1.576,.193,.18,'ff7124'),
        (1.601,.126,.118,'ff7d2b'), (1.611,.052,.049,'ff832c')]
    p.turn((0,-.012,0), crown,28)
    for s in (-1,1):
        p.cord([(s*.433*rx,-.012-.901*ry,z) for z,rx,ry,c in crown[1:]]
               + [(0,-.012,1.611)],.003,'ec5016',(1,0,0))
    p.turn((0,-.012,0), [
        (1.317,.344,.324,'953320'), (1.33,.351,.331,'b84e1c'),
        (1.338,.351,.331,_SAND), (1.384,.346,.327,_CREAM),
        (1.399,.344,.325,'ffdf8b'),(1.404,.338,.319,_BOOT),
        (1.408,.333,.314,_BOOT)],28)
    p.oval((0,-.012,1.61),(.046,.045,.02),'bb3417')
    # Bronze aviator goggles with blue glass.
    p.cord([(-.053,.319,1.394),(0,.327,1.407),(.053,.319,1.394)],.017,_HIDE)
    for s in (-1,1):
        p.turn((.129*s,.296,1.381), [
            (-.076,.090,.09,_HIDE),(-.009,.115,.115,_HIDE),(.004,.113,.113,_TAN),
            (.012,.111,.111,_GOLD),(.024,.103,.103,'ffdc69'),
            (.026,.087,.087,_DEEP),(.034,.084,.084,'206175'),(.045,.067,.067,_SEA),
            (.051,.036,.036,'5fc8bf')], 16, rot=(-1.34,0,-.39*s))
        p.oval((s*.143-.024,.339+.01*s,1.425),(.027,.009,.012),'cdfff3',8,4,
               rot=(.2,.51,-s*.4))
    # Two-tone plume tucked behind a brass badge on the right.
    rows, stem = [], []
    for f, left, right, c in [
            (0,.006,.006,_DEEP),(.22,.030,.028,_SEA),(.37,.050,.042,_SEA),
            (.40,.048,.017,_SEA),(.42,.051,.045,_SEA),(.55,.054,.053,'2abee4'),
            (.58,.027,.053,'2abee4'),(.60,.053,.052,'2abee4'),
            (.80,.038,.036,'67e2dd'),(1,.003,.003,_FOAM)]:
        x, y, z = .311+.205*f-.016*sin(pi*f), -.16+.034*f, 1.36+.271*f
        d = .013 * (.4+sin(pi*f))
        stem.append((x,y-d,z))
        rows.append((c,[(x+.8*right,y,z-.6*right),(x,y+d,z),
                         (x-.8*left,y,z+.6*left),(x,y-d,z)]))
    p.loft(rows,smooth=False)
    p.cord(stem[:7],.006,'ffdc8a')
    p.oval((.312,-.152,1.368),(.039,.04,.049),_GOLD)
    # Back ribbon loop framing a small lightning-shaped stitch.
    p.band((0,-.34,1.366),(.047,.011,.044),_BOOT,power=.4)
    p.band((0,-.351,1.366),(.024,.007,.024),_GOLD,rot=(0,pi/4,0),power=.32)


def _coat(p):
    p.turn((0,0,0), [
        (.452,.19,.135,'ba6528'),(.468,.213,.155,_SAND),(.498,.217,.159,_CREAM),
        (.635,.19,.147,_CREAM),(.742,.197,.157,'fff9dc'),(.832,.205,.150,_CREAM),
        (.887,.160,.135,_SAND),(.902,.115,.108,_SAND)],16,.84)
    p.band((0,0,.58),(.207,.16,.038),_BOOT,power=.83,n=16)
    p.band((0,.161,.58),(.047,.008,.035),_GOLD,power=.25)
    p.band((0,.17,.58),(.025,.008,.019),_BOOT,power=.25)
    for s in (-1,1):
        p.turn((.136*s,0,0), [
            (.583,.020,.108,_HIDE),(.71,.022,.149,_BOOT),(.814,.028,.141,_TAN),
            (.882,.029,.117,_TAN),(.912,.024,.045,_TAN)],12,.38)
        p.band((.136*s,.144,.748),(.031,.012,.017),_GOLD,power=.3)
        p.band((.142*s,.107,.545),(.049,.030,.034),_SAND,power=.44,
               rot=(0,0,-.55*s))
    for z in (.66,.734,.808):
        p.oval((0,.158,z),(.013,.010,.013),_TAN,8,5)
    p.band((0,0,.916),(.176,.163,.075),_RED,n=18)
    p.oval((0,0,.906),(.227,.192,.068),'eb2527',18,8,rot=(.11,.08,.1))
    p.oval((0,0,.964),(.222,.196,.064),_SCARLET,18,8,rot=(.05,-.09,.1))
    p.oval((-.213,-.10,.943),(.088,.089,.069),_RED)


def _pack(p):
    # Duffle bag with darker leather gussets and a golden flap.
    p.band((0,-.196,.693),(.20,.108,.182),_HIDE,power=.43,n=16)
    p.band((0,-.221,.675),(.187,.113,.152),'ac5222',power=.4,n=16)
    p.band((0,-.246,.77),(.201,.106,.076),'e8872a',power=.47,n=16)
    p.band((0,-.324,.618),(.122,.04,.058),_TAN,power=.38)
    p.band((0,-.329,.649),(.119,.042,.024),'faab44',power=.38)
    for s in (-1,1):
        x = s*.136
        p.band((x,-.332,.698),(.022,.022,.143),_HIDE,power=.38)
        p.band((x,-.35,.706),(.031,.012,.033),_GOLD,power=.35)
        p.band((x,-.364,.706),(.017,.005,.016),_HIDE,power=.23)
    # Enamel mountain patch.
    p.band((0,-.354,.759),(.053,.008,.053),_CREAM,rot=(0,.785,0),power=.45)
    p.band((0,-.361,.759),(.041,.007,.041),_SEA,rot=(0,.785,0),power=.41)
    p.oval((0,-.37,.759),(.015,.005,.015),_GOLD,8,5)
    # Rolled mint blanket held by belts. The profile axis points along +X.
    y,z = -.262,.889
    sideways = (0,pi/2,0)
    p.band((0,y,z),(.079,.079,.256),_SEA,rot=sideways,n=16)
    for s in (-1,1):
        p.band((s*.14,y,z),(.084,.084,.021),_HIDE,rot=sideways)
        p.band((s*.14,y-.078,z),(.019,.009,.011),_GOLD,power=.48)
        p.band((s*.236,y,z),(.079,.079,.012),_FOAM,rot=sideways)
        p.band((s*.257,y,z),(.064,.064,.009),_FOAM,rot=sideways)
        spiral = []
        for i in range(21):
            t = i * .51
            r = .01 + .0021 * i
            spiral.append((s*.267,y+r*cos(t),z+r*sin(t)))
        p.cord(spiral,.006,_SEA,(1.,0.,0.),5)
    # Canteen and stopper.
    p.oval((.198,-.334,.655),(.047,.048,.101),_DEEP)
    p.band((.201,-.334,.63),(.049,.059,.050),_SEA)
    p.band((.198,-.334,.754),(.032,.032,.020),_GOLD)


def _scarf(p):
    for length, drop, offset in ((.405,.167,0),(.254,.226,.05)):
        rows = []
        for f, w, c in [(0,.03,_RED),(.18,.053,_SCARLET),(.42,.054,'f22a23'),
                        (.62,.059,_SCARLET),(.77,.062,_SCARLET),(.787,.062,'ffad34'),
                        (.847,.062,'ffcc4a'),(.858,.061,_SCARLET),(.995,.06,_RED)]:
            x = -.202 - length*f
            y = -.10 - .119*f + .037*sin(6*f) + offset
            z = .947 - drop*f + .03*sin(f*7)
            rows.append((c, [(x + f * w * .37*cos(tau*i/8), y + .012*sin(tau*i/8),
                              z + w*cos(tau*i/8)) for i in range(8)]))
        p.loft(rows)


def _arm(p, s):
    x = s*.274
    p.turn((x,0,0), [
        (.563,.064,.07,_SAND),(.643,.083,.087,_CREAM),(.717,.09,.091,_CREAM),
        (.806,.097,.095,_CREAM,0,-.041*s),(.859,.086,.080,_CREAM,0,-.055*s),
        (.887,.049,.048,_SAND,0,-.064*s)],12)
    p.band((x,0,.598),(.082,.088,.039),_SAND)
    p.band((x,0,.57),(.075,.077,.027),_DEEP)
    p.oval((x,.009,.507),(.063,.072,.084),_SKIN,10,7)
    p.oval((x-s*.021,.067,.523),(.034,.038,.045),'f6a673')
    p.band((x+s*.073,0,.76),(.018,.04,.045),_SEA,power=.65,rot=(0,-.31*s,0))
    p.oval((x+s*.089,0,.765),(.008,.017,.022),_CREAM,8,4,rot=(0,-.31*s,0))


def _leg(p, s):
    x = .111*s
    p.band((x,0,.255),(.080,.08,.107),_SAND)
    p.turn((x,0,0), [
        (.29,.084,.09,_DEEP),(.333,.099,.117,'236071'),(.402,.109,.139,'1d5063'),
        (.502,.11,.139,_DEEP),(.55,.078,.091,_DEEP)],12,.84)
    p.band((x,0,.32),(.104,.118,.035),'337286')
    p.band((x,.053,.036),(.107,.17,.035),'3c2931',power=.73,n=16)
    p.turn((x,0,0), [
        (.052,.103,.164,_HIDE,.054),(.067,.106,.166,_BOOT,.054),
        (.105,.101,.158,'a74d2a',.05),(.134,.094,.129,_TAN,.032),
        (.168,.089,.098,_BOOT),(.229,.091,.096,_BOOT)],16,.8)
    p.band((x,0,.224),(.105,.111,.031),_TAN,power=.79)
    p.band((x,0,.176),(.097,.106,.019),_HIDE,power=.81)
    p.band((x+.095*s,0,.176),(.010,.024,.020),_GOLD,power=.4)
    p.band((x,-.105,.231),(.024,.012,.039),_HIDE,power=.45)
    for z, y in ((.149,.117),(.167,.097)):
        p.cord([(x-.05,y-.008,z),(x,y+.008,z+.005),(x+.05,y-.008,z)],.007,_SAND)


def _parts():
    torso = _Part('Body',(0.,0.,.529))
    _coat(torso)
    _face(torso)
    _hat(torso)
    _pack(torso)
    yield torso
    for side,s in (('L',-1),('R',1)):
        arm = _Part('Arm'+side,(s*.218,0.,.817))
        _arm(arm,s)
        yield arm
        leg = _Part('Leg'+side,(s*.111,0.,.493))
        _leg(leg,s)
        yield leg
    tail = _Part('Scarf',(-.202,-.10,.947))
    _scarf(tail)
    yield tail


def build():
    """Create an independently editable hierarchy. Return the Traveler root."""
    import bpy
    collection = bpy.context.collection
    material = bpy.data.materials.new('Scout_Canvas')
    material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .81
    paint = nodes.new('ShaderNodeVertexColor')
    paint.layer_name = 'Color'
    paint.location = (-420,270)
    material.node_tree.links.new(paint.outputs['Color'],shader.inputs['Base Color'])

    def joint(name, parent, xyz):
        obj = bpy.data.objects.new(name, None)
        collection.objects.link(obj)
        obj.parent = parent
        obj.location = xyz
        obj.empty_display_size = .06
        return obj

    root = joint('Traveler',None,(0,0,0))
    for part in _parts():
        parent = body if part.name == 'Scarf' else root
        pivot = joint(part.name,parent,[a-b for a,b in zip(part.pivot,parent.location)])
        if part.name == 'Body':
            body = pivot
        data = bpy.data.meshes.new('Scout_'+part.name)
        data.from_pydata([tuple(a-b for a,b in zip(pos,part.pivot))
                          for pos in part.positions],[],part.faces)
        data.polygons.foreach_set('use_smooth',part.smooth)
        data.materials.append(material)
        colors = data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
        colors.data.foreach_set('color',[channel for color in part.colors for channel in color])
        data.color_attributes.active_color_index = 0
        data.update()
        mesh = bpy.data.objects.new(data.name,data)
        collection.objects.link(mesh)
        mesh.parent = pivot
    return root
