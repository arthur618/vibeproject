// Idealised polar cyclone in flight coordinates. Two broad, rising arms
// break through a methane haze cap. The simulated altitude differences,
// contrast and wind speeds are exaggerated for the low-altitude flight.
export const uranusClouds = `
  mat2 iceTurn(float a){
    vec2 u=vec2(cos(a),sin(a));
    return mat2(u.x,u.y,-u.y,u.x);
  }

  vec3 cyclone(vec3 rd,vec3 bg,float glare){
    vec3 eye=origin-center;
    float t=2.;
    if(eye.y>68.){
      if(rd.y>=0.) return bg;
      t=max(t,(68.-eye.y)/rd.y);
    }
    // A thin, distant cloud sheet completes the view at grazing angles
    // without having to march kilometres back from the visible horizon.
    if(rd.y<-.007 && eye.y>0.){
      vec2 farBank=eye.xz+rd.xz*((-19.-eye.y)/rd.y);
      vec3 lat=vec3(.00053*farBank.x-.007*time,.42,.0024*farBank.y);
      vec4 mass=noise3(lat);
      vec4 film=noise3(lat*3.65+.18*mass.bra);
      float frost=.14+.45*mass.g+.32*film.g+.48*(mass.r-.5);
      vec3 haze=mix(vec3(.077,.206,.354),vec3(.53,.84,.86),frost);
      bg=mix(bg,haze,.76*smoothstep(.008,.17,-rd.y)*smoothstep(0.,27.,eye.y));
    }
    float crossing=smoothstep(.28,.65,length(eye.xz/radii))*(1.-smoothstep(22.,57.,eye.y));
    float trans=1.;
    vec3 rgb=vec3(0.);
    // Trace adjacent pixels at staggered depths and scramble the phase
    // per block to avoid diagonal bands on luminous edges.
    vec2 pixel=floor(gl_FragCoord.xy);
    vec2 parity=mod(pixel,2.);
    vec3 seed=fract(floor(.5*pixel.xyx)*vec3(.11369,.13787,.16471));
    seed+=dot(seed,seed.yzx+31.7);
    float jitter=fract((seed.x+seed.y)*seed.z+.25*parity.x+.5*parity.y);
    for(int i=0;i<42;i++){
      float stride=(1.47+.023*t+.014*max(0.,t-146.))*stepScale;
      jitter=fract(jitter+.618034);
      float d=t+stride*(.138+.724*jitter);
      t+=stride;
      vec3 p=eye+rd*d;
      if(p.y>69.||p.y< -118.||d>660.)break;
      vec2 a=p.xz/radii;
      a+=vec2(.028*sin(.031*p.z-.23*time),.035*sin(.052*p.x+.16*time));
      float r=length(a);
      float local=1.-smoothstep(1.12,1.87,r);
      float lip=1.-smoothstep(.015,.24,abs(r-.62));
      float cap=1.-smoothstep(.045,.32,abs(r-1.03));
      float back=clamp(.54-.52*a.y,0.,1.);
      float roof=-18.+local*(13.+11.*back)+lip*12.+cap*(16.+14.*back);
      float shaft=(.5-r)*82.+.29*p.y;
      float bed=p.y+78.;
      float bound=min(max(p.y-roof,shaft),bed);
      if(bound>22.){
        t+=.53*(bound-22.);
        continue;
      }

      // Two independent phases keep the rate of shear bounded even when
      // the pilot spends a long time in the eye. The outer cloud deck
      // flattens into wind-stretched bands beyond the cyclone.
      vec2 u=iceTurn(-.123*time+2.52*r-.008*p.y)*a;
      vec3 zonal=vec3(.0014*p.x-.68*sin(.023*time),.011*p.y,.0067*p.z);
      vec4 n=noise3(mix(zonal,vec3(.67*u.x,.009*p.y,.67*u.y),local));
      vec2 v=iceTurn(-.19*time+8.17*r-.025*p.y+.37*(n.b-.5))*a;
      vec3 lane=vec3(.86*v.x,.021*p.y,.86*v.y);
      vec4 silk=noise3(mix(3.1*zonal,lane,local)+.136*n.bra);
      float band=sin(p.z*.094+3.2*n.a+.24*time);
      float curl=2.*v.x*v.y/max(.012,r*r);
      float arm=mix(band,curl,local);
      float fold=sin(.33*p.y-9.*r+3.78*u.x+3.2*n.b+1.6*silk.a);
      float lift=23.*(n.r-.5)+14.*(silk.r-.5)+arm*(6.+5.*cap)+2.4*fold;
      float wall=shaft-6.1*fold-.55*lift;
      float gap=min(max(p.y-roof-lift,wall),bed-lift);
      if(gap>16.)continue;

      // Fresh condensate rolls into billows well before it is
      // stretched into long filaments by the larger-scale circulation.
      vec2 puff=iceTurn(-.149*time+1.21*r*local)*p.xz;
      vec3 q=vec3(puff.x,p.y,puff.y)*vec3(.014,.031,.022)+.126*n.abr+.064*silk.bra;
      vec4 m=noise3(q);
      float nearView=1.-smoothstep(62.,272.,d);
      // On the low preset the footprint of a distant sample is larger
      // than a billow. Filter the smallest eddies before compositing.
      float coarse=(stepScale-1.)*smoothstep(28.,206.,d);
      float fine=max(0.,nearView-1.12*coarse);
      if(fine>0.) m+=.64*fine*(noise3(3.96*q+.17*m.abr)-.5);
      m=mix(m,vec4(.5),.69*coarse);
      gap-=(19.+11.*cap)*(m.r-.5);
      float width=7.7-4.2*nearView+6.*coarse;
      float density=smoothstep(-width,width,-gap)*(1.-smoothstep(56.,68.,p.y));
      if(density<.004)continue;
      float clear=smoothstep(4.,15.+34.*crossing,d);
      float alpha=1.-exp(-density*stride*(.234-.127*crossing-.12*coarse)*clear);

      // The cap scatters white light. Lower layers receive first green
      // skylight, then a much darker blue as the shaft closes underneath.
      float thread=61.*r-.21*p.y+3.3*silk.b+2.3*n.a+3.9*u.x+1.34*m.b;
      float lace=sin(thread)+.42*sin(thread*2.53+1.9*m.a);
      float filament=.5*arm+.32*fold+.31*lace+.59*(silk.a-.5)+.57*(m.a-.5);
      float high=smoothstep(-58.,26.,p.y);
      float rim=smoothstep(-10.,6.,gap);
      float sun=clamp(.31*n.g+.47*silk.g+1.04*m.g+.28*rim+
                      .23*filament+.17*high+.013*gap-.754,0.,1.);
      float glint=smoothstep(.16,.98,filament+.59*(m.b-.5));
      float level=clamp(.18+.24*arm+.42*sun+.22*fold+.36*glint+.11*lace,0.,1.);
      vec3 blue=mix(vec3(.061,.092,.349),vec3(.034,.47,.69),level);
      vec3 jade=mix(vec3(.038,.36,.395),vec3(.36,.994,.684),level);
      float edge=r+.045*arm+.036*lace+.1*(n.b-.5);
      vec3 c=mix(blue,jade,smoothstep(.43,.69,edge));
      float capLight=cap*(.75+.23*arm+.54*(n.r-.5)+.32*(silk.a-.5)+.54*(m.a-.5));
      float white=smoothstep(.3,.95,capLight+.31*glint+.17*lip+.22*(1.-local));
      c=mix(c,mix(vec3(.39,.73,.87),vec3(1.04,1.,1.),sun),white);
      c*=.53+.47*high;
      c*=.48+.7*sun;
      c+=vec3(.43,1.,.87)*(.22*sun*sun+.3*glint+.093*rim)*(.46+.6*high);
      c+=vec3(.14,.89,.78)*(1.-high)*smoothstep(.37,.97,filament)*(.51+.61*sun);
      float stream=sin(.39*p.y-14.*r+4.*u.x+3.4*n.b+1.3*silk.a);
      c+=vec3(.34,.96,.87)*(1.-smoothstep(.44,.75,r))*
           smoothstep(.76,1.35,stream+.52*lace+.32*arm)*(.13+.51*sun);
      c+=vec3(.85,1.,.97)*glare*(.18+.43*high);
      if(flash>0.){
        vec3 delta=p-(bolt-center);
        delta.y*=.57;
        c+=vec3(.54,.78,1.)*flash*329./(dot(delta,delta)+210.);
      }
      c=mix(c,bg,smoothstep(266.,646.,d));
      rgb+=trans*c*alpha;
      trans*=1.-alpha;
      if(trans<.017)break;
    }
    return rgb+trans*bg;
  }
`

