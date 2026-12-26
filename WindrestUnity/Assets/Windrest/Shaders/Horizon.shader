Shader "Windrest/Horizon"
{
    Properties
    {
        shoreline("Coast",2D)="white"{}
        _Sky("Dome",Float)=0
        [HideInInspector] _Depth("Depth",Float)=1
    }
    SubShader
    {
        Tags {"RenderPipeline"="UniversalPipeline" "Queue"="Geometry+20" "RenderType"="Opaque" "PreviewType"="Skybox"}
        Cull Off ZWrite [_Depth]
        Pass
        {
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex VS
            #pragma fragment PS
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.core/ShaderLibrary/Color.hlsl"
            sampler2D shoreline;
            float _Sky;
            float4 _WRTime,_WRWeather,_WRDirection,_WRHaze;
            #define time _WRTime.x
            #define dusk _WRTime.y
            #define night _WRTime.z
            #define travel _WRTime.w
            #define wind _WRWeather.x
            #define rain _WRWeather.y
            #define cloud _WRWeather.z
            #define mist _WRWeather.w
            #define lightDir _WRDirection.xyz
            #define thunder _WRDirection.w
            #define haze LinearToSRGB(_WRHaze.rgb)
            #define wrEye float3(_WorldSpaceCameraPos.xy,-_WorldSpaceCameraPos.z)
            #include "SkyWater.hlsl"
            struct Raster {float4 position:SV_POSITION;float3 world:TEXCOORD0;};
            Raster VS(float4 p:POSITION)
            {
                Raster o;
                float3 w=TransformObjectToWorld(p.xyz);
                if(_Sky>.5){
                    o.world=wrEye+float3(p.xy,-p.z);
                }else{
                    float roll=sin(dot(w.xz,float2(.33,.68))+time*1.7+travel*.4)+.55*sin(dot(w.xz,float2(-.71,-.25))+time*2);
                    w.y+=roll*(.014+wind*.115)*(1-smoothstep(83,129,length(w.xz)));
                    o.world=float3(w.xy,-w.z);
                }
                o.position=TransformWorldToHClip(w);
                if(_Sky>.5)o.position.z=UNITY_RAW_FAR_CLIP_VALUE*o.position.w;
                return o;
            }
            half4 PS(Raster i):SV_Target
            {
                if(_Sky>.5)return wrSky(i.world);
                return wrSea(i.world);
            }
            ENDHLSL
        }
    }
}
