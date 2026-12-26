using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using static Windrest.IslandData;
using static UnityEngine.Mathf;

namespace Windrest
{
    public sealed partial class IslandGame
    {
        public sealed class Patch
        {
            public Site site;
            public GameObject live,spent;
            public Collider solid;
            public Renderer paint;
            public Vector3 pivot,axis;
            public float flash,fall,bloom;
            public bool buried,harvested;
        }
        public readonly List<Patch> Sites=new List<Patch>();
        readonly List<Transform> gems=new List<Transform>();
        readonly List<Collider> ridge=new List<Collider>();
        MaterialPropertyBlock paintBlock;
        Patch target,strike;
        float remaining;
        Transform farm,camps;
        LineRenderer ring;
        class Chip {public Rigidbody body;public Transform art;public float life;}
        readonly Dictionary<string,List<Chip>> pool=new Dictionary<string,List<Chip>>();
        public Patch ActiveSite=>target;
        public bool Working=>remaining>0;
        static BoxCollider Block(Transform parent,string label,float[] b){
            var piece=Group(label,parent);
            piece.transform.localPosition=Point(b);
            if(b.Length>6)piece.transform.localRotation=Face(b[6]);
            var box=piece.AddComponent<BoxCollider>();
            box.size=new Vector3(b[3],b[4],b[5]);
            return box;
        }
        static CapsuleCollider Column(GameObject root,float r,float h){
            var solid=root.AddComponent<CapsuleCollider>();
            solid.radius=r;solid.height=Max(h+.4f,r*2);
            solid.center=Vector3.up*((h-.4f)/2);
            return solid;
        }
        void InitIsland(){
            paintBlock=new MaterialPropertyBlock();
            var land=outdoors.transform;
            farm=Group("Harvest",land).transform;
            camps=Group("Homestead",land).transform;
            var fixtures=Group("Collision",land).transform;
            for(int i=0;i<World.boxes.Length;i++){
                bool mine=i<World.boxes.Length-6;
                var shape=Block(fixtures,mine?"Lift":"Beacon steps",World.boxes[i]);
                if(mine)ridge.Add(shape);
            }
            foreach(var post in World.posts){
                var obj=Group(post.h>=12?"Beacon tower":"Fence",fixtures);
                obj.transform.localPosition=Point(post.x,post.y,post.z);
                if(post.r>1){
                    // Keep large landmark footprints upright all the way to the ground.
                    var column=Column(obj,post.r,post.h);
                    column.height=post.h+2*post.r;
                    column.center=Vector3.up*post.h*.5f;
                }else Column(obj,post.r,post.h);
            }
            for(int i=0;i<World.stars.Length;i++){
                var p=World.stars[i];
                var star=Spawn("Star",land);
                star.transform.position=Ground(p[0],p[1])+Vector3.up*1.14f;
                star.SetActive(!Save.stars.Contains(i));gems.Add(star.transform);
            }
            if(layout)foreach(Transform old in layout)old.gameObject.SetActive(false);
            foreach(var site in World.sites){
                var initial=Point(site.x,site.y-.028f,site.z);
                var cached=layout?layout.Find(site.key):null;
                if(cached&&(cached.childCount!=1||cached.GetChild(0).name!=site.art))cached=null;
                var plant=cached?cached.gameObject:Group(site.key,farm);
                var model=cached?cached.GetChild(0).gameObject:Spawn(site.art,plant.transform);
                var patch=new Patch{site=site,live=plant,pivot=initial,paint=model.GetComponentInChildren<Renderer>()};
                plant.transform.position=initial;plant.transform.localScale=Vector3.one*site.s;
                if(site.tree!=null)model.transform.localRotation=Face(site.spin);
                if(site.kind!="log"&&site.kind!="pebble"){
                    patch.spent=Spawn("Spent-"+(site.kind=="stone"?"ore":site.kind),farm);
                    patch.spent.transform.position=initial;
                    patch.spent.transform.localScale=Vector3.one*site.s;
                }else patch.spent=Group("Empty bed",farm);
                var solid=Column(plant,site.r/site.s,site.height/site.s);
                if(!site.IsTree&&site.r>site.height*.5f){
                    solid.height=2*solid.radius;solid.center=Vector3.up*(site.height/site.s-solid.radius);
                }
                patch.solid=solid;
                bool spent=Save.depleted.TryGetValue(site.key,out double end);
                if(!spent&&(Distance(initial,Save.x,Save.z)<site.r+.31f||
                    Save.camp.Exists(b=>Covers(b,site.x,site.z,site.r+.1f)))){
                    spent=true;end=Save.minute+.01;
                }
                if(spent)Save.depleted[site.key]=Math.Min(Save.minute+site.regrow,end);
                patch.harvested=spent;
                solid.enabled=!spent;plant.SetActive(!spent);patch.spent.SetActive(spent);
                Sites.Add(patch);
            }
            Physics.SyncTransforms();
            RestoreCamp();SyncStumps();
            ring=Line(land,"Focus",Palette.Gold,.043f,48);
            InitDoors();
            InitAccents();
            foreach(string id in new[]{"wood","stone","berry","ore"}){
                var chips=pool[id]=new List<Chip>();
                for(int k=0;k<9;k++){
                    var shell=Group("Chips",land);
                    shell.layer=2;
                    var b=shell.AddComponent<Rigidbody>();
                    b.mass=.2f;b.collisionDetectionMode=CollisionDetectionMode.Discrete;
                    var ball=shell.AddComponent<SphereCollider>();ball.radius=.12f;
                    Physics.IgnoreCollision(ball,walker);
                    var chip=Spawn("Drop-"+id,shell.transform);
                    shell.SetActive(false);
                    chips.Add(new Chip{body=b,art=chip.transform});
                }
            }
            Physics.SyncTransforms();
        }
        void Spray(Patch p,bool finish){
            int count=finish?5:2;
            for(int i=0;i<count;i++){
                string id=p.site.IsTree||p.site.kind=="log"?"wood":p.site.kind=="berry"?"berry":p.site.kind=="ore"&&i%2==1?"ore":"stone";
                var chip=pool[id].Find(c=>c.life<=0);
                if(chip==null)continue;
                float angle=2*PI*i/count+UnityEngine.Random.value*.3f;
                var dir=new Vector3(Sin(angle),0,Cos(angle));
                chip.life=finish?1.04f:.52f;
                chip.art.localPosition=Vector3.zero;chip.art.localScale=Vector3.one*(finish?1:.55f);
                chip.body.gameObject.SetActive(true);
                chip.body.position=p.pivot+Vector3.up*.8f+dir*(p.site.r+.2f);
                chip.body.linearVelocity=dir*1.5f+Vector3.up*(2+UnityEngine.Random.value*1.5f);
                chip.body.angularVelocity=new Vector3(3,4*dir.x,5);
            }
        }
        void OutdoorStep(float dt){
            Vector3 pos=Position;
            UpdateCamp();
            Renewal="";
            float nearest=3.1f;
            foreach(var p in Sites){
                var s=p.site;
                if(p.flash>0){
                    p.flash=Max(0,p.flash-dt);
                    p.live.transform.rotation=Quaternion.AngleAxis(Sin(p.flash*24)*p.flash*19,p.axis);
                    paintBlock.Clear();paintBlock.SetFloat("_Flash",p.flash*2);
                    p.paint.SetPropertyBlock(paintBlock);
                }
                if(p.fall>0){
                    p.fall=Max(0,p.fall-dt);
                    float u=1-p.fall/(s.IsTree?.91f:.34f);
                    if(s.IsTree)p.live.transform.rotation=Quaternion.AngleAxis(u*u*87,p.axis);
                    p.live.transform.localScale=Vector3.one*(s.s*Clamp01((1-u)*5));
                    if(p.fall<=0)p.live.SetActive(false);
                }else if(p.harvested&&!p.buried){
                    double left=Save.depleted[s.key]-Save.minute;
                    float d=Distance(pos,s.x,s.z);
                    if(left<=0&&d>s.r+.48f){
                        Save.depleted.Remove(s.key);p.spent.SetActive(false);p.harvested=false;
                        p.live.transform.SetPositionAndRotation(p.pivot,Quaternion.identity);
                        p.live.transform.localScale=Vector3.one*s.s;
                        p.solid.enabled=true;p.live.SetActive(true);p.bloom=.56f;
                        continue;
                    }
                    if(d<nearest){
                        nearest=d;
                        int seconds=Max(0,CeilToInt((float)(left*World.climate.dayLengthMinutes/(24*pace))));
                        Renewal=s.label.Substring(2)+" · "+(seconds>0?seconds/60+"分"+(seconds%60).ToString("00")+"秒后刷新":"退开后刷新");
                    }
                    if(s.IsTree){
                        float k=.3f*WeatherBook.Smooth((float)(1-left/s.regrow),.12f,1);
                        if(p.live.activeSelf!=(k>.012f))p.live.SetActive(k>.012f);
                        if(k>.012f){
                            p.live.transform.SetPositionAndRotation(p.pivot+Vector3.up*(.36f*s.s*(1-k)),Quaternion.identity);
                            p.live.transform.localScale=Vector3.one*(k*s.s);
                        }
                    }
                }
                if(p.bloom>0){
                    p.bloom=Max(0,p.bloom-dt);
                    p.live.transform.localScale=Vector3.one*(s.s*(1-(s.IsTree?.7f:.91f)*Pow(p.bloom/.56f,2)));
                }
            }
            foreach(var list in pool.Values)foreach(var c in list){
                if(c.life<=0)continue;
                c.life-=dt;
                if(c.life<=0)c.body.gameObject.SetActive(false);
                else if(c.life<.25f){
                    c.art.position=Vector3.Lerp(c.body.position,pos+Vector3.up*.76f,1-4*c.life);
                    c.art.localScale=Vector3.one*c.life*3.8f;
                }
            }
            for(int i=0;i<gems.Count;i++){
                var star=gems[i];
                if(!star.gameObject.activeSelf)continue;
                var point=World.stars[i];
                star.position=Ground(point[0],point[1])+Vector3.up*(1.14f+Sin(Elapsed*2.72f+i)*.105f);
                star.rotation=Quaternion.Euler(0,43*Sin(Elapsed*1.8f+i*3.4f),8);
                if(!Flying&&(star.position-pos-Vector3.up*.89f).sqrMagnitude<1.52f){
                    Started=true;Save.stars.Add(i);star.gameObject.SetActive(false);Save.Restore(12,0,30);
                    Celebrate(star.position);
                    sound.Play("star");Notice(Save.stars.Count==gems.Count?"岛上的星芒已全部集齐！":"拾获星芒 · 生命 +12　体力 +30");
                    Persist();
                }
            }
        }
        void UpdateTarget(){
            target=null;nearHome=null;spot=door=null;
            Prompt="";Damage=TotalHits=0;
            ring.enabled=false;
            if(Flying||Placing||Swimming)return;
            var p=Position;
            if(Save.Inside){FindSpot();return;}
            float best=float.PositiveInfinity;
            var forward=Direction(yaw);
            bool Choose(Vector3 q,float r,float bias=0){
                var diff=q-p;
                if(Abs(diff.y)>1.94f)return false;
                diff.y=0;
                float d=diff.magnitude;
                if(d>r+2.04f)return false;
                float score=d-r*.65f-Vector3.Dot(forward,diff.normalized)*.56f-bias;
                if(score>=best)return false;
                best=score;return true;
            }
            foreach(var n in Sites)if(!n.harvested&&Choose(n.pivot,n.site.r,n.site.tool==Save.tool?.34f:0))target=n;
            foreach(var h in buildings){
                var dims=World.plans[h.data.kind].size;
                if(Choose(h.go.transform.position,Max(dims[0],dims[2])*.5f)){nearHome=h;target=null;}
            }
            if(nearHome==null||!Covers(nearHome.data,p.x,-p.z,1.05f)){
                foreach(var pair in World.rooms){
                    var c=pair.Value;
                    if(pair.Key=="home"&&Abs(p.x-c.x)>1.66f||pair.Key=="mine"&&Abs(p.x-c.x)>1.45f)continue;
                    if(Distance(p,c.x,c.z)<2.65f&&Abs(p.y-Ground(c.x,c.z).y)<1.5f){
                        door=pair.Key;Prompt="进入"+c.name;target=null;nearHome=null;return;
                    }
                }
            }
            var selected=strike??target;
            if(selected!=null){
                var n=selected.site;
                Prompt=n.label+(n.hits>1?" · 长按":"");
                Save.damage.TryGetValue(n.key,out int damage);
                Damage=damage;TotalHits=n.hits;
                Mark(selected.pivot,n.r+.24f);
            }else if(nearHome!=null){
                var spec=World.plans[nearHome.data.kind];
                Prompt="使用"+spec.name;
                Mark(nearHome.go.transform.position,Max(spec.size[0],spec.size[2])*.57f);
            }
        }
        void Mark(Vector3 center,float radius){
            if(ui.Photo)return;
            ring.enabled=true;radius*=1+.027f*Sin(Elapsed*4);
            for(int i=0;i<48;i++){
                float a=i*2*PI/48;
                var q=Ground(center.x+radius*Sin(a),-center.z+radius*Cos(a));
                ring.SetPosition(i,q+Vector3.up*.069f);
            }
        }
        public void Interact(){
            if(!Available||Paused||Flying||remaining>0||Swimming)return;
            Started=true;
            if(Placing){Place();return;}
            UpdateTarget();
            if(Save.Inside){Explore();return;}
            if(door!=null){
                if(!grounded){Notice("落地后再进入");return;}
                Persist();SwitchRoom(door);return;
            }
            if(nearHome!=null){Station=nearHome.data;Menu("station");return;}
            if(target==null){Notice("走近资源或建筑 · 按 M 查看地图");held=false;return;}
            if(!grounded)return;
            var site=target.site;
            if(Save.bag.Count+site.reward.Count>World.capacity.bag){Notice("背包空间不足 · 按 I 整理");held=false;return;}
            if(Save.energy<4){Notice("稍作休息，恢复体力");held=false;return;}
            if(site.tool!=null)Save.tool=site.tool;
            strike=target;remaining=.58f;
            var dir=target.pivot-Position;dir.y=0;if(dir.sqrMagnitude>.001f)Actor.rotation=Quaternion.LookRotation(dir);
        }
        void StrikeStep(float dt){
            if(remaining<=0)return;
            remaining=Max(0,remaining-dt);
            if(strike!=null&&remaining<=.58f*.46f){
                var patch=strike;strike=null;
                var s=patch.site;
                if(patch.harvested||Distance(Position,s.x,s.z)>s.r+2.09f||Save.bag.Count+s.reward.Count>World.capacity.bag){held=false;return;}
                Save.Restore(0,0,-4);recovery=.6f;
                sound.Play(s.kind=="berry"?"plant":s.reward.stone>0?"stone":"wood");
                Save.damage.TryGetValue(s.key,out var d);
                d+=Save.upgraded?2:1;
                patch.flash=.26f;patch.bloom=0;
                patch.axis=Vector3.Cross(Vector3.up,(patch.pivot-Position).normalized).normalized;
                bool done=d>=s.hits;
                if(done){
                    Save.depleted[s.key]=s.kind=="berry"?World.climate.BerryReady(Save.minute,s.regrow,Save.climateSeed):Save.minute+s.regrow;
                    Save.damage.Remove(s.key);patch.solid.enabled=false;patch.harvested=true;
                    patch.spent.SetActive(true);patch.fall=s.IsTree?.91f:.34f;
                    Save.bag.Add(s.reward);Notice(World.Price(s.reward,true));held=false;
                }else Save.damage[s.key]=d;
                Spray(patch,done);Persist();
            }
            if(remaining<=0&&held)Interact();
        }
    }
}
