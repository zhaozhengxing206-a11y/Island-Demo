using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;
using UnityEngine.UIElements;
using static Windrest.Editor.IslandFoundation;
using static Windrest.IslandData;

namespace Windrest.Editor
{
    public static class IslandScene
    {
        public const string Port="Resources/Port/";
        [MenuItem("Windrest/Open island scene")]
        static void OpenIsland(){
            if(EditorApplication.isPlayingOrWillChangePlaymode||SceneManager.GetActiveScene().path==ScenePath)return;
            if(EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())EditorSceneManager.OpenScene(ScenePath);
        }
        static GameObject Model(string key,Transform parent){
            var prefab=Required<GameObject>(Port+key+".isle");
            var go=(GameObject)PrefabUtility.InstantiatePrefab(prefab,parent);
            go.name=key;
            return go;
        }
        static Material Paint(string name,bool sky){
            var path=Settings+name+".mat";
            var mat=AssetDatabase.LoadAssetAtPath<Material>(path);
            if(!mat){
                mat=new Material(Required<Shader>("Shaders/Horizon.shader")){name=name};
                mat.SetFloat("_Sky",sky?1:0);
                mat.SetFloat("_Depth",sky?0:1);
                Asset(mat,path);
            }
            return mat;
        }
        static void Water(IslandGame game,IslandData world){
            game.skyMaterial=Paint("Atmosphere",true);
            game.seaMaterial=Paint("Surf",false);
            RenderSettings.skybox=game.skyMaterial;
            var shore=AssetDatabase.LoadAssetAtPath<Texture2D>(Settings+"Shoreline.asset");
            if(!shore){shore=IslandGame.Coast(world.radii);Asset(shore,Settings+"Shoreline.asset");}
            game.seaMaterial.SetTexture("shoreline",shore);
            EditorUtility.SetDirty(game.seaMaterial);
            var grid=AssetDatabase.LoadAssetAtPath<Mesh>(Settings+"Swell.asset");
            if(!grid){grid=IslandGame.WaterGrid();Asset(grid,Settings+"Swell.asset");}
            var sea=new GameObject("Sea");sea.transform.SetParent(game.outdoors.transform,false);
            sea.AddComponent<MeshFilter>().sharedMesh=grid;
            var water=sea.AddComponent<MeshRenderer>();
            water.sharedMaterial=game.seaMaterial;
            water.shadowCastingMode=ShadowCastingMode.Off;
            water.receiveShadows=false;water.lightProbeUsage=LightProbeUsage.Off;
        }
        static void Interface(IslandGame game){
            var document=Required<VisualTreeAsset>("UI/Windrest.uxml");
            var panel=AssetDatabase.LoadAssetAtPath<PanelSettings>(Settings+"Island Panel.asset");
            if(!panel){
                panel=ScriptableObject.CreateInstance<PanelSettings>();
                panel.themeStyleSheet=Required<ThemeStyleSheet>("UI/Island.tss");
                panel.scaleMode=PanelScaleMode.ScaleWithScreenSize;
                panel.referenceResolution=new Vector2Int(1280,720);
                panel.screenMatchMode=PanelScreenMatchMode.Expand;
                Asset(panel,Settings+"Island Panel.asset");
            }
            var screen=new GameObject("Windrest HUD");
            var renderer=screen.AddComponent<PanelRenderer>();
            renderer.panelSettings=panel;
            renderer.visualTreeAsset=document;
            var so=new SerializedObject(renderer);
            var settings=so.FindProperty("m_PanelSettings");if(settings!=null)settings.objectReferenceValue=panel;
            var source=so.FindProperty("sourceAsset");if(source!=null)source.objectReferenceValue=document;
            so.ApplyModifiedPropertiesWithoutUndo();
            game.ui=screen.AddComponent<IslandUI>();
            EditorUtility.SetDirty(renderer);
            var mark=Required<Texture2D>(Port+"Icons/mark.png");
            var sizes=PlayerSettings.GetIconSizes(NamedBuildTarget.Unknown,IconKind.Application);
            if(sizes.Length>0)PlayerSettings.SetIcons(NamedBuildTarget.Unknown,sizes.Select(_=>mark).ToArray(),IconKind.Application);
        }
        static Transform Layout(Transform parent,IslandData data){
            var layout=new GameObject("Harvest Sites").transform;
            layout.SetParent(parent,false);
            foreach(var site in data.sites){
                var patch=new GameObject(site.key).transform;
                patch.SetParent(layout,false);
                patch.localPosition=Point(site.x,site.y-.028f,site.z);
                patch.localScale=Vector3.one*site.s;
                var model=Model(site.art,patch);
                if(site.tree!=null)model.transform.localRotation=Face(site.spin);
            }
            return layout;
        }
        [MenuItem("Windrest/Update map preview from the shared tables")]
        static void Preview(){
            var game=UnityEngine.Object.FindAnyObjectByType<IslandGame>();
            if(!game||Application.isPlaying||SceneManager.GetActiveScene().path!=ScenePath)return;
            var data=IslandData.Read();
            var layout=Layout(game.outdoors.transform,data);
            Undo.RegisterCreatedObjectUndo(layout.gameObject,"Update island sites");
            Undo.RecordObject(game,"Update island sites");
            if(game.layout)Undo.DestroyObjectImmediate(game.layout.gameObject);
            game.layout=layout;
            Undo.RecordObject(game.beacon,"Update island beacon");
            game.beacon.position=Point(data.tower);
            EditorSceneManager.MarkSceneDirty(SceneManager.GetActiveScene());
        }
        // Only run on a new foundation. Future exports update the existing prefab
        // instances through the importer instead of recreating the user's scene.
        public static string Populate(){
            if(SceneManager.GetActiveScene().path!=ScenePath)throw new InvalidOperationException("Open "+ScenePath);
            if(UnityEngine.Object.FindAnyObjectByType<IslandGame>())return Verify();
            var parent=new GameObject("Windrest · Session");
            var game=parent.AddComponent<IslandGame>();
            game.sound=parent.AddComponent<IslandAudio>();
            game.view=Camera.main;game.sun=RenderSettings.sun;
            game.drizzleShader=Required<Shader>("Shaders/Drizzle.shader");
            game.accentShader=Required<Shader>("Shaders/Accent.shader");
            game.paintShader=Required<Shader>("Shaders/Island.shader");
            game.outdoors=new GameObject("Windrest · Outdoors");
            var land=game.outdoors.transform;
            var data=IslandData.Read();
            var island=Model("Island",land);
            game.meadow=island.GetComponentInChildren<MeshCollider>();
            game.meadow.gameObject.layer=8;
            game.rotor=island.GetComponentsInChildren<Transform>().Single(p=>p.name=="Rotor");
            game.beacon=Model("beacon",land).transform;game.beacon.position=Point(data.tower);
            game.horizon=Model("Horizon",land).transform;
            game.layout=Layout(land,data);
            Water(game,data);
            Interface(game);
            EditorUtility.SetDirty(game);
            AssetDatabase.SaveAssets();
            EditorSceneManager.MarkSceneDirty(SceneManager.GetActiveScene());
            if(!EditorSceneManager.SaveScene(SceneManager.GetActiveScene(),ScenePath))
                throw new InvalidOperationException("Cannot save "+ScenePath);
            return Verify();
        }
        public static string Verify(){
            string pipeline=Inspect();
            var game=UnityEngine.Object.FindAnyObjectByType<IslandGame>();
            if(!game||!game.view||!game.sun||!game.rotor||!game.ui||!game.meadow||!game.sound||!game.horizon||
               !game.beacon||game.meadow.gameObject.layer!=8)throw new InvalidOperationException("Missing Island scene reference");
            var panel=game.ui.GetComponent<PanelRenderer>();
            if(!panel||!panel.panelSettings||!panel.visualTreeAsset||!panel.panelSettings.themeStyleSheet)
                throw new InvalidOperationException("Panel settings, theme or document missing");
            string text=File.ReadAllText(ScenePath);
            foreach(var obj in new UnityEngine.Object[]{panel.visualTreeAsset,panel.panelSettings}){
                var guid=AssetDatabase.AssetPathToGUID(AssetDatabase.GetAssetPath(obj));
                if(!text.Contains(guid))throw new InvalidOperationException("HUD is not serialized "+obj.name);
            }
            foreach(var shader in new[]{game.paintShader,game.seaMaterial.shader,game.drizzleShader,game.accentShader})
                if(!shader||ShaderUtil.ShaderHasError(shader))throw new InvalidOperationException("Shader failed "+shader);
            var data=IslandData.Read();
            var species=data.sites.Where(s=>s.tree!=null).Select(s=>s.tree).Distinct().ToList();
            foreach(string id in species)Required<GameObject>(Port+id+".isle");
            if(species.Count<10)throw new InvalidDataException("Tropical species incomplete");
            var actor=Required<GameObject>(Port+"traveler.isle").GetComponent<Animation>();
            foreach(string clip in new[]{"Run","Chop","Swim"})
                if(!actor.GetClip(clip)||actor.GetClip(clip).length<=.1f)throw new InvalidOperationException("Missing "+clip);
            foreach(string room in data.rooms.Keys)Required<GameObject>(Port+"Room-"+room+".isle");
            return pipeline+" | "+data.sites.Length+" sites | "+species.Count+" tropical trees | 3 clips | "+data.rooms.Count+" rooms | Panel saved";
        }
    }
}
