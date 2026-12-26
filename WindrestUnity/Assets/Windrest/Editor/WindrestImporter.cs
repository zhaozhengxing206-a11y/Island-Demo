using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEditor;
using UnityEditor.AssetImporters;

namespace Windrest.Editor
{
    // One binary container per prefab. All WRI1 positions and indices are already
    // reflected across Z. Transforms and glTF curves are converted here, once.
    [ScriptedImporter(3,"isle")]
    public sealed class WindrestImporter : ScriptedImporter
    {
#pragma warning disable CS0649
        [Serializable] class State
        {
            public float[] p,q,s,tint;
            public bool hide,unlit;
            public float power;
        }
        [Serializable] class Node
        {
            public string name;
            public int parent,points,count,side;
            public State rest,on,open;
            public float range,alpha;
            public float[] emission;
            public bool glow,cast;
        }
        [Serializable] class Motion
        {
            public string name;
            public float duration;
            public Track[] tracks;
        }
        [Serializable] class Track
        {
            public string joint,attr;
            public float[] times,values;
        }
        [Serializable] class Header
        {
            public string name;
            public Node[] nodes;
            public Motion[] actions;
        }
#pragma warning restore CS0649
        const string ShaderPath="Assets/Windrest/Shaders/Island.shader";
        const string Meadow="Assets/Windrest/Resources/Port/Meadow.png";
        static Vector3 Vec(float[] f)=>new Vector3(f[0],f[1],f[2]);
        static Color Tint(float[] f)=>new Color(f[0],f[1],f[2],1);
        static bool Valid(State s)=>s?.p?.Length==3;
        static Mechanism.Pose Pose(State s,Material m)
        {
            var q=s.q;
            return new Mechanism.Pose{
                position=new Vector3(s.p[0],s.p[1],-s.p[2]),scale=Vec(s.s),
                rotation=new Quaternion(-q[0],-q[1],q[2],q[3]),
                material=m,hidden=s.hide,strength=s.power
            };
        }
        static Mesh ReadMesh(BinaryReader input,Node data)
        {
            int n=data.points;
            if(n<1||n>5000000||data.count<=0||data.count%3!=0||data.count>20000000)
                throw new InvalidDataException("Invalid mesh "+data.name);
            var mesh=new Mesh{name=data.name};
            mesh.indexFormat=n>65535?IndexFormat.UInt32:IndexFormat.UInt16;
            mesh.SetVertexBufferParams(n,
                new VertexAttributeDescriptor(VertexAttribute.Position,VertexAttributeFormat.Float32,3),
                new VertexAttributeDescriptor(VertexAttribute.Normal,VertexAttributeFormat.Float32,3),
                new VertexAttributeDescriptor(VertexAttribute.Color,VertexAttributeFormat.UNorm8,4),
                new VertexAttributeDescriptor(VertexAttribute.TexCoord0,VertexAttributeFormat.Float32,2));
            var bytes=input.ReadBytes(n*36);
            if(bytes.Length!=n*36)throw new EndOfStreamException(data.name);
            mesh.SetVertexBufferData(bytes,0,0,bytes.Length);
            var indices=new int[data.count];
            Buffer.BlockCopy(input.ReadBytes(indices.Length*4),0,indices,0,indices.Length*4);
            if(indices.Any(i=>i<0||i>=n))throw new InvalidDataException("Triangle outside "+data.name);
            mesh.SetTriangles(indices,0,true);
            mesh.RecalculateBounds();
            return mesh;
        }
        static Material Paint(Node n,State s,Shader shader)
        {
            var mat=new Material(shader){name=n.name+" · paint"};
            mat.SetVector("_Tint",Tint(s.tint));
            mat.SetVector("_Emission",Tint(n.emission));
            mat.SetFloat("_Flat",s.unlit?1:0);
            mat.SetFloat("_Cutaway",0);
            mat.SetFloat("_Cull",n.side==2?0:n.side==1?1:2);
            if(n.name=="Grass"||n.name=="Flowers")mat.SetFloat("_Breeze",1);
            if(n.name=="Meadow"){
                mat.SetTexture("_Map",AssetDatabase.LoadAssetAtPath<Texture2D>(Meadow));
                mat.SetFloat("_Soil",1);
            }
            if(n.name=="Clouds")mat.SetFloat("_Cloud",1);
            if(n.name=="Bonfire"||n.name=="Hearth")mat.SetFloat("_Flame",1);
            if(n.name=="HoldWater"){
                mat.SetVector("_Tint",Palette.Sea.linear);
                mat.SetFloat("_Flat",1);
            }
            if(n.alpha<.999f||n.glow){
                mat.SetFloat("_Alpha",n.alpha);
                mat.SetFloat("_Src",(int)BlendMode.SrcAlpha);
                mat.SetFloat("_Dst",n.glow?(int)BlendMode.One:(int)BlendMode.OneMinusSrcAlpha);
                mat.SetFloat("_Depth",0);
                mat.renderQueue=3000;
            }
            return mat;
        }
        public override void OnImportAsset(AssetImportContext ctx)
        {
            ctx.DependsOnSourceAsset(ShaderPath);
            var shader=AssetDatabase.LoadAssetAtPath<Shader>(ShaderPath);
            if(!shader)throw new InvalidDataException("Missing "+ShaderPath);
            using var stream=File.OpenRead(ctx.assetPath);
            using var gzip=new GZipStream(stream,CompressionMode.Decompress);
            using var input=new BinaryReader(gzip);
            if(Encoding.ASCII.GetString(input.ReadBytes(4))!="WRI1")throw new InvalidDataException(ctx.assetPath);
            int length=input.ReadInt32();
            if(length<2||length>8388608)throw new InvalidDataException("Invalid header");
            var data=JsonUtility.FromJson<Header>(Encoding.UTF8.GetString(input.ReadBytes(length)));
            if(data.name=="Island")ctx.DependsOnSourceAsset(Meadow);
            var nodes=new List<GameObject>();
            foreach(Node n in data.nodes){
                int id=nodes.Count;
                var go=new GameObject(id==0?data.name:n.name);
                nodes.Add(go);
                if(n.parent>=0)go.transform.SetParent(nodes[n.parent].transform,false);
                var t=go.transform;
                var rest=Pose(n.rest,null);
                t.localPosition=rest.position;t.localRotation=rest.rotation;t.localScale=rest.scale;
                if(n.points>0){
                    Mesh mesh=ReadMesh(input,n);
                    ctx.AddObjectToAsset("model-"+id,mesh);
                    go.AddComponent<MeshFilter>().sharedMesh=mesh;
                    var renderer=go.AddComponent<MeshRenderer>();
                    var paint=Paint(n,n.rest,shader);
                    if(data.name=="Star")paint.SetVector("_Emission",new Vector4(1.7f,.79f,.07f,0));
                    if(data.name=="Island"&&n.name!="Meadow"&&n.name!="Grass"&&n.name!="Flowers"||
                       data.name=="beacon"||data.name.StartsWith("Camp-")||
                       !(data.name=="Horizon"||data.name=="Island"||data.name=="traveler"||
                         data.name.StartsWith("Tool-")||data.name.StartsWith("Room-")||data.name=="Star"||data.name.StartsWith("Drop-")))
                        paint.SetFloat("_Cutaway",1);
                    ctx.AddObjectToAsset("paint-"+id,paint);
                    rest.material=renderer.sharedMaterial=paint;
                    renderer.enabled=!rest.hidden;
                    renderer.shadowCastingMode=n.cast?(n.side==2?ShadowCastingMode.TwoSided:ShadowCastingMode.On):ShadowCastingMode.Off;
                    if(n.name=="Meadow")go.AddComponent<MeshCollider>().sharedMesh=mesh;
                }
                if(n.range>0){
                    var lamp=go.AddComponent<Light>();lamp.type=LightType.Point;
                    lamp.color=Tint(n.rest.tint).gamma;lamp.range=n.range;lamp.intensity=rest.strength;
                }
                if(Valid(n.on)||Valid(n.open)){
                    var m=go.AddComponent<Mechanism>();
                    m.rest=rest;
                    Mechanism.Pose Variant(State value,string tag,Mechanism.Pose fallback){
                        if(!Valid(value))return fallback;
                        Material mat=null;
                        if(n.points>0){
                            mat=Paint(n,value,shader);
                            ctx.AddObjectToAsset(tag+"-"+id,mat);
                        }
                        return Pose(value,mat);
                    }
                    m.powered=Variant(n.on,"power",rest);
                    m.opened=Variant(n.open,"loot",m.powered);
                }
            }
            if(input.BaseStream.ReadByte()!=-1)throw new InvalidDataException("Extra data "+ctx.assetPath);
            var root=nodes[0];
            if(data.actions?.Length>0){
                var player=root.AddComponent<Animation>();
                player.playAutomatically=false;
                foreach(Motion a in data.actions){
                    var clip=new AnimationClip{name=a.name,frameRate=30,legacy=true,
                        wrapMode=a.name=="Chop"?WrapMode.ClampForever:WrapMode.Loop};
                    foreach(Track track in a.tracks){
                        var joint=nodes.Single(o=>o.name==track.joint);
                        string path=AnimationUtility.CalculateTransformPath(joint.transform,root.transform);
                        bool rotation=track.attr=="quaternion";
                        var property=rotation?"localRotation":track.attr=="position"?"localPosition":"localScale";
                        int dimension=rotation?4:3;
                        for(int axis=0;axis<dimension;axis++){
                            float sign=(rotation&&axis<2||!rotation&&track.attr=="position"&&axis==2)?-1:1;
                            var keys=track.times.Select((time,k)=>new Keyframe(time,sign*track.values[k*dimension+axis])).ToArray();
                            var curve=new AnimationCurve(keys);
                            for(int i=0;i<curve.length;i++){
                                AnimationUtility.SetKeyLeftTangentMode(curve,i,AnimationUtility.TangentMode.Linear);
                                AnimationUtility.SetKeyRightTangentMode(curve,i,AnimationUtility.TangentMode.Linear);
                            }
                            clip.SetCurve(path,typeof(Transform),property+"."+"xyzw"[axis],curve);
                        }
                    }
                    clip.EnsureQuaternionContinuity();
                    ctx.AddObjectToAsset("clip-"+a.name,clip);
                    player.AddClip(clip,clip.name);
                }
            }
            ctx.AddObjectToAsset("root",root);
            ctx.SetMainObject(root);
        }
    }

    public sealed class AtlasSettings : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if(!assetPath.StartsWith("Assets/Windrest/Resources/Port/"))return;
            var texture=(TextureImporter)assetImporter;
            bool land=assetPath.EndsWith("/Meadow.png");
            // Avoid dirtying existing import settings when rebuilding Library in a new workspace.
            int size=land?4096:1024, aniso=land?8:1;
            var compression=land?TextureImporterCompression.CompressedHQ:TextureImporterCompression.Uncompressed;
            if(!texture.sRGBTexture)texture.sRGBTexture=true;
            if(texture.mipmapEnabled!=land)texture.mipmapEnabled=land;
            if(texture.maxTextureSize!=size)texture.maxTextureSize=size;
            if(texture.npotScale!=TextureImporterNPOTScale.None)texture.npotScale=TextureImporterNPOTScale.None;
            if(texture.wrapModeU!=TextureWrapMode.Clamp||texture.wrapModeV!=TextureWrapMode.Clamp||texture.wrapModeW!=TextureWrapMode.Clamp)
                texture.wrapMode=TextureWrapMode.Clamp;
            if(texture.anisoLevel!=aniso)texture.anisoLevel=aniso;
            if(texture.textureCompression!=compression)texture.textureCompression=compression;
        }
    }
}
