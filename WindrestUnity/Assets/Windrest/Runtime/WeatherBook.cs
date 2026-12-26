using System;
using System.Collections.Generic;
using UnityEngine;

namespace Windrest
{
    public class Weather
    {
        public string name,hint;
        public float cloud,rain,wind,mist,storm;
        public void Mix(Weather a,Weather b,float t){
            cloud=Mathf.Lerp(a.cloud,b.cloud,t);rain=Mathf.Lerp(a.rain,b.rain,t);
            wind=Mathf.Lerp(a.wind,b.wind,t);mist=Mathf.Lerp(a.mist,b.mist,t);
            storm=Mathf.Lerp(a.storm,b.storm,t);
        }
    }
    public class WeatherBook
    {
        public double dayLengthMinutes,transitionMinutes,rainGrowthRate,morningFogChance;
        public string[] opening;
        public string[][] fronts;
        public Dictionary<string,Weather> conditions;
        public static string Clock(double minute){
            int t=(int)minute%1440;
            return (t/60).ToString("00")+":"+(t%60).ToString("00");
        }
        // Match Three.js Math.imul and unsigned >>> 0 exactly.
        public string At(double minute,int seed){
            int k=Math.Max(0,(int)(minute/120));
            if(k<12)return opening[k];
            uint state=unchecked((uint)seed^(uint)(k/4)*0x7feb352dU);
            double Next(){state=unchecked(state*1664525U+1013904223U);return state/4294967296.0;}
            double fog=Next();
            int front=k%12<4&&fog<morningFogChance?3:(int)(Next()*fronts.Length);
            return fronts[front][k%4];
        }
        public double BerryReady(double time,double duration,int seed){
            while(duration>0){
                double end=(Math.Floor(time/120)+1)*120;
                double rate=conditions[At(time,seed)].rain>0?rainGrowthRate:1;
                if(duration<=(end-time)*rate)return time+duration/rate;
                duration-=(end-time)*rate;time=end;
            }
            return time;
        }
        public static float Smooth(float x,float a,float b){
            float f=Mathf.Clamp01((x-a)/(b-a));
            return f*f*(3-2*f);
        }
        public string Sample(double minute,int seed,Weather air,out float dusk,out float night){
            float m=(float)(minute%1440);
            dusk=Mathf.Max(1-Smooth(m,325,480),Smooth(m,990,1180));
            night=Mathf.Max(1-Smooth(m,285,390),Smooth(m,1140,1230));
            string key=At(minute,seed),before=At(minute-120,seed);
            float mix=transitionMinutes<=0?1:Smooth(m%120,0,(float)transitionMinutes);
            air.Mix(conditions[before],conditions[key],mix);
            return key;
        }
        public string Label(double minute,int seed){
            var now=At(minute,seed);var prev=At(minute-120,seed);
            if(now==prev||minute%120>=transitionMinutes)return conditions[now].name;
            if(conditions[prev].rain>0&&conditions[now].rain==0&&minute%120<15)return "雨渐停";
            return now switch {"clear"=>"转晴中","cloudy"=>"转多云","rain"=>"转阵雨","fog"=>"起雾中",_=>"转雷雨"};
        }
        public static Vector3 Sun(double minute){
            double m=minute%1440;
            double a=m>=360&&m<1170?(m-360)/810*Math.PI:((m+270)%1440)/630*Math.PI;
            return IslandData.Point((float)Math.Cos(a),.028f+(float)Math.Sin(a),-.53f+.38f*(float)Math.Sin(a)).normalized;
        }
    }
}
