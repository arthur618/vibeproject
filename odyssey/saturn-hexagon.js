// North-polar flight reconstruction, in the same local metres as stormSites.
// The standing wave confines the jet, while the much smaller cyclone at the
// pole turns independently. Vertical relief and false colour aid navigation.
export const saturnHexagon = `
  mat2 spinPolar(float a){
    vec2 c=vec2(cos(a),sin(a));
    return mat2(c.x,c.y,-c.y,c.x);
  }

  // An auroral oval seen from underneath. The viewing ray meets successive
  // heights on the same folded sheet. The blue-green colour is illustrative.
  vec3 polarSky(vec3 rd,float s){
    float elevation=abs(rd.y);
    vec3 skyLight=mix(vec3(.052,.091,.192),vec3(.54,.38,.39),exp(-6.*elevation));
    skyLight=mix(skyLight,vec3(.92,.623,.426),exp(-17.*elevation));
    // Continue the distant, lower deck beyond the volume budget. This
    // is most visible through the gaps when skimming the jet horizontally.
    if(rd.y<-.004){
      vec3 horizon=origin+rd*((center.y-19.-origin.y)/rd.y);
      vec3 layer=vec3(horizon.x*.00054-.017*time,horizon.z*.0029,.18);
      vec4 billow=noise3(layer);
      vec4 veil=noise3(layer*3.71+.13*billow.bra);
      float clouds=.31+.46*billow.g+.23*veil.g+.42*(billow.r-.5);
      vec3 oats=mix(vec3(.32,.24,.32),vec3(.94,.74,.53),clouds);
      skyLight=mix(skyLight,oats,smoothstep(.004,.13,-rd.y)*smoothstep(-20.,23.,origin.y-center.y));
    }
    if(rd.y>.015){
      vec3 wind=origin+rd*((228.-origin.y)/rd.y);
      vec3 uvw=vec3(wind.x*.00038-time*.008,wind.y*.0007,wind.z*.0021);
      vec4 haze=noise3(uvw);
      float wisps=noise3(uvw*3.1+.14*haze.bra).r-.5;
      float frost=smoothstep(.53,.86,haze.r+.4*wisps)*smoothstep(.015,.09,rd.y);
      skyLight+=vec3(.85,.55,.39)*frost*.51;
      vec3 aurora=vec3(0.);
      for(int j=0;j<9;j++){
        float v=(float(j)+hash(gl_FragCoord.xy))/9.;
        vec2 q=(origin.xz-center.xz+rd.xz*(380.+v*480.-origin.y)/rd.y)*.00122;
        float bend=.16*sin(4.*q.y+.19*time+1.9*sin(q.x*4.3))+.056*sin(13.*q.x-.25*time);
        vec4 w=noise3(vec3(q.x*.87,q.y*.87,.024*time));
        float sheet=abs(length(q)-.82-bend-.097*(w.a-.5));
        float curtain=1.-smoothstep(.01,.148,sheet);
        aurora+=mix(vec3(.08,.89,.69),vec3(.14,.26,.78),v)*curtain*
                (.26+.84*w.b)*(.36+.75*w.a)*(1.-v)*.55;
      }
      skyLight+=aurora*smoothstep(.12,.38,rd.y);
    }
    skyLight+=vec3(1.,.78,.46)*(.004/(s*s+.012)+.58*exp(-s*23.));
    return skyLight+1.-smoothstep(.009,.012,s);
  }

  vec3 cyclone(vec3 rd,vec3 bg,float glare){
    vec3 eye=origin-center;
    float t=2.;
    if(eye.y>63.){
      if(rd.y>=0.)return bg;
      t=max(t,(63.-eye.y)/rd.y);
    }
    // Rotate sample phases within a pixel, with no repeated grid motif.
    vec3 rnd=fract(gl_FragCoord.xyx*vec3(.1087,.1131,.0979));
    rnd+=dot(rnd,rnd.zyx+33.47);
    float jitter=fract((rnd.x+rnd.z)*rnd.y);
    float trans=1.;
    vec3 rgb=vec3(0.);
    float crossing=smoothstep(24.,58.,length(eye.xz))*(1.-smoothstep(30.,61.,eye.y));
    for(int i=0;i<42;i++){
      float stride=(1.46+.021*t+.011*max(0.,t-162.))*stepScale;
      jitter=fract(jitter+.618034);
      float d=t+stride*(.18+.64*jitter);
      vec3 p=eye+rd*d;
      t+=stride;
      if(p.y>64.||p.y< -115.||d>670.)break;
      vec2 a=p.xz;
      vec2 f=abs(a);
      float r=length(a);
      float h=max(f.y,dot(f,vec2(.8660254,.5)));
      float jet=1.-smoothstep(3.,22.,abs(h-110.));
      float polar=1.-smoothstep(54.,89.,r);
      float local=1.-smoothstep(136.,230.,h);
      float collar=1.-smoothstep(2.,21.,abs(r-50.));
      float corner=smoothstep(4.,17.,r-h);
      float height=-11.+local*16.+(18.+11.*corner)*jet+20.*collar;
      float shaft=36.-r+.25*p.y;
      float floorGap=p.y+71.;
      float bound=min(max(p.y-height,shaft),floorGap);
      if(bound>19.){
        t+=.59*(bound-19.);
        continue;
      }
      // Map each polygonal streamline onto a circle before advection. The
      // jet turns each vertex without spinning the hexagon itself. Two rigid
      // phases keep the shear bounded during long pauses above the pole.
      float ring=mix(h,r,polar);
      vec2 flow=a*(ring/max(.01,r));
      vec2 u=spinPolar(.159*time-.023*ring+.009*p.y)*flow;
      vec2 v=spinPolar(.285*time-.063*ring+.014*p.y)*flow;
      // Continue the streamlines into nearly circular zonal belts.
      vec2 outer=u*r/max(.01,ring);
      vec3 zone=vec3(.0023*outer.x,.009*p.y,.0023*outer.y);
      vec4 n=noise3(mix(zone,vec3(u.x*.006,p.y*.009,u.y*.006),local));
      vec4 silk=noise3(mix(3.2*zone,vec3(v.x*.009,p.y*.022,v.y*.009),local)+.15*n.bra);
      vec2 spiral=spinPolar(.31*time-.17*r+.046*p.y+.48*(silk.a-.5))*a;
      float swath=2.*spiral.x*spiral.y/max(1.,r*r);
      float roll=sin(.42*p.y+2.9*n.b+1.8*silk.a+.071*u.y+.091*ring);
      float curl=2.*v.x*v.y/max(1.,ring*ring);
      float strand=sin(.59*ring+.13*p.y+3.9*n.a+1.9*silk.b+.036*v.x);
      float band=sin(.106*p.z+2.7*n.b+.19*time);
      float wave=mix(band,mix(.61*strand,curl,polar),local);
      float lift=24.*(n.r-.5)+17.*(silk.r-.5)+wave*5.+2.1*roll;
      float roof=height+lift;
      float wall=shaft-5.4*roll-2.6*curl-.39*lift-2.9*swath;
      float gap=min(max(p.y-roof,wall),floorGap-.45*lift-6.*swath);
      if(gap>10.)continue;
      vec3 detail=vec3(u.x*.026,p.y*.035,u.y*.026)+.13*silk.bra;
      vec4 m=noise3(detail);
      float nearView=1.-smoothstep(52.,220.,d);
      if(nearView>0.)m+=nearView*.84*(noise3(4.*detail+.13*m.abr)-.5);
      gap-=(m.r-.5)*19.;
      float width=6.3-3.4*nearView;
      float density=smoothstep(-width,width,-gap);
      if(density<.004)continue;
      float alpha=1.-exp(-density*stride*(.255-.146*crossing)*smoothstep(4.,15.+36.*crossing,d));
      // An ivory rim in grazing sunlight, amber belts, and a cold, shadowed
      // basin. The high points shed tiny illuminated streamers downwind.
      float top=smoothstep(-11.,12.,p.y-roof);
      float high=smoothstep(-53.,27.,p.y);
      float track=sin(.42*p.y+.86*ring+.037*u.x+2.8*silk.b+1.63*m.a+2.*n.b);
      float detailLight=.45*strand+.28*track+.55*roll+.6*(silk.a-.5)+.4*swath*polar;
      float lace=smoothstep(.3,1.02,detailLight+.51*(m.b-.5));
      float sun=clamp(.42*n.g+.41*silk.g+1.09*m.g+.22*top+.11*high+
                .18*detailLight+.016*gap-.68,0.,1.);
      vec3 honey=mix(vec3(.55,.342,.186),vec3(1.07,.922,.675),.56+.24*band+.16*strand);
      vec3 pool=mix(vec3(.013,.076,.202),vec3(.13,.76,.79),.34+.42*detailLight+.21*curl);
      // A separate, warm spiral is visible where the shaft narrows.
      float bottom=1.-smoothstep(-63.,-28.,p.y);
      float ember=smoothstep(-.5,1.,swath+.37*roll+.83*(m.a-.5));
      vec3 copper=mix(vec3(.16,.041,.18),vec3(1.,.46,.125),ember);
      pool=mix(pool,copper,bottom*smoothstep(1.,15.,r));
      float edge=h+2.6*(n.a-.5)+1.7*strand+1.75*(m.b-.5);
      vec3 pigment=mix(pool,honey,smoothstep(113.,126.,edge));
      float crest=1.-smoothstep(1.2,7.4,abs(edge-114.));
      float frost=crest+.13*jet+.19*collar+.44*lace;
      pigment=mix(pigment,vec3(1.,.934,.773),clamp(frost,0.,1.));
      vec3 twilight=mix(vec3(.034,.048,.124),vec3(.147,.106,.19),high);
      vec3 c=mix(twilight,pigment,(.7+.23*high)*(.32+.91*sun));
      c+=mix(vec3(.35,.85,1.),vec3(1.,.817,.48),high)*
         (sun*sun*(.18+.19*lace+.19*jet)+.05*max(0.,track));
      float wisp=smoothstep(.29,1.,roll+.52*track+.77*(m.b-.5));
      c+=mix(vec3(.1,.65,.81),vec3(1.,.48,.23),bottom)*polar*wisp*(.12+sun*.47);
      c+=vec3(1.,.84,.56)*glare*(.24+.4*high);
      if(flash>0.){
        vec3 delta=p-(bolt-center);
        delta.y*=.49;
        c+=vec3(.47,.81,1.)*flash*310./(dot(delta,delta)+201.)*(.43+m.g);
      }
      c=mix(c,mix(bg,vec3(.91,.644,.461),.63),smoothstep(249.,645.,d));
      rgb+=trans*alpha*c;
      trans*=1.-alpha;
      if(trans<.017)break;
    }
    return rgb+trans*bg;
  }
`

