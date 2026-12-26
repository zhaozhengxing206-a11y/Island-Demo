using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;
using static Windrest.IslandData;
using static Windrest.Palette;

namespace Windrest
{
    public sealed partial class IslandGame
    {
        public Shader drizzleShader;
        public Shader paintShader;
        readonly List<Object> runtimeAssets=new List<Object>();
        readonly List<Transform> boats=new List<Transform>(),gulls=new List<Transform>();
        readonly Vector4[] lights=new Vector4[12],lightTint=new Vector4[12];
        int lightCount;
        Transform clouds;
        Mesh impacts;
        GameObject rain;
        float travel;
        Vector3 lastSpray=new Vector3(999,999,999);
        T Keep<T>(T resource) where T:Object{
            runtimeAssets.Add(resource);return resource;
        }
        void DisposeSky(){
            foreach(var o in runtimeAssets)if(o)Destroy(o);
            runtimeAssets.Clear();
        }
        LineRenderer Line(Transform parent,string title,Color tint,float width,int count){
            var line=Group(title,parent).AddComponent<LineRenderer>();
            var paint=Keep(new Material(paintShader));
            paint.SetFloat("_Flat",1);paint.SetFloat("_Cull",0);
            line.sharedMaterial=paint;line.shadowCastingMode=ShadowCastingMode.Off;
            line.useWorldSpace=true;line.loop=true;line.positionCount=count;
            line.alignment=LineAlignment.TransformZ;
            line.transform.rotation=Quaternion.Euler(90,0,0);
            line.startColor=line.endColor=tint;
            line.startWidth=line.endWidth=width;line.enabled=false;
            return line;
        }
        void MeshAt(Transform parent,string id,Mesh mesh,Material mat){
            var obj=Group(id,parent);
            obj.AddComponent<MeshFilter>().sharedMesh=mesh;
            var paint=obj.AddComponent<MeshRenderer>();
            paint.sharedMaterial=mat;paint.shadowCastingMode=ShadowCastingMode.Off;
            paint.receiveShadows=false;paint.lightProbeUsage=LightProbeUsage.Off;
        }
        // Dense waves near the island, wide strips under the distant horizon.
        public static Mesh WaterGrid(){
            const int n=153;
            var v=new Vector3[n*n];var ix=new int[6*(n-1)*(n-1)];
            float Stretch(int k){
                float d=Abs(k-76),s=Max(0,d-65);
                return Sign(k-76)*(d*1.85f+.309f*s*s*s);
            }
            int at=0;
            for(int j=0;j<n;j++)for(int i=0;i<n;i++){
                int k=i+n*j;
                v[k]=new Vector3(Stretch(i),0,Stretch(j));
                if(i+1==n||j+1==n)continue;
                ix[at++]=k;ix[at++]=k+n;ix[at++]=k+1;ix[at++]=k+1;ix[at++]=k+n;ix[at++]=k+n+1;
            }
            var mesh=new Mesh{name="Swell",vertices=v,triangles=ix};
            mesh.bounds=new Bounds(Vector3.zero,new Vector3(1120,1,1120));
            return mesh;
        }
        public static Texture2D Coast(float[] radii){
            int n=radii.Length;
            var rows=new Color32[n];
            for(int i=0;i<n;i++){
                float radius=(radii[i]+radii[(i+1)%n])*.5f;
                rows[i]=new Color32((byte)radius,(byte)RoundToInt((radius-Floor(radius))*255),0,255);
            }
            var map=new Texture2D(n,1,TextureFormat.RGBA32,false,true){
                name="Shoreline",wrapMode=TextureWrapMode.Repeat,filterMode=FilterMode.Bilinear};
            map.SetPixels32(rows);map.Apply();return map;
        }
        Mesh Droplets(int count){
            var v=new Vector3[count*4];var ix=new int[count*6];
            var uv=new List<Vector4>(v.Length);
            var rng=new System.Random(417);
            float Next()=>(float)rng.NextDouble();
            for(int i=0;i<count;i++){
                int k=i*4;var seed=new Vector4(Next(),Next(),Next(),Next());
                v[k]=new Vector3(-1,-1);v[k+1]=new Vector3(-1,1);v[k+2]=new Vector3(1,1);v[k+3]=new Vector3(1,-1);
                for(int j=0;j<4;j++)uv.Add(seed);
                int s=i*6;
                ix[s]=k;ix[s+1]=k+1;ix[s+2]=k+2;ix[s+3]=k;ix[s+4]=k+2;ix[s+5]=k+3;
            }
            var mesh=Keep(new Mesh{name="Squall",vertices=v,triangles=ix});
            mesh.SetUVs(0,uv);mesh.bounds=new Bounds(Vector3.zero,Vector3.one*400);
            return mesh;
        }
        void MoveRain(){
            bool wet=air.rain>.009f;
            if(rain.activeSelf!=wet)rain.SetActive(wet);
            if(!wet||(Position-lastSpray).sqrMagnitude<64)return;
            lastSpray=Position;
            var seeds=new List<Vector4>(impacts.vertexCount);
            var rng=new System.Random(825);
            for(int i=0;i<impacts.vertexCount/4;i++){
                float x=Position.x+38*((float)rng.NextDouble()-.5f),z=-Position.z+38*((float)rng.NextDouble()-.5f);
                var q=Ground(x,z);var seed=new Vector4(x,Max(q.y,.06f),-z,(float)rng.NextDouble());
                for(int j=0;j<4;j++)seeds.Add(seed);
            }
            impacts.SetUVs(0,seeds);
        }
        void InitSky(){
            RenderSettings.skybox=skyMaterial;RenderSettings.sun=sun;
            if(beacon)beacon.position=Point(World.tower);
            var sea=outdoors.transform.Find("Sea");
            if(sea){
                var props=new MaterialPropertyBlock();
                props.SetTexture("shoreline",Keep(Coast(World.radii)));
                sea.GetComponent<Renderer>().SetPropertyBlock(props);
            }else{
                var paint=Keep(new Material(seaMaterial));
                paint.SetTexture("shoreline",Keep(Coast(World.radii)));
                MeshAt(outdoors.transform,"Sea",Keep(WaterGrid()),paint);
            }
            rain=Group("Weather",outdoors.transform);
            var drops=Keep(new Material(drizzleShader));var spray=Keep(new Material(drizzleShader));
            spray.SetFloat("_Spray",1);
            MeshAt(rain.transform,"Rain",Droplets(4300),drops);
            impacts=Droplets(440);MeshAt(rain.transform,"Ripples",impacts,spray);
            foreach(var t in horizon.GetComponentsInChildren<Transform>()){
                if(t.name=="Clouds")clouds=t;
                if(t.name.StartsWith("Dinghy-",System.StringComparison.Ordinal))boats.Add(t);
                if(t.name.StartsWith("Gull-"))gulls.Add(t);
            }
        }
        void Swell(float dt){
            MoveRain();
            float t=Elapsed;
            if(rotor)rotor.Rotate(0,0,-(.215f+.763f*air.wind)*dt*Rad2Deg);
            if(clouds){
                var eye=view.transform.position;
                clouds.position=new Vector3(eye.x,Max(0,eye.y-13)*.25f,eye.z);
                clouds.localScale=new Vector3(1,1+.28f*air.cloud,1);
                clouds.rotation=Quaternion.Euler(0,-(t*.00165f+travel*.005f)*Rad2Deg,0);
            }
            foreach(var boat in boats){
                var p=boat.position;p.y=.08f+(.072f+air.wind*.079f)*Cos(t*1.4f-p.z);boat.position=p;
                boat.rotation=Quaternion.Euler(0,-.54f*Rad2Deg,Sin(t*1.3f+p.x)*(.081f+air.wind*.115f)*Rad2Deg);
            }
            for(int i=0;i<gulls.Count;i++){
                var g=gulls[i];
                float a=t*.105f+i*.59f+travel*.021f,r=15+Sin(i*4)*7;
                float x=-6+Cos(a)*r,z=-10+Sin(a)*r;
                g.position=Point(x,Max(8+3.5f*Sin(a*2+i)+i*.5f,Ground(x,z).y+3.5f),z);
                g.rotation=Quaternion.Euler(0,a*Rad2Deg,.22f*Sin(a*3)*Rad2Deg);
                float wing=.4f*Sin(4*t+i)*(.6f+.45f*Cos(t+i))*Rad2Deg;
                g.GetChild(0).localRotation=Quaternion.Euler(0,0,wing);
                g.GetChild(1).localRotation=Quaternion.Euler(0,0,-wing);
            }
        }
        void Glow(Vector3 where,float range,Color color,float power){
            if(lightCount>=lights.Length||power<.01f||range<=0)return;
            lights[lightCount]=new Vector4(where.x,where.y,where.z,1/(range*range));
            lightTint[lightCount++]=color.linear*power;
        }
        void EnvironmentStep(float dt){
            float t=Elapsed;
            travel+=air.wind*dt;
            float pulse=air.storm*Pow(Max(0,Sin(.376f*t+.18f*Sin(.77f*t))),8);
            var dir=WeatherBook.Sun(Save.minute);
            Shader.SetGlobalVector("_WRTime",new Vector4(t,dusk,night,travel));
            Shader.SetGlobalVector("_WRWeather",new Vector4(air.wind,air.rain,air.cloud,air.mist));
            Shader.SetGlobalVector("_WRDirection",new Vector4(dir.x,dir.y,-dir.z,pulse));
            Shader.SetGlobalVector("_WRFocus",new Vector4(Position.x,Position.y+1.06f,Position.z,Flying||Save.Inside?0:1));
            lightCount=0;
            var haze=Color.Lerp(Color.Lerp(Color.Lerp(Sky,Sundown,dusk),Midnight,night),Color.Lerp(Cloud,DarkCloud,night),Min(.83f,air.mist+.26f*air.cloud)).linear;
            float aerial=Flying?WeatherBook.Smooth(view.transform.position.y,19,62):0;
            haze.a=.0118f-.008f*aerial+.039f*air.mist+.005f*air.rain;
            float brightness=(2.02f-dusk*.42f-.63f*night+.19f*air.cloud-.56f*air.rain)/PI+pulse*.14f;
            var top=Color.Lerp(Color.Lerp(Ambient.linear,Violet.linear,dusk),Cloud.linear,air.cloud*.31f)*brightness;
            var low=Color.Lerp(Color.Lerp(Sand.linear,Rose.linear,dusk),Cloud.linear,air.cloud*.52f)*brightness;
            sun.color=Color.Lerp(Color.Lerp(Color.Lerp(Sun,Sunset,dusk),Moon,night),Cloud,air.cloud*.55f);
            sun.intensity=(2.36f-1.14f*night)*(1-.7f*air.cloud-.21f*air.rain)*(.82f+.22f*dir.y)*WeatherBook.Smooth(dir.y,.025f,.165f)/(PI*.78f);
            if(Save.Inside){
                bool mine=Save.inside=="mine",ship=Save.inside=="wreck";
                float shade=Clamp01(night+.52f*air.cloud+.23f*air.rain);
                float amount=mine?.31f:ship?.41f:.73f-.26f*shade;
                top=(mine?Sky:Ambient).linear*amount;low=(mine?Violet:Sand).linear*amount*.78f;
                dir=new Vector3(.44f,.78f,-.36f).normalized;
                sun.intensity=mine?.15f:ship?.24f:.64f-.36f*shade;
                sun.color=mine?Sky:Sun;haze.a=mine?.019f:.009f;
                foreach(var lamp in inside.lamps)
                    Glow(lamp.transform.position,lamp.range,lamp.color,lamp.intensity*.53f*(.97f+.03f*Sin(t*7+lamp.transform.position.x)));
            }else{
                Swell(dt);
                Glow(Point(World.tower)+new Vector3(0,10.34f,-1.16f),12,Fire,dusk*16+5*air.mist);
                foreach(var h in buildings){
                    bool fire=h.data.kind=="fire";
                    if(!fire&&h.data.kind!="lamp"||(Position-h.go.transform.position).sqrMagnitude>24*24)continue;
                    Glow(h.go.transform.position+Vector3.up*(fire?.76f:2.07f),fire?6:8,Fire,
                        fire?3+3*dusk+.4f*Sin(t*9+h.data.id):11*dusk);
                }
            }
            sun.transform.rotation=Quaternion.LookRotation(-dir);
            sun.shadows=Save.Inside?LightShadows.None:LightShadows.Soft;
            top.a=low.a=1;
            Shader.SetGlobalColor("_WRHaze",haze);Shader.SetGlobalColor("_WRSky",top);Shader.SetGlobalColor("_WRGround",low);
            Shader.SetGlobalInteger("_WRLightCount",lightCount);
            Shader.SetGlobalVectorArray("_WRLights",lights);Shader.SetGlobalVectorArray("_WRLightTint",lightTint);
            Accents(dt);
        }
    }
}
