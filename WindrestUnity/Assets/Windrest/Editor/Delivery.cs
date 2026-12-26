using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using UnityEditor;
using UnityEngine;
using UnityEngine.SceneManagement;
using static Windrest.Editor.WindowsRelease;
using Process=System.Diagnostics.Process;
using ProcessStartInfo=System.Diagnostics.ProcessStartInfo;

namespace Windrest.Editor
{
    // Local, per-workspace setting. No login, background service or upload.
    // The first build opts this checkout in. Cloning the project alone never
    // executes Blender or Node. Entering Play Mode always takes priority.
    [InitializeOnLoad]
    [Unity.Scripting.LifecycleManagement.NoAutoStaticsCleanup] // Session state spans play mode transitions.
    public static class Delivery
    {
        const string Switch="Windrest/Build Windows on saved changes";
        const string Last="Windrest.LastInputs",Due="Windrest.Due",Failed="Windrest.Failed";
        const string Pending="Windrest.Pending",Forced="Windrest.Forced",Refreshed="Windrest.Refreshed";
        static string Pref=>"Windrest.Build."+Project;
        static string Receipt=>Path.Combine(Scratch,"complete.txt");
        static string Request=>Path.Combine(Scratch,"request.txt");
        static string Signal=>Path.Combine(Scratch,"response.txt");
        static bool Enabled=>EditorPrefs.GetBool(Pref,false);
        static double nextScan;
        static bool busy;
        static Delivery(){
            if(!Application.isBatchMode)EditorApplication.update+=Check;
        }
        [MenuItem(Switch)]
        static void Toggle()=>Enable(!Enabled);
        [MenuItem(Switch,true)]
        static bool State(){Menu.SetChecked(Switch,Enabled);return true;}
        public static string Enable(bool value){
            EditorPrefs.SetBool(Pref,value);
            if(!Application.isBatchMode)Menu.SetChecked(Switch,value);
            SessionState.EraseString(Failed);SessionState.EraseString(Last);
            SessionState.EraseString(Refreshed);
            return value?"Windrest automatic Windows builds enabled":"Windrest automatic Windows builds disabled";
        }
        [MenuItem("Windrest/Build Windows now")]
        public static void Now(){
            SessionState.SetBool(Forced,true);SessionState.EraseString(Failed);
            SessionState.EraseString(Last);nextScan=0;
        }
        static bool Clean(){
            for(int i=0;i<SceneManager.sceneCount;i++)if(SceneManager.GetSceneAt(i).isDirty)return false;
            return true;
        }
        static string Fingerprint(string root,params string[] names){
            var list=new List<string>();
            foreach(string name in names){
                string path=Path.Combine(root,name);
                IEnumerable<string> files=Directory.Exists(path)?Directory.EnumerateFiles(path,"*",SearchOption.AllDirectories):new[]{path};
                foreach(var item in files){
                    var info=new FileInfo(item);
                    if(!info.Exists||info.Name.EndsWith("~")||info.Name.StartsWith(".")||info.Name.EndsWith(".md")||info.Name.EndsWith(".policy")||
                       info.Name.EndsWith(".blend1")||info.Name.EndsWith(".tmp")||info.Name.EndsWith(".log"))continue;
                    list.Add(item.Substring(root.Length)+":"+info.Length+":"+info.LastWriteTimeUtc.Ticks);
                }
            }
            list.Sort(StringComparer.Ordinal);
            using var hash=SHA256.Create();
            return Convert.ToBase64String(hash.ComputeHash(Encoding.UTF8.GetBytes(string.Join("\n",list))));
        }
        static string Native()=>Fingerprint(Project,"Assets","ProjectSettings","Packages/manifest.json","Packages/packages-lock.json","../docs/WINDOWS.txt");
        static string Shared()=>Fingerprint(Repo,"config","src","public","scripts","index.html","package.json","package-lock.json","tsconfig.json");
        static string Models()=>Fingerprint(Repo,"art/Workshop.blend","art/Grove.blend");
        internal static string Inputs()=>Native()+"\n"+Shared()+"\n"+Models();
        static string Read(string path)=>File.Exists(path)?File.ReadAllText(path).Trim():"";
        public static void RecordSuccess(string built){
            Directory.CreateDirectory(Scratch);
            // A save that arrived mid-build belongs to the next player.
            File.WriteAllText(Receipt,built);
            Enable(!EditorPrefs.HasKey(Pref)||Enabled);
            SessionState.EraseString(Pending);SessionState.SetBool(Forced,false);
        }
        static void Reply(string value,string ticket){
            if(string.IsNullOrEmpty(ticket))return;
            File.WriteAllText(Signal,ticket+"\n"+value);
            if(Read(Request)==ticket)File.Delete(Request);
        }
        static void Sync(bool models){
            var runner=new ProcessStartInfo{
                FileName=Environment.GetEnvironmentVariable("WINDREST_NODE")??"node.exe",
                Arguments="scripts/update.mjs --shared"+(models?" --art":""),
                WorkingDirectory=Repo,UseShellExecute=false,CreateNoWindow=true
            };
            Directory.CreateDirectory(Scratch);
            using var job=Process.Start(runner);
            job.WaitForExit();
            if(job.ExitCode!=0)throw new InvalidOperationException("Shared export failed. See .aitest/delivery/shared.log");
        }
        static void Check(){
            if(busy||EditorApplication.timeSinceStartup<nextScan)return;
            nextScan=EditorApplication.timeSinceStartup+2;
            if(EditorApplication.isPlayingOrWillChangePlaymode||EditorApplication.isCompiling||EditorApplication.isUpdating||
               BuildPipeline.isBuildingPlayer||AssetDatabase.IsAssetImportWorkerProcess())return;
            bool forced=SessionState.GetBool(Forced,false);
            string ticket=Read(Request);
            if(ticket==""&&File.Exists(Path.Combine(Scratch,"syncing")))return;
            if(!forced&&!Enabled&&ticket=="")return;
            if(!File.Exists(IslandFoundation.ScenePath)||!Clean())return;
            string inputs="";
            try{
                busy=true;
                inputs=Inputs();
                string prev=Read(Receipt);
                if(!forced&&ticket==""&&inputs==prev&&File.Exists(Exe)&&File.Exists(Zip)&&File.Exists(Zip+".sha256"))return;
                if(!forced&&ticket==""&&inputs==SessionState.GetString(Failed,""))return;
                if(SessionState.GetString(Last,"")!=inputs){
                    SessionState.SetString(Last,inputs);
                    SessionState.SetFloat(Due,(float)EditorApplication.timeSinceStartup+(forced||ticket!=""?1f:7f));
                    return;
                }
                if(EditorApplication.timeSinceStartup<SessionState.GetFloat(Due,0))return;
                var previous=prev.Split('\n');var now=inputs.Split('\n');
                var pending=SessionState.GetString(Pending,"");
                // The npm CLI prepares shared content before requesting a build.
                if(ticket==""&&previous.Length==3&&(previous[1]!=now[1]||previous[2]!=now[2])&&pending!=now[1]+now[2]&&
                   File.Exists(Path.Combine(Repo,"scripts","update.mjs"))){
                    Sync(previous[2]!=now[2]);
                    // Do not absorb a second Blender save made during export.
                    SessionState.SetString(Pending,Shared()+now[2]);
                    SessionState.EraseString(Last);AssetDatabase.Refresh();return;
                }
                // An outside editor can save a script while Unity has no focus.
                // Persist this barrier across the ensuing C# domain reload.
                if(SessionState.GetString(Refreshed,"")!=ticket+now[0]){
                    SessionState.SetString(Refreshed,ticket+now[0]);
                    AssetDatabase.Refresh();return;
                }
                SessionState.SetBool(Forced,false);
                if(EditorUtility.scriptCompilationFailed){
                    SessionState.SetString(Failed,inputs);
                    Reply("error: C# compilation failed",ticket);return;
                }
                Build();
                RecordSuccess(inputs);
                Reply("ok",ticket);
            }catch(Exception ex){
                SessionState.SetBool(Forced,false);
                SessionState.SetString(Failed,inputs);
                Debug.LogException(ex);Reply("error: "+ex.Message,ticket);
            }finally{busy=false;}
        }
    }
}
