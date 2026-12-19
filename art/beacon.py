"""Windrest lighthouse and keeper's cottage. Coordinates in meters, +Z up.

Run build() in Blender. Geometry is grouped by finish so the GLB stays cheap to draw.
"""
from contextlib import contextmanager
from math import atan, cos, pi, sin, sqrt, tau
from random import Random

import bpy
from mathutils import Matrix, Vector


# sRGB swatches. Only the lantern panes and the little oil lamps emit light.
COLORS = {
    'Limewash': 'FFF2D0', 'Plaster': 'FFE1AB', 'Sandstone': 'E3B481',
    'White': 'FFF9E5', 'Coral': 'E73828', 'Red': 'B42527',
    'Clay': 'ED582A', 'Tile': 'D84524', 'Terracotta': 'BD3A25',
    'Iron': '203248', 'Slate': '3E5868', 'Stone': '8A9695', 'Coping': 'C7C3A9',
    'Teal': '126063', 'Jade': '288E84', 'Marine': '103E4C',
    'Glass': '277190', 'Sky': '76C3D4',
    'Beam': '673F33', 'Oak': 'A96037', 'Honey': 'CE8140',
    'Bronze': 'B67328', 'Brass': 'FFBD42',
    'Amber': 'FF9423', 'Lantern': 'FFD343', 'Flame': 'FFF49A',
    'Pine': '2B7550', 'Fern': '65A538', 'Lime': 'A5CC3E', 'Petal': 'FF6872',
}


def _linear(color):
    def channel(s):
        u = int(s, 16) / 255
        return u / 12.92 if u < 0.04045 else ((u + .055) / 1.055) ** 2.4
    return tuple(channel(color[i:i + 2]) for i in (0, 2, 4)) + (1.,)


class _Shop:
    def __init__(self):
        self.part = {}
        self.matrix = Matrix.Identity(4)
        self.rng = Random(1687)

    @contextmanager
    def at(self, xyz, yaw=0., pitch=0.):
        parent = self.matrix
        self.matrix = (parent @ Matrix.Translation(xyz) @
                       Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(pitch, 4, 'X'))
        try:
            yield
        finally:
            self.matrix = parent

    def faces(self, mat, points, faces):
        vertices, loops = self.part.setdefault(mat, ([], []))
        base = len(vertices)
        vertices.extend(tuple(self.matrix @ Vector(v)) for v in points)
        loops.extend(tuple(base + i for i in f) for f in faces)

    def prism(self, mat, outline, y, depth):
        """Extrude CCW x,z outline along +Y, centered on y."""
        size = len(outline)
        pts = [(x, yp, z) for yp in (y - depth / 2, y + depth / 2) for x, z in outline]
        loops = [range(size), reversed(range(size, size * 2))]
        for i in range(size):
            j = (i + 1) % size
            loops.append((i, i + size, j + size, j))
        self.faces(mat, pts, loops)

    def box(self, mat, center, dims):
        x, y, z = center
        a, b, c = dims
        self.prism(mat, [(x + dx * a / 2, z + dz * c / 2)
                         for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], y, b)

    def turn(self, profile, n=16):
        """Closed lathed section. Each swatch colors the band to its next point."""
        angles = [tau * (i - .5) / n for i in range(n)]
        ring = [(sin(t), -cos(t)) for t in angles]
        pts = [[(x * r, y * r, z) for x, y in ring] for r, z, *_ in profile]
        self.faces(profile[0][2], pts[0], [reversed(range(n))])
        self.faces(profile[-2][2], pts[-1], [range(n)])
        quads = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        for i, (_, _, mat) in enumerate(profile[:-1]):
            self.faces(mat, pts[i] + pts[i + 1], quads)

    def cylinder(self, mat, xyz, r, h, n=12):
        with self.at(xyz):
            self.turn([(r, -h / 2, mat), (r, h / 2)], n)

    def bar(self, mat, a, b, radius, n=6):
        axis = Vector(b) - Vector(a)
        parent = self.matrix
        self.matrix = parent @ Matrix.Translation(a) @ axis.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        self.turn([(radius, 0, mat), (radius, axis.length)], n)
        self.matrix = parent

    def finish(self):
        result = []
        for swatch, (verts, polys) in self.part.items():
            name = 'Beacon_' + swatch
            rgba = _linear(COLORS[swatch])
            mat = bpy.data.materials.new(name)
            mat.use_nodes = True
            mat.diffuse_color = rgba
            p = mat.node_tree.nodes.get('Principled BSDF')
            p.inputs['Base Color'].default_value = rgba
            p.inputs['Roughness'].default_value = .42 if swatch in ('Glass', 'Brass', 'Sky') else .82
            if swatch in ('Flame', 'Lantern', 'Amber'):
                p.inputs['Emission Color'].default_value = rgba
                p.inputs['Emission Strength'].default_value = {
                    'Flame': 1.7, 'Lantern': .9, 'Amber': .48}[swatch]
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(verts, [], polys)
            mesh.materials.append(mat)
            mesh.update()
            obj = bpy.data.objects.new(name, mesh)
            bpy.context.collection.objects.link(obj)
            result.append(obj)
        return result


