using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;
using UnityEngine;

namespace Windrest
{
    // The JSON contract deliberately stays in Three.js map space. Transform Z only
    // at the Unity boundary so old coordinates, treasure IDs and regrowth keys survive.
    public class Waypoint { public float x,z; public string name,zone,detail,icon; }
    public class Site : Waypoint
    {
        public float r,s,y,height,regrow,spin;
        public int hits;
        public string label,kind,key,tool,tree,art;
        public Contents reward;
        [JsonIgnore] public bool IsTree=>kind=="oak"||kind=="pine";
    }
    public class Post : Waypoint {public float r,h,y;}
    public class Recipe {public string name,description,kind; public float[] size; public Contents cost;}
    public class Cabin : Waypoint
    {
        public float[] spawn;
        public Dictionary<string,float[]> spots;
        public Dictionary<string,string> actions;
        public string hint,clue,activated,route,note;
        public Contents loot;
        public float[][] blocks,gates;
    }
    public class Limits {public int bag,chest,pantry,camp;}
    public class IslandData
    {
        public float[] start,tower,radii,limits;
        public float[][] stars,boxes;
        public float[][][] trails;
        public Site[] sites;
        public string[] zones;
        public Dictionary<string,Waypoint> districts;
        public Dictionary<string,Recipe> plans,furniture;
        public Dictionary<string,string> names,desc;
        public Contents upgrade;
        public Limits capacity;
        public Dictionary<string,Cabin> rooms;
        public WeatherBook climate;
        public Post[] posts;

        public static IslandData Read(){
            var json=Resources.Load<TextAsset>("Port/World");
            if(!json)throw new InvalidOperationException("Missing Port/World. Run npm run sync:unity.");
            return JsonConvert.DeserializeObject<IslandData>(json.text);
        }
        public static Vector3 Point(float x,float y,float z)=>new Vector3(x,y,-z);
        public static Vector3 Point(float[] p)=>Point(p[0],p[1],p[2]);
        public static Vector3 Direction(float yaw)=>new Vector3(-Mathf.Sin(yaw),0,Mathf.Cos(yaw));
        public static Quaternion Face(float yaw)=>Quaternion.Euler(0,-yaw*Mathf.Rad2Deg,0);
        public static float Distance(Vector3 pos,float x,float z){
            float dx=pos.x-x,dz=pos.z+z;
            return Mathf.Sqrt(dx*dx+dz*dz);
        }
        public static string Zone(float x,float z){
            if(z< -26+.57f*(x-15)&&x<23-.22f*(z+23))return "ridge";
            if(z< -9+.18f*(x-35)&&x>18)return "pines";
            if(z>26+.2f*(x-20))return "cove";
            return x>19+.08f*z?"meadow":"cape";
        }
        public float Edge(float x,float z,bool walk=false){
            var chart=walk?limits:radii;
            float u=Mathf.Repeat(Mathf.Atan2(z,x-5)/(2*Mathf.PI),1)*chart.Length;
            int i=Mathf.FloorToInt(u);
            return Mathf.Sqrt((x-5)*(x-5)+z*z)/Mathf.Lerp(chart[i%chart.Length],chart[(i+1)%chart.Length],u-i);
        }
        public string Price(Contents items,bool plus=false)=>string.Join("   ",Contents.Keys.Where(k=>items[k]>0)
            .Select(k=>names[k]+(plus?" +":" × ")+items[k]));
    }

