using System;
using System.Linq;
using UnityEngine;
using UnityEngine.UIElements;
using static UnityEngine.Mathf;
using static Windrest.IslandData;
using V=UnityEngine.UIElements.VisualElement;

namespace Windrest
{
    public sealed partial class IslandUI
    {
        Button compass;
        Image bearing;
        Label route;
        Vector2? destination;
        int campId;
        string pinTitle;
        bool resources;
        void BindNavigation(){
            compass=Press(At("nav"),"",()=>destination=null,"row glass bearing","bearing");
            bearing=Picture(compass,"north",26);route=Text(compass,"","inset");
        }
        void Navigation(){
            bool show=destination!=null&&!save.Inside&&!game.Flying;
            Show(compass,show);
            if(!show)return;
            if(campId>0){
                var b=save.camp.Find(h=>h.id==campId);
                if(b==null){destination=null;return;}
                destination=new Vector2(b.x,b.z);
            }
            var delta=destination.Value-new Vector2(game.Position.x,-game.Position.z);
            float d=delta.magnitude;
            if(d<2.1f){destination=null;Tell("已到达"+pinTitle);return;}
            float angle=Atan2(delta.x,-delta.y)+game.Heading;
            bearing.style.rotate=new Rotate(new Angle(angle*Rad2Deg,AngleUnit.Degree));
            route.text=pinTitle+"   "+CeilToInt(d)+" 米   ×";
        }
        void Go(float x,float z,string title,int id=0){
            destination=new Vector2(x,z);pinTitle=title;campId=id;
            game.Menu("");Tell("导航至"+title+" · 点指针取消");
        }
        void UpdateSigns(){
            string scene=save.inside??"island";
            if(scene!=lastPlace){
                lastPlace=scene;signs.Clear();signsById.Clear();
                void Add(string key,string icon,string letter){
                    var badge=Block(signs,"sign");
                    badge.pickingMode=PickingMode.Ignore;
                    if(icon!=null)Picture(badge,icon,23);else Text(badge,letter,"center");
                    signsById[key]=badge;
                }
                if(save.Inside){
                    foreach(string k in game.Room.spots.Keys)
                        Add(k,k=="exit"?null:save.Home?world.furniture[k].kind:k=="chest"?"chest":null,
                            k=="exit"?"出":k=="note"?"札":"!");
                }else foreach(var c in world.rooms)Add(c.Key,c.Value.zone,"");
            }
            float w=Root.resolvedStyle.width,h=Root.resolvedStyle.height;
            if(!(w>0&&h>0))return;
            foreach(var pair in signsById){
                string k=pair.Key;var badge=pair.Value;
                Vector3 p=save.Inside?Point(game.Room.spots[k])+Vector3.up*.31f:game.Doors[k];
                p.y+=.055f*Sin(game.Elapsed*2);
                var uv=game.view.WorldToViewportPoint(p);
                float distance=Vector3.Distance(p,game.view.transform.position);
                bool visible=!game.Flying&&!game.Placing&&uv.z>.1f&&uv.x>.018f&&uv.x<.982f&&uv.y>.086f&&uv.y<.976f;
                if(!save.Inside)visible&=distance<29;
                else{
                    var state=game.Discovery;
                    visible&=distance>.8f&&!(k=="lever"&&state?.active==true||k=="note"&&state?.read==true||k=="chest"&&state?.opened==true);
                }
                Show(badge,visible);
                if(!visible)continue;
                badge.style.translate=new Translate(w*uv.x-16,h*(1-uv.y)-16);
                badge.EnableInClassList("active",game.Focus==k||!save.Inside&&k!="home"&&save.discoveries[k].Count==3);
            }
        }
        void Square(V v,float cx,float cy,float width,float height,float rotation=0){
            v.style.position=Position.Absolute;v.style.left=cx-width*.5f;v.style.top=cy-height*.5f;
            v.style.width=width;v.style.height=height;
            if(rotation!=0)v.style.rotate=new Rotate(new Angle(rotation,AngleUnit.Degree));
        }
        void Arrow(V chart,float x,float y){
            var arrow=Picture(chart,"north",27);Square(arrow,x,y,27,27,-game.Heading*Rad2Deg);
        }
        void IslandChart(){
            const float scale=478/128f;
            float X(float x)=>(x+44)*scale;
            float Y(float z)=>(z+65)*scale;
            var row=Block(contents,"row spaced");row.style.alignItems=Align.FlexStart;
            var chart=Block(row,"chart","atlas");
            chart.style.width=chart.style.height=478;
            chart.style.backgroundImage=Resources.Load<Texture2D>("Port/Atlas");
            chart.RegisterCallback<ClickEvent>(e=>{
                if(e.target!=chart)return;
                float x=e.localPosition.x/scale-44,z=e.localPosition.y/scale-65;
                if(world.Edge(x,z)>.965f){Tell("请选择岛上的地点");return;}
                Go(x,z,"标记点");
            });
            var rose=Block(chart,"symbol");rose.pickingMode=PickingMode.Ignore;
            Square(rose,34,44,43,65);
            Text(rose,"北","small");Picture(rose,"north",25);
            var ruler=Text(chart,"20 米","small center");Square(ruler,64,446,20*scale,26);
            ruler.style.borderBottomWidth=3;ruler.style.borderBottomColor=Color.white;
            if(resources){
                foreach(var p in game.Sites){
                    if(p.harvested)continue;
                    var s=p.site;var dot=Block(chart,"symbol pin");dot.pickingMode=PickingMode.Ignore;
                    dot.style.backgroundColor=s.reward.ore>0?Palette.Sea:s.reward.stone>0?Palette.Stone:s.reward.wood>0?Palette.Bark:Palette.Cap;
                    dot.style.borderTopColor=dot.style.borderRightColor=dot.style.borderLeftColor=dot.style.borderBottomColor=Palette.Cream;
                    Square(dot,X(s.x),Y(s.z),8,8);
                }
            }
            foreach(var b in save.camp){
                if(b.kind=="fence")continue;
                var button=Press(chart,"",()=>Go(b.x,b.z,world.plans[b.kind].name,b.id),"pin symbol");
                Picture(button,b.kind,19);Square(button,X(b.x),Y(b.z),25,25);
            }
            var panel=Block(row);panel.style.width=390;
            var head=Block(panel,"row spaced");
            Text(head,world.districts[Zone(game.Position.x,-game.Position.z)].name,"medium");
            Text(head,"探索完成   "+save.discoveries.Values.Count(p=>p.Count==3)+" / 3","small sea");
            foreach(string key in world.zones){
                var entry=world.districts[key];
                string room=world.rooms.FirstOrDefault(p=>p.Value.zone==key).Key;
                string title=room=="home"?"灯塔之家":entry.name;
                void Set()=>Go(entry.x,entry.z,title);
                var marker=Press(chart,"",Set,"pin symbol","pin-"+key);
                Picture(marker,key,34);Square(marker,X(entry.x),Y(entry.z),42,42);
                var link=Press(panel,"",Set,"row action","route-"+key);link.style.marginTop=7;link.style.paddingLeft=10;link.style.height=61;
                Picture(link,key,36);
                var details=Block(link,"grow inset");
                var name=Block(details,"row");
                Text(name,entry.name);
                if(room!=null)Text(name,room=="home"?"我的家":save.discoveries[room].Count==3?"已探索":"可进入","small sea inset");
                Text(details,entry.detail,"muted small");
                Text(link,CeilToInt(Distance(game.Position,entry.x,entry.z))+" m","small");
            }
            var nearest=save.camp.Where(b=>b.kind!="fence").OrderBy(b=>Distance(game.Position,b.x,b.z)).FirstOrDefault();
            if(nearest!=null){
                var btn=Press(panel,"最近的"+world.plans[nearest.kind].name+"   "+CeilToInt(Distance(game.Position,nearest.x,nearest.z))+" 米",
                    ()=>Go(nearest.x,nearest.z,world.plans[nearest.kind].name,nearest.id),"action","nearest");
                btn.style.marginTop=6;
            }
            var options=Block(panel,"row space");
            Press(options,resources?"隐藏资源":"显示资源",()=>{resources=!resources;Redraw();},"action","layers");
            if(destination!=null)Press(options,"清除标记",()=>{destination=null;Redraw();},"action inset");
            Block(options,"grow");ActionKey(options,"收起","close","action primary");
            if(destination!=null)Square(Picture(chart,"pin",32),X(destination.Value.x),Y(destination.Value.y)-15,32,32);
            Arrow(chart,X(game.Position.x),Y(-game.Position.z));
            var info=Block(contents,"row space");
            Text(info,"点击地区、营地或地图上的空地开始导航。","small muted grow");
            foreach(var key in new[]{"wood","stone","ore","berry"}){
                var dot=Block(info,"dot inset");
                dot.style.backgroundColor=key=="wood"?Palette.Bark:key=="ore"?Palette.Sea:key=="stone"?Palette.Stone:Palette.Cap;
                Text(info,world.names[key],"small muted");
            }
        }
        void FloorPlan(){
            var room=game.Room;
            var stage=Block(contents,"row spaced");
            stage.style.alignItems=Align.FlexStart;
            var progress=game.Discovery;
            string[] keys=save.Home?new[]{"note","lever","chest","bench","exit"}:new[]{"note","lever","chest","exit"};
            bool Done(string k)=>progress!=null&&(k=="note"&&progress.read||k=="lever"&&progress.active||k=="chest"&&progress.opened);
            void Sketch(V parent,int floor){
                bool upper=floor==2;
                float scale=save.Home?17f:15.2f;
                float x=save.Home?177:166,y=save.Home?177:236;
                var view=Block(parent,"chart");view.style.backgroundColor=Palette.Ink(0xf5e5c1);
                view.style.width=x*2;view.style.height=save.Home?354:421;
                var boxes=room.blocks.Concat(progress?.active==true?Array.Empty<float[]>():room.gates);
                foreach(var b in boxes.OrderBy(a=>a[1])){
                    float hi=b[1]+b[4]*.5f,lo=b[1]-b[4]*.5f;
                    bool stairs=save.Home&&Abs(b[0]-5.2f)<1.3f&&b[3]<3.5f;
                    if(!stairs&&(lo>=(upper?6:2.45f)||hi<=(upper?3.4f:.01f)))continue;
                    var piece=Block(view);Square(piece,x+b[0]*scale,y+b[2]*scale,b[3]*scale,b[5]*scale,b.Length<7?0:-b[6]*Rad2Deg);
                    piece.style.backgroundColor=Palette.Ink(b[4]>2?0x52665c:stairs?0xc9864a:b[3]>10||b[5]<.6f&&b[3]>2?0xd7a168:0xa97852);
                    piece.style.borderBottomWidth=1;piece.style.borderBottomColor=Palette.Ink(0x74462c);
                }
                for(int i=0;i<keys.Length;i++){
                    string key=keys[i];
                    if(save.Home&&upper!=(key=="bench"))continue;
                    var a=room.spots[key];
                    var mark=Block(view,"symbol pin");
                    mark.style.backgroundColor=key=="exit"?Palette.Sea:Done(key)?Palette.Teal:Palette.Bark;
                    Square(mark,x+a[0]*scale,y+a[2]*scale,32,32);
                    if(save.Home&&key!="exit")Picture(mark,world.furniture[key].kind,25);
                    else Text(mark,key=="exit"?"出":(i+1).ToString(),"center").style.color=Color.white;
                }
                if(!save.Home||upper==(game.Position.y>2.1f))Arrow(view,x+game.Position.x*scale,y-game.Position.z*scale);
            }
            if(save.Home){
                for(int floor=1;floor<=2;floor++){
                    var plan=Block(stage);
                    Text(plan,floor==1?"一楼   ·   起居室":"二楼   ·   灯室","medium").style.marginBottom=10;
                    Sketch(plan,floor);
                    Text(plan,floor==1?"储物、休息和烹饪。走右侧的楼梯上楼。":"沿栏杆向左走，靠近工作台按 E 强化工具。","description");
                }
            }else{
                Sketch(stage,0);var list=Block(stage);list.style.width=423;
                Text(list,"探索记录    "+progress.Count+" / 3","medium sea");
                for(int i=0;i<keys.Length;i++){
                    string k=keys[i];
                    var row=Block(list,"row chapter");
                    Text(row,(k=="exit"?"出":(i+1).ToString())+"    "+room.actions[k],"grow");
                    if(Done(k))Text(row,"已完成","sea small");
                }
                Text(Block(list,"box space"),progress.Hint(room),"wrap");
                if(progress.read)ActionKey(list,"重读手记","inspect","action space");
                if(progress.opened)Text(list,"补给已领   ·   "+world.Price(room.loot,true),"description");
            }
            var actions=Block(contents,"row spaced space");
            ActionKey(actions,"返回岛上   R","return");ActionKey(actions,"继续探索","close","action primary");
        }
    }
}
