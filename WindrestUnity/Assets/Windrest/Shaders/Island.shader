Shader "Windrest/Island"
{
    Properties
    {
        _Map("Atlas",2D)="white" {}
        _Tint("Linear paint",Vector)=(1,1,1,1)
        _Emission("Glow",Vector)=(0,0,0,0)
        _Breeze("Grass",Float)=0
        _Flame("Fire",Float)=0
        _Flat("Unlit",Float)=0
        _Cloud("Clouds",Float)=0
        _Soil("Ground",Float)=0
        _Cutaway("Camera cutaway",Float)=0
        _Flash("Hit",Float)=0
        _Ghost("Blueprint",Vector)=(0,0,0,0)
        _Alpha("Opacity",Float)=1
        [HideInInspector] _Cull("Cull",Float)=2
        [HideInInspector] _Depth("Write depth",Float)=1
        [HideInInspector] _Src("Src",Float)=1
        [HideInInspector] _Dst("Dst",Float)=0
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
        Cull [_Cull]
        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
        #include "Packages/com.unity.render-pipelines.core/ShaderLibrary/Color.hlsl"
        CBUFFER_START(UnityPerMaterial)
            half4 _Tint, _Emission, _Ghost;
            half _Breeze, _Flame, _Flat, _Cloud, _Soil, _Alpha, _Cutaway, _Flash;
        CBUFFER_END
        TEXTURE2D(_Map);
        SAMPLER(sampler_Map);
        float4 _WRFocus, _WRWeather, _WRTime, _WRHaze, _WRSky, _WRGround;
        float4 _WRLights[12],_WRLightTint[12];
        int _WRLightCount;
        struct Attributes
        {
            float4 vertex:POSITION;
            half3 normal:NORMAL;
            half4 color:COLOR;
            float2 uv:TEXCOORD0;
        };
        struct Pixel
        {
            float4 clip:SV_POSITION;
            float3 position:TEXCOORD0;
            half3 normal:TEXCOORD1;
            half3 paint:COLOR;
            float2 uv:TEXCOORD2;
        };
        Pixel VS(Attributes input)
        {
            Pixel o;
            float3 p=input.vertex.xyz;
            float t=_WRTime.x;
            p.x+=_Breeze*(.035+.13*_WRWeather.x)*sin(t*2.6-p.z*.82+p.x*1.5)*smoothstep(.55,.87,input.color.g);
            p.x+=_Flame*.042*sin(t*9.7+p.z*5.2)*saturate(p.y);
            p.y+=_Flame*.087*sin(t*13+p.x*9+p.z*6)*p.y;
            o.position=TransformObjectToWorld(p);
            o.clip=TransformWorldToHClip(o.position);
            o.normal=TransformObjectToWorldNormal(input.normal);
            o.paint=SRGBToLinear(input.color.rgb);
            o.uv=input.uv;
            return o;
        }
        ENDHLSL
        Pass
        {
            Name "Paint"
            Tags { "LightMode"="UniversalForwardOnly" }
            Blend [_Src] [_Dst]
            ZWrite [_Depth]
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex VS
            #pragma fragment PS
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            half4 PS(Pixel i):SV_Target
            {
                float3 view=i.position-_WorldSpaceCameraPos;
                if(_Cutaway>.5 && _WRFocus.w>.5 && _Ghost.a<.01){
                    float3 gaze=_WRFocus.xyz-_WorldSpaceCameraPos;
                    float k=dot(view,gaze)/max(.001,dot(gaze,gaze));
                    if(k<.975){
                        float r=lerp(2.12,.65,smoothstep(.12,1,k));
                        float d=smoothstep(.79*r,1.18*r,length(view-gaze*k));
                        clip(d-frac(52.982*frac(dot(i.clip.xy,float2(.06711,.00584)))));
                    }
                }
                half3 paint=i.paint*_Tint.rgb*SAMPLE_TEXTURE2D(_Map,sampler_Map,i.uv).rgb;
                paint*=lerp(half3(1,1,1),half3(.38,.50,.55),_Soil*_WRWeather.y*.62);
                half3 n=SafeNormalize(i.normal);
                Light sun=GetMainLight(TransformWorldToShadowCoord(i.position,false),true,false);
                half lambert=saturate(dot(n,sun.direction)*.92+.08);
                half3 ambient=lerp(_WRGround.rgb,_WRSky.rgb,n.y*.5+.5);
                ambient=lerp(half3(.57,.57,.62),ambient,_WRSky.a);
                half3 lum=ambient+sun.color*(.78*lambert*lerp(.18,1,sun.shadowAttenuation));
                [loop] for(int j=0;j<_WRLightCount;j++){
                    float3 ray=_WRLights[j].xyz-i.position;
                    float d2=dot(ray,ray);
                    float reach=saturate(1-d2*_WRLights[j].w);
                    lum+=_WRLightTint[j].rgb*(saturate(dot(n,ray*rsqrt(max(.01,d2))))+.19)*reach*reach/(.7+d2);
                }
                half3 color=paint*lerp(lum,half3(1,1,1),_Flat)+_Emission.rgb+half3(.64,.29,.085)*_Flash;
                color+=paint*_Flame*.65;
                if(_Cloud>.5)color=lerp(paint*.89+float3(.19,.22,.25),half3(.028,.052,.13),_WRTime.z)*max(.15,1-_WRWeather.z*.68);
                color=lerp(color,_Ghost.rgb*(.46+paint*.59)+_Ghost.rgb*.36,_Ghost.a);
                float d=length(view)*_WRHaze.a;
                float fog=1-exp(-d*d);
                color=lerp(color,_WRHaze.rgb,fog*(1-.84*_Cloud));
                return half4(color,_Alpha);
            }
            ENDHLSL
        }
        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode"="ShadowCaster" }
            ZWrite On
            ZTest LEqual
            ColorMask 0
            HLSLPROGRAM
            #pragma vertex Shadow
            #pragma fragment Silhouette
            float3 _LightDirection;
            float4 Shadow(Attributes input):SV_POSITION
            {
                float3 p=TransformObjectToWorld(input.vertex.xyz);
                float3 n=TransformObjectToWorldNormal(input.normal);
                float4 clip=TransformWorldToHClip(ApplyShadowBias(p,n,_LightDirection));
                #if UNITY_REVERSED_Z
                clip.z=min(clip.z,UNITY_NEAR_CLIP_VALUE*clip.w);
                #else
                clip.z=max(clip.z,UNITY_NEAR_CLIP_VALUE*clip.w);
                #endif
                return clip;
            }
            half4 Silhouette():SV_Target {return 0;}
            ENDHLSL
        }
        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode"="DepthOnly" }
            ZWrite On
            ColorMask R
            HLSLPROGRAM
            #pragma vertex VS
            #pragma fragment Depth
            half4 Depth(Pixel p):SV_TARGET
            {
                if(_Cutaway>.5 && _WRFocus.w>.5 && _Ghost.a<.01){
                    float3 v=p.position-_WorldSpaceCameraPos, g=_WRFocus.xyz-_WorldSpaceCameraPos;
                    float k=dot(v,g)/max(.001,dot(g,g));
                    float r=lerp(2.12,.65,smoothstep(.12,1,k));
                    if(k<.975)clip(smoothstep(.79*r,1.18*r,length(v-g*k))-frac(52.982*frac(dot(p.clip.xy,float2(.06711,.00584)))));
                }
                return p.clip.z;
            }
            ENDHLSL
        }
    }
}
