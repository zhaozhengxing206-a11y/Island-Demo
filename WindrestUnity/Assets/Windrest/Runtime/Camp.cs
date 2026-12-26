using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;
using static Windrest.IslandData;

namespace Windrest
{
    public sealed partial class IslandGame
    {
        sealed class Home
        {
            public GameObject go;
            public Building data;
            public BoxCollider solid;
        }
        readonly List<Home> buildings=new List<Home>();
        Home nearHome,source;
        public Building Station{get;private set;}
        public string Furniture{get;private set;}
        public Recipe Facility=>Furniture!=null?World.furniture[Furniture]:Station!=null?World.plans[Station.kind]:null;
        public string StationKind=>Furniture!=null?Facility.kind:Station?.kind;
        public bool Placing=>blueprint!=null;
        public string Plan=>blueprint?.kind;
        public bool Relocating=>source!=null;
        public string Obstacle {get;private set;}
        Building blueprint;
        GameObject ghost;
        LineRenderer outline;
        Renderer[] preview;
        float turn;
        readonly Collider[] overlaps=new Collider[96];

        bool Covers(Building b,float x,float z,float radius){
            float dx=x-b.x,dz=z-b.z,c=Cos(b.yaw),s=Sin(b.yaw);
            var size=World.plans[b.kind].size;
            float u=Max(0,Abs(dx*c-dz*s)-size[0]*.5f),v=Max(0,Abs(dx*s+dz*c)-size[2]*.5f);
            return u*u+v*v<radius*radius;
        }
        bool OnRidge(float x,float z,Building b=null){
            if(Abs(x-9)>6||Abs(z+46)>6)return false;
            var size=b==null?new[]{.62f,.22f,.62f}:World.plans[b.kind].size;
            var center=Ground(x,z)+Vector3.up*(b==null?1.54f:size[1]*.5f);
            var ext=new Vector3(size[0]*.5f+.03f,size[1]*.5f+.04f,size[2]*.5f+.03f);
            int n=Physics.OverlapBoxNonAlloc(center,ext,overlaps,Face(b?.yaw??0),1);
            for(int i=0;i<n;i++)if(ridge.Contains(overlaps[i]))return true;
            return false;
        }
        string Blocked(Building b,Home old=null,bool restoring=false){
            var size=World.plans[b.kind].size;
            float w=size[0]/2,h=size[1]/2,d=size[2]/2;
            var center=Ground(b.x,b.z);var rot=Face(b.yaw);
            for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
                var p=center+rot*new Vector3(i*w,0,j*d);
                if(World.Edge(p.x,-p.z)>.947f)return "太靠近海岸";
                if(Abs(Ground(p.x,-p.z).y-center.y)>.35f)return "地面过陡";
            }
            if(Covers(b,World.start[0],World.start[1],1))return "请留出出生点";
            foreach(var room in World.rooms.Values)if(Covers(b,room.x,room.z,1.55f))return "请留出入口通道";
            if(restoring?Covers(b,Save.x,Save.z,.55f):Covers(b,Position.x,-Position.z,.36f))return "请避开角色";
            foreach(var site in Sites)if(!site.harvested&&Covers(b,site.site.x,site.site.z,site.site.r+.09f))return "这里有资源生长";
            for(int i=0;i<gems.Count;i++)
                if(!Save.stars.Contains(i)&&Covers(b,World.stars[i][0],World.stars[i][1],.5f))return "请避开星芒";
            int count=Physics.OverlapBoxNonAlloc(center+Vector3.up*h,new Vector3(w+.025f,h+.15f,d+.025f),overlaps,rot,1);
            for(int i=0;i<count;i++)if(overlaps[i]!=old?.solid)return "与已有物体重叠";
            return "";
        }
        void Construct(Building data){
            var go=Spawn("Camp-"+data.kind,camps);
            go.transform.SetPositionAndRotation(Ground(data.x,data.z),Face(data.yaw));
            var size=World.plans[data.kind].size;
            var solid=go.AddComponent<BoxCollider>();
            solid.size=new Vector3(size[0],size[1],size[2]);
            solid.center=Vector3.up*(size[1]/2);
            buildings.Add(new Home{go=go,data=data,solid=solid});
            Physics.SyncTransforms();
        }
        void RestoreCamp(){
            var displaced=new List<Building>();
            if(OnRidge(Save.x,Save.z)){Save.x=World.rooms["mine"].x;Save.z=World.rooms["mine"].z;}
            foreach(var b in Save.camp){
                if(OnRidge(b.x,b.z,b))displaced.Add(b);
                else Construct(b);
            }
            // Retain ID, inventory and original orientation in pre-expansion saves.
            foreach(var b in displaced){
                var candidate=new Building{kind=b.kind,yaw=b.yaw};
                for(int r=1;r<48;r++){
                    for(int k=0;k<8*r;k++){
                        float a=k*PI/(4*r);
                        candidate.x=b.x+r*Sin(a);candidate.z=b.z+r*Cos(a);
                        if(Blocked(candidate,null,true)!="")continue;
                        b.x=candidate.x;b.z=candidate.z;r=48;break;
                    }
                }
                Construct(b);
            }
            AdvanceQuest();
        }
        void AdvanceQuest(){
            if(Save.quest<2&&Save.camp.Exists(b=>b.kind=="fire"))Save.quest=2;
            if(Save.quest==2&&Save.camp.Exists(b=>b.kind=="tent"))Save.quest=3;
            if(Save.quest==3&&Save.upgraded)Save.quest=4;
        }
        void SyncStumps(){
            foreach(var p in Sites){
                if(!p.harvested)continue;
                p.buried=buildings.Exists(h=>Covers(h.data,p.site.x,p.site.z,p.site.r+.1f));
                p.spent.SetActive(!p.buried);
                if(p.buried){p.fall=0;p.live.SetActive(false);}
            }
        }
        void UpdateCamp(){
            Warm=Shelter=false;
            foreach(var h in buildings){
                if(h.data.kind=="fire"&&Distance(Position,h.data.x,h.data.z)<4.6f)Warm=true;
                if(h.data.kind=="tent"&&Distance(Position,h.data.x,h.data.z)<3.6f)Shelter=true;
            }
        }
        void Begin(string kind,Home old=null){
            CancelPlan();Menu("");
            source=old;turn=old==null?0:old.data.yaw-yaw;
            blueprint=new Building{kind=kind};
            ghost=Spawn("Camp-"+kind,camps);
            preview=ghost.GetComponentsInChildren<Renderer>();
            foreach(var r in preview)r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
            foreach(var l in ghost.GetComponentsInChildren<Light>())l.enabled=false;
            if(!outline)outline=Line(camps,"Plot",Palette.Allow,.084f,7);
            outline.enabled=true;Obstacle=null;Locate();
            if(old!=null)Notice("移动"+World.plans[kind].name+" · 确认前保留原位");
        }
        void Locate(){
            if(!Placing)return;
            var p=Position+Direction(yaw)*(Plan=="tent"?3.6f:2.87f);
            blueprint.x=Floor(p.x*4+.5f)*.25f;blueprint.z=Floor(-p.z*4+.5f)*.25f;blueprint.yaw=yaw+turn;
            var root=Ground(blueprint.x,blueprint.z);var facing=Face(blueprint.yaw);
            ghost.transform.SetPositionAndRotation(root,facing);
            var reason=Blocked(blueprint,source);
            if(Obstacle!=reason){
                Obstacle=reason;
                Color tint=Obstacle==""?Palette.Allow:Palette.Deny;
                paintBlock.Clear();Color color=tint.linear;color.a=.79f;
                paintBlock.SetVector("_Ghost",color);
                foreach(var r in preview)r.SetPropertyBlock(paintBlock);
                outline.startColor=outline.endColor=tint;
            }
            var size=World.plans[Plan].size;
            float w=size[0]*.5f+.1f,d=size[2]*.5f+.1f;
            void Knot(int index,float x,float z){
                Vector3 q=root+facing*new Vector3(x,0,z);
                outline.SetPosition(index,Ground(q.x,-q.z)+Vector3.up*.076f);
            }
            Knot(0,-w,d);Knot(1,w,d);Knot(2,w,-d);Knot(3,.27f,-d);
            Knot(4,0,-d-.37f);Knot(5,-.27f,-d);Knot(6,-w,-d);
        }
        public void CancelPlan(){
            if(ghost){ghost.SetActive(false);Destroy(ghost);}
            if(outline)outline.enabled=false;
            blueprint=null;source=null;preview=null;Obstacle="";
        }
        void Place(){
            if(!Placing||Paused)return;
            Locate();
            if(Obstacle!=""){Notice(Obstacle);return;}
            if(!grounded){Notice("落地后才能建造");return;}
            var item=World.plans[Plan];
            if(source!=null){
                var b=source.data;
                b.x=blueprint.x;b.z=blueprint.z;b.yaw=blueprint.yaw;
                source.go.transform.SetPositionAndRotation(ghost.transform.position,ghost.transform.rotation);
                Physics.SyncTransforms();
                Notice("已移动"+item.name);
            }else{
                if(!Save.bag.Has(item.cost)||Save.camp.Count>=World.capacity.camp){Notice("材料或营地空间不足");return;}
                blueprint.id=++Save.built;
                Construct(blueprint);Save.camp.Add(blueprint);Save.bag.Add(item.cost,-1);
                Notice(item.name+"已建成 · 靠近按 E 使用");
            }
            CancelPlan();SyncStumps();sound.Play("build");AdvanceQuest();Persist();
        }
        void CampCommand(string op){
            if(op.StartsWith("plan-")&&ui.Page=="build"&&!Save.Inside&&!Swimming){
                string kind=op.Substring(5);
                if(!World.plans.TryGetValue(kind,out var item)||!Save.bag.Has(item.cost)){Notice("材料不足");return;}
                if(Save.camp.Count>=World.capacity.camp){Notice("营地已满，请先拆除一些建筑");return;}
                Begin(kind);return;
            }
            if(op=="rotate"&&Placing){turn+=PI*.25f;Locate();return;}
            if(op=="place"){Place();return;}
            if(op=="cancel"){CancelPlan();return;}
            if(ui.Page!="station"&&ui.Page!="demolish")return;
            var home=buildings.Find(h=>h.data==Station);
            if(home==null&&(!Save.Home||Furniture==null))return;
            if(op=="move"&&home!=null&&ui.Page=="station"){Begin(Station.kind,home);return;}
            if(op=="demolish"&&home!=null&&ui.Page=="station"){Menu("demolish");return;}
            if(op=="confirm"&&ui.Page=="demolish"&&home!=null){
                var item=Facility;
                if(Station.storage.Count>0){Notice("请先清空储物箱");return;}
                if(Save.bag.Count+item.cost.Count>World.capacity.bag){Notice("背包空间不足，请先腾出位置");return;}
                Save.pockets.Remove("box"+Station.id);
                Save.bag.Add(item.cost);
                Save.camp.Remove(Station);buildings.Remove(home);
                home.go.SetActive(false);Destroy(home.go);Station=null;SyncStumps();Menu("");
                Notice("已拆除"+item.name+"，材料全部返还");sound.Play("build");return;
            }
            if(ui.Page!="station")return;
            if(op=="cook"&&StationKind=="fire"){
                if(Save.bag.berry<2){Notice("需要两颗野莓");return;}
                Save.bag.berry-=2;Save.bag.meal++;
                sound.Play("food");ui.Redraw();Notice("烤莓串 +1 · 按 4 食用");
            }else if(op=="sleep"&&StationKind=="tent"){
                if(Save.food<=12){Notice("饱食度须高于 12");return;}
                Morning();Save.Restore(100,-12,100);Menu("");Notice("第 "+Save.Day+" 天 · 早安，生命和体力已恢复");
            }else if(op=="upgrade"&&StationKind=="bench"&&!Save.upgraded){
                if(!Save.bag.Has(World.upgrade)){Notice("材料不足");return;}
                Save.bag.Add(World.upgrade,-1);Save.upgraded=true;AdvanceQuest();
                sound.Play("build");ui.Redraw();Notice("斧和镐的采集力已翻倍");
            }
        }
    }
}
