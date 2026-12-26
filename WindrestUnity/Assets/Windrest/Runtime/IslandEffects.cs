using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;
using static Windrest.IslandData;

namespace Windrest
{
    public sealed partial class IslandGame
    {
        public Shader accentShader;
        Transform shadow,wake,lampGlow;
        readonly Transform[] flares=new Transform[34];
        readonly Vector3[] speeds=new Vector3[34];
        float sparkle;
        Mesh tile;
        Material contact;
        Material Accent(int mode,Color color){
            var mat=Keep(new Material(accentShader));
            mat.SetFloat("_Mode",mode);
            mat.SetColor("_Tint",color);
            if(mode==1)mat.SetFloat("_Dst",(int)BlendMode.One);
            return mat;
        }
        Transform Quad(Transform parent,string title,Vector3 size,Material paint){
            var go=Group(title,parent);
            go.AddComponent<MeshFilter>().sharedMesh=tile;
            var mesh=go.AddComponent<MeshRenderer>();
            mesh.sharedMaterial=paint;mesh.shadowCastingMode=ShadowCastingMode.Off;mesh.receiveShadows=false;
            go.transform.localScale=size;
            return go.transform;
        }
        void InitAccents(){
            tile=Keep(new Mesh{
                name="Soft edge",
                vertices=new[]{new Vector3(-.5f,-.5f),new Vector3(.5f,-.5f),new Vector3(.5f,.5f),new Vector3(-.5f,.5f)},
                triangles=new[]{0,2,1,0,3,2}
            });
            tile.RecalculateBounds();
            contact=Accent(0,Palette.Ink(0x180b23,.71f));
            shadow=Quad(transform,"Contact",new Vector3(1.54f,1.09f,1),contact);
            wake=Quad(outdoors.transform,"Wake",new Vector3(2.66f,2.37f,1),Accent(2,Palette.Ink(0xf4fffe,.82f)));
            wake.rotation=Quaternion.Euler(90,0,0);
            lampGlow=Quad(outdoors.transform,"Lantern",Vector3.one*4.6f,Accent(1,Palette.Ink(0xffaf30,.6f)));
            lampGlow.position=Point(World.tower)+Point(0,10.34f,1.16f);
            var amber=Accent(1,Palette.Ink(0xffb416,.56f));
            foreach(var star in gems)Quad(star,"Halo",Vector3.one*1.99f,amber);
            for(int i=0;i<flares.Length;i++){
                var fleck=Spawn("Star",outdoors.transform);fleck.SetActive(false);flares[i]=fleck.transform;
            }
        }
        void Celebrate(Vector3 where){
            sparkle=1;
            for(int i=0;i<flares.Length;i++){
                var star=flares[i];
                star.gameObject.SetActive(true);star.position=where;star.localScale=Vector3.one*.19f;
                speeds[i]=new Vector3(UnityEngine.Random.value-.5f,UnityEngine.Random.value*.92f+.07f,UnityEngine.Random.value-.5f)*4.5f;
            }
        }
        void Accents(float dt){
            bool dry=!Swimming;
            wake.gameObject.SetActive(!dry);
            if(!dry)wake.position=new Vector3(Position.x,.042f,Position.z);
            bool show=dry&&Actor.gameObject.activeSelf;
            if(show&&Physics.Raycast(Position+Vector3.up*.21f,Vector3.down,out var hit,2.45f,WorldLayers)){
                shadow.gameObject.SetActive(true);
                shadow.SetPositionAndRotation(hit.point+hit.normal*.029f,Quaternion.FromToRotation(Vector3.forward,hit.normal));
                contact.SetColor("_Tint",Palette.Ink(0x160917,.68f/(1+Max(0,hit.distance-.21f))));
            }else shadow.gameObject.SetActive(false);
            if(Save.Inside)return;
            lampGlow.rotation=view.transform.rotation;
            lampGlow.localScale=Vector3.one*(4.6f+3*dusk+Sin(Elapsed*2)*.16f);
            foreach(var g in gems)if(g.gameObject.activeSelf)g.GetChild(0).rotation=view.transform.rotation;
            if(sparkle<=0)return;
            sparkle=Max(0,sparkle-dt*1.22f);
            for(int i=0;i<flares.Length;i++){
                var fleck=flares[i];
                fleck.position+=speeds[i]*dt;
                speeds[i].y-=7*dt;fleck.rotation=Quaternion.Euler(Elapsed*211,speeds[i].x*57,Elapsed*347);
                fleck.localScale=Vector3.one*(.236f*sparkle);
                if(sparkle==0)fleck.gameObject.SetActive(false);
            }
        }
    }
}
