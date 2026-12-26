using System;
using UnityEngine;
using UnityEngine.UIElements;
using V=UnityEngine.UIElements.VisualElement;

namespace Windrest
{
    public sealed partial class IslandUI
    {
        public void Redraw(){
            if(contents==null)return;
            Abort();cells.Clear();header.Clear();contents.Clear();
            if(Page==""){half=false;return;}
            (string title,string logo,int width)=Page switch {
                "bag"=>("旅行背包","bag",812),
                "station"=>(game.Facility.name,game.StationKind,game.StationKind=="chest"?860:553),
                "build"=>("营地建造","hammer",850),
                "demolish"=>("拆除"+game.Facility.name,"hammer",552),
                "weather"=>("时间与天气",game.sky,734),
                "map"=>(save.Inside?game.Room.name:"岛屿地图",save.Inside?game.Room.zone:"map",save.Inside?849:944),
                "note"=>(game.Room.actions["note"].Substring(2),game.Room.zone,562),
                "recover"=>("重新出发","heart",530),
                "reset"=>("重新开始","sun",535),
                "import"=>("导入旅程","bag",569),
                _=>("生存手册","mark",741)
            };
            paper.style.width=width;
            Picture(header,logo,44);
            Text(header,title,"large inset grow","page-title");
            if(Page!="recover")ActionKey(header,"×","close","close");
            switch(Page){
                case "bag":DrawBag(false);break;
                case "station":DrawStation();break;
                case "build":DrawBuild();break;
                case "weather":DrawForecast();break;
                case "map":if(save.Inside)FloorPlan();else IslandChart();break;
                case "note":
                    var journal=Block(contents,"box");
                    foreach(var paragraph in game.Room.note.Split('\n')){
                        var line=Text(journal,paragraph,"wrap");line.style.marginBottom=13;line.style.fontSize=18;
                    }
                    ActionKey(contents,"查看探索记录","map","action primary space");break;
                case "reset":
                    Confirm("将从第 1 天清晨重新开始。原存档会备份到存档目录，当前旅程将被替换。","重新开始","reset");break;
                case "demolish":
                    Confirm("拆除后全部材料会放回背包。\n\n"+world.Price(game.Facility.cost,true),"确认拆除","confirm");break;
                case "recover":
                    Text(contents,"你在岛上力竭了。随身物品和营地都还在，选择明早醒来的地方。","wrap");
                    ActionKey(contents,"回灯塔之家","recover-home","action primary space");
                    ActionKey(contents,"回起点草地","recover","action space");break;
                case "import":
                    Text(contents,"将网页版导出的存档复制到交换目录，文件名设为 Windrest.json。导入前会备份本机进度。","wrap");
                    ActionKey(contents,"打开交换目录","folder","action space");
                    Confirm("只导入你信任的游戏存档。导入后会重新载入海岛。","导入并载入","import");break;
                default:Guide();break;
            }
        }
        void Confirm(string message,string title,string command){
            Text(contents,message,"wrap space");
            var actions=Block(contents,"row space spaced");
            ActionKey(actions,"取消","close");ActionKey(actions,title,command,"action danger inset");
        }
        void Guide(){
            var rows=Block(contents,"row spaced");rows.style.alignItems=Align.FlexStart;
            var keys=Block(rows);keys.style.width=301;
            void Row(string action,string key){
                var r=Block(keys,"row spaced chapter");Text(r,action,"small");Text(r,key,"small sea");
            }
            Row("移动与冲刺","WASD   /   Shift");
            Row("跳跃与游泳","空格   /   进入南湾");
            Row("转动视角与缩放","拖动鼠标   /   滚轮");
            Row("采集与交互","长按 E   /   E");
            Row("工具与食物","1、2   /   3、4");
            Row("背包与建造","I 或 Tab   /   B");
            Row("旋转与放置","Q   /   E 或单击");
            Row("地图与天气","M   /   T");
            var hints=Block(rows,"box");hints.style.width=363;
            Text(hints,"从小路出发","medium");
            Text(hints,"砍树、采矿，收集 3 木材和 2 石块就能造营火。天黑前吃点野莓，靠近火堆恢复生命。","description");
            Text(hints,"去灯塔安家","medium space");
            Text(hints,"走进灯塔可以免费休息、储物和烹饪。沿右侧楼梯上二楼，在工作台强化斧和镐。","description");
            Text(hints,"探索与拍照","medium space");
            Text(hints,"按 M 选目的地，进入风车、矿洞和沉船。F 自由飞行，空格升、Shift 降。H 隐藏界面，R 返回。","description");
            var exchange=Block(contents,"row space");
            Text(exchange,game.File.Writable?"进度自动保存   ·   可与网页版交换":"存档写入暂停","small muted grow");
            ActionKey(exchange,"导出存档","export");
            ActionKey(exchange,"导入存档","restore","action inset");
            Press(exchange,game.Touch?"关闭触控":"开启触控",()=>{game.Touch=!game.Touch;Redraw();},"action inset","toggle-touch");
            var bottom=Block(contents,"row space");
            ActionKey(bottom,"重新开始","restart","action danger");
            ActionKey(bottom,save.Inside?"返回岛上":"回到起点","return","action inset");
            ActionKey(bottom,"退出游戏","quit","action inset");
            Block(bottom,"grow");ActionKey(bottom,"继续游戏   Esc","close","action primary");
        }
        void DrawBuild(){
            var row=Block(contents,"row");
            foreach(string k in new[]{"wood","stone","ore"}){
                var cost=Block(row,"row price");Picture(cost,k,28);Text(cost," "+world.names[k]+" "+save.bag[k]);
            }
            Block(row,"grow");Text(row,"营地   "+save.camp.Count+" / "+world.capacity.camp,"muted");
            int index=0;
            foreach(var entry in world.plans){
                if(index++%3==0)row=Block(contents,"row");
                var plan=entry.Value;bool ready=save.bag.Has(plan.cost);
                var btn=ActionKey(row,"","plan-"+entry.Key,"recipe");
                var top=Block(btn,"row");Picture(top,entry.Key,49);Text(top,plan.name,"medium inset grow");
                Text(top,ready?"可建造":"缺材料","small "+(ready?"sea":"error"));
                var text=Text(btn,plan.description,"description");text.style.flexShrink=1;
                Block(btn,"grow");Price(Block(btn,"row"),plan.cost);
                btn.SetEnabled(ready);
            }
            Text(contents,"选择配方后可以预览。Q 旋转，E 放置，Esc 取消。靠近已建成的建筑按 E 可移动或拆除。","description");
        }
        void DrawStation(){
            string kind=game.StationKind;
            if(kind=="chest"){DrawBag(true);return;}
            var body=Block(contents,"box");
            var title=Block(body,"row");
            Picture(title,kind,69);
            var copy=Block(title,"grow inset");Text(copy,game.Facility.description,"wrap");
            if(kind=="bench"){
                if(!save.upgraded)Price(Block(body,"row"),world.upgrade);
                ActionKey(contents,save.upgraded?"两种工具均已强化":"强化工具","upgrade","action primary space")
                    .SetEnabled(!save.upgraded&&save.bag.Has(world.upgrade));
            }else if(kind=="fire"){
                var row=Block(body,"row space");
                Picture(row,"berry",32);Text(row,"野莓   "+save.bag.berry+" / 2","inset grow");Picture(row,"meal",32);Text(row,"烤莓串   "+save.bag.meal,"inset");
                ActionKey(contents,"烤制一串","cook","action primary space").SetEnabled(save.bag.berry>=2);
            }else if(kind=="tent"){
                Text(body,"饱食   "+Mathf.CeilToInt(save.food)+" / 100","space");
                ActionKey(contents,save.food>12?"休息到清晨 07:00":"饱食须高于 12","sleep","action primary space").SetEnabled(save.food>12);
            }
            StationFooter();
        }
        void StationFooter(){
            var row=Block(contents,"row space");
            if(!save.Home){
                ActionKey(row,"移动","move");ActionKey(row,"拆除","demolish","action danger inset");
            }else Text(row,"灯塔之家   ·   固定设施","small muted");
            Block(row,"grow");ActionKey(row,"完成","close","action primary");
        }
        void DrawForecast(){
            var book=world.climate;
            var now=Block(contents,"row period");
            Picture(now,game.sky=="clear"&&save.Night?"moon":game.sky,66);
            var title=Block(now,"inset");
            Text(title,"第 "+save.Day+" 天   ·   "+(save.Night?"夜间":"白昼"),"small");
            Text(title,WeatherBook.Clock(save.minute)+"   "+book.Label(save.minute,save.climateSeed),"large");
            Block(now,"grow");var hint=Text(now,book.conditions[game.sky].hint,"wrap");hint.style.width=270;
            double next=(Math.Floor(save.minute/120)+1)*120;
            var line=Block(contents,"row spaced space");Text(line,"海岛预报","medium");Text(line,"下个时段   "+WeatherBook.Clock(next),"small muted");
            var row=Block(contents,"row space");
            for(int i=0;i<6;i++){
                double minute=i==0?save.minute:next+(i-1)*120;
                string key=book.At(minute,save.climateSeed);
                var period=Block(row,"forecast grow"+(i==0?" today":""));
                Text(period,i==0?"现在":((int)(minute/1440)+1>save.Day?"次日 ":"")+WeatherBook.Clock(minute),"small");
                Picture(period,key=="clear"&&(minute%1440<360||minute%1440>=1170)?"moon":key,48);
                Text(period,book.conditions[key].name);
            }
            var speed=Block(contents,"row spaced space");Text(speed,"时间流速","medium");Text(speed,"每 "+book.dayLengthMinutes/game.pace+" 分钟过完一天","small muted");
            row=Block(contents,"row space");
            foreach(float k in new[]{.5f,1f,2f,4f}){
                string factor=k.ToString(System.Globalization.CultureInfo.InvariantCulture);
                var button=ActionKey(row,"","pace-"+factor,
                    "action grow"+(k==game.pace?" primary":"")+(k==.5f?"":" inset"));
                Text(button,(k==.5f?"舒缓":k==1?"正常":k==2?"加快":"快速")+"  ×"+factor);
                Text(button,book.dayLengthMinutes/k+" 分钟 / 天","small");
            }
            Text(contents,"流速影响天气、饥饿、受冻和资源再生。菜单中暂停。舒缓和正常会保存，加速持续到睡醒或读档。","description");
        }
    }
}
