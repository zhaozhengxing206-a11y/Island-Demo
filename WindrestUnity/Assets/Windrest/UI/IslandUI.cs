using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UIElements;
using static UnityEngine.Mathf;
using static Windrest.IslandData;
using V=UnityEngine.UIElements.VisualElement;

namespace Windrest
{
    [RequireComponent(typeof(PanelRenderer))]
    public sealed partial class IslandUI : MonoBehaviour
    {
        PanelRenderer panel;
        int version=int.MinValue;
        public V Root {get;private set;}
        public string Page {get;private set;}="";
        public bool Photo {get;private set;}
        public string Selected{get;private set;}="wood";
        IslandGame game;
        Journey save=>game.Save;
        IslandData world=>game.World;
        V hud,modal,paper,header,contents,goal,belt,prompt,placement,signs,dragLayer,stick,thumb,down;
        Label clock,sky,score,quest,clue,toast,status,respawn,action,verdict;
        Image weather,volume,travelMode;
        Button flight,use;
        readonly Label[] numbers=new Label[3];
        readonly V[] bars=new V[3];
        readonly Dictionary<string,Button> beltButtons=new Dictionary<string,Button>();
        readonly Dictionary<string,Label> counts=new Dictionary<string,Label>();
        readonly Dictionary<string,Texture2D> icons=new Dictionary<string,Texture2D>();
        readonly Dictionary<string,V> signsById=new Dictionary<string,V>();
        float toastLeft,refreshIn;
        int stickId=-1,lookId=-1;
        string mission="",lastPlace;
        Vector2 start,last;
        bool pan;
        V At(string key)=>Root.Q(key);

