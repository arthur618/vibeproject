// Local flight reconstruction. The two methane-ice banks form where the
// deflected flow rises. Their envelopes stay beside the oval while parcels
// pass through them. Vertical relief and wind speeds are exaggerated.
export const neptuneVortex = `
  vec3 neptuneSky(vec3 rd,float s){
    // Smaller apparent Sun and an extended ice-blue scattering aureole.
    vec3 bg=mix(vec3(.04,.06,.21),vec3(.39,.64,1.),exp(-max(0.,rd.y)*9.));
    if(rd.y>.035){
      vec3 upper=origin+rd*(175.-origin.y)/max(.032,rd.y);
      upper.x+=time*24.;
      vec3 uvw=upper*vec3(.00032,.00046,.0026);
      vec4 iceCloud=noise3(uvw);
      float cirrus=iceCloud.r+.43*(noise3(4.*uvw+.25*iceCloud.bra).r-.5);
      bg+=vec3(.53,.74,1.)*smoothstep(.51,.99,cirrus)*.47*smoothstep(.035,.16,rd.y);
    }
    bg+=vec3(.91,.94,1.)*(.0047/(s*s+.008)+.66*exp(-s*42.));
    bg+=1.-smoothstep(.006,.009,s);
    return bg;
  }

  mat2 whirl(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }

  vec3 cyclone(vec3 rd,vec3 bg,float glare){
    vec3 eye=origin-center;
    float t=2.;
    if(eye.y>68.){
      if(rd.y>=0.) return bg;
      t=max(t,(68.-eye.y)/rd.y);
    }
    // Within each 2x2 pixel block trace four evenly spaced phases with
    // one shared random offset. Subsequent samples cycle the phases.
    vec2 pixel=floor(gl_FragCoord.xy);
    vec2 parity=mod(pixel,2.);
    float jitter=fract(hash(floor(.5*pixel))+.5*parity.x+.75*parity.y);
    float crossing=smoothstep(.28,.64,length(eye.xz/radii));
    float trans=1.;
    vec3 rgb=vec3(0.);
    for(int i=0;i<43;i++){
      float stride=(1.73+.023*t+.012*max(0.,t-145.))*stepScale;
      jitter=fract(jitter+.618034);
      float d=t+stride*(.13+.74*jitter);
      t+=stride;
      vec3 p=eye+d*rd;
      if(p.y>69.||p.y< -130.||d>660.) break;
      vec2 a=p.xz/radii;
      float r=length(a);
      float local=1.-smoothstep(1.03,1.72,r);
      // The trailing bank curls around the upper right shoulder. A lower
      // broken ridge runs along the opposite streamline, nearer the pilot.
      vec2 east=vec2((a.x-.61)*1.64,(a.y+.55-.46*(a.x-.61)-.47*(a.x-.61)*(a.x-.61))*3.9);
      vec2 west=vec2((a.x+.65)*1.96,(a.y-.44-.62*(a.x+.65)+.45*(a.x+.65)*(a.x+.65))*4.5);
      float plume=1.-smoothstep(.09,1.2,min(dot(east,east),.25+dot(west,west)));
      float collar=smoothstep(.35,.83,r)*(1.-smoothstep(.87,1.32,r));
      float height=-14.+14.*local-11.*collar*a.y+plume*39.;
      float hollow=(.45-r)*108.+.28*p.y;
      float bound=min(max(p.y-height,hollow),p.y+83.);
      if(bound>27.){
        t+=.43*(bound-27.);
        continue;
      }

      // Separate the broad roll and the faster sheared ribbons. Time is
      // a rigid phase offset at each scale to avoid winding up indefinitely.
      vec2 flow=whirl(-.158*time-1.55*r+.007*p.y)*a;
      vec3 jet=vec3(.0013*p.x-.91*sin(.037*time),.009*p.y,.008*p.z);
      vec4 n=noise3(mix(jet,vec3(flow.x*.64,p.y*.009,flow.y*.64),local));
      vec2 u=whirl(-.24*time-5.4*r+.019*p.y+.48*(n.a-.5))*a;
      float wave=sin(p.z*.13+n.b*4.1-.22*time);
      float arm=mix(wave,2.*u.x*u.y/max(.055,r*r),local);
      vec3 lane=vec3(u.x*.93,p.y*.026,u.y*.93);
      vec4 silk=noise3(mix(3.2*jet,lane,local)+.17*n.bra);
      float ripple=sin(4.1*n.b+2.2*silk.a+.29*p.y+3.*flow.y+13.*r);
      float swell=8.*arm+22.*(n.r-.5)+16.*(silk.r-.5)+3.*ripple;
      float caps=sin(p.x*.18+p.z*.05+n.b*4.-time*.31);
      float ceiling=height+swell+plume*((n.a-.5)*32.+caps*8.);
      float wall=hollow-.47*swell-5.*ripple;
      float gap=min(max(p.y-ceiling,wall),p.y+83.-swell);
      if(gap>13.) continue;

      vec3 q=mix(jet*6.5,vec3(flow.x*2.2,p.y*.022,flow.y*2.2),local)+.18*silk.bra;
      vec4 m=noise3(q);
      float nearView=1.-smoothstep(44.,245.,d);
      if(nearView>0.) m+=.68*nearView*(noise3(4.*q+.22*m.abr)-.5);
      gap-=(m.r-.5)*(22.+21.*plume);
      float width=6.7-2.7*nearView;
      float density=smoothstep(-width,width,-gap)*(1.-smoothstep(55.,68.,p.y));
      if(density<.004)continue;
      float veil=smoothstep(4.,19.+32.*crossing,d);
      float alpha=1.-exp(-density*stride*mix(.23,.116,crossing)*veil);

      // Fast blue streamers sit in the shadows below the white cloud tops.
      float thread=54.*r+.30*p.y+3.9*silk.b+1.56*m.a+5.1*u.y;
      float strand=sin(thread)+.38*sin(2.74*thread+1.81*m.b);
      float braid=.36*arm+.29*ripple+.38*strand+.68*(silk.a-.5);
      float high=smoothstep(-80.,23.,p.y);
      float edge=smoothstep(-16.,9.,p.y-ceiling);
      float sun=clamp(.23*n.g+.41*silk.g+.8*m.g+.32*edge+.21*ripple+
                      .17*strand+.017*gap+.16*high-.59,0.,1.);
      float crest=smoothstep(.18,.98,plume+.45*(m.a-.5)+.35*(silk.b-.5)+.11*caps);
      float frost=crest*smoothstep(-21.,22.,p.y);
      float filament=smoothstep(.22,.96,braid);
      vec3 indigo=mix(vec3(.036,.039,.165),vec3(.08,.31,.78),.23+.64*sun+.31*braid);
      vec3 outside=mix(vec3(.105,.245,.62),vec3(.51,.81,1.03),.20+.28*wave+.74*sun);
      vec3 paint=mix(indigo,outside,smoothstep(.81,1.16,r));
      paint=mix(paint,vec3(.29,.8,1.),filament*(.24+.66*sun));
      paint=mix(paint,mix(vec3(.28,.49,.84),vec3(.99,1.,1.08),sun),frost);
      // Near the mouth only the high banks catch the light. On the
      // descent, blue skylight picks out eddies on the receding wall.
      float adapted=1.-smoothstep(4.,52.,eye.y);
      vec3 c=mix(vec3(.052,.061,.19),paint,mix(.23+.27*adapted,1.,high));
      float roll=sin(.21*p.y+8.*r+4.2*flow.x+3.*n.b+2.*silk.b);
      float twist=smoothstep(.4,1.22,roll+.59*strand+.81*(m.a-.5));
      c+=vec3(.17,.53,1.)*adapted*(1.-high)*twist*(.27+sun*.61);
      c+=vec3(.66,.91,1.)*sun*sun*(.1+.18*frost+.36*filament+.17*collar);
      // Back-lit scallops broken up by billows of fresh condensate.
      float rim=smoothstep(-4.,5.,gap)*(.61+.4*m.g);
      c+=vec3(.74,.91,1.)*rim*(.12+.37*frost+.25*filament);
      c+=vec3(.76,.88,1.)*glare*.45;
      if(flash>0.){
        vec3 delta=p-(bolt-center);
        delta.y*=.58;
        c+=vec3(.46,.72,1.)*flash*320./(dot(delta,delta)+230.);
      }
      c=mix(c,bg,smoothstep(239.,650.,d));
      rgb+=trans*c*alpha;
      trans*=1.-alpha;
      if(trans<.017)break;
    }
    return rgb+trans*bg;
  }
`