def _porthole(s, radius, trim='White', mullions=True):
    r = radius
    with s.at((0, 0, 0), pitch=pi / 2):
        s.turn([(r, -.10, trim), (r, .047, trim), (.89*r, .078, 'Marine'),
                (.77*r, .078, 'Iron'), (.77*r, .04)], 16)
        # Slightly projecting panes leave the frame visible at glancing angles.
        s.cylinder('Glass', (0, 0, .064), .753*r, .027, 16)
        s.cylinder('Sky', (0, 0, .077), .66*r, .006, 16)
    if mullions:
        for w, h in ((.13*r, 1.58*r), (1.58*r, .13*r)):
            s.box('Marine', (0, -.091, 0), (w, .036, h))


def _lamp(s):
    s.box('Iron', (0, 0, .03), (.09, .10, .32))
    s.box('Iron', (0, -.13, .17), (.055, .32, .044))
    with s.at((0, -.236, -.017)):
        s.turn([(.068, -.21, 'Brass'), (.123, -.174, 'Iron'), (.123, -.14, 'Flame'),
                (.116, .068, 'Iron'), (.155, .068, 'Iron'), (.05, .16, 'Brass'), (.04, .20)], 6)
        for k in range(3):
            with s.at((0, 0, 0), k*tau/3):
                s.box('Iron', (0, -.108, -.04), (.02, .019, .23))


def _entry(s, tower):
    """Arched, planked door with a marine window."""
    def arch(r):
        return [(-r, 0), (r, 0)] + [
            (r*cos(pi*i/14), 1.49 + r*sin(pi*i/14)) for i in range(15)]

    s.prism('Sandstone' if tower else 'White', arch(.674), -.008, .30)
    s.prism('Beam' if tower else 'Marine', arch(.572), -.134, .095)
    s.prism('Teal' if tower else 'Oak', arch(.514), -.186, .033)
    for i in range(9):
        x = (i - 4) * .112
        h = 1.49 + sqrt(.51**2 - (abs(x) + .053)**2)
        s.box('Jade' if tower else 'Honey', (x, -.207, h/2), (.101, .025, h))
    for z in (.23, 1.04):
        s.box('Iron', (-.343, -.23, z), (.397, .044, .068))
        for x in (-.447, -.216):
            s.box('Brass', (x, -.254, z), (.029, .02, .029))
    with s.at((.35, -.246, .853), pitch=pi / 2):
        s.turn([(.064, -.03, 'Bronze'), (.064, .017, 'Brass'), (.028, .036, 'Brass'),
                (.057, .061, 'Brass'), (.035, .103)], 8)
    with s.at((0, -.225, 1.504)):
        _porthole(s, .248, 'Brass', False)
    s.prism('Limewash' if tower else 'Sandstone',
            [(-.078, 2.047), (.078, 2.047), (.119, 2.232), (-.119, 2.232)], -.148, .139)
    for i in range(2):
        s.box('Stone' if i == 0 else 'Coping', (0, -.294 + .14*i, -.209 + .132*i),
              (1.651 - i*.182, 1.016 - i*.284, .149))


