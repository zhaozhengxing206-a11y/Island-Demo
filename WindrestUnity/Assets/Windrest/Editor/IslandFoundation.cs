using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEditor.Build;
using UnityEngine.SceneManagement;

namespace Windrest.Editor
{
    /// <summary>Creates the single playable scene and validates its URP camera and lighting.</summary>
    public static class IslandFoundation
    {
        public const string Root="Assets/Windrest/";
        public const string ScenePath=Root+"Scenes/Island.unity";
        public const string Settings=Root+"Settings/";
        public static T Required<T>(string path) where T:UnityEngine.Object{
            var item=AssetDatabase.LoadAssetAtPath<T>(Root+path);
            if(!item)throw new FileNotFoundException("Missing "+Root+path);
            return item;
        }
        public static void DirectoryAt(string path){
            string folder=path.TrimEnd('/');
            if(AssetDatabase.IsValidFolder(folder))return;
            string parent=folder.Substring(0,folder.LastIndexOf('/'));
            DirectoryAt(parent);AssetDatabase.CreateFolder(parent,Path.GetFileName(folder));
        }
        public static void Asset(UnityEngine.Object value,string path){
            if(AssetDatabase.LoadMainAssetAtPath(path))throw new IOException("Asset already exists "+path);
            AssetDatabase.CreateAsset(value,path);
        }
        static void Quality(){
            var tiers=QualitySettings.names;
            QualitySettings.SetQualityLevel(tiers.Length-1,true);
            if(!(GraphicsSettings.currentRenderPipeline is UniversalRenderPipelineAsset urp))
                throw new InvalidOperationException("Island requires the Universal Render Pipeline");
            urp.supportsHDR=true;urp.shadowDistance=79;urp.msaaSampleCount=4;
            EditorUtility.SetDirty(urp);
            QualitySettings.vSyncCount=1;
            PlayerSettings.companyName="Windrest";
            PlayerSettings.productName="风栖岛";
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Standalone,"com.windrest.island");
            PlayerSettings.defaultScreenWidth=1440;
            PlayerSettings.defaultScreenHeight=810;
            PlayerSettings.fullScreenMode=FullScreenMode.Windowed;
            PlayerSettings.resizableWindow=true;
            PlayerSettings.runInBackground=false;
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Standalone,ScriptingImplementation.Mono2x);
            PlayerSettings.colorSpace=ColorSpace.Linear;
        }
        static void CameraRig(){
            var eye=new GameObject("Island Camera"){tag="MainCamera"};
            var camera=eye.AddComponent<Camera>();
            eye.AddComponent<AudioListener>();
            camera.fieldOfView=55;camera.nearClipPlane=.045f;camera.farClipPlane=490;
            camera.allowHDR=true;camera.allowMSAA=true;camera.clearFlags=CameraClearFlags.Skybox;
            eye.transform.SetPositionAndRotation(new Vector3(0,6.53f,-22.2f),Quaternion.Euler(7.73f,0,0));
            var data=camera.GetUniversalAdditionalCameraData();
            data.renderPostProcessing=true;data.volumeLayerMask=1;data.volumeTrigger=eye.transform;
            data.renderShadows=true;
        }
        static void LightAndColor(){
            var sun=new GameObject("Island Sun").AddComponent<Light>();
            sun.type=LightType.Directional;sun.color=new Color(1,.944f,.80f);
            sun.intensity=.96f;sun.shadows=LightShadows.Soft;sun.shadowStrength=.86f;
            sun.shadowBias=.047f;sun.shadowNormalBias=.24f;
            sun.transform.rotation=Quaternion.Euler(41,-117,0);
            RenderSettings.sun=sun;
            RenderSettings.ambientMode=AmbientMode.Trilight;
            RenderSettings.ambientSkyColor=new Color(.78f,.90f,1);
            RenderSettings.ambientEquatorColor=new Color(.77f,.74f,.72f);
            RenderSettings.ambientGroundColor=new Color(.39f,.29f,.24f);
            var vol=new GameObject("Windrest Grade").AddComponent<Volume>();
            vol.isGlobal=true;vol.weight=1;vol.priority=8;
            var path=Settings+"Seabreeze.asset";
            var profile=AssetDatabase.LoadAssetAtPath<VolumeProfile>(path);
            if(!profile){
                profile=ScriptableObject.CreateInstance<VolumeProfile>();
                Asset(profile,path);
                var tone=profile.Add<Tonemapping>();
                tone.mode.Override(TonemappingMode.Neutral);
                var bloom=profile.Add<Bloom>();
                bloom.threshold.Override(1.12f);bloom.intensity.Override(.34f);bloom.scatter.Override(.58f);
                var lens=profile.Add<Vignette>();
                lens.intensity.Override(.17f);lens.smoothness.Override(.39f);
                var grade=profile.Add<ColorAdjustments>();
                grade.contrast.Override(5);grade.saturation.Override(8);
                foreach(var c in profile.components){
                    c.name=c.GetType().Name;
                    AssetDatabase.AddObjectToAsset(c,profile);
                }
                EditorUtility.SetDirty(profile);
            }
            vol.sharedProfile=profile;
        }
        public static string Create(){
            if(File.Exists(ScenePath))throw new InvalidOperationException("Scene exists. Open "+ScenePath);
            if(SceneManager.GetActiveScene().isDirty)throw new InvalidOperationException("Save current scene before preparing Windrest");
            DirectoryAt(Settings);DirectoryAt(Root+"Scenes");
            var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            Quality();CameraRig();LightAndColor();
            if(!EditorSceneManager.SaveScene(scene,ScenePath))throw new InvalidOperationException(ScenePath);
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
            AssetDatabase.SaveAssets();
            return Inspect();
        }
        public static string Inspect(){
            var camera=Camera.main;
            var data=camera.GetUniversalAdditionalCameraData();
            var volume=UnityEngine.Object.FindAnyObjectByType<Volume>();
            var urp=GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset;
            if(!data.renderPostProcessing||!camera.allowHDR||!urp||!urp.supportsHDR||!volume||
                (data.volumeLayerMask.value&(1<<volume.gameObject.layer))==0||volume.sharedProfile.components.Count<4||
                volume.sharedProfile.components.Any(c=>!c.active))throw new InvalidOperationException("Island lighting incomplete");
            return "Camera HDR + Post FX | "+string.Join(", ",volume.sharedProfile.components.Select(c=>c.name))+
                " | "+QualitySettings.names[QualitySettings.GetQualityLevel()]+" | "+urp.name+" | "+urp.shadowDistance+"m";
        }
    }
}
