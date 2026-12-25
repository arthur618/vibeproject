import { hydrocarbon } from './kraken.js'
import { methaneMirror } from './titan-storm.js'
import { lavaField } from './io-caldera.js'
import * as THREE from 'three'
import { seawater } from './underwater.js'
import { polarGlow } from './polar.js'

// Release wave fronts at the contact point. Once emitted, their centres
// stay in world space even if the pilot turns or takes off.
export function makeWake(shared) {
  const waves = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -10, 0))
  shared.waves = { value: waves }
  let next = 0,
    last = -1
  return (x, z, time, immersion, speed) => {
    if (immersion < 0.25 || time - last < 0.35) return
    last = time
    waves[next].set(x, z, time, immersion * (0.35 + Math.min(1, speed * 0.2)))
    next = (next + 1) % waves.length
  }
}

// Keep the shoreline fixed in world space. The triangle pair follows the
// viewer so the horizon never falls off the edge during long flights.
export function addSea(scene, shared, highland) {
  const earth = shared.earth.value
  if (earth) shared.coast = { value: shared.terrainChart.value.userData.coast }
  const mat = new THREE.ShaderMaterial({
    defines: shared.methaneRain
      ? { METHANE: 1 }
      : earth
        ? { FJORD: 1 }
        : shared.volcanic.value
          ? { LAVA: 1 }
          : {},
    uniforms: shared,
    vertexShader: `
    varying vec3 wp;
    uniform float seaLevel;
    void main(){
      wp=vec3(position.x+cameraPosition.x,seaLevel,position.y+cameraPosition.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
    side: THREE.DoubleSide,
    fragmentShader: `
    varying vec3 wp;
    uniform float volcanic,earth,time,scanRadius,climb,air,seaLevel,shield;
    uniform vec3 sun,haze,scanOrigin,weather,low,high;
    uniform sampler2D grit;
    ${highland}
    ${shared.volcanic.value ? lavaField : ''}
    ${shared.methaneRain ? methaneMirror + hydrocarbon : ''}
    #ifdef FJORD
    uniform float polar;
    ${seawater}
    // Snell's window contracts the entire sky to a rippling disc.
    // At grazing angles the underside mirrors the dark water below.
    vec3 belowSurface(vec2 p,vec3 ray,vec3 a,vec3 b,vec3 wave){
      vec2 slope=vec2(
        sin(.8*p.x+1.64*p.y+time*1.4+wave.x),
        sin(.4*p.x-3.6*p.y+time*2.+3.*a.r+2.*sin(p.x*.77+p.y+time*.52))*.57
      );
      slope+=vec2(a.x+wave.y+b.z,a.z+wave.x+b.r)*1.9-2.85;
      vec3 n=normalize(vec3(slope.x*.084,1.,slope.y*.14));
      float cosine=dot(ray,n);
      float window=smoothstep(.55,.71,cosine);
      float r=distance(ray+n-vec3(0.,1.,0.),vec3(-.38,.76,-.52));
      float beam=.095/(r*r+.025)+3.8*exp(-r*19.);
      vec3 airColor=mix(vec3(.05,.37,.54),vec3(.57,1.04,1.19),cosine)+vec3(1.,.95,.73)*beam;
      float mirror=pow(clamp(.62+1.6*(cosine-ray.y),.0,1.),5.);
      vec3 water=vec3(.006,.105,.163)+vec3(.06,.46,.51)*mirror;
      vec3 c=mix(water,airColor,window);
      c*=mix(vec3(1.),vec3(.22,.64,.88),polar)*(1.-.37*weather.x);
      return throughWater(c,wp);
    }
    uniform vec4 waves[6];
    uniform sampler2D coast;
    ${polarGlow}
    vec3 fjordWater(vec2 p, vec3 v, float dist, vec3 a, vec3 b, vec3 wave) {
      float chop=.47+.48*weather.x;
      vec3 N=normalize(vec3((a.x+b.y+wave.z-1.5)*.11*chop,1.,(a.y+b.z+wave.x-1.5)*.21*chop));
      float wake=0.;
      if(dist<22.){
        for(int i=0;i<6;i++){
          vec2 delta=p-waves[i].xy;
          float age=time-waves[i].z;
          float radius=length(delta);
          float u=radius-age*5.8-.21+.09*wave.x;
          float front=waves[i].w*(1.-smoothstep(.0,2.1,age))*exp(-abs(u)*3.1);
          wake+=front;
          N.xz+=delta/max(.04,radius)*front*.17*sin(u*8.);
        }
        N=normalize(N);
      }
      vec3 R=reflect(-v,N);
      // Trace against the same distant slopes seen above the waterline.
      // Feather the horizon over a few degrees to account for roughness.
      float wall=-1.;
      float range=14.;
      for(int i=0;i<7;i++){
        float h=elevation(p+R.xz*range)-seaLevel;
        wall=max(wall,(h-range*R.y)/range);
        range*=1.58;
      }
      float sky=1.-smoothstep(-.1,.08,wall);
      float glint=max(0.,dot(sun,R));
      vec3 day=mix(haze,vec3(.045,.24,.57),smoothstep(.0,.8,R.y));
      day+=vec3(1.,.89,.71)*(.62*pow(glint,17.)+5.*pow(glint,190.))*(1.-weather.x);
      vec3 night=mix(haze,vec3(.002,.004,.023),smoothstep(0.,.48,R.y));
      if(polar>.001) night+=aurora(R,time)*.93;
      vec3 mountain=mix(vec3(.037,.072,.088),haze*.49,1.-smoothstep(0.,.49,wall));
      mountain*=mix(vec3(1.),vec3(.13,.29,.46),polar);
      vec3 reflection=mix(mountain,mix(day,night,polar),.16+.84*sky);
      float fresnel=.12+.78*pow(1.-max(0.,dot(v,N)),3.);
      float bed=texture2D(coast,(p+.5)/256.).r*63.75-40.;
      float depth=max(0.,seaLevel-bed);
      float near=1.-smoothstep(77.,112.,dist);
      float shoal=near*exp(-depth*.51);
      vec3 water=mix(vec3(.007,.083,.124),vec3(.039,.39,.35),shoal);
      water*=mix(vec3(1.),vec3(.29,.21,.36),polar)*(1.-.62*weather.x);
      // Wash follows the depth contours even as the survey origin moves.
      float crest=sin(depth*6.-time*2.+wave.x*6.)*.24+a.r*.45+b.x*.4;
      float foam=near*(1.-smoothstep(.03,1.45,depth))*smoothstep(.33,.74,crest);
      vec3 froth=mix(vec3(.74,.89,.96),vec3(.06,.23,.28),polar);
      return mix(mix(water,reflection,fresnel),froth,clamp(foam*.83+wake*(.53+.27*b.r),0.,1.));
    }
    #endif
    void main(){
      vec2 p=wp.xz;
      vec3 v=cameraPosition-wp;
      float dist=length(v);
      v/=dist;
      // Keep water opaque for the cloud pass. Past the last terrain tile
      // the same ray is already shaded by the landscape or the sky.
      if(dist>565. && v.y>=.08) discard;
      vec3 a=texture2D(grit,p*vec2(.003,.009)+time*vec2(.004,-.002)).rgb;
      vec3 b=texture2D(grit,p*vec2(.009,.024)+time*vec2(-.006,.005)).rgb;
      vec3 wave=texture2D(grit,p*.001+time*.0008).rgb;
      #ifdef FJORD
      if(cameraPosition.y<seaLevel){
        gl_FragColor=vec4(belowSurface(p,-v,a,b,wave),1.);
        #include <colorspace_fragment>
        return;
      }
      vec3 c=fjordWater(p,v,dist,a,b,wave);
      #elif defined(METHANE)
      vec3 c=methane(p,v,dist,a,b,wave);
      #elif defined(LAVA)
      vec3 c=molten(p);
      if(shield>.001){
        float r=length(p-cameraPosition.xz);
        float u=fract(time*.79);
        float wavefront=exp(-13.*abs(r-1.3-u*3.));
        float edge=exp(-24.*abs(r-1.84-.09*sin(time*4.)));
        c*=1.-shield*.48*(1.-smoothstep(1.5,2.,r));
        c+=shield*vec3(.1,1.5,2.6)*(wavefront*(1.-u)+edge);
      }
      #else
      vec3 N=normalize(vec3((a.x+b.y+wave.z-1.5)*.13,1.,(a.y+b.z+wave.x-1.5)*.29));
      vec3 R=reflect(-v,N);
      float f=pow(1.-abs(dot(N,v)),5.);
      vec3 deep=mix(vec3(.017,.029,.049),vec3(.025,.18,.23),earth);
      vec3 glow=mix(vec3(.89,.49,.12),vec3(.81,.94,1.),earth);
      float glare=max(0.,dot(sun,R));
      vec3 c=mix(deep,haze*(.24+.5*wave.r),.57*f);
      c+=glow*(1.-.96*weather.x)*(.48*pow(glare,21.)+2.9*pow(glare,180.));
      c+=.1*f*b.x*glow;
      vec2 drop=fract(p*2.3)-.5;
      float phase=fract(time*2.1+texture2D(grit,floor(p*2.3)*.001953).r);
      float ring=abs(length(drop)-phase*.45);
      c+=.36*weather.x*(1.-volcanic)*glow*(1.-smoothstep(.01,.033,ring))*(1.-phase)*(1.-smoothstep(5.,20.,dist));
      #endif
      float scan=abs(length(p-scanOrigin.xz)-scanRadius);
      c+=vec3(.15,.82,1.)*exp(-scan*1.2)*(1.-smoothstep(56.,117.,scanRadius));
      float fog=mix(.0039+.03*weather.x*weather.x,.0013+.0029*weather.x*weather.x,volcanic);
      #ifdef METHANE
        c=mix(c,haze,1.-exp(-dist*(.0029+.0065*weather.x*weather.x)*(1.-.76*climb)));
      #else
        c=mix(c,haze,1.-exp(-dist*(fog-.76*climb*mix(.0039,.0013,volcanic))));
      #endif
      if(dist>315.) c=mix(c,beyond(-v),smoothstep(315.,565.,dist));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), mat)
  plane.frustumCulled = false
  scene.add(plane)
}