def _lantern(s):
    # Corbels make the platform read as a separate iron gallery.
    for k in range(12):
        with s.at((0, 0, 0), k*tau/12):
            s.bar('Iron', (0, -1.165, 8.34), (0, -1.885, 8.96), .065)
            s.box('Slate', (0, -1.232, 8.425), (.179, .11, .28))
    s.turn([(1.252, 8.43, 'Iron'), (1.338, 8.52, 'White'), (1.36, 8.676, 'White'),
            (1.794, 8.916, 'Iron'), (1.99, 8.943, 'Iron'), (1.99, 9.05, 'Slate'),
            (1.93, 9.119), ], 24)
    for k in range(16):
        a, b = k*tau/16, (k+1)*tau/16
        x, y = 1.855*sin(a), -1.855*cos(a)
        s.cylinder('Iron', (x, y, 9.527), .037, .874, 6)
        s.cylinder('Brass', (x, y, 9.967), .055, .077, 6)
        for z, d in ((9.502, .021), (9.913, .042)):
            s.bar('Iron', (x, y, z), (1.855*sin(b), -1.855*cos(b), z), d)

    s.turn([(1.056, 9.1, 'Iron'), (1.056, 9.22, 'Red'), (1., 9.244, 'Coral'),
            (1., 9.533, 'Iron'), (1.074, 9.555, 'Iron'), (1.074, 9.672, 'Brass'),
            (.954, 9.705, 'Amber'), (.954, 9.862, 'Lantern'), (.954, 10.047, 'Flame'),
            (.954, 10.638, 'Lantern'), (.954, 10.802, 'Amber'), (.954, 10.946, 'Iron'),
            (1.067, 10.962, 'Iron'), (1.067, 11.051)], 12)
    for k in range(12):
        with s.at((0, 0, 0), tau*(k-.5)/12):
            s.box('Iron', (0, -.963, 10.305), (.069, .094, 1.36))
    s.turn([(1.108, 11.04, 'Iron'), (1.34, 11.134, 'Red'), (1.34, 11.235, 'Coral'),
            (1.05, 11.348, 'Coral'), (.606, 11.697, 'Coral'), (.232, 12.135, 'Red'),
            (.187, 12.245, 'Iron'), (.221, 12.283, 'Iron'), (.19, 12.372)], 16)
    s.cylinder('Iron', (0, 0, 12.916), .039, 1.19, 8)
    s.turn([(.069, 12.335, 'Brass'), (.151, 12.456, 'Brass'), (.106, 12.52, 'Brass'),
            (.035, 12.561)], 10)
    s.turn([(.031, 13.446, 'Brass'), (.081, 13.52, 'Brass'), (.031, 13.602)], 8)
    # The pennant bends in depth; both sides and its edges have actual faces.
    segments = [(0, 0, 13.415, 12.823), (.153, -.027, 13.418, 12.831),
                (.279, -.069, 13.439, 12.853), (.661, -.133, 13.455, 12.922),
                (1.185, .006, 13.291, 12.894), (1.66, .086, 13.36, 12.93)]
    for i, (a, b) in enumerate(zip(segments, segments[1:])):
        points = [(v[0], v[1]+off, v[j]) for off in (-.016, .016)
                  for v, j in ((a, 3), (b, 3), (b, 2), (a, 2))]
        sides = [(0,1,2,3), (7,6,5,4), (0,4,5,1), (2,6,7,3)]
        if i == 0:
            sides.append((3,7,4,0))
        elif i == len(segments)-2:
            sides.append((1,5,6,2))
        s.faces('White' if i == 1 else 'Coral', points, sides)


