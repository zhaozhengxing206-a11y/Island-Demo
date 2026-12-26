// Generated from src/visuals/ocean.ts by npm run sync:unity




  float wrHash(float2 p) {
    float3 q=frac(float3(p.xyx)*float3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return frac((q.x+q.y)*q.z);
  }
  float wrNoise(float2 p){
    float2 i=floor(p),f=frac(p);
    f=f*f*(3.-2.*f);
    return lerp(lerp(wrHash(i),wrHash(i+float2(1,0)),f.x),
               lerp(wrHash(i+float2(0,1)),wrHash(i+1.),f.x),f.y);
  }

  float4 wrSea(float3 world){
    float2 p=world.xz;
    float2 q=p-float2(5.,0.);
    float2 coast=tex2D(shoreline,float2(atan2(q.y,q.x+.00001)/6.2831853,.5)).rg;
    float beach=(length(q)-dot(coast,float2(255.,1.)))/18.;
    float dist=length(world-wrEye);
    float f=wrNoise(p*.35+float2(-.16*travel,.18*time));
    float surf=beach+f*.055+(.016+.019*wind)*sin(p.x+2.*time);
    float t=time*.4+travel*.53;
    float chop=wrNoise(p*float2(.28,1.85)+float2(t,t*.48)+f);
    float wave=wrNoise(p*float2(.83,4.9)+float2(t,-t*.6));
    float shallows=1.-smoothstep(.06,1.3,surf+chop*.1);
    float3 c=lerp(float3(.035,.52,.79),float3(.07,.825,.84),shallows);
    c=lerp(c,float3(.32,.95,.852),1.-smoothstep(.12,.47,surf));
    c+=.09*chop+.04*f+.07*smoothstep(.73,.76,chop);
    c=lerp(c,c*float3(.85,.55,.84)+float3(.18,.09,.13),dusk);
    float3 ray=normalize(world-wrEye);
    float2 glitter=float2(chop-.5,wave-.5)*(.23+.18*wind);
    float3 reflected=reflect(ray,normalize(float3(glitter.x,1.,glitter.y)));
    float reflection=max(dot(reflected,lightDir),0.);
    float strength=(1.-cloud*.63)*(1.-rain*.92)*smoothstep(.024,.145,lightDir.y);
    float glint=(pow(reflection,20.)*.48+pow(reflection,134.)*.96)*strength;
    c+=float3(1.,.69,.36)*glint*(.62+.48*dusk);
    float foam=smoothstep(.79-.12*wind,.83-.1*wind,wave)*smoothstep(.42,.7,chop)
      *(1.-smoothstep(54.,123.,dist));
    // The southern beach slopes under the sea before the modelled cliff rim.
    // Break the surf into short crests and leave the swimming area readable.
    float inlet=smoothstep(36.,43.,p.y)*smoothstep(1.,8.,p.x)*(1.-smoothstep(32.,39.,p.x));
    float swash=surf+inlet*.053+.014*wave;
    float lace=wave*.55+chop*.45;
    foam+=(1.-smoothstep(.026,.079,swash))*(.19+.64*smoothstep(.24,.71,lace));
    foam+=(1.-smoothstep(.004,.016,abs(swash-.077)))*(.26+.61*chop);
    foam+=(1.-smoothstep(.003,.013,abs(swash-.22)))*smoothstep(.22,.61,lace);
    c=lerp(c,float3(1.,.995,.94),min(foam,1.));
    c=lerp(c,lerp(float3(.56,.84,.97),float3(.91,.59,.55),dusk),smoothstep(46.,176.,dist));
    float3 midnight=float3(.023,.137,.266)+float3(.01,.18,.18)*shallows+.043*chop;
    midnight+=float3(.36,.57,.66)*glint+.42*min(1.,foam);
    c=lerp(c,lerp(midnight,float3(.19,.33,.48),smoothstep(49.,167.,dist)),night);
    c=lerp(c,c*float3(.45,.58,.67)+float3(.077,.072,.084),cloud*.42+rain*.51);
    c+=float3(.045,.065,.098)*thunder;
    c=lerp(c,haze,max(mist*smoothstep(6.,68.,dist),smoothstep(164.,394.,dist)));
    return float4(SRGBToLinear(max(c,0)),1);
  }
  float4 wrSky(float3 world){
    float3 v=normalize(world-wrEye);
    float h=max(0.,v.y);
    float3 horizon=lerp(float3(.84,.966,1.),float3(1.,.67,.45),dusk);
    float3 high=lerp(float3(.095,.55,.93),float3(.19,.19,.53),dusk);
    float3 mid=lerp(float3(.28,.777,1.),float3(.93,.51,.59),dusk);
    float3 c=lerp(horizon,mid,smoothstep(-.03,.25,h));
    c=lerp(c,high,pow(smoothstep(.09,.76,h),.66));
    float gap=length(v-lightDir);
    float visible=smoothstep(.024,.145,lightDir.y);
    c+=float3(.52,.34,.13)*exp(-gap*5.)*visible;
    c=lerp(c,float3(1.,1.,.85),(1.-smoothstep(.048,.053,gap))*visible);
    float3 evening=lerp(float3(.25,.39,.55),float3(.043,.079,.236),smoothstep(-.07,.42,h));
    if(night>.001){
      float2 grid=v.xz/(1.+h)*95.;
      float seed=wrHash(floor(grid));
      evening+=step(.925,seed)*(1.-smoothstep(.016,.09,length(frac(grid)-.5)))*
        smoothstep(.02,.23,h)*(.58+.26*sin(time*2.+seed*227.));
    }
    evening+=float3(.31,.46,.54)*exp(-gap*14.)*visible;
    evening=lerp(evening,float3(.97,1.,.89),(1.-smoothstep(.041,.044,gap))*visible);
    c=lerp(c,evening,night);
    if(cloud>.001||rain>.001){
      // Planar high clouds and a faster, darker layer below the cumulus.
      float2 p=v.xz/(.21+h)*2.56-float2(.035,-.017)*travel;
      float a=wrNoise(p)*.59+wrNoise(p*2.19+7.)*.28+wrNoise(p*5.48)*.13;
      float cover=max(cloud,rain);
      float veil=smoothstep(.72-.56*cover,.89-.54*cover,a)*smoothstep(0.,.22,cover);
      float silver=smoothstep(.17,.52,a)*exp(-gap*3.5);
      float3 grey=lerp(float3(.71,.825,.91),float3(.17,.23,.36),night);
      float3 billow=grey*(1.35-.41*a-.31*rain)+silver*.20;
      c=lerp(c,billow,min(1.,veil+.32*rain));
      c=lerp(c,grey*.68,(.18+.21*wrNoise(p*3.1-.068*travel))*rain);
    }
    c=lerp(c,haze,mist*(1.-smoothstep(.02,.56,h))*.91);
    c+=float3(.12,.145,.18)*thunder*(.26+.74*max(0.,dot(v,normalize(float3(.66,.18,-1.)))));
    return float4(SRGBToLinear(max(c,0)),1);
  }