// Close to the wall small wisps separate from the main roll. Their
// camera-facing cross sections remain visible on the vertical ascent.
export const iceGusts = {
  vertexShader: `
    uniform vec3 center;
    uniform vec2 radii;
    uniform float time;
    varying vec2 trail;
    varying float fade;
    varying vec3 tint;
    void main(){
      float k=float(gl_InstanceID);
      float group=floor(k/3.);
      vec3 seed=fract(group*vec3(.38763,.76397,.43453));
      float grain=fract(k*.51771);
      float r=.15+.94*seed.x*seed.x;
      float speed=.26/(.34+r);
      float arc=(.21+.62*seed.z)/(1.+r);
      float a=group*2.4+speed*time-(1.-uv.x)*arc+.084*grain;
      float y=mix(-47.,-9.,r)+68.*seed.y+3.7*grain;
      float lift=3.*a-.4*time+4.*seed.y;
      vec2 flow=radii*r*vec2(cos(a),sin(a));
      vec3 p=center+vec3(flow.x,y+5.*sin(lift),flow.y);
      vec3 tangent=vec3(-radii.x*r*sin(a),15.*cos(lift),radii.y*r*cos(a));
      vec3 side=cross(p-cameraPosition,tangent);
      float width=.32+2.56*grain*grain;
      p+=side/max(.01,length(side))*width*(uv.y-.5);
      float d=distance(p,cameraPosition);
      fade=smoothstep(6.,19.,d)*(1.-smoothstep(31.,67.,d))*(.11+.21*seed.y);
      tint=mix(vec3(.17,.94,.99),vec3(.85,1.,.94),grain);
      trail=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
  fragmentShader: `
    varying vec2 trail;
    varying float fade;
    varying vec3 tint;
    void main(){
      float ends=smoothstep(.0,.68,trail.x)*(1.-smoothstep(.77,1.,trail.x));
      float edge=abs(2.*trail.y-1.);
      float wisp=1.-smoothstep(.0,1.,edge);
      gl_FragColor=vec4(tint,fade*ends*wisp*wisp);
    }`,
}