def _tower(s):
    s.turn([(1.79, -.35, 'Stone'), (1.79, .22, 'Coping'), (1.82, .22, 'Coping'),
            (1.82, .356, 'White'), (1.693, .447, 'White'), (1.575, 2.553, 'Coral'),
            (1.475, 4.37, 'White'), (1.376, 6.121, 'Coral'), (1.271, 7.993, 'White'),
            (1.233, 8.552)], 20)
    for k in range(4):
        with s.at((0,0,0), k*pi/2):
            for z, r, trim in ((3.452, .333, 'White'), (5.236, .36, 'Marine'), (7.067, .325, 'White')):
                if k == 1 and z < 4:  # Occupied by the cottage roof.
                    continue
                with s.at((0, -(1.715-.0558*z)*cos(pi/20), z), pitch=-.056):
                    _porthole(s, r, trim)
            if k > 1:
                with s.at((0, -1.617, 1.68), pitch=-.056):
                    _porthole(s, .424, 'Marine')
    with s.at((0, -1.622, .299)):
        _entry(s, True)
    with s.at((0,0,0), -.608):
        with s.at((0, -1.618, 1.936)):
            _lamp(s)
    _lantern(s)


def _flowers(s, span, count, height):
    for i in range(count):
        color = s.rng.choice(('Petal', 'White', 'Brass', 'Coral'))
        with s.at((span*((i+.5)/count-.5), s.rng.uniform(-.051, .051), 0)):
            for j in range(6):
                h = height*s.rng.uniform(.36, .87)
                r = height*s.rng.uniform(.29, .68)
                with s.at((0,0,0), yaw=tau*(j+s.rng.uniform(-.24,.24))/6):
                    s.faces(s.rng.choice(('Pine', 'Fern', 'Lime')),
                            [(0,0,0), (.062,-r*.61,h*.66), (0,-r,h),
                             (-.062,-r*.61,h*.66), (0,-r*.44,h*.84)],
                            [(0,1,4), (1,2,4), (2,3,4), (3,0,4), (3,2,1,0)])
            with s.at((0, 0, height*s.rng.uniform(.78, 1.05))):
                s.bar('Pine', (0,0,-height), (0,0,0), .013, 4)
                s.turn([(.035,-.062,color), (.084,.013,color), (.05,.059,'Brass'),
                        (.023,.072)], 6)


def _window(s, flowers):
    s.box('Sandstone', (0, -.035, 0), (.93, .13, 1.245))
    s.box('Marine', (0, -.088, 0), (.818, .088, 1.123))
    s.box('Glass', (0, -.132, 0), (.71, .019, 1.016))
    s.prism('Sky', [(-.343, -.269), (.343, .027), (.343, .503), (-.343, .503)], -.144, .006)
    s.box('White', (0, -.147, 0), (.049, .061, 1.105))
    for z in (-.179, .179):
        s.box('White', (0, -.148, z), (.799, .063, .041))
    s.box('White', (0, -.081, .623), (1.066, .224, .133))
    s.box('White', (0, -.093, -.622), (1.055, .231, .129))
    for k in (-1, 1):
        x = k * .613
        s.box('Marine', (x, -.047, 0), (.311, .067, 1.111))
        for h in (-.502, .502):
            s.box('Teal', (x, -.093, h), (.31, .077, .108))
        for j in range(8):
            with s.at((x, -.093, .393-j*.112), pitch=.39):
                s.box('Jade', (0,0,0), (.253,.072,.083))
    if flowers:
        s.box('Beam', (0, -.246, -.634), (1.004, .341, .185))
        s.box('Oak', (0, -.267, -.638), (1.055, .339, .137))
        for x in (-.377, .377):
            s.box('Iron', (x, -.273, -.639), (.057,.349,.207))
        with s.at((0, -.303, -.558)):
            _flowers(s, .896, 5, .257)