// In the near field, advect wisps at full canvas resolution. Each patch
// splits into several fine strands, bending around a corner on the jet or
// curling up the inner wall. The camera-facing width survives a top view.
export const polarGusts = {
  vertexShader: `
    uniform vec3 center;
    uniform float time;
    varying vec2 trail;
    varying vec3 tint;
    varying float fade;
    void main(){
      float k=float(gl_InstanceID);
      float bundle=floor(k/3.);
      vec3 seed=fract(bundle*vec3(.618034,.278479,.44721));
      float grain=fract(k*.24353);
      float inner=step(.43,seed.x);
      float reach=mix(93.+66.*seed.x,10.+46.*(seed.x-.43),inner);
      float speed=mix(.36,27./max(16.,reach),inner);
      float arc=mix(.32,.94,inner)*(.46+.54*seed.z);
      float phase=bundle*2.4-time*speed+(1.-uv.x)*arc-.08*grain;
      vec2 a=vec2(cos(phase),sin(phase));
      vec2 f=abs(a);
      float edge=max(f.y,dot(f,vec2(.8660254,.5)));
      float radius=reach/mix(edge,1.,inner);
      float y=mix(11.+39.*seed.y,-58.+88.*seed.y,inner);
      float ripple=4.*phase+3.*seed.x+.9*time;
      y+=4.*sin(ripple)+3.*grain;
      vec3 p=center+vec3(a.x*radius,y,a.y*radius);
      vec3 tangent=vec3(-a.y*radius,16.*cos(ripple),a.x*radius);
      vec3 side=cross(p-cameraPosition,tangent);
      float width=.12+.95*grain*grain;
      p+=side/max(.01,length(side))*(uv.y-.5)*width;
      float d=distance(p,cameraPosition);
      fade=smoothstep(5.,16.,d)*(1.-smoothstep(27.,63.,d))*(.19+.19*seed.z);
      tint=mix(vec3(1.,.81,.49),vec3(.53,.94,1.),inner);
      trail=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
  fragmentShader: `
    varying vec2 trail;
    varying vec3 tint;
    varying float fade;
    void main(){
      float core=abs(trail.y-.5)*2.;
      float mist=1.-smoothstep(.0,.99,core);
      float ends=smoothstep(.0,.7,trail.x)*(1.-smoothstep(.73,1.,trail.x));
      gl_FragColor=vec4(tint,fade*ends*mist);
    }`,
}
