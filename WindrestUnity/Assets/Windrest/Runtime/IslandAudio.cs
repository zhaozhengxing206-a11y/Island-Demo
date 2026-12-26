using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Windrest
{
    // Pre-render short effects and filtered surf once. Room boundaries and
    // weather only modulate levels at runtime, including while moving indoors.
    public sealed class IslandAudio : MonoBehaviour
    {
        const int Rate=24000;
        readonly Dictionary<string,AudioClip> clips=new Dictionary<string,AudioClip>();
        readonly System.Random random=new System.Random(31871);
        AudioSource surf,foam,wind,rain,fx;
        public bool Enabled{get;private set;}
        float roll,call;
        float Noise()=>(float)random.NextDouble()*2-1;
        AudioClip Render(string key,float duration,System.Func<float,float> f){
            int n=CeilToInt(duration*Rate);
            var data=new float[n];
            for(int i=0;i<n;i++)data[i]=Clamp(f(i/(float)Rate),-1,1)*Clamp01(Min(i,n-i)*.016f);
            var clip=AudioClip.Create(key,n,1,Rate,false);clip.SetData(data,0);clips[key]=clip;return clip;
        }
        AudioSource Track(){
            var source=gameObject.AddComponent<AudioSource>();
            source.playOnAwake=false;source.spatialBlend=0;return source;
        }
        AudioSource Loop(string key,float cutoff,float period){
            float a=0,k=1-Exp(-2*PI*cutoff/Rate),rattle=0;
            var source=Track();
            source.loop=true;source.volume=0;
            source.clip=Render(key,period,t=>{
                a+=k*(Noise()-a);
                if(key=="Rain"&&random.NextDouble()<.003)rattle=(float)random.NextDouble()*.59f;
                rattle*=.987f;
                return (.59f+.36f*Sin(2*PI*t/period)+rattle)*a;
            });
            source.Play();return source;
        }
        void Impact(string key,float freq,float amount,float duration,float tone=0){
            float low=0;
            Render(key,duration,t=>{
                low+=amount*(Noise()-low);
                float body=Sin(t*2*PI*freq*(1-.18f*t/duration));
                return (low*.81f+tone*body)*Exp(-t*5/duration);
            });
        }
        public void Init(){
            fx=Track();
            surf=Loop("Surf",430,8.2f);foam=Loop("Foam",1750,5.6f);
            wind=Loop("Wind",235,7.8f);rain=Loop("Rain",3650,11);
            Impact("wood",145,.23f,.23f,.35f);Impact("stone",970,.86f,.27f,.23f);
            Impact("plant",510,.51f,.32f);Impact("build",83,.25f,.43f,.46f);
            Impact("food",130,.57f,.21f);Impact("step",84,.13f,.13f,.064f);
            Impact("land",78,.22f,.24f,.12f);Impact("jump",285,.16f,.18f,.046f);
            Impact("click",775,.25f,.066f,.2f);
            Render("star",.71f,t=>Exp(-6*t)*(.16f*Sin(2*PI*1310*t)+.12f*Sin(2*PI*2043*t)));
            Render("gull",.79f,t=>.11f*Sin(PI*t/.79f)*Sin(2*PI*t*(1390-429*t)+3*Sin(37*t)));
            float low=0;
            Render("thunder",4,t=>{low+=.024f*(Noise()-low);return low*3*Min(1,t*6)*Exp(-t*.8f)*(1+.35f*Sin(19*t));});
            Enabled=PlayerPrefs.GetInt("WindrestSound",1)==1;
            call=11;
        }
        public void Toggle(){
            Enabled=!Enabled;PlayerPrefs.SetInt("WindrestSound",Enabled?1:0);PlayerPrefs.Save();
            if(!Enabled)fx.Stop();else Play("click");
        }
        public void Play(string key){
            if(!Enabled||!clips.TryGetValue(key,out var clip))return;
            fx.pitch=1+.05f*Noise();
            fx.PlayOneShot(clip,key=="step"?.36f:key=="gull"?.24f:.61f);
        }
        public void Ambience(bool paused,string room,Weather air,float dt){
            float bleed=room==null?1:room=="wreck"?.7f:room=="mill"?.23f:.04f;
            float mix=!Enabled||!Application.isFocused?0:(paused?.28f:1)*bleed;
            void Ramp(AudioSource src,float target)=>src.volume=Lerp(src.volume,mix*target,1-Exp(-dt*(Enabled?5:29)));
            Ramp(surf,.159f);Ramp(foam,.049f);Ramp(wind,air.wind*.31f);Ramp(rain,air.rain*.103f);
            if(mix<.45f)return;
            if(air.storm>.36f&&(roll-=dt)<=0){Play("thunder");roll=9+Noise()*4;}
            if(air.rain<.12f&&(call-=dt)<=0){Play("gull");call=17+Noise()*7;}
        }
        void OnDestroy(){foreach(var clip in clips.Values)if(clip)Destroy(clip);}
    }
}
