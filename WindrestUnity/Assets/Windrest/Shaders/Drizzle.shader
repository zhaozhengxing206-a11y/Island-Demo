Shader "Windrest/Drizzle"
{
    Properties { _Spray("Drops on the ground",Float)=0 }
    SubShader
    {
        Tags {"RenderPipeline"="UniversalPipeline" "Queue"="Transparent+50" "RenderType"="Transparent"}
        Cull Off ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
        Pass
        {
            HLSLPROGRAM
            #pragma vertex VS
            #pragma fragment PS
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            float4 _WRTime,_WRWeather;
            float _Spray;
            struct Drop{float3 shape:POSITION;float4 seed:TEXCOORD0;};
            struct Streak{float4 position:SV_POSITION;float2 uv:TEXCOORD0;float2 fade:TEXCOORD1;};
            Streak VS(Drop i){
                Streak o;
                float t=_WRTime.x,wind=_WRWeather.x,rain=_WRWeather.y,travel=_WRTime.w;
                float3 axis=i.seed.xyz;
                float r=i.seed.w;
                float2 uv=i.shape.xy;
                if(_Spray<.5){
                    float3 box=float3(33,23,33);
                    float3 drift=float3(5.6*travel,-t*(12+r*5),2.9*travel);
                    float3 p=(frac(axis+(drift-_WorldSpaceCameraPos)/box+.5)-.5)*box;
                    float d=length(p);
                    float3 trace=float3(-.38*wind,1,-.196*wind)*(.17+.28*r)*(.78+rain*.4);
                    float3 up=mul((float3x3)UNITY_MATRIX_V,trace);
                    float3 eye=mul((float3x3)UNITY_MATRIX_V,p);
                    eye+=up*uv.y*.5;
                    eye.xy+=float2(up.y,-up.x)/max(length(up.xy),.001)*(.005+.00084*d)*uv.x;
                    o.position=mul(UNITY_MATRIX_P,float4(eye,1));
                    o.fade=float2(smoothstep(1.8,4,d)*(1-smoothstep(10,16,d))*(.2+.34*r)*sqrt(rain),0);
                }else{
                    float k=frac(t*(1.65+r*.76)+r*92);
                    float3 w=axis+float3(uv.x,.04,uv.y)*(.028+.18*k);
                    w.y+=.054;
                    o.position=TransformWorldToHClip(w);
                    o.fade=float2(.71*(1-k)*(1-smoothstep(9,20,distance(w,_WorldSpaceCameraPos)))*rain,k);
                }
                o.uv=uv;
                return o;
            }
            half4 PS(Streak i):SV_Target{
                float f=_Spray>.5?1-smoothstep(.058,.23,abs(length(i.uv)-.77)):(1-abs(i.uv.x)*.84)*(.61-.38*i.uv.y);
                return half4(lerp(half3(.78,.92,1),half3(.39,.66,1),_WRTime.z),i.fade.x*f);
            }
            ENDHLSL
        }
    }
}