// Wind-swept ice crystals. A few strands travel together, then shear apart.
// The bright head and tapered wake follow the same ellipse as the wind.
export const neptuneGusts = {
  vertexShader: `
    uniform vec3 center;
    uniform vec2 radii;
    uniform float time;
    varying vec2 trail;
    varying float shine;
    void main(){
      float k=float(gl_InstanceID);
      float groupIndex=floor(k/3.);
      vec3 seed=fract(groupIndex*vec3(.618034,.27319,.73441));
      float grain=fract(k*.41911);
      float radius=.22+.68*seed.x+.038*(grain-.5);
      float speed=.37/(.42+seed.x);
      float arc=.08+.35*seed.y;
      float angle=groupIndex*2.4+time*speed+.24*grain+.37*sin(.14*time+grain)-(1.-uv.x)*arc;
      vec2 offset=radii*radius*vec2(cos(angle),sin(angle));
      float y=101.*seed.z-67.+8.*sin(2.*angle+groupIndex)+grain*3.;
      vec3 p=center+vec3(offset.x,y,offset.y);
      float d=distance(p,cameraPosition);
      float width=.18+.33*grain;
      vec3 tangent=vec3(-radii.x*radius*sin(angle),16.*cos(2.*angle+groupIndex),offset.x*radii.y/radii.x);
      vec3 side=cross(p-cameraPosition,tangent);
      p+=side/max(.01,length(side))*(uv.y-.5)*width;
      shine=smoothstep(6.,21.,d)*(1.-smoothstep(38.,86.,d))*(.27+.54*grain);
      trail=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
  fragmentShader: `
    varying float shine;
    varying vec2 trail;
    void main(){
      float head=smoothstep(.78,.94,trail.x);
      float core=1.-abs(trail.y*2.-1.);
      float streak=trail.x*(1.-smoothstep(.93,1.,trail.x));
      vec3 ice=mix(vec3(.27,.69,1.),vec3(.87,.98,1.),head);
      gl_FragColor=vec4(ice,shine*streak*core*(.5+head));
    }`,
}
