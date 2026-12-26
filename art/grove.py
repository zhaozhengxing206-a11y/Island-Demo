"""Windrest coastal nursery. Build an editable, planted collection in local metres."""
import bpy
import math
from math import cos, sin, tau
from mathutils import Vector as V
from random import Random
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "art" / "Grove.blend"
TEMP = ROOT / ".aitest"
TREES = ["Coconut", "FanPalm", "Banana", "Ravenala", "RainTree", "Banyan",
         "Kapok", "FlameTree", "Mangrove", "Pandanus"]
UP = V((0, 0, 1))
BARK = 0x995233
BARK_L = 0xBD7441
LEAVES = [0x198456, 0x29974C, 0x52B63C, 0x77C841, 0xAFD844]

def radial(angle, r=1., z=0.):
    return V((cos(angle)*r, sin(angle)*r, z))

def srgb(rgb):
    return ((rgb >> 16) / 255, (rgb >> 8 & 255) / 255, (rgb & 255) / 255, 1.)

class Tree:
    def __init__(self, seed):
        self.points, self.faces, self.colours = [], [], []
        self.random = Random(seed * 1669 + 3203)

    def face(self, colour, *points):
        self.faces.append(tuple(range(len(self.points), len(self.points) + len(points))))
        self.points.extend(points)
        self.colours.append(srgb(colour))

    def limb(self, a, b, r, end, colour=BARK, n=8, seam=False):
        direction = (b-a).normalized()
        u = direction.orthogonal().normalized()
        v = direction.cross(u)
        ring = [u*cos(tau*i/n) + v*sin(tau*i/n) for i in range(n)]
        for i, e in enumerate(ring):
            f = ring[(i+1)%n]
            self.face(colour, a+e*r, a+f*r, b+f*end, b+e*end)
        self.face(colour, *[a+e*r for e in reversed(ring)])
        self.face(colour, *[b+e*end for e in ring])
        if seam:
            self.limb(b-direction*.048, b+direction*.005, end*1.08, end*1.05, 0x774732, n)

    def crown(self, centre, size, colour, n=9, organic=True):
        rx, ry, rz = size
        top = centre + UP*rz
        foot = centre - UP*rz
        seed = self.random
        phase = seed.random()*tau
        def ring(level, angle, radius):
            result = []
            for i in range(n):
                a = phase+angle+tau*i/n
                s = radius*(seed.uniform(.86, 1.14) if organic else 1)
                z = level + (seed.uniform(-.13,.13) if organic else 0)
                result.append(centre + V((rx*s*cos(a), ry*s*sin(a), rz*z)))
            return result
        lo = ring(-.38, 0, .89)
        hi = ring(.45, math.pi/n, .91)
        for i in range(n):
            j = (i+1)%n
            self.face(colour, foot, lo[j], lo[i])
            self.face(colour, lo[i], lo[j], hi[i])
            self.face(colour, lo[j], hi[j], hi[i])
            self.face(colour, hi[i], hi[j], top)

    def trunk(self, height=3.8, bend=.32, r=.29, rings=10, palm=False, base=V((0,0,-.15))):
        last = base
        for i in range(rings):
            t = (i+1)/rings
            end = base + V((bend*(1-cos(t*1.63)), .083*sin(t*4), (height-base.z)*t))
            self.limb(last, end, r*(1.11-.49*i/rings), r*(1.08-.49*t),
                      (BARK_L if i%3 else 0xA56039) if palm else BARK, 9, palm)
            last=end
        return last

    def leaf(self, start, angle, length, high, arch, width, tint, segmented=False, blade=False):
        d = radial(angle)
        lateral = UP.cross(d)
        def centre(t):
            return start+d*(length*t)+UP*(high*t+arch*4*t*(1-t))
        steps = 9 if segmented else 6
        for i in range(steps):
            u, t = i/steps, (i+1)/steps
            b, a = centre(t), centre(u)
            for side in (1,-1):
                def rim(p):
                    w = width*(.04+max(0,sin(p*math.pi))**(.65 if blade else .87))
                    return centre(p)+lateral*(side*w)+d*w*.23-UP*(w*(.4 if blade else .62))
                c, e = rim(u), rim(t)
                if segmented and 0<i<steps-1:
                    c = c.lerp(a, self.random.uniform(.06, .27)) + d*.069
                    e -= d*.043
                # Two crisp folded faces, serrated strip edges. Double sided material.
                if side>0:
                    self.face(tint, a,b,e,c)
                else:
                    self.face(tint, a,c,e,b)
            if not blade:
                self.limb(a,b,.033-.024*u,.033-.024*t,0x9EBF32,4)

    def roots(self, length=.65, high=.56, stilt=False):
        for j in range(7):
            a = tau*j/7
            base = UP*(high+self.random.uniform(-.1,.12))
            toe = radial(a,length*self.random.uniform(.8,1.18),-.16)
            arch = radial(a+.11,length*.68,high*(.79 if stilt else .28))
            self.limb(base,arch,.164,.12,0x87432A,6)
            self.limb(arch,toe,.123,.069,BARK,6)

    def palm(self, fan=False):
        p = self.trunk(3.7 if fan else 4.3, -.32 if fan else .92, .235, 12, True)
        self.roots(.42,.3)
        self.crown(p,(.38,.37,.32),0x89632A)
        for i in range(13):
            a=i*2.4
            k=i/12
            if fan:
                q = p+radial(a,1.2-k*.64,-.1+k*1.42)
                self.limb(p,q,.056,.025,0x809E38,5)
                axis=(q-p).normalized()
                side=radial(a+math.pi/2)
                for j in range(10):
                    def tip(t):
                        t=(t-5)*.235
                        return q+(axis*cos(t)+side*sin(t))*(1.12-.19*abs(t))
                    peak = tip(j+.5)+UP*.072+axis*.075
                    col=LEAVES[(i+j%2)%4]
                    self.face(col,q,tip(j),peak)
                    self.face(col,q,peak,tip(j+1))
            else:
                self.leaf(p, a, 2.31-.95*k, -1.21+2.47*k, .75-.18*k, .44, LEAVES[int(k*3.95)], True)
        for i in range(5):
            self.crown(p+radial(i*1.22,.34,-.27-.09*(i%2)),(.171,.171,.211),0xDE9327 if fan else 0x875027,6)

    def banana(self, travel=False):
        p = self.trunk(2.33 if travel else 2.84,.09,.24,6,True)
        self.roots(.42,.3)
        if travel:
            for i in range(-5,6):
                angle=.31 + (math.pi if i<0 else 0.)
                theta=.257*abs(i)+.06
                d=radial(angle,sin(theta),cos(theta))
                q=p+d*1.09
                self.limb(p+UP*(-.47),q,.068,.046,0x87B32B,5)
                self.leaf(q,angle,1.95*sin(theta),1.74*cos(theta)-.46,.17,.42,LEAVES[(i+6)%4],True,False)
        else:
            for i in range(10):
                k=i/9
                self.leaf(p,i*2.4,2.2-1.55*k*k,-.91+2.7*k,.82-.54*k,.53,LEAVES[i%4],True)
            self.limb(p,p+V((.44,-.18,-.76)),.058,.04,0x628F2C)
            for i in range(20):
                self.crown(p+V((.43,-.17,-.31)) + radial(i*1.22,.15,-.11*(i//5)),(.082,.082,.146),0xFBD239,5,False)
            self.crown(p+V((.46,-.18,-.91)),(.11,.11,.22),0xD94345,6)

    def broad(self, kind):
        stilt = kind==8
        height={4:2.33,5:2.8,6:3.91,7:2.35,8:2.22}[kind]
        top=self.trunk(height,-.19,.31 if kind in (5,6) else .25,5,False,UP*(.76 if stilt else -.15))
        self.roots(.97 if stilt else .73,1.27 if stilt else .69,stilt)
        n={4:8,5:7,6:9,7:6,8:6}[kind]
        for i in range(n):
            a=i*2.4
            k=i/n
            distance={4:1.86,5:1.44,6:1.36,7:1.69,8:1.23}[kind]*(1-k**3*.75)
            origin=top-UP*(1-k)*(2.09 if kind==6 else .91)
            fork=origin+radial(a+.12,distance*.55,.54)
            tip=top+radial(a,distance,(k*2-.5 if kind==6 else .43+k*.91))
            self.limb(origin,fork,.162,.109,BARK,7)
            self.limb(fork,tip,.114,.057,BARK_L,6)
            h={4:.58,5:1.1,6:.76,7:.79,8:.93}[kind]
            c=LEAVES[1+int(k*3)] if kind!=8 else [0x117352,0x279758,0x47AC49][i%3]
            self.crown(tip,(1.12,1.18,h),c)
            if kind==5:
                for j in range(4):
                    q=tip+radial(a+j*.35,.61,-.18)
                    end=q-UP*self.random.uniform(1.23,2.35)
                    self.limb(q,end,.047,.019,0x774930,5)
                    if j==0:
                        self.limb(end,V((end.x,end.y,-.11)),.043,.06,0x834D35,6)
                    else:
                        self.crown(end,(.12,.13,.21),0x76B92D,5)
            for j in range(4):
                b=tip+radial(j*1.57+a,.81,.17+j*.07)
                if kind in (6,7):
                    flowers=[0xE6452F,0xFF6528,0xFFA32D] if kind==7 else [0xE53352,0xFF6270]
                    if kind==7:
                        self.crown(b,(.59,.55,.44),flowers[(j+i)%3],7)
                    else:
                        for t in range(3):
                            self.crown(b+radial(t*2,.19,.25),(.17,.17,.15),flowers[t%2],5)
                else:
                    self.crown(b,(.57,.62,h*.66),LEAVES[min(4,1+int(k*3)+j%2)],7)

    def screw(self):
        p=self.trunk(2.08,.18,.28,5,True)
        self.roots(.79,1.02,True)
        for i in range(4):
            end=p+radial(i*2.4,1.12 if i<3 else .12,.63+i*.34)
            self.limb(p,end,.15,.091,BARK_L,7)
            for j in range(19):
                k=j/18
                self.leaf(end,j*2.4+i,1.37-k*k*1.03,-1.16+2.63*k,.41,.18,
                          [0x156D55,0x178A57,0x65B235,0xA8CE39][int(k*3.9)],False,True)
            self.crown(end+V((.1,-.1,-.35)),(.21,.21,.28),0xF47A19,7)

    def make(self, kind):
        if kind<2: self.palm(kind==1)
        elif kind<4: self.banana(kind==3)
        elif kind<9: self.broad(kind)
        else: self.screw()
        mesh=bpy.data.meshes.new(TREES[kind]+'_Canopy')
        mesh.from_pydata(self.points, [], self.faces)
        attr=mesh.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='CORNER')
        for poly,colour in zip(mesh.polygons,self.colours):
            for i in poly.loop_indices:
                attr.data[i].color_srgb=colour
        mesh.update()
        return mesh

def create():
    if SOURCE.exists():
        raise RuntimeError("Grove.blend already exists. Export your edits with npm run export.")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    collection=bpy.data.collections.new("Nursery")
    scene.collection.children.link(collection)
    mat=bpy.data.materials.new("Breeze • painted foliage")
    mat.use_nodes=True
    col=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    col.layer_name="Paint"
    shader=mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs['Roughness'].default_value=.83
    mat.node_tree.links.new(col.outputs[0],shader.inputs['Base Color'])
    for i,key in enumerate(TREES):
        mesh=Tree(i).make(i)
        ob=bpy.data.objects.new(key,mesh)
        collection.objects.link(ob)
        ob.location=((i%5-2)*6.6,(i//5-.5)*8,0)
        mesh.materials.append(mat)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_distance=25
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.overlay.show_overlays=False
        if area.type=='FILE_BROWSER' and area.spaces.active.params:
            area.spaces.active.params.directory=b'/'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE),compress=True)

def export():
    section=bpy.data.collections['Nursery']
    bpy.ops.object.select_all(action='DESELECT')
    for key in TREES:
        ob=section.objects.get(key)
        if not ob or ob.type!='MESH' or not ob.data.polygons:
            raise RuntimeError('Missing nursery mesh: '+key)
        ob.select_set(True)
        ob.location=(0,0,0)
    target=TEMP/'grove.glb'
    result=bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',
        use_selection=True,export_yup=True,export_apply=True,export_animations=False,
        export_cameras=False,export_lights=False)
    if 'FINISHED' not in result:
        raise RuntimeError('Nursery export failed')
    target.replace(ROOT/'public'/'assets'/'grove.glb')

if __name__=='__main__':
    if sys.argv[-1]=='nursery': create()
    export()
