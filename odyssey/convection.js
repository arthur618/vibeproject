// Thermal emission in display colours. Field scales and streamlines are
// illustrative, not a reconstruction of an observed planetary interior.
export const convection = `
  uniform vec4 nucleus;

  vec3 currentsAt(vec3 rd){
    float mantle=smoothstep(.49,.60,depth);
    float hot=smoothstep(.71,.96,depth);
    vec3 eye=origin-nucleus.xyz;
    float range=length(eye);
    float focus=smoothstep(.54,.88,depth)*(1.-smoothstep(320.,780.,range));
    float toward=max(0.,-dot(rd,eye)/max(1.,range));
    vec3 shadow, body, fire, pearl;
    // Vertical compression, rotation and buoyancy vary independently.
    vec3 flow;
    if(planet==0.){
      shadow=vec3(.036,.052,.105);
      body=mix(vec3(.73,.12,.041),vec3(.18,.45,.74),mantle);
      fire=vec3(1.,.29,.044);
      pearl=vec3(1.,.8,.5);
      flow=vec3(.049,.014,5.);
    }else if(planet==1.){
      shadow=vec3(.082,.039,.097);
      body=mix(vec3(.88,.35,.07),vec3(.56,.33,.67),mantle);
      fire=vec3(1.,.58,.11);
      pearl=vec3(1.,.94,.69);
      flow=vec3(.08,.007,3.);
    }else if(planet==2.){
      shadow=vec3(.015,.079,.101);
      body=mix(vec3(.15,.55,.63),vec3(.086,.59,.45),mantle);
      fire=vec3(.22,1.,.93);
      pearl=vec3(.83,1.,.67);
      flow=vec3(.057,-.009,2.);
    }else{
      shadow=vec3(.048,.036,.136);
      body=mix(vec3(.11,.28,.86),vec3(.48,.16,.86),mantle);
      fire=vec3(.15,.51,1.);
      pearl=vec3(.64,.98,1.);
      flow=vec3(.045,.018,7.);
    }
    // Decorrelate depth samples per pixel without animating the dither.
    vec3 h=fract(gl_FragCoord.xyx*.1031);
    h+=dot(h,h.yzx+33.33);
    float jitter=fract((h.x+h.y)*h.z);
    vec3 light=vec3(0.);
    float throughput=1.;
    float clock=time*flow.z;
    for(int i=0;i<34;i++){
      float j=(float(i)+.56*(fract(jitter+.618*float(i))-.5))*stepScale;
      if(j>34.)break;
      float t=13.+j*(3.7+.157*j);
      float stride=(3.7+.314*j)*stepScale;
      vec3 p=eye+t*rd;
      float radius=length(p.xz);
      float angle=radius*inversesqrt(1.+radius*radius/100000.)*flow.y+.12*sin(p.y*.019)-.0034*clock;
      vec2 u=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
      vec3 q=vec3(u.x*.0028,(p.y-clock)*.002,u.y*.0028)+planet*.317;
      vec4 roll=noise3(q);
      vec4 wave=noise3(q*2.61+.36*roll.zwx+vec3(.003*clock,0.,0.));
      float phase=p.y*flow.x-.022*clock+u.x*.019;
      if(planet==2.)phase=.046*u.x+.025*p.y-.026*clock;
      float crest=phase+6.*(roll.z-.5)+2.9*(wave.r-.5);
      float convect=sin(crest);
      float cell=.45+.53*roll.z+1.04*(wave.x-.5);
      if(convect+cell<.03)continue;
      vec3 st=vec3(q.x,crest*.056,q.z);
      vec4 ripple=noise3(st*4.4+wave.abr*.29);
      float height=convect+cell+.75*(ripple.x-.5);
      float density=smoothstep(.42,1.4,height)*smoothstep(18.,65.,t);
      if(density<.001)continue;
      float alpha=1.-exp(-.03*density*stride);
      float edge=.5+.5*cos(crest+2.6*(ripple.r-.5));
      float lightness=.52*wave.g+.35*ripple.g+.13*roll.g;
      float glint=smoothstep(.55,.87,lightness);
      float stripe=crest*6.+ripple.z*2.3+wave.w*3.8;
      float filaments=.5+.5*sin(stripe);
      float plume=smoothstep(.1,1.,cell)*(.3+.7*ripple.z);
      float burn=plume*edge*edge*(.27+.69*filaments);
      vec3 rgb=shadow+body*(.025+.87*glint+lightness*.11)*(1.-edge*.7);
      rgb+=fire*(burn*1.79+.19*plume*hot);
      rgb+=pearl*(burn*burn*1.8+.71*glint*glint);
      light+=throughput*alpha*rgb;
      throughput*=1.-alpha;
      if(throughput<.025)break;
    }
    light+=throughput*(shadow+body*.15);
    // Fine streamlines on the far side, beyond the volume samples.
    // A slower parallax keeps distant motion separate from the foreground.
    vec3 local=eye*.28+rd*111.;
    float radius=length(local.xz);
    float angle=radius*inversesqrt(1.+radius*radius/92000.)*flow.y-.0041*clock;
    vec2 u=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*local.xz;
    vec3 q=vec3(u.x*.003,(local.y-clock*.42)*.003,u.y*.003)+planet*.317;
    vec4 a=noise3(q);
    vec4 b=noise3(q*2.8+.48*a.zwx+vec3(.002*clock,0.,0.));
    vec4 c=noise3(q*6.4+b.wzx*.37);
    vec4 d=noise3(q*15.+c.zwx*.23+vec3(-.017*clock,0.,.006*clock));
    float phase=local.y*flow.x+u.x*.018;
    if(planet==2.)phase=.046*u.x+.025*local.y;
    phase+=7.4*a.z+2.3*b.x-4.6+.52*c.x+.22*d.r-.013*clock;
    float vein=pow(max(0.,cos(phase*2.)),10.);
    float shell=pow(max(0.,cos(phase*2.+1.1)),4.);
    float sheen=pow(max(0.,sin(phase*21.+b.w*3.)),6.);
    vec4 lens=noise3(vec3(q.x*12.,phase*2.8,q.z*10.)+d.zwx*.19+vec3(.025*clock,0.,.015*clock));
    vec3 ore=mix(pearl,fire,b.z);
    light*=.85+.35*sin(phase*4.+c.y*2.);
    light+=ore*(1.5*vein+.55*sheen)*smoothstep(.35,.68,b.z)*(.13+1.15*lens.z);
    light+=body*shell*(.32+1.2*sheen)*a.w*(.23+.78*c.z);
    light+=pearl*smoothstep(.37,.67,lens.g)*smoothstep(.46,.69,d.r)*(.13+.64*sheen);
    float cone=clamp(nucleus.w/max(1.,range),.2,.9);
    light*=1.-focus*(.21+.57*pow(toward,1.15/cone));
    return light+.04;
  }
`
