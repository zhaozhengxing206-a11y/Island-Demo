using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using static Windrest.IslandData;

namespace Windrest
{
    public sealed partial class IslandGame
    {
        sealed class Interior
        {
            public GameObject root,gates;
            public Mechanism[] mechanisms;
            public Light[] lamps;
            public Transform drive,pinion,stone,water,lens,bank,sails;
            public float power,open,phase;
        }
        public readonly Dictionary<string,Vector3> Doors=new Dictionary<string,Vector3>();
        public Cabin Room=>Save.Inside?World.rooms[Save.inside]:null;
        public Progress Discovery=>Save.Inside&&!Save.Home?Save.discoveries[Save.inside]:null;
        public string Focus=>door??spot;
        readonly Dictionary<string,Interior> interiors=new Dictionary<string,Interior>();
        Interior inside;
        string door,spot;
        void InitDoors(){
            foreach(var item in World.rooms){
                var c=item.Value;
                bool lift=item.Key=="mine";
                Doors[item.Key]=Ground(c.x,c.z)+Vector3.up*(lift?1.98f:2.38f)+Vector3.forward*(lift?1.91f:0);
            }
        }
        Interior LoadRoom(string id){
            if(interiors.TryGetValue(id,out var room))return room;
            var root=Spawn("Room-"+id,transform);
            room=new Interior{root=root,lamps=root.GetComponentsInChildren<Light>(true),mechanisms=root.GetComponentsInChildren<Mechanism>(true)};
            foreach(var t in root.GetComponentsInChildren<Transform>(true)){
                switch(t.name){
                    case "Drive":room.drive=t;break;
                    case "Pinion":room.pinion=t;break;
                    case "Millstone":room.stone=t;break;
                    case "HoldWater":room.water=t;break;
                    case "Fresnel":room.lens=t;break;
                    case "CloudBank":room.bank=t;break;
                    case "DistantSails":room.sails=t;break;
                }
            }
            var hull=Group("Hull",root.transform).transform;
            foreach(var b in World.rooms[id].blocks)Block(hull,"Structure",b);
            room.gates=Group("Interlock",root.transform);
            foreach(var b in World.rooms[id].gates)Block(room.gates.transform,"Lock",b);
            interiors[id]=room;
            return room;
        }
        void SwitchRoom(string id){
            CancelPlan();ClearInput();
            Station=null;Furniture=null;Renewal="";Condition="";Warm=Shelter=false;
            nearHome=null;spot=door=null;
            if(inside!=null)inside.root.SetActive(false);
            Save.inside=id;
            outdoors.SetActive(id==null);
            inside=id==null?null:LoadRoom(id);
            if(inside!=null){
                inside.root.SetActive(true);
                inside.power=Discovery?.active==true?1:0;
                inside.open=Discovery?.opened==true?1:0;
                IndoorStep(0);
                Physics.SyncTransforms();
                Warp(Point(Room.spawn),0);
            }else{
                Physics.SyncTransforms();
                var p=Ground(Save.x,Save.z);
                // Resume atop a low step or fence. Never treat map coordinates
                // as local room coordinates, even when loading inside.
                if(Physics.Raycast(p+Vector3.up*1.7f,Vector3.down,out var hit,2.5f,WorldLayers))p=hit.point;
                Warp(p,Save.yaw);UpdateCamp();
            }
            if(!ready)return;
            sound.Play("wood");UpdateTarget();EnvironmentStep(0);Persist();
            Notice(id!=null?"进入"+Room.name+" · M 查看平面图":"已返回海岛");
        }
        void FindSpot(){
            float closest=2.2f;
            foreach(var pair in Room.spots){
                var a=pair.Value;
                float d=Distance(Position,a[0],a[2]);
                if(d>=closest||Abs(Position.y+1.3f-a[1])>=1.35f)continue;
                closest=d;spot=pair.Key;
            }
            if(spot==null)return;
            if(Save.Home){Prompt=spot=="exit"?"走出灯塔":"使用"+World.furniture[spot].name;return;}
            Prompt=spot=="lever"&&Discovery.active?"机关已启动 · 查看探索记录":
                spot=="chest"&&Discovery.opened?"已取走补给 · 查看探索记录":
                spot=="chest"&&!Discovery.active?"检查上锁的箱子":Room.actions[spot];
        }
        void Explore(){
            if(spot==null){Notice(Save.Home?"走近设施按 E 使用 · M 查看基地平面图":Discovery.Hint(Room));return;}
            if(spot=="exit"){SwitchRoom(null);return;}
            var dir=Point(Room.spots[spot])-Position;dir.y=0;
            if(dir.sqrMagnitude>.001f)Actor.rotation=Quaternion.LookRotation(dir);
            if(Save.Home){Furniture=spot;Station=null;Menu("station");return;}
            var p=Discovery;
            if(spot=="note"){p.read=true;sound.Play("plant");Menu("note");return;}
            if(!grounded)return;
            if(spot=="lever"&&!p.active){
                p.active=true;sound.Play(Save.inside=="mine"?"stone":"build");Notice(Room.activated);
            }else if(spot=="chest"&&!p.opened){
                if(!p.active){Notice("箱子上了锁 · "+Room.hint);return;}
                int missing=Save.bag.Count+Room.loot.Count-World.capacity.bag;
                if(missing>0){Notice("背包还需腾出 "+missing+" 件空间 · 补给已保留");return;}
                p.opened=true;Save.bag.Add(Room.loot);sound.Play("star");Notice(World.Price(Room.loot,true));
            }else{Menu("map");return;}
            Persist();
        }
        void IndoorStep(float dt){
            float t=Elapsed;
            if(inside.lens){
                inside.lens.localRotation=Quaternion.Euler(0,-.514f*t*Rad2Deg,0);
                inside.bank.localRotation=Quaternion.Euler(0,-.002f*t*Rad2Deg,0);
                inside.sails.localRotation=Quaternion.Euler(0,-.006f*t*Rad2Deg,0);
                var p=inside.sails.localPosition;p.y=-6.922f+.063f*Sin(t);inside.sails.localPosition=p;
            }
            if(inside.water){
                var ocean=inside.water.localPosition;ocean.y=-.356f+.073f*Sin(t*1.73f);inside.water.localPosition=ocean;
            }
            if(Discovery==null)return;
            bool wreck=Save.inside=="wreck";
            inside.power=MoveTowards(inside.power,Discovery.active?1:0,dt/(wreck?.95f:.36f));
            inside.open=MoveTowards(inside.open,Discovery.opened?1:0,dt/.56f);
            bool locked=inside.power<1;
            if(locked!=inside.gates.activeSelf)inside.gates.SetActive(locked);
            float on=SmoothStep(0,1,inside.power),loot=SmoothStep(0,1,inside.open);
            foreach(var m in inside.mechanisms)m.Apply(on,loot);
            if(inside.drive){
                inside.phase+=on*dt*.62f;
                inside.drive.localRotation=Quaternion.Euler(0,0,inside.phase*Rad2Deg);
                inside.pinion.localRotation=Quaternion.Euler(0,0,15-2*inside.phase*Rad2Deg);
                inside.stone.localRotation=Quaternion.Euler(0,2*inside.phase*Rad2Deg,0);
            }
        }
    }
}
