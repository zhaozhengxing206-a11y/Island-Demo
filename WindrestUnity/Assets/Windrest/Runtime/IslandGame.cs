using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;
using static Windrest.IslandData;
using static UnityEngine.Mathf;

namespace Windrest
{
    // Owns the session. The other partial files group movement, camp, discoveries
    // and weather without distributing authority over the save across scenes.
    public sealed partial class IslandGame : MonoBehaviour
    {
        public Camera view;
        public Light sun;
        public GameObject outdoors;
        public MeshCollider meadow;
        public Transform horizon,rotor,layout,beacon;
        public Material skyMaterial,seaMaterial;
        public IslandUI ui;
        public IslandData World {get;private set;}
        public Journey Save {get;private set;}
        public JourneyFile File {get;private set;}
        public readonly Weather air=new Weather();
        public float pace=1;
        public float night,dusk;
        public string sky;
        public bool Started {get;private set;}
        public bool Paused=>ui.Page!=""||!focused;
        public bool Flying {get;private set;}
        public bool Swimming=>!Save.Inside&&Position.y<-.24f;
        public bool Running {get;private set;}
        public Vector3 Position=>walker.transform.position;
        public float Heading=>yaw;
        public bool Warm {get;private set;}
        public bool Shelter {get;private set;}
        public string Condition {get;private set;}="";
        public string Renewal {get;private set;}="";
        public string Prompt {get;private set;}="";
        public int Damage {get;private set;}
        public int TotalHits {get;private set;}
        public float Elapsed {get;private set;}
        public bool Available=>ready&&!reloading;
        public IslandAudio sound;
        bool exhausted,cold,warnFood,focused=true,ready,reloading;
        float saveIn=2,recovery;
        static readonly int WorldLayers=(1<<0)|(1<<8);
        internal static GameObject Spawn(string art,Transform parent){
            GameObject source=Resources.Load<GameObject>("Port/"+art);
            if(!source)throw new InvalidOperationException("Missing prefab "+art);
            var instance=Instantiate(source,parent,false);
            instance.name=art;
            return instance;
        }
        static GameObject Group(string name,Transform parent){
            GameObject go=new GameObject(name);go.transform.SetParent(parent,false);return go;
        }
        Vector3 Ground(float x,float z){
            var ray=new Ray(Point(x,38,z),Vector3.down);
            return meadow.Raycast(ray,out var hit,50)?hit.point:Point(x,0,z);
        }
        void Start(){
            World=IslandData.Read();
            File=new JourneyFile(World);
            Save=File.Load();pace=Save.basePace;
            UpdateWeather();
            InitSky();
            InitHero();
            InitIsland();
            InitInput();
            sound.Init();
            ui.Init(this);
            SwitchRoom(Save.inside);
            ready=true;
            EnvironmentStep(0);
            FrameCamera(0,true);
            if(File.Warning!=null)Notice(File.Warning);
            if(Save.hp<=0)Menu("recover");
            UpdateTarget();
            ui.Refresh(0);
#if UNITY_STANDALONE_WIN && !UNITY_EDITOR
            Debug.Log($"Windrest {Application.version} ready | Island | {World.sites.Length} sites | {World.rooms.Count} interiors | HUD initialized");
#endif
        }
        void Update(){
            if(!Available)return;
            float dt=Min(Time.unscaledDeltaTime,1f/15);
            ReadCommands();
            if(!Available)return;
            if(!Paused){
                Elapsed+=dt;
                MovePlayer(dt);
                if(!Save.Inside)OutdoorStep(dt);
                else IndoorStep(dt);
                if(Placing)Locate();
                UpdateTarget();
                StrikeStep(dt);
                if(!Flying)Survive(dt);
                if(Available){
                    FrameCamera(dt,false);
                    AnimateHero(dt);
                    EnvironmentStep(dt);
                }
            }
            if(!Available)return;
            sound.Ambience(Paused,Save.inside,air,dt);
            ui.Refresh(dt);
        }
        void UpdateWeather()=>sky=World.climate.Sample(Save.minute,Save.climateSeed,air,out dusk,out night);
        void Survive(float dt){
            if(!Started)return;
            double advance=dt*24d/World.climate.dayLengthMinutes*pace;
            Save.minute+=advance;
            string prev=sky;
            UpdateWeather();
            if(prev!=sky&&!Save.Inside)Notice("天气变化 · "+World.climate.conditions[sky].name);
            bool warm=Save.Inside?Save.Home&&spot=="note":Warm;
            bool exposed=!Save.Inside&&!warm&&!Shelter;
            float rain=exposed?air.rain:0,elapsed=(float)(advance/3);
            if(Running)recovery=.75f;
            recovery-=dt;
            Save.Restore(0,-elapsed*(Running?.27f:.145f),dt*(Running?-16-7*rain:recovery>0?0:18-(exposed?air.storm*8:0)));
            if(Save.energy<=.1f)exhausted=true;
            if(Save.energy>23)exhausted=false;
            bool chill=Save.Night&&!warm&&!Save.Inside;
            if(chill&&!cold)Notice("入夜了 · 靠近营火取暖或进入帐篷休息");
            cold=chill;
            if(Save.food<18&&!warnFood)Notice("饥饿 · 按 3 吃野莓或 4 吃烤莓串");
            warnFood=Save.food<18||warnFood&&Save.food<20;
            Save.Restore(elapsed*((Save.food<=0?-2:0)+(chill?-.35f-rain*.28f:0))+(warm&&Save.food>15?dt*1.45f:0));
            Condition=Save.food<=0?"饥饿 · 生命流失":warm?Save.hp<100&&Save.food>15?"取暖 · 生命恢复":"暖洋洋":
                Save.Inside?"室内 · 避风御寒":chill?"受冻 · 寻找营火":Swimming?"落帆湾 · 浮标内游泳":
                air.rain>.1f?Shelter?"帐篷旁 · 避雨":"淋雨 · 奔跑更费力":"";
            if(Save.hp<=0){CancelPlan();Menu("recover");return;}
            if(Save.quest==0&&Save.bag.Has(World.plans["fire"].cost))Save.quest=1;
            saveIn-=dt;if(saveIn<=0)Persist();
        }
        public void Persist(){
            if(!Available||!Started)return;
            if(!Save.Inside){
                Save.x=Position.x;Save.z=-Position.z;
                if(!Flying)Save.yaw=yaw;
            }
            if(File.Writable&&!File.Save(Save))Notice(File.Warning);
            saveIn=2;
        }
        void OnApplicationPause(bool paused){if(paused)Persist();}
        void OnApplicationFocus(bool focus){
            focused=focus;
            if(Available&&!focus){ClearInput();Persist();}
        }
        void OnApplicationQuit()=>Persist();
        void OnDisable(){
            if(ready)Persist();
            DisposeInput();
            DisposeSky();
        }
        public void Menu(string name){
            if(Save.hp<=0&&name!="recover")return;
            ClearInput();strike=null;remaining=0;
            if(name!="")Persist();
            ui.Open(name);
        }
        public void Notice(string text){if(ui)ui.Tell(text);}
        void Replace(Journey next){
            if(next==null){Notice("未找到有效的 Windrest.json · 进度未更改");return;}
            if(!File.Save(next,true)){Notice(File.Warning);return;}
            reloading=true;
            SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        }
        void Morning(){
            Save.Morning();pace=Save.basePace;exhausted=cold=false;UpdateWeather();
        }
        public void Command(string op){
            if(!Available)return;
            if(Save.hp<=0&&op!="recover"&&op!="recover-home")return;
            if(op=="close"){
                if(ui.Photo){ui.TogglePhoto();return;}
                if(ui.Page!="")Menu("");else if(Placing)CancelPlan();else Menu("help");
                return;
            }
            if(op=="help"){Menu("help");return;}
            if(op=="sound"){sound.Toggle();Notice(sound.Enabled?"海岛声音已开启":"声音已关闭");return;}
            if(op=="photo"){ui.TogglePhoto();return;}
            if(op=="restart"){Menu("reset");return;}
            if(op=="reset"&&ui.Page=="reset"){Replace(Journey.New(World));return;}
            if(op=="restore"){Menu("import");return;}
            if(op=="import"&&ui.Page=="import"){Replace(File.Pending());return;}
            if(op=="folder"){File.Reveal();return;}
            if(op=="export"){Persist();Notice(File.Export(Save));return;}
            if(op=="quit"){Persist();Application.Quit();return;}
            if(op=="map"||op=="weather"||op=="bag"||op=="build"){
                if(op=="build"&&(Flying||Save.Inside||Swimming)){Notice("请回到岛上建造");return;}
                if(op=="build"||op=="bag")CancelPlan();
                Menu(ui.Page==op?"":op);return;
            }
            if(op=="flight"&&ui.Page==""){ToggleFlight();return;}
            if(op=="recover"||op=="recover-home"){
                if(ui.Page!="recover")return;
                Started=true;Save.Restore(85,65,100);Morning();
                if(op=="recover-home"){
                    var home=World.rooms["home"];Save.x=home.x;Save.z=home.z;Save.yaw=0;SwitchRoom("home");
                }else ResetCoast();
                Menu("");Persist();return;
            }
            if(op=="return"){
                Started=true;
                if(Save.Inside)SwitchRoom(null);
                else if(remaining<=0)ResetCoast();
                Menu("");Persist();return;
            }
            if(op.StartsWith("pace-")){
                float next=op=="pace-0.5"?.5f:op=="pace-2"?2:op=="pace-4"?4:1;
                pace=next;if(next<=1)Save.basePace=next;
                Started=true;Menu("");Persist();Notice("时间流速 ×"+pace);return;
            }
            if(op=="inspect"&&Discovery?.read==true){Menu("note");return;}
            if(Flying){Notice("请按 F 回到角色");return;}
            Started=true;
            if(op=="interact"&&!Paused){Interact();return;}
            if(op=="axe"||op=="pick"){
                if(remaining>0)return;
                Save.tool=op;CancelPlan();Menu("");Notice("已装备"+World.names[op]);
            }else if(op=="berry"||op=="meal"){
                bool meal=op=="meal";
                if(Save.bag[op]<1){Notice(meal?"在营火或炉灶旁烤制":"走近果丛采摘野莓");return;}
                if(Save.food>=100&&Save.hp>=100&&(!meal||Save.energy>=100)){Notice("现在已经饱了");return;}
                Save.bag[op]--;Save.Restore(meal?25:4,meal?48:18,meal?100:0);
                sound.Play("food");ui.Redraw();Notice("吃掉"+World.names[op]+" · 饱食 "+CeilToInt(Save.food));
            }else if(op=="discard"&&ui.Page=="bag"){
                if(Save.bag[ui.Selected]>0)Save.bag[ui.Selected]--;
                ui.Redraw();
            }else CampCommand(op);
            Persist();
        }
        public void InventoryChanged(){Started=true;sound.Play("click");Persist();}
        public void MoveInput(Vector2 move,bool sprint){
            motion=Vector2.ClampMagnitude(move,1);run=sprint;
            if(motion.sqrMagnitude>.001f)Started=true;
        }
    }
}
