Shader "Windrest/Accent"
{
    Properties
    {
        _Mode("Contact, glow or wake",Float)=0
        _Tint("Paint",Color)=(1,1,1,1)
        [HideInInspector] _Dst("Blend",Float)=10
    }
    SubShader
    {
        Tags {"RenderPipeline"="UniversalPipeline" "Queue"="Transparent+10" "RenderType"="Transparent"}
        Cull Off ZWrite Off Blend SrcAlpha [_Dst]
        Pass
        {
            HLSLPROGRAM
            #pragma vertex VS
            #pragma fragment PS
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            float4 _WRTime,_WRWeather;
            float _Mode;
            half4 _Tint;
            struct Varying {float4 position:SV_POSITION;float2 uv:TEXCOORD0;};
            Varying VS(float3 v:POSITION){
                Varying o;
                o.uv=v.xy*2;
                float3 p=TransformObjectToWorld(v);
                if(_Mode>1.5){
                    float t=_WRTime.x;
                    float roll=sin(dot(p.xz,float2(.33,.68))+t*1.7+_WRTime.w*.4)+.55*sin(dot(p.xz,float2(-.71,-.25))+t*2);
                    p.y+=roll*(.014+_WRWeather.x*.115);
                }
                o.position=TransformWorldToHClip(p);
                return o;
            }
            half4 PS(Varying i):SV_Target{
                float d=length(i.uv);
                float f=pow(saturate(1-d),2.3);
                if(_Mode>1.5){
                    float phase=frac(_WRTime.x);
                    float inner=1-smoothstep(.012,.058,abs(d-(.34+.54*phase)));
                    float second=frac(_WRTime.x+.5);
                    float outer=1-smoothstep(.01,.037,abs(d-(.34+.54*second)));
                    f=inner*(1-phase)+outer*(1-second)*.83;
                }
                return half4(_Tint.rgb,_Tint.a*f);
            }
            ENDHLSL
        }
    }
}
