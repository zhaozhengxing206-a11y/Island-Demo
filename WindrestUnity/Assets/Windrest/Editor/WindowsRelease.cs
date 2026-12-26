using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Windrest.Editor
{
    public static class WindowsRelease
    {
        public const string Title="Windrest-Windows";
        public static string Project=>Path.GetFullPath(Path.Combine(Application.dataPath,".."));
        public static string Repo=>Directory.GetParent(Project).FullName;
        public static string Output=>Path.Combine(Repo,"releases");
        public static string Scratch=>Path.Combine(Repo,".aitest","delivery");
        public static string Exe=>Path.Combine(Output,Title,"Windrest.exe");
        public static string Zip=>Path.Combine(Output,Title+".zip");
        static string Sum(string file){
            using var stream=File.OpenRead(file);
            using var hash=SHA256.Create();
            return BitConverter.ToString(hash.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
        }
        static bool Shipping(string path)=>!path.Contains("DoNotShip")&&!path.Contains("DontShipItWithYourGame")
            &&!path.EndsWith(".pdb",StringComparison.OrdinalIgnoreCase);
        static void Archive(string player,string output){
            using(var zip=ZipFile.Open(output,ZipArchiveMode.Create)){
                foreach(var path in Directory.GetFiles(player,"*",SearchOption.AllDirectories).OrderBy(s=>s)){
                    string rel=path.Substring(player.Length+1).Replace('\\','/');
                    if(Shipping(rel))zip.CreateEntryFromFile(path,Title+"/"+rel,System.IO.Compression.CompressionLevel.Optimal);
                }
            }
            using var check=ZipFile.OpenRead(output);
            foreach(string name in new[]{"Windrest.exe","UnityPlayer.dll","Windrest_Data/boot.config","OFL.txt","Readme.txt",
                "Windrest_Data/Managed/Windrest.Runtime.dll","Windrest_Data/Managed/Newtonsoft.Json.dll",
                "Windrest_Data/Managed/Unity.InputSystem.dll","MonoBleedingEdge/EmbedRuntime/mono-2.0-bdwgc.dll"}){
                var entry=check.GetEntry(Title+"/"+name);
                if(entry==null||entry.Length==0)throw new InvalidDataException("Missing "+name);
            }
            // LZ4 packs globalgamemanagers, level0 and resources into UnityFS.
            var data=check.GetEntry(Title+"/Windrest_Data/data.unity3d");
            if(data==null||data.Length<128)throw new InvalidDataException("Missing compressed game data");
            using var header=new BinaryReader(data.Open());
            if(System.Text.Encoding.ASCII.GetString(header.ReadBytes(7))!="UnityFS")
                throw new InvalidDataException("Invalid UnityFS header");
        }
        // Some Windows file systems reject directory renames while indexing
        // child assets. Move the previous files individually. Publish the exe
        // last and roll back the journal in reverse order on any failure.
        static void Publish(string stage,string zip,string hash){
            string live=Path.Combine(Output,Title);
            string backup=Path.Combine(Scratch,"previous-"+DateTime.UtcNow.Ticks);
            Directory.CreateDirectory(Output);
            if(Directory.Exists(live)&&!File.Exists(Exe)&&Directory.EnumerateFiles(live,"*",SearchOption.AllDirectories).Any())
                throw new IOException("Unrecognized output folder "+live);
            string checksum=Zip+".sha256";
            var added=new Stack<string>();
            var saved=new Stack<(string original,string old)>();
            var next=Directory.GetFiles(stage,"*",SearchOption.AllDirectories)
                .Select(f=>f.Substring(stage.Length+1)).Where(Shipping).ToArray();
            var owned=new HashSet<string>(next,StringComparer.OrdinalIgnoreCase);
            if(File.Exists(Zip)){
                using var archive=ZipFile.OpenRead(Zip);
                foreach(var entry in archive.Entries){
                    if(!entry.FullName.StartsWith(Title+"/",StringComparison.Ordinal)||entry.Name.Length==0)continue;
                    var rel=entry.FullName.Substring(Title.Length+1).Replace('/',Path.DirectorySeparatorChar);
                    if(Shipping(rel)&&rel.Split(Path.DirectorySeparatorChar).All(k=>k!=""&&k!="."&&k!=".."&&!k.Contains(':')))
                        owned.Add(rel);
                }
            }
            void Backup(string file,string rel){
                if(!File.Exists(file))return;
                string old=Path.Combine(backup,rel);
                Directory.CreateDirectory(Path.GetDirectoryName(old));
                File.Move(file,old);saved.Push((file,old));
            }
            void Install(string file,string destination){
                Directory.CreateDirectory(Path.GetDirectoryName(destination));
                using var src=File.OpenRead(file);
                using var dst=new FileStream(destination,FileMode.CreateNew,FileAccess.Write,FileShare.None);
                added.Push(destination);src.CopyTo(dst);
            }
            try{
                Backup(Exe,Path.Combine(Title,"Windrest.exe"));
                foreach(var rel in owned)Backup(Path.Combine(live,rel),Path.Combine(Title,rel));
                Backup(Zip,"player.zip");Backup(checksum,"checksum");
                foreach(var rel in next)if(rel!="Windrest.exe")Install(Path.Combine(stage,rel),Path.Combine(live,rel));
                Install(zip,Zip);Install(hash,checksum);
                if(Sum(Zip)!=File.ReadAllText(hash).Split(' ')[0])throw new IOException("Copied ZIP checksum mismatch");
                Install(Path.Combine(stage,"Windrest.exe"),Exe);
            }catch{
                while(added.Count>0)File.Delete(added.Pop());
                while(saved.Count>0){var f=saved.Pop();File.Move(f.old,f.original);}
                throw;
            }
            // The preceding release remains available for rollback until the next one.
            foreach(string path in Directory.GetDirectories(Scratch,"previous-*")){
                if(path==backup||!File.Exists(Path.Combine(path,"checksum")))continue;
                if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)continue;
                CleanGenerated(path);
            }
        }
        static void CleanGenerated(string path){
            var parent=Path.GetFullPath(Path.GetDirectoryName(path));
            if(parent!=Path.GetFullPath(Scratch)||!Directory.Exists(path))return;
            if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)return;
            try{Directory.Delete(path,true);}
            catch(IOException){}
            catch(UnauthorizedAccessException){}
        }
        public static string Build(){
            if(EditorUserBuildSettings.activeBuildTarget!=BuildTarget.StandaloneWindows64)
                throw new BuildFailedException("Open the Windows x64 build profile first.");
            if(EditorUtility.scriptCompilationFailed)throw new BuildFailedException("C# compilation failed.");
            if(!File.Exists(IslandFoundation.ScenePath))throw new BuildFailedException("Island scene missing.");
            string work=Path.Combine(Scratch,"build-"+DateTime.UtcNow.Ticks);
            var player=Path.Combine(work,Title);
            Directory.CreateDirectory(player);
            var options=new BuildPlayerOptions{
                target=BuildTarget.StandaloneWindows64,
                targetGroup=BuildTargetGroup.Standalone,
                scenes=new[]{IslandFoundation.ScenePath},
                locationPathName=Path.Combine(player,"Windrest.exe"),
                options=BuildOptions.CompressWithLz4|BuildOptions.StrictMode
            };
            var report=BuildPipeline.BuildPlayer(options);
            if(report==null||report.summary.result!=BuildResult.Succeeded)
                throw new BuildFailedException("Windows player failed. Review the build log.");
            File.Copy(IslandFoundation.Root+"Fonts/OFL.txt",Path.Combine(player,"OFL.txt"));
            var info=Path.Combine(Repo,"docs","WINDOWS.txt");
            File.Copy(info,Path.Combine(player,"Readme.txt"));
            var zip=Path.Combine(work,"player.zip");
            var hash=zip+".sha256";
            Archive(player,zip);
            string digest=Sum(zip);
            File.WriteAllText(hash,digest+"  "+Title+".zip\n");
            Publish(player,zip,hash);
            CleanGenerated(work);
            var result=$"{Exe} | {new FileInfo(Zip).Length} bytes | sha256 {digest}";
            Debug.Log("Windrest Windows · "+result);
            return result;
        }
        // CLI entry point used by npm run update when no Editor owns the project.
        public static void Batch(){
            try{
                var inputs=Delivery.Inputs();
                Build();Delivery.RecordSuccess(inputs);
            }catch(Exception e){Debug.LogException(e);EditorApplication.Exit(1);}
        }
    }
}