    public class Contents
    {
        public static readonly string[] Keys={"wood","stone","ore","berry","meal"};
        public int wood,stone,ore,berry,meal;
        public int this[string key] {
            get=>key switch {"wood"=>wood,"stone"=>stone,"ore"=>ore,"berry"=>berry,"meal"=>meal,
                _=>throw new ArgumentException(key)};
            set{
                switch(key){
                    case "wood":wood=value;break;case "stone":stone=value;break;case "ore":ore=value;break;
                    case "berry":berry=value;break;case "meal":meal=value;break;default:throw new ArgumentException(key);
                }
            }
        }
        [JsonIgnore] public int Count=>wood+stone+ore+berry+meal;
        public bool Valid(int capacity)=>Keys.All(k=>this[k]>=0&&this[k]<=capacity)&&Count<=capacity;
        public bool Has(Contents cost)=>Keys.All(k=>this[k]>=cost[k]);
        public void Add(Contents cost,int sign=1){foreach(var k in Keys)this[k]+=cost[k]*sign;}
        public void Clear(){wood=stone=ore=berry=meal=0;}
    }
    public class Building {public int id;public string kind;public float x,z,yaw;public Contents storage=new Contents();}
    public class Progress
    {
        public bool read,active,opened;
        [JsonIgnore] public int Count=>(read?1:0)+(active?1:0)+(opened?1:0);
        public string Hint(Cabin room)=>!active?room.hint:!opened?room.route:!read?room.clue:"探索完成 · 补给已领取";
    }
    public class Journey
    {
        public int version=1,climateSeed=517,built,quest;
        public float x,z,yaw,hp=100,energy=100,food=94,basePace=1;
        public double minute=480;
        public string tool="axe",inside;
        public bool upgraded;
        public List<int> stars=new List<int>();
        public Contents bag=new Contents(),homeStorage=new Contents();
        public List<Building> camp=new List<Building>();
        public Dictionary<string,double> depleted=new Dictionary<string,double>();
        public Dictionary<string,int> damage=new Dictionary<string,int>();
        public Dictionary<string,Progress> discoveries=new Dictionary<string,Progress>{
            {"mill",new Progress()},{"mine",new Progress()},{"wreck",new Progress()}};
        public Dictionary<string,Bundle[]> pockets=new Dictionary<string,Bundle[]>();
        public static Journey New(IslandData map)=>new Journey{
            climateSeed=UnityEngine.Random.Range(0,0x40000000),x=map.start[0],z=map.start[1]};
        [JsonIgnore] public int Day=>(int)(minute/1440)+1;
        [JsonIgnore] public bool Night=>minute%1440<360||minute%1440>=1170;
        [JsonIgnore] public bool Home=>inside=="home";
        [JsonIgnore] public bool Inside=>inside!=null;
        public void Restore(float health=0,float hunger=0,float stamina=0){
            hp=Mathf.Clamp(hp+health,0,100);
            food=Mathf.Clamp(food+hunger,0,100);
            energy=Mathf.Clamp(energy+stamina,0,100);
        }
        public void Morning(){minute=(Math.Floor((minute-420)/1440)+1)*1440+420;}
        public bool Valid(IslandData map){
            bool Finite(float n)=>!float.IsNaN(n)&&!float.IsInfinity(n);
            bool Percent(float n)=>n>=0&&n<=100;
            if(version!=1||bag==null||homeStorage==null||!bag.Valid(map.capacity.bag)||!homeStorage.Valid(map.capacity.pantry)||
               (tool!="axe"&&tool!="pick")||quest<0||quest>4||built<0||built==int.MaxValue||
               !(minute>=0&&minute<1e9)||!Percent(food)||!Percent(hp)||!Percent(energy)||
               !Finite(x)||!Finite(z)||!Finite(yaw)||Math.Min(map.Edge(x,z),map.Edge(x,z,true))>1.001f||
               Inside&&!map.rooms.ContainsKey(inside))return false;
            if(stars==null||stars.Distinct().Count()!=stars.Count||stars.Any(i=>i<0||i>=map.stars.Length))return false;
            if(camp==null||camp.Count>map.capacity.camp||camp.Any(b=>b==null||b.kind==null||!map.plans.ContainsKey(b.kind)||
               b.id<1||b.id>built||!Finite(b.x)||!Finite(b.z)||!Finite(b.yaw)||map.Edge(b.x,b.z)>=1||
               b.storage==null||!b.storage.Valid(map.capacity.chest))||camp.Select(b=>b.id).Distinct().Count()!=camp.Count)return false;
            if(depleted==null||damage==null||depleted.Values.Any(v=>!(v>=0&&v<1.1e9))||damage.Values.Any(v=>v<0||v>10000))return false;
            if(discoveries==null)return false;
            foreach(string id in new[]{"mill","mine","wreck"})
                if(!discoveries.TryGetValue(id,out var p)||p==null||p.opened&&!p.active)return false;
            if(basePace!=.5f)basePace=1;
            pockets??=new Dictionary<string,Bundle[]>();
            return true;
        }
    }
}