def _roof(s):
    # The terracotta overtiles run down the two sloping faces of the roof.
    pitch, length = atan(.635), 2.704
    for yaw in (0, pi):
        with s.at((0,0,4.045), yaw=yaw, pitch=pitch):
            s.box('Beam', (0, -length/2, -.059), (4.837, length, .144))
            for x in (-2.39, 2.39):
                s.box('Limewash', (x, -length/2, -.056), (.114, length+.037, .177))
            s.box('Terracotta', (0, -length, -.026), (4.859, .08, .127))
            bands = 7
            for i in range(bands):
                y = -length * (1-(i+.5)/bands)
                with s.at((0, y, .042), pitch=-.053):
                    s.box('Tile', (0, 0, 0), (4.844, length/bands+.018, .061))
                    for k in range(-9, 10):
                        x = .2635*k
                        tone = s.rng.choice(('Clay', 'Clay', 'Tile', 'Terracotta'))
                        s.prism(tone, [(x-.059,.026), (x+.059,.026), (x+.04,.083),
                                       (x,.101), (x-.04,.083)], 0, length/bands+.024)
    for k in range(-6, 7):
        x = k*.37
        s.bar('Clay' if k % 3 else 'Tile', (x-.183,0,4.139), (x+.183,0,4.139), .154, 10)
    with s.at((1.455, .176, 0)):
        s.box('Plaster', (0,0,4.209), (.528, .512, 1.373))
        s.box('Sandstone', (0,0,4.64), (.551,.548,.083))
        for x,z in ((.15,4.495), (-.1,4.43), (-.18,4.347), (.037,4.303)):
            s.box('Terracotta', (x,-.255,z), (.151,.026,.068))
        s.box('Terracotta', (0,0,4.79), (.672,.622,.14))
        s.box('Iron', (0,0,4.935), (.414,.414,.173))
        for x in (-.207,.207):
            for y in (-.207,.207):
                s.box('Limewash', (x,y,4.947), (.104,.104,.21))
        s.box('Clay', (0,0,5.064), (.668,.633,.112))


def _buoy(s):
    # Cast life ring, with red and white quarters, on a weathered backing post.
    s.box('Oak', (0, -.044, 0), (.192, .084, 1.012))
    n, segments = 24, 8
    for i in range(n):
        points = []
        for a in (i, i+1):
            t = tau*(a-1)/n
            for j in range(segments):
                r = .339 + .088*cos(tau*j/segments)
                points.append((r*cos(t), -.164-.088*sin(tau*j/segments), r*sin(t)))
        s.faces('White' if i%6 < 2 else 'Coral', points,
                [(k, k+segments, (k+1)%segments+segments, (k+1)%segments)
                 for k in range(segments)])
    s.bar('Iron', (0,-.058,.34), (0,-.253,.34), .042)


def _cottage(s):
    with s.at((3.7,0,0)):
        s.box('Stone', (0,0,-.061), (4.586,4.083,.565))
        s.box('Coping', (0,0,.237), (4.61,4.103,.126))
        with s.at((0,0,0), pi/2):
            s.prism('Limewash', [(-2,.283), (2,.283), (2,2.766), (0,4.036), (-2,2.766)],
                    0, 4.5)
        for yaw in (0,pi):
            with s.at((0,0,0), yaw):
                s.box('Beam', (0,-2.014,2.584), (4.551,.135,.131))
                for x in (-2.13,-1.09,0,1.09,2.13):
                    with s.at((x,-2.108,2.506), pitch=-.82):
                        s.box('Oak', (0,0,0), (.095,.34,.094))
                for side in (-1,1):
                    with s.at((1.45*side,-2,1.532)):
                        _window(s, yaw == 0)
                    for j in range(4):
                        w = .214 if j%2 else .123
                        s.box('Plaster', ((2.264-w/2)*side,-1.966,.412+j*.177),
                              (w,.116,.152))
                if yaw == 0:
                    with s.at((0,-2,.287)):
                        _entry(s,False)
                    with s.at((.801,-2.068,2.114)):
                        _lamp(s)
                    for k in (-1,1):
                        with s.at((k*.977,-2.482,0)):
                            s.turn([(.149,-.073,'Terracotta'),(.219,.334,'Clay'),(.227,.369,'Tile'),
                                    (.249,.376,'Tile'),(.249,.453,'Beam'),(.199,.455)],10)
                            with s.at((0,0,.431)):
                                _flowers(s,.295,3,.402)
                else:
                    with s.at((0,-2,1.498)):
                        _buoy(s)
        with s.at((2.25,0,0), pi/2):
            with s.at((0,0,3.126)):
                _porthole(s,.352,'Teal')
            with s.at((-.728,0,1.571)):
                _window(s,False)
            with s.at((.865,.007,1.563)):
                _buoy(s)
        _roof(s)


def build():
    s = _Shop()
    _tower(s)
    _cottage(s)
    return s.finish()
