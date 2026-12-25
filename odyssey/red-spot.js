// Artist's reconstruction in the same local frame as stormPosition().
// All banks, including those overhead, are sampled along the camera ray.
// The raised, hollow centre exaggerates the relief for flight and navigation.
export const redSpot = `
  mat2 turnSpot(float a){
    vec2 d=vec2(cos(a),sin(a));
    return mat2(d.x,d.y,-d.y,d.x);
  }

  vec3 greatRedSpot(vec3 rd,vec3 bg,float glare){
    vec3 eye=origin-center;
    float t=2.;
    if(eye.y>68.){
      if(rd.y>=0.) return bg;
      t=max(t,(68.-eye.y)/rd.y);
    }
    vec3 strike=bolt-center;
    // Decorrelate sample positions across rays and across depth. A shared
    // phase along every ray causes comb-like edges at grazing angles.
    float jitter=hash(gl_FragCoord.xy);
    float phase=hash(gl_FragCoord.yx+vec2(51.7,17.6));
    t+=(phase-.5)*1.5;
    // Suppress the nearest veil of mist while actually inside the wall,
    // retaining parallax from the far bank on the way through.
    float radius=length(eye.xz/radii);
    float crossing=smoothstep(.31,.62,radius)*(1.-smoothstep(.87,1.25,radius));
    float trans=1.;
    vec3 rgb=vec3(0.);
    // The inner towers advect more rapidly than the outlying zonal jets.
    float spin=-time*.155;
    float spin2=-time*.214;
    for(int i=0;i<42;i++){
      float stepLen=(1.91+.024*t+.014*max(0.,t-140.))*stepScale;
      jitter=fract(jitter+.618034);
      float d=t+stepLen*(.06+.88*jitter);
      vec3 p=eye+d*rd;
      t+=stepLen;
      if(p.y>69.||p.y< -132.||d>680.) break;
      vec2 a=p.xz/radii;
      float r=length(a);
      float local=1.-smoothstep(1.,1.75,r);
      float shoulder=1.-smoothstep(.53,1.28,r);
      // Broad, slow tumbling towers against a faster spiral of streamers.
      // Radial shear stays bounded even when the pilot hovers indefinitely.
      vec2 roll=turnSpot(spin-1.34*r+.009*p.y)*a;
      vec3 zonal=vec3(.0015*p.x+.56*sin(time*.029),.009*p.y,.007*p.z);
      vec3 coarse=mix(zonal,vec3(.64*roll.x,.007*p.y,.64*roll.y),local);
      vec4 n=noise3(coarse);
      float tower=smoothstep(.25,.76,n.b);
      float crest=-22.+shoulder*(39.+31.*tower)+15.*(n.r-.46);
      float shaft=(.395-r)*109.+p.y*mix(.205,.425,smoothstep(-38.,3.,p.y));
      float approx=min(max(p.y-crest,shaft),p.y+83.);
      // Skip empty space above the deck and down the open shaft.
      if(approx>21.){
        t+=(approx-21.)*.52;
        continue;
      }
      vec2 u=turnSpot(spin2-4.1*r+.018*p.y+.56*(n.a-.5))*a;
      float curl=2.*u.x*u.y/max(.055,dot(u,u));
      float beltWave=sin(.072*p.z+3.*n.b+.17*time);
      float arm=mix(beltWave,curl,local);
      vec3 q=mix(zonal*3.3,vec3(u.x*.95,p.y*.027,u.y*.95),local);
      vec4 silk=noise3(q+.16*n.bra);
      float fold=sin(.24*p.y+5.*n.b+2.7*silk.b+4.*roll.y);
      float lift=arm*8.5+20.*(silk.r-.5)+9.*(n.a-.5);
      float rim=shaft-5.*fold-10.*(n.a-.5)-lift*.48;
      float gap=min(max(p.y-crest-lift,rim),p.y+83.-lift);
      if(gap>12.) continue;
      // Break up the shear with round billows. Fine detail fades before its
      // spatial frequency exceeds the sampling rate on the distant banks.
      vec3 b=vec3(roll.x*2.4,p.y*.023,roll.y*2.4)+silk.bra*.16;
      vec4 puff=noise3(mix(zonal*6.,b,local));
      float nearView=1.-smoothstep(60.,187.,d);
      if(nearView>0.){
        vec4 fleck=noise3(4.2*b+.19*puff.bra);
        puff+=.69*nearView*(fleck-.5);
      }
      gap-=22.*(puff.r-.5);
      float width=7.7-2.6*nearView;
      float density=smoothstep(-width,width,-gap)*(1.-smoothstep(54.,68.,p.y));
      if(density<.003) continue;
      float veil=smoothstep(5.,20.+31.*crossing,d);
      float alpha=1.-exp(-density*stepLen*(.15+.033*nearView-.093*crossing)*veil);
      // Light falls off into deep, purple-red folds below the sunlit anvils.
      float strand=sin(47.*r+.26*p.y+4.*silk.b+1.8*puff.a+5.*u.x);
      float cream=smoothstep(.26,.87,.37*arm+.3*fold+.21*strand+silk.a-.23);
      vec3 ruby=mix(vec3(.57,.064,.055),vec3(1.07,.36,.13),.5+.37*arm+.17*strand);
      vec3 paint=mix(ruby,cloud,cream);
      vec3 zone=mix(belt,cloud,.57+.28*beltWave+.18*strand);
      paint=mix(paint,zone,smoothstep(.87,1.19,r));
      float high=smoothstep(-65.,40.,p.y);
      float inner=1.-smoothstep(.43,.75,r);
      float sunny=dot(a,vec2(.41,.91))/max(.17,r);
      float shadeTop=smoothstep(-16.,17.,p.y-crest);
      float sun=clamp(n.g*.34+silk.g*.34+puff.g*.71+.21*fold+.12*strand+
                      .27*shadeTop+.13*inner*sunny+.1*high+.015*gap-.38,0.,1.);
      float bounce=.32+.31*high+.22*shadeTop;
      vec3 shadow=mix(vec3(.055,.039,.105),vec3(.39,.092,.13),high);
      vec3 c=mix(shadow,paint,bounce*(.32+.92*sun));
      float scallop=smoothstep(-.8,1.,fold+.54*strand+.83*(puff.a-.5));
      float scatter=smoothstep(.3,.91,sun+.29*scallop);
      vec3 amber=mix(vec3(.42,.41,.62),vec3(1.,.69,.43),high);
      c+=amber*scatter*scatter*(.18+.26*cream+.23*scallop);
      c+=vec3(1.,.65,.37)*glare*(.32+.69*high);
      if(flash>0.){
        vec3 delta=p-strike;
        delta.y*=.53;
        float lit=flash*256./(dot(delta,delta)+210.);
        c+=vec3(.44,.67,1.17)*lit*(.46+.64*puff.g+.28*silk.g);
      }
      // Roll off glare and preserve the cool halo around a discharge.
      vec3 peaks=max(c-.68,vec3(0.));
      c=min(c,vec3(.68))+peaks/(1.+2.55*peaks);
      c=mix(c,bg,smoothstep(150.,640.,d)*.91);
      rgb+=c*trans*alpha;
      trans*=1.-alpha;
      if(trans<.017) break;
    }
    return rgb+trans*bg;
  }
`
