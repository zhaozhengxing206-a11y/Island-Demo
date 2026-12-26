"""Author six-pivot Blender NLA loops. These are INITIAL poses, edits live in Workshop."""
import bpy
from math import sin, cos, tau, pi
from mathutils import Quaternion, Vector

JOINTS = ('Body','ArmL','ArmR','LegL','LegR','Scarf')
CLIPS = [('Run',16), ('Chop',17), ('Swim',36)]
def smooth(v,a,b):
    x = min(1,max(0,(v-a)/(b-a)))
    return x*x*(3-2*x)

def pose(clip, t, name, rest):
    a = tau*t
    side = -1 if name.endswith("L") else 1
    pos=rest.copy()
    pitch=yaw=roll=0
    if clip=='Run':
        # Swing the feet below the hips. Rise twice per stride with an opposing shoulder twist.
        pos.z += .082*sin(a)**2 + .019 if name!='Scarf' else 0
        if name.startswith('Leg'):
            pitch = -side*.91*sin(a) -.09
            pos.y -= side*.043*cos(a)
        elif name.startswith('Arm'):
            pitch = side*.85*sin(a)+.24
            roll = side*(.13+.08*cos(a))
            pos.y += .113 + side*.05*cos(a)
            pos.z -= .046
        elif name=='Body':
            pitch = -.215+.03*cos(2*a)
            yaw = .112*sin(a)
            roll = .052*cos(a)
        else:
            pitch = .11*sin(2*a)
            yaw = -.48+.16*cos(a)
            roll = -.33+.18*sin(2*a)
    elif clip=='Chop':
        wind = smooth(t,0,.31)
        hit = smooth(t,.31,.56)
        relax = 1-smooth(t,.66,1)
        force = (wind-hit)*relax
        if name=='Body':
            pitch=(.15*wind-.46*hit)*relax
            yaw=(.32*wind-.56*hit)*relax
            roll=-.09*wind*relax
            pos.z-=.059*hit*relax
        elif name=='ArmR':
            pitch=(2.34*wind-1.67*hit)*relax
            roll=.12+(.35*wind-.56*hit)*relax
            yaw=-.18*force
            pos.y+=(-.085*wind+.268*hit)*relax
            pos.z+=(.092*wind-.147*hit)*relax
        elif name=='ArmL':
            pitch=.71*force-.31*hit*relax
            roll=-.09-.89*wind*relax
            pos.y+=.11*hit*relax
        elif name.startswith('Leg'):
            roll=.095*side*wind*relax
            pitch=side*.16*wind*relax
        else:
            roll=-.26*force+.28*hit*relax
    else:
        # Front crawl about the hips. One hand recovers while the other pulls.
        if name.startswith('Arm'):
            cycle=a+(pi if side<0 else 0)
            pitch=pi-cycle
            roll=side*(.24+.4*max(0,-sin(cycle)))
        elif name.startswith('Leg'):
            pitch=.22*side*sin(3*a)
            roll=side*.06
        elif name=='Body':
            pitch=.19+.065*cos(2*a)
            yaw=.21*sin(a)
            roll=.1*cos(a)
        else:
            roll=-.37+.17*sin(2*a)
            yaw=-.45
    q=Quaternion((0,0,1),yaw) @ Quaternion((1,0,0),pitch) @ Quaternion((0,-1,0),roll)
    if clip=='Swim' and name!='Scarf':
        tilt=Quaternion((1,0,0),-1.16)
        hip=Vector((0,0,.49))
        pos=hip + tilt @ (pos-hip)
        pos.z+=.066+.036*sin(2*a)
        q=tilt @ q
    return pos,q

def author():
    scene=bpy.context.scene
    scene.render.fps=30
    scene.frame_start=1
    scene.frame_end=100
    for name in JOINTS:
        ob=bpy.data.objects[name]
        if ob.animation_data:
            raise ValueError('Existing motion on '+name+'; edit the NLA tracks directly.')
        ad=ob.animation_data_create()
        rest=ob.location.copy()
        ob.rotation_mode='QUATERNION'
        for clip,duration in CLIPS:
            action=bpy.data.actions.new(clip+'_'+name)
            ad.action=action
            prev=None
            for i in range(duration+1):
                pos,q=pose(clip,i/duration,name,rest)
                if prev and prev.dot(q)<0: q.negate()
                prev=q
                ob.location,ob.rotation_quaternion=pos,q
                ob.keyframe_insert('location',frame=1+i)
                ob.keyframe_insert('rotation_quaternion',frame=1+i)
            ad.action=None
            track=ad.nla_tracks.new()
            track.name=clip
            track.strips.new(clip,1,action)
            track.mute=True
            ob.location=rest
            ob.rotation_quaternion=(1,0,0,0)
    scene.frame_set(1)
