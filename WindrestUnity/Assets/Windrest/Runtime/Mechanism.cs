using UnityEngine;
namespace Windrest
{
    // Each state belongs to the exact pivot, mesh and lantern that changed in
    // the authored room. Rest -> powered -> opened is reversible on loading.
    public sealed class Mechanism : MonoBehaviour
    {
        [System.Serializable] public struct Pose
        {
            public Vector3 position,scale;
            public Quaternion rotation;
            public bool hidden;
            public float strength;
            public Material material;
        }
        public Pose rest, powered, opened;
        Renderer mesh;
        Light lamp;
        Material current;
        public void Apply(float active,float loot)
        {
            var a=loot>0?powered:rest;
            var b=loot>0?opened:powered;
            float t=loot>0?loot:active;
            transform.localPosition=Vector3.Lerp(a.position,b.position,t);
            transform.localRotation=Quaternion.Slerp(a.rotation,b.rotation,t);
            transform.localScale=Vector3.Lerp(a.scale,b.scale,t);
            if(name=="Wheel") transform.localRotation=Quaternion.Euler(0,0,-437.4f*active);
            if(!mesh&&!lamp){mesh=GetComponent<Renderer>();lamp=GetComponent<Light>();}
            if(lamp)lamp.intensity=Mathf.Lerp(a.strength,b.strength,t);
            if(!mesh)return;
            Pose pose=t>=.52f?b:a;
            mesh.enabled=!pose.hidden;
            if(pose.material && current!=pose.material)mesh.sharedMaterial=current=pose.material;
        }
    }
}