        void Awake(){
            panel=GetComponent<PanelRenderer>();
            panel.RegisterUIReloadCallback(Reload);
        }
        void OnDestroy(){
            if(panel)panel.UnregisterUIReloadCallback(Reload);
            Time.timeScale=1;
        }
        void Reload(PanelRenderer source,V tree,int revision){
            if(revision==version)return;
            version=revision;
            Root=tree.Q("windrest");
            if(game&&Root!=null)Bind();
        }
        public void Init(IslandGame session){
            game=session;
            if(Root!=null)Bind();
        }
        T Child<T>(V parent,T node,string style,string id=null) where T:V{
            if(!string.IsNullOrEmpty(id))node.name=id;
            if(!string.IsNullOrEmpty(style))foreach(var c in style.Split(' '))if(c.Length>0)node.AddToClassList(c);
            parent.Add(node);return node;
        }
        V Block(V parent,string style="",string id=null)=>Child(parent,new V(),style,id);
        Label Text(V parent,string value,string style="",string id=null)
            =>Child(parent,new Label(value){pickingMode=PickingMode.Ignore},style,id);
        Texture2D Icon(string key){
            if(!icons.TryGetValue(key,out var image)){
                image=Resources.Load<Texture2D>("Port/Icons/"+key);
                icons[key]=image;
            }
            return image;
        }
        Image Picture(V parent,string key,int size,string style="",string id=null){
            var img=Child(parent,new Image{image=Icon(key),scaleMode=ScaleMode.ScaleToFit,pickingMode=PickingMode.Ignore},style,id);
            img.style.width=img.style.height=size;img.style.flexShrink=0;
            return img;
        }
        Button Press(V parent,string text,Action handler,string style="action",string id=null){
            var button=Child(parent,new Button{text=text,focusable=false},style,id);
            button.clicked+=()=>{game.sound.Play("click");handler();};
            return button;
        }
        Button ActionKey(V parent,string text,string op,string style="action")
            =>Press(parent,text,()=>game.Command(op),style,op);
        void Show(V element,bool show){
            if(element==null)return;
            var state=show?DisplayStyle.Flex:DisplayStyle.None;
            if(element.style.display.value!=state||element.style.display.keyword==StyleKeyword.Null)element.style.display=state;
        }
        void Bind(){
            hud=At("hud");goal=At("objective");belt=At("belt");prompt=At("prompt");placement=At("placement");
            signs=At("signs");modal=At("modal");paper=At("paper");header=At("masthead");
            contents=At("contents");toast=Root.Q<Label>("toast");dragLayer=At("drag-layer");
            beltButtons.Clear();counts.Clear();signsById.Clear();mission="";lastPlace=null;
            var almanac=At("almanac");var actions=At("actions");
            Picture(almanac,"mark",57);
            var identity=Block(almanac,"identity");
            Text(identity,"风栖岛","brand");clock=Text(identity,"","small","clock");
            var report=ActionKey(almanac,"","weather","row glass weather");
            weather=Picture(report,"clear",32);sky=Text(report,"","small inset","weather-now");
            var counter=Block(actions,"glass count row");
            Picture(counter,"star",29);score=Text(counter,"","inset medium","score");
            Picture(ActionKey(actions,"","map","glass circle"),"map",28);
            volume=Picture(ActionKey(actions,"","sound","glass circle"),"sound",23);
            Picture(ActionKey(actions,"","help","glass circle"),"help",23);
            flight=Press(At("flight"),"",()=>game.Command("flight"),"glass circle row","flight-toggle");
            travelMode=Picture(flight,"flight",22);Text(flight,"F","small inset");
            goal.RegisterCallback<ClickEvent>(_=>{
                if(save.Inside||save.quest>=3)game.Command("map");
                else game.Command(save.quest==0?"help":"build");
            });
            var line=Block(goal,"row");Block(line,"dot");quest=Text(line,"","gold","mission");
            clue=Text(goal,"","hint wrap","mission-detail");
            Block(goal,"row","requirements");
            var stats=At("vitals");
            status=Text(stats,"","gold small wrap","condition");
            for(int i=0;i<3;i++){
                var row=Block(stats,"row vital");
                string id=i==0?"heart":i==1?"food":"energy";
                Picture(row,id,24);
                bars[i]=Block(Block(row,"track grow"),"fill",id+"-bar");
                bars[i].style.backgroundColor=Palette.Ink(i==0?0xff7060:i==1?0xffbd43:0x57e6be);
                numbers[i]=Text(row,"","vital-value");
            }
            respawn=Text(stats,"","hint wrap","respawn");
            int slot=0;
            foreach(string key in new[]{"axe","pick","berry","meal","bag","build"}){
                string pick=key;
                if(key=="bag")Block(belt,"separator");
                var button=beltButtons[key]=Press(belt,"",()=>game.Command(pick),"tool","belt-"+key);
                Picture(button,key=="build"?"hammer":key,37);
                Text(button,slot<4?(++slot).ToString():key=="bag"?"I":"B","badge");
                if(key=="berry"||key=="meal"||key=="bag")counts[key]=Text(button,"","amount");
            }
            use=Child(prompt,new Button{focusable=false},"glass row use","use");
            Text(use,"E","key");action=Text(use,"","", "interaction");
            AttachHold(use,game.UseIntent);
            verdict=Text(placement,"","gold center","verdict");
            var line2=Block(placement,"row space");
            ActionKey(line2,"Q   旋转","rotate");
            ActionKey(line2,"E   放置","place","action primary inset");
            ActionKey(line2,"Esc   取消","cancel","action inset");
            AttachCamera(At("camera-drag"));
            BindNavigation();BindTouch();
            Open(Page);Refresh(0);
        }
        void AttachCamera(V area){
            area.RegisterCallback<PointerDownEvent>(e=>{
                if(lookId>=0||Page!="")return;
                lookId=e.pointerId;start=last=e.position;pan=false;area.CapturePointer(e.pointerId);
            });
            area.RegisterCallback<PointerMoveEvent>(e=>{
                if(e.pointerId!=lookId)return;
                Vector2 position=e.position;
                if((position-start).sqrMagnitude>9)pan=true;
                if(pan)game.Look(position-last);
                last=position;
            });
            area.RegisterCallback<PointerUpEvent>(e=>{
                if(e.pointerId!=lookId)return;
                lookId=-1;area.ReleasePointer(e.pointerId);
                if(!pan&&Page==""&&e.button==0&&game.Placing)game.Command("place");
            });
            area.RegisterCallback<PointerCaptureOutEvent>(e=>{if(e.pointerId==lookId)lookId=-1;});
            area.RegisterCallback<WheelEvent>(e=>game.Zoom(Sign(e.delta.y)));
        }
        void AttachHold(V element,Action<bool> hold){
            int id=-1;
            element.RegisterCallback<PointerDownEvent>(e=>{
                if(id!=-1)return;
                id=e.pointerId;element.CapturePointer(id);hold(true);e.StopPropagation();
            },TrickleDown.TrickleDown);
            void End(int pointer){
                if(pointer!=id)return;
                id=-1;hold(false);
                if(element.HasPointerCapture(pointer))element.ReleasePointer(pointer);
            }
            element.RegisterCallback<PointerUpEvent>(e=>End(e.pointerId),TrickleDown.TrickleDown);
            element.RegisterCallback<PointerCaptureOutEvent>(e=>End(e.pointerId));
            element.RegisterCallback<PointerCancelEvent>(e=>End(e.pointerId));
        }
        void BindTouch(){
            var touch=At("touch");
            stick=Block(touch,"glass stick","stick");
            thumb=Block(stick,"thumb");thumb.pickingMode=PickingMode.Ignore;
            void SetStick(Vector2 pos){
                var v=Vector2.ClampMagnitude((pos-stick.worldBound.center)/45,1);
                thumb.style.translate=new Translate(40*v.x,40*v.y);
                game.MoveInput(new Vector2(v.x,-v.y),v.magnitude>.93f&&!game.Flying);
            }
            stick.RegisterCallback<PointerDownEvent>(e=>{
                stickId=e.pointerId;stick.CapturePointer(stickId);SetStick(e.position);
            });
            stick.RegisterCallback<PointerMoveEvent>(e=>{if(stickId==e.pointerId)SetStick(e.position);});
            stick.RegisterCallback<PointerUpEvent>(e=>{if(stickId==e.pointerId)ResetStick();});
            stick.RegisterCallback<PointerCaptureOutEvent>(e=>{if(stickId==e.pointerId)ResetStick();});
            var jump=Block(touch,"glass center jump","jump");
            Text(jump,"↑");AttachHold(jump,game.JumpIntent);
            down=Block(touch,"glass center jump","down");down.style.right=115;
            Text(down,"↓");AttachHold(down,held=>game.MoveInput(Vector2.zero,held));
        }
        public void ResetStick(){
            int id=stickId;stickId=-1;
            if(stick==null)return;
            if(id>=0&&stick.HasPointerCapture(id))stick.ReleasePointer(id);
            thumb.style.translate=new Translate(0,0);
            if(game)game.MoveInput(Vector2.zero,false);
        }
        public void Open(string name){
            Page=name;Time.timeScale=name==""?1:0;
            if(hud==null)return;
            if(name!="")Photo=false;
            Show(hud,Page==""&&!Photo);Show(modal,Page!="");
            toastLeft=0;toast.style.opacity=0;refreshIn=0;
            At("feedback").style.bottom=Page==""?177:18;
            Redraw();
        }
        public void TogglePhoto(){
            if(Page!="")return;
            Photo=!Photo;Show(hud,!Photo);toastLeft=0;
        }
        public void Tell(string value){
            if(toast==null)return;
            toast.text=value;toastLeft=2.7f;toast.style.opacity=1;
        }
        void UpdateGoal(){
            int q=save.quest==1&&!save.bag.Has(world.plans["fire"].cost)?0:save.quest;
            var p=game.Discovery;
            var signature=$"{save.inside}:{save.food<20}:{q}:{save.bag.wood}:{save.bag.stone}:{save.bag.ore}:{p?.Count}:{save.homeStorage.Count}";
            if(signature==mission)return;
            mission=signature;
            var row=At("requirements");row.Clear();
            if(save.Inside){
                quest.text=game.Room.name+(save.Home?"   "+save.homeStorage.Count+" / "+world.capacity.pantry:"   "+p.Count+" / 3");
                clue.text=(save.Home?"一楼休息、烹饪，右侧上楼强化工具":p.Hint(game.Room))+"\nM   平面图      R   返回岛上";return;
            }
            if(save.food<20){quest.text="需要进食";clue.text="按 3 吃野莓，按 4 吃烤莓串";return;}
            quest.text=new[]{"扎营准备","点亮营火","搭建庇护所","安定下来","海岛家园"}[q];
            clue.text=new[]{"靠近树木和蓝晶矿脉，长按 E","按 B 选择营火，在空地放置","准备木材和石块，搭建帐篷","去灯塔二楼或营地工作台强化工具","营地已经建成，继续自由探索"}[q];
            var cost=q==0?world.plans["fire"].cost:q==2?world.plans["tent"].cost:q==3?world.upgrade:null;
            if(cost!=null)Price(row,cost,true);
        }
        void Price(V parent,Contents price,bool dark=false){
            foreach(string k in Contents.Keys)if(price[k]>0){
                var cell=Block(parent,"row price");
                Picture(cell,k,24);
                bool enough=save.bag[k]>=price[k];
                Text(cell," "+save.bag[k]+" / "+price[k],"small "+(dark?(enough?"enough":""):(enough?"sea":"error")));
            }
        }
        public void Refresh(float dt){
            if(hud==null)return;
            toastLeft-=dt;toast.style.opacity=toastLeft>0&&!Photo?1:0;
            if(Page!=""||Photo)return;
            UpdateSigns();Navigation();
            if((refreshIn-=dt)>0&&dt>0)return;
            refreshIn=.074f;
            string time=WeatherBook.Clock(save.minute);
            clock.text="第 "+save.Day+" 天   "+time+(game.pace!=1?"   ×"+game.pace:"");
            sky.text=world.climate.Label(save.minute,save.climateSeed);
            weather.image=Icon(game.sky=="clear"&&save.Night?"moon":game.sky);
            score.text=save.stars.Count+" / "+world.stars.Length;
            volume.image=Icon(game.sound.Enabled?"sound":"silent");
            travelMode.image=Icon(game.Flying?"walker":"flight");
            Show(At("flight"),!save.Inside&&!game.Placing);
            Show(belt,!game.Flying&&!game.Placing);
            Show(placement,game.Placing);
            Show(At("touch"),game.Touch);Show(down,game.Flying);hud.EnableInClassList("touch-on",game.Touch);
            if(game.Placing){
                verdict.text=(game.Relocating?"移动":"放置")+world.plans[game.Plan].name+"   ·   "+(game.Obstacle==""?"可放置":game.Obstacle);
                verdict.style.color=game.Obstacle==""?Palette.Allow:Palette.Ink(0xffaa96);
            }
            foreach(var item in beltButtons){
                item.Value.EnableInClassList("selected",item.Key==save.tool);
                if(item.Key=="build")item.Value.SetEnabled(!save.Inside&&!game.Swimming);
            }
            counts["berry"].text=save.bag.berry.ToString();counts["meal"].text=save.bag.meal.ToString();
            counts["bag"].text=save.bag.Count.ToString();
            Show(prompt,game.Prompt!="");
            action.text=game.Prompt+(game.TotalHits>1?"   "+game.Damage+" / "+game.TotalHits:"");
            for(int i=0;i<3;i++){
                float amount=i==0?save.hp:i==1?save.food:save.energy;
                numbers[i].text=CeilToInt(amount).ToString();
                bars[i].style.width=Length.Percent(amount);
            }
            status.text=game.Condition;Show(status,status.text!="");
            respawn.text=game.Renewal;Show(respawn,respawn.text!="");
            Show(goal,!game.Flying&&!game.Placing);UpdateGoal();
        }
    }
}
