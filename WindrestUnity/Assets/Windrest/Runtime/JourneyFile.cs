using UnityEngine;
using System;
using System.IO;
using System.Text;
using System.Linq;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

namespace Windrest
{
    public sealed class JourneyFile
    {
        readonly string folder;
        readonly string file;
        readonly IslandData world;
        public bool Writable { get; private set; }=true;
        public string Warning {get;private set;}
        public string Exchange=>Path.Combine(folder,"Exchange");
        public JourneyFile(IslandData data){
            world=data;
            folder=Application.persistentDataPath;
#if UNITY_EDITOR
            folder=Path.GetFullPath(Path.Combine(Application.dataPath,"../../.aitest/editor-save"));
#endif
            file=Path.Combine(folder,"windrest.survival.v1.json");
        }
        static string Encode(Journey save)=>JsonConvert.SerializeObject(save,new JsonSerializerSettings{
            NullValueHandling=NullValueHandling.Ignore,TypeNameHandling=TypeNameHandling.None});
        Journey Decode(string source){
            if(new FileInfo(source).Length>4*1024*1024)throw new InvalidDataException();
            var json=JObject.Parse(File.ReadAllText(source));
            foreach(string k in new[]{"bag","x","z","yaw","hp","food","energy","tool","minute","stars","camp","built","quest","upgraded","depleted","damage"})
                if(json[k]==null||json[k].Type==JTokenType.Null)throw new InvalidDataException();
            if((int?)json["version"]!=1)throw new InvalidDataException();
            if(json["inside"]?.Type==JTokenType.Null)json.Remove("inside");
            var save=json.ToObject<Journey>(JsonSerializer.Create(new JsonSerializerSettings{
                TypeNameHandling=TypeNameHandling.None,MetadataPropertyHandling=MetadataPropertyHandling.Ignore,
                ObjectCreationHandling=ObjectCreationHandling.Replace,MaxDepth=32}));
            if(save==null||!save.Valid(world))throw new InvalidDataException();
            return save;
        }
        public Journey Load(){
            if(File.Exists(file)){
                try{return Decode(file);}
                catch(Exception){
                    Writable=false;Warning="存档无法读取，已暂停写入 · 手册可导入备份";
                }
            }
            return Journey.New(world);
        }
        public bool Save(Journey data,bool replace=false){
            if(!Writable&&!replace)return false;
            try{
                if(!data.Valid(world))throw new InvalidDataException();
                Directory.CreateDirectory(folder);
                var tmp=file+".new";
                File.WriteAllText(tmp,Encode(data),new UTF8Encoding(false));
                if(File.Exists(file)){
                    string backup=replace?file+"."+DateTime.UtcNow.Ticks+".bak":file+".bak";
                    File.Replace(tmp,file,backup);
                }else File.Move(tmp,file);
                Writable=true;Warning=null;return true;
            }catch(Exception){
                Writable=false;Warning="无法保存，已保留原进度 · 请检查磁盘空间";return false;
            }
        }
        public void Reveal(){
            Directory.CreateDirectory(Exchange);
            Application.OpenURL(new Uri(Exchange+Path.DirectorySeparatorChar).AbsoluteUri);
        }
        public string Export(Journey data){
            try{
                Directory.CreateDirectory(Exchange);
                string name="Windrest-"+DateTime.Now.ToString("yyyyMMdd-HHmmssfff")+".json";
                File.WriteAllText(Path.Combine(Exchange,name),Encode(data),new UTF8Encoding(false));
                Reveal();return "已导出 "+name;
            }catch(Exception){return "无法写入交换目录";}
        }
        public Journey Pending(){
            try{return Decode(Path.Combine(Exchange,"Windrest.json"));}
            catch(Exception){return null;}
        }
    }
}
