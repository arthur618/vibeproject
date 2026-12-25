import { neptuneGusts, neptuneVortex } from './neptune-vortex.js'
import { redSpot } from './red-spot.js'
import { jovianLightning } from './jovian-lightning.js'
import * as T from 'three'
import { convection } from './convection.js'
import { createDynamo } from './dynamo.js'
import { coreSite } from './core-flight.js'

// Display coordinates shared by the cloud field and the flight computer.
export const stormSites = {
  jupiter: { x: 0, z: -235, depth: 0.085, rx: 128, rz: 97 },
  saturn: { x: 0, z: -235, depth: 0.085, rx: 118, rz: 118 },
  uranus: { x: 0, z: -235, depth: 0.085, rx: 159, rz: 74 },
  neptune: { x: 0, z: -235, depth: 0.085, rx: 133, rz: 90 },
}

// Cloud shadows, sunlit anvils, belts, high sky and hot interior currents.
// These are display-space palettes. Below the visible cloud deck the colors
// represent pressure and heat, not observations through transparent gas.
const palettes = {
  jupiter: [0x231333, 0xffebcb, 0xcf5033, 0x241633, 0xff994f],
  saturn: [0x241c33, 0xfff5db, 0xe7a951, 0x281533, 0xffca63],
  uranus: [0x052746, 0xe2fffc, 0x5ce4d3, 0x03203b, 0x50fadb],
  neptune: [0x090835, 0xc9e9ff, 0x214beb, 0x070a29, 0x62aaff],
}
const color = (value) => new T.Color(value).convertLinearToSRGB()
const clamp = T.MathUtils.clamp
const smooth = T.MathUtils.smoothstep
const vec = (x, y, z) => new T.Vector3(x, y, z)

// Store periodic fractal density, sunlight occlusion and two warp fields in
// one volume. Its trilinear interpolation replaces repeated procedural noise
// and light marches at every step along the ray.
function cloudVolume() {
  const n = 64,
    count = n ** 3
  const data = new Uint8Array(count * 4)
  let seed = 8123
  function layer(cells) {
    const values = new Float32Array(cells ** 3)
    for (let i = 0; i < values.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      values[i] = seed / 4294967296
    }
    const a = [],
      b = [],
      t = []
    for (let i = 0; i < n; i++) {
      const p = (i * cells) / n
      a[i] = Math.floor(p)
      b[i] = (a[i] + 1) % cells
      const d = p - a[i]
      t[i] = d * d * (3 - 2 * d)
    }
    function row(x, y, z) {
      const start = (z * cells + y) * cells
      return values[start + a[x]] * (1 - t[x]) + values[start + b[x]] * t[x]
    }
    return (x, y, z) =>
      (row(x, a[y], a[z]) * (1 - t[y]) + row(x, b[y], a[z]) * t[y]) * (1 - t[z]) +
      (row(x, a[y], b[z]) * (1 - t[y]) + row(x, b[y], b[z]) * t[y]) * t[z]
  }
  const large = layer(4),
    medium = layer(8),
    small = layer(16),
    fine = layer(32)
  const offset = (x, y, z) => 4 * ((x & 63) + 64 * (y & 63) + 4096 * (z & 63))
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = offset(x, y, z),
          a = large(x, y, z),
          b = medium(x, y, z)
        data[i] = 255 * (a * 0.48 + b * 0.28 + small(x, y, z) * 0.16 + fine(x, y, z) * 0.08)
        data[i + 2] = 255 * a
        data[i + 3] = 255 * b
      }
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = offset(x, y, z)
        const ahead =
          data[offset(x - 1, y + 1, z - 1)] * 0.52 +
          data[offset(x - 2, y + 3, z - 3)] * 0.32 +
          data[offset(x - 4, y + 6, z - 6)] * 0.16
        data[i + 1] = clamp(123 + 2.6 * (data[i] - ahead), 0, 255)
      }
  const texture = new T.Data3DTexture(data, n, n, n)
  texture.wrapS = texture.wrapT = texture.wrapR = T.RepeatWrapping
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

const fullscreen = `
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=vec4(position.xy,1.,1.);
  }`
const clouds = (planet) => `
  precision highp sampler3D;
  uniform sampler3D field;
  uniform vec3 origin, shade, cloud, belt, sky, bolt;
  uniform mat3 axes;
  uniform vec3 center;
  uniform vec2 focal, radii;
  uniform float time, depth, flash, planet, stepScale;
  varying vec2 vUv;
  float hash(vec2 v){
    return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));
  }
  vec4 noise3(vec3 p){
    return texture(field,p);
  }

  ${
    planet === 0
      ? redSpot
      : planet === 3
        ? neptuneVortex
        : `
  // Intersect a fixed cloud deck. Shear winds the noise into spiral filaments.
  // The eye cuts a tapered shaft through the deck, exposing its lit inner wall.
  vec3 cyclone(vec3 rd,vec3 bg,float glare){
    vec3 start=origin-center;
    float t=4.;
    if(start.y>59.){
      if(rd.y>=0.) return bg;
      t=max(t,(59.-start.y)/rd.y);
    }
    float transmit=1.;
    vec3 result=vec3(0.);
    float jitter=hash(gl_FragCoord.xy);
    float rate=planet==2.?-.18:-.21;
    float spin=time*rate;
    for(int i=0;i<36;i++){
      // Large steps for the distant banks but retain fine detail close
      // to the craft. Both quality presets reach past the far wall.
      float stride=stepScale*(3.6+max(0.,t-24.)*.094);
      float distanceAlong=t+stride*(.38+.24*jitter);
      vec3 p=start+distanceAlong*rd;
      t+=stride;
      if(distanceAlong>620.||p.y>60.||p.y< -135.)break;
      vec2 a=p.xz/radii;
      float r=length(a);
      if(planet==1.){
        vec2 f=abs(a);
        r=max(f.y,dot(f,vec2(.866025,.5)));
      }
      float local=1.-smoothstep(.98,1.64,r);
      if(planet==2.) r=mix(r,abs(a.y+.14*sin(a.x*4.))+.58*a.x*a.x,.64);
      float theta=spin-4.9*r+p.y*.016;
      vec2 u=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*a;
      vec3 q=vec3(u.x*.54,p.y*.013,u.y*.54);
      vec3 zonal=vec3(p.x*.0016+time*.022,p.y*.009,p.z*.007);
      vec4 n=noise3(mix(zonal,q,local));
      float roll=sin(2.*atan(u.y,u.x+.00001)-r*4.+(n.b-.5)*1.45);
      float band=sin(p.z*.071+n.b*2.4+time*.12);
      float arm=mix(band,roll,local);
      if(planet==1.) arm=mix(band,sin(r*26.+n.b*1.25),local);
      if(planet==2.) arm=mix(band,sin(r*19.+u.x*4.+p.y*.09+n.b*2.),local);
      float thickness=(n.r-.5)*32.+arm*6.;
      float ridge=1.-smoothstep(.35,1.22,r);
      float deck=-17.+ridge*22.+thickness;
      float wall=(.39-r)*98.+p.y*.3-thickness*.46;
      float jet=sin(p.y*.28+u.x*3.5+4.*n.b+spin);
      wall+=jet*4.;
      float gap=max(p.y-deck,wall);
      // A second, deeper convective layer closes off the shaft.
      gap=min(gap,91.+p.y-thickness);
      if(gap>12.)continue;
      vec3 detail=mix(zonal*3.4,vec3(u.x,p.y*.019,u.y)*1.57,local);
      vec4 m=noise3(detail+.29*n.bra);
      vec4 wisps=noise3(p*.024+vec3(time*.06,0.,0.)+.2*m.bra);
      m=mix(m,wisps,.39);
      if(distanceAlong<135.){
        vec4 foam=noise3(detail*3.5+.32*m.bra);
        m+=.72*(foam-.5)*(1.-smoothstep(72.,135.,distanceAlong));
        m=clamp(m,0.,1.);
      }
      gap-=(m.r-.5)*22.;
      float density=smoothstep(-7.,8.,-gap);
      if(density<.004)continue;
      // Soften nearby clouds while crossing the eyewall. Keep the far
      // bank visible, even when flying through the densest part.
      float alpha=1.-exp(-density*stride*.135*smoothstep(6.,38.,distanceAlong));
      float filament=.5+.5*sin(p.y*.25+r*39.+m.b*2.6+n.r*5.+u.x*3.);
      float fleck=clamp(.5+(m.r-.5)*1.9+.26*arm+.29*(filament-.5),0.,1.);
      float level=smoothstep(-16.,30.,p.y);
      float light=clamp(.47*n.g+.53*m.g+.31*fleck+.14*level+.005*max(-22.,gap),0.,1.);
      vec3 tint=mix(belt,cloud,.56+.27*band);
      vec3 pigment;
      if(planet==0.) pigment=mix(vec3(.58,.075,.055),vec3(1.08,.45,.19),fleck);
      else if(planet==1.) pigment=mix(vec3(.09,.32,.41),vec3(.54,.89,.8),fleck);
      else if(planet==2.) pigment=mix(vec3(.06,.48,.65),vec3(.74,1.,.95),fleck);
      else pigment=mix(vec3(.035,.033,.21),vec3(.12,.28,.71),fleck);
      vec3 rim=mix(pigment,cloud,smoothstep(.48,.99,arm*.41+fleck*.62+.12*filament));
      if(planet==1.) rim=mix(rim,cloud,.83*smoothstep(.66,.82,r));
      tint=mix(tint,rim,1.-smoothstep(.91,1.17,r));
      vec3 c=mix(shade,tint,.23+.8*light);
      c+=cloud*(.29*pow(max(m.g,n.g),4.)+.15*filament*fleck);
      c*=.87+.22*wisps.g;
      // Recessed folds of the inner wall under a sunlit crest.
      float shadow=(1.-level)*(1.-smoothstep(.37,.75,r));
      c=mix(c,shade,shadow*(.55-.29*jet));
      c+=cloud*(.48*shadow*smoothstep(.57,1.,jet)*fleck);
      if(flash>0.){
        vec3 d=p-(bolt-center);
        c+=vec3(.54,.71,1.)*flash*246./(dot(d,d)+230.);
      }
      c+=vec3(1.,.82,.64)*glare;
      c=mix(c,bg,smoothstep(200.,620.,distanceAlong));
      result+=c*transmit*alpha;
      transmit*=1.-alpha;
      if(transmit<.025)break;
    }
    return result+bg*transmit;
  }
  `
  }
  ${convection}
  vec3 interior(vec3 rd,vec3 bg,float s,float storm){
    float top=1.-storm;
    vec3 strike=bolt-origin;
    if(flash>.0){
      float arc=length(rd-normalize(strike));
      bg+=vec3(.47,.68,1.)*flash*.009/(arc*arc+.019);
    }

    vec3 result=vec3(0.);
    float transmit=1.;
    float jitter=(hash(gl_FragCoord.xy)-.5)*.63;
    float ceiling=mix(148.,37.,storm);
    float floorLevel=mix(-46.,-32.,smoothstep(0.,.16,depth));
    vec3 advection=vec3(time*(3.+planet),0.,time*.74);
    vec3 wind=origin+advection+vec3(planet*65.,0.,0.);
    for(int i=0;i<34;i++){
      float j=(float(i)+jitter)*stepScale;
      if(j>34.)break;
      float t=3.+j*(1.85+.32*j);
      float stepSize=(1.85+.64*j)*stepScale;
      vec3 delta=rd*t;
      vec3 p=wind+delta;
      vec3 q=p*vec3(.0028,.0045,.0038);
      q.x+=sin(p.z*.024+p.y*.012)*.09;
      vec4 a=noise3(q);
      vec3 warp=a.bra-.5;
      vec4 b=noise3(p*.014+warp*.18-advection*.007);
      float billow=a.r+.46*(b.r-.5);
      if(top>.0 && stepScale<1.1) billow+=top*.153*(noise3(p*.059+b.gbr*.23).r-.5);
      float localY=delta.y+warp.z*24.;
      float nearBias=1.-smoothstep(13.,95.,t);
      float ceilingCloud=smoothstep(ceiling-20.,ceiling+26.,localY);
      float bed=smoothstep(floorLevel-25.,floorLevel+19.,localY);
      float fill=1.-bed+ceilingCloud;
      float clouds=billow+fill*.42-.693+.032*storm-.09*nearBias;
      // The turbulent belt is stretched along latitude, then bent by local eddies.
      float lane=sin(p.z*.055+a.b*3.5+time*.13);
      float density=clouds+.05*lane;
      float fog=max(density,0.)*.53;
      if(fog>.001){
        float normal=clamp(a.g*.61+b.g*.39,0.,1.);
        float lit=clamp(normal*1.9-.32-.59*fill+.15*top+.23*max(0.,-rd.y),0.,1.);
        float striped=smoothstep(-.63,.86,lane+warp.y);
        vec3 tint=mix(cloud,belt,striped*(.45+.29*top));
        vec3 cloudColor=mix(shade,tint,lit);
        cloudColor+=cloud*pow(normal,3.)*.24;
        cloudColor*=1.-.50*storm;
        cloudColor+=cloud*max(0.,normal-.47)*.31*storm;
        cloudColor+=vec3(.25,.39,.69)*storm*.028/(s*s+.048);
        cloudColor+=vec3(1.,.77,.53)*top*.005/(s*s+.014);
        vec3 c=cloudColor;
        if(flash>0.) c+=vec3(.52,.68,1.)*flash*1150./(dot(delta-strike,delta-strike)+1300.);
        float mist=1.-exp(-t*.0038);
        c=mix(c,bg,mist*.52);
        float alpha=1.-exp(-fog*stepSize*smoothstep(3.,36.,t));
        result+=transmit*alpha*c;
        transmit*=1.-alpha;
      }
      if(transmit<.016)break;
    }
    return result+bg*transmit;
  }

  void main(){
    vec3 rd=axes*normalize(vec3((vUv*2.-1.)*focal,-1.));
    float ice=step(1.5,planet);
    float storm=smoothstep(.06,.22,depth);
    float top=1.-storm;
    vec3 sun=normalize(vec3(-.48,mix(.078,.245,storm),-1.));
    float s=distance(rd,sun);
    float horizon=exp(-max(0.,rd.y)*10.);
    vec3 haze=mix(cloud,belt,.46);
    vec3 bg=mix(sky,haze,horizon)+vec3(1.,.84,.66)*(.009/(s*s+.015));
    bg+=.32*exp(-s*23.)+1.-smoothstep(.018,.022,s);
    ${planet === 3 ? 'if(top>0.) bg=neptuneSky(rd,s);' : ''}
    // Oblique ring plane seen from the upper atmosphere. Several fine
    // optical-depth bands on Saturn, very narrow dark arcs on Uranus.
    if((planet==1.||planet==2.) && top>.0){
      vec3 pole=vec3(planet==1.?-.17:.31,.75,.79);
      float denom=dot(pole,rd);
      float dist=-pole.y/min(-.01,denom);
      float r=length(vec3(0.,1.,0.)+rd*dist);
      float bands=smoothstep(1.34,1.39,r)*(1.-smoothstep(2.23,2.24,r));
      float line=sin(r*112.)*.12+sin(r*51.)*.07+sin(r*310.)*.09;
      bands*=1.-.94*step(1.942,r)*step(r,2.018);
      bands*=1.-.41*step(r,1.54);
      bands*=1.-.36*step(2.018,r);
      // Filter the three narrow Uranian rings over each pixel footprint
      // so they stay continuous even on the low resolution target.
      float cycle=r*16.393;
      float width=clamp(.58*fwidth(cycle),.022,.38);
      float arc=abs(fract(cycle+.25)-.5);
      float iceRings=(1.-smoothstep(.11-width,.11+width,arc))*step(30.75,cycle)*step(cycle,33.75);
      vec3 band=mix(vec3(.93,.76,.57),vec3(.88,.94,.99),ice)+line;
      bg=mix(bg,band,mix(bands*.84,iceRings*.56,ice)*smoothstep(.012,.13,rd.y));
    }
    vec3 under=mix(shade*.36,cloud*.72,exp(-abs(rd.y)*8.)*.65);
    under+=vec3(.43,.53,.81)*(.035/(s*s+.11));
    bg=mix(bg,under,storm);
    float transition=${planet === 3 ? 'smoothstep(.123,.167,depth)' : 'smoothstep(.112,.162,depth)'};
    vec3 rgb=vec3(0.);
    if(transition<1.) rgb=${planet === 0 ? 'greatRedSpot' : 'cyclone'}(rd,bg,.004/(s*s+.01));
    float deep=smoothstep(.32,.42,depth);
    if(transition>0. && deep<1.) rgb=mix(rgb,interior(rd,bg,s,storm),transition);
    if(deep>0.) rgb=mix(rgb,currentsAt(rd),deep);
    rgb=rgb*1.12-.054;
    rgb*=1.-.26*dot(vUv-.5,vUv-.5);
    gl_FragColor=vec4(rgb,1.);
  }`

// Fine condensate trails orbit the fixed shaft. The arc drifts faster
// near the core. Fade the near ends before they reach the cockpit.
function gusts(uniforms) {
  const neptune = uniforms.planet.value === 3
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, neptune ? 8 : 5))
  geometry.instanceCount = 420
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform vec3 center;
      uniform vec2 radii;
      uniform float time;
      varying float alpha;
      void main(){
        float k=float(gl_InstanceID);
        float seed=fract(k*.619);
        float radius=.17+.77*fract(k*.3981);
        float speed=.38/(.37+radius);
        float theta=k*2.4+speed*time-(1.-uv.x)*(.08+.35*seed);
        vec2 offset=radii*radius*vec2(cos(theta),sin(theta));
        float y=82.*(fract(k*.731)-.5)+3.*sin(3.*theta+k);
        y+=(uv.y-.5)*(.035+.14*seed);
        vec3 p=center+vec3(offset.x,y,offset.y);
        float d=distance(p,cameraPosition);
        alpha=smoothstep(6.,19.,d)*(1.-smoothstep(39.,81.,d));
        alpha*=sin(uv.x*3.14159)*(.12+.32*seed);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec3 cloud;
      varying float alpha;
      void main(){gl_FragColor=vec4(cloud,alpha);}`,
    ...(neptune && neptuneGusts),
  })
  const trails = new T.Mesh(geometry, material)
  trails.frustumCulled = false
  return trails
}

// Precipitation follows a moving volume centred on the craft. The near-field
// crystals and droplets are rendered at canvas resolution, in front of haze.
function precipitation(ice, currents) {
  const points = new Float32Array(2200 * 3)
  for (let i = 0; i < points.length; i++) points[i] = Math.random() * 90 - 45
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(points, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      offset: { value: vec(0, 0, 0) },
      rain: { value: 0 },
      thermal: { value: 0 },
      mantle: { value: 0 },
      ice: { value: +ice },
      currents: { value: currents },
      boost: { value: 0 },
    },
    vertexShader: `
      uniform float rain,thermal,mantle,ice,boost;
      uniform vec3 currents,offset;
      varying vec3 tint;
      varying float shine,crystal,stretch;
      void main(){
        crystal=ice*mantle;
        vec3 p=mod(position+offset-cameraPosition+45.,90.)-45.;
        vec3 eye=mat3(viewMatrix)*p;
        gl_Position=projectionMatrix*vec4(eye,1.);
        float seed=fract(position.x*76.);
        float alpha=smoothstep(1.,7.,length(p))*(1.-smoothstep(26.,44.,length(p)));
        shine=alpha*(.37+.67*rain+.71*mantle+.70*thermal)*(.43+.47*seed);
        tint=mix(vec3(.94,.96,1.),currents,thermal);
        stretch=rain*.65+boost*.31;
        gl_PointSize=clamp((55.+seed*130.)/max(-eye.z,2.),1.,26.)*(.8+crystal);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying float shine,crystal,stretch;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        p.x=(p.x+p.y*stretch*.66)*(1.+stretch*3.);
        float size=length(p);
        float glow=pow(max(0.,1.-size),3.);
        float facet=1.-smoothstep(.23,.32,abs(p.x)*1.46+abs(p.y));
        float spike=exp(-min(abs(p.x),abs(p.y))*40.)*max(0.,1.-size);
        gl_FragColor=vec4(tint,shine*(glow+crystal*(facet*.73+spike*.65)));
      }`,
  })
  const obj = new T.Points(geometry, material)
  obj.frustumCulled = false
  return obj
}

// Helium separation in hydrogen-rich giants, possible carbon precipitation
// in the ice giants. Particle scales are exaggerated to make drift legible.
function condensates(ice) {
  const geometry = ice ? new T.OctahedronGeometry(1) : new T.IcosahedronGeometry(1, 1)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { fall: { value: 0 }, opacity: { value: 0 }, ice: { value: +ice } },
    vertexShader: `
      uniform float fall,opacity,ice;
      varying vec3 n,eye;
      varying float visibility;
      void main(){
        vec3 seed=instanceMatrix[3].xyz;
        vec3 drift=vec3(.42,2.+.11*abs(seed.x),.13)*fall;
        vec3 center=mod(seed-cameraPosition-drift+28.,56.)-28.;
        float rotation=fall+seed.x;
        mat2 spin=mat2(cos(rotation),sin(rotation),-sin(rotation),cos(rotation));
        vec3 p=position;
        p.xz=spin*p.xz;
        p.y*=1.35;
        p*=.026+.135*fract(seed.z);
        eye=center+p;
        n=normal;
        n.xz=spin*n.xz;
        float fade=length(center);
        visibility=opacity*smoothstep(2.,7.,fade)*(1.-smoothstep(18.,28.,fade));
        gl_Position=projectionMatrix*viewMatrix*vec4(eye+cameraPosition,1.);
      }`,
    fragmentShader: `
      uniform float ice;
      varying vec3 n,eye;
      varying float visibility;
      void main(){
        vec3 r=reflect(normalize(eye),normalize(n));
        float rim=1.-max(0.,dot(-normalize(eye),normalize(n)));
        vec3 top=mix(vec3(1.,.72,.46),vec3(.56,.93,1.),ice);
        vec3 c=mix(vec3(.025,.06,.14),top,smoothstep(-.25,.45,r.y));
        c+=.7*pow(rim,3.)+.67*pow(max(dot(r,normalize(vec3(-.43,.31,-.89))),0.),6.);
        gl_FragColor=vec4(c,visibility*(.57+.37*rim));
      }`,
  })
  const particles = new T.InstancedMesh(geometry, material, ice ? 520 : 340)
  const matrix = new T.Matrix4()
  for (let i = 0; i < particles.count; i++)
    particles.setMatrixAt(
      i,
      matrix.makeTranslation(Math.random() * 56 - 28, Math.random() * 56 - 28, Math.random() * 56 - 28),
    )
  particles.frustumCulled = false
  return particles
}

// Trace particles over a short interval in world space. Most rise and
// curl, while helium-rich droplets settle in Saturn's metallic layer.
function thermalTraces(uniforms) {
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
  geometry.instanceCount = 1800
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms,
    vertexShader: `
      uniform float time,depth,planet;
      uniform vec3 currents;
      varying vec3 tint;
      varying vec2 trail;
      varying float shine;
      void main(){
        float id=float(gl_InstanceID);
        vec3 seed=fract((id+1.)*vec3(.75487767,.56984029,.452169));
        float grain=fract(id*.37743);
        float lengthScale=fract(id*.31831);
        float helium=step(.33,seed.z)*float(planet==1.);
        float lag=(1.-uv.x)*(.11+.34*lengthScale*lengthScale);
        float speed=.65+.3*lengthScale;
        float angle=id*2.4+time*speed;
        float rise=mix(4.+seed.x*4.,-7.-seed.x*6.,helium);
        vec3 drift=vec3(5.*cos(angle),rise*time,6.*sin(angle));
        drift.xz*=1.-.76*helium;
        vec3 local=mod(seed*132.+drift-cameraPosition+66.,132.)-66.;
        float d=length(local);
        float spin=speed*(1.-helium*.76);
        vec3 v=vec3(-5.*sin(angle)*spin,rise,6.*cos(angle)*spin);
        local-=lag*v;
        vec3 right=cross(local,v);
        float width=.09+.21*grain;
        local+=right/max(1.,length(right))*(uv.y-.5)*width;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*local,1.);
        float fade=smoothstep(6.,17.,d)*(1.-smoothstep(34.,61.,d));
        float zone=smoothstep(.45,.62,depth);
        float pulse=.5+.5*sin(time*2.+id);
        shine=fade*zone*(.37+grain*grain)*(.73+1.11*pulse);
        tint=mix(currents,vec3(1.,.95,.81),grain*grain);
        tint=mix(tint,vec3(.62,.86,1.),helium*.85);
        trail=uv;
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 trail;
      varying float shine;
      void main(){
        float core=1.-abs(trail.y*2.-1.);
        float alpha=sin(trail.x*3.14159)*trail.x*(.20+core*core);
        gl_FragColor=vec4(tint,shine*alpha);
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

function discharge() {
  const positions = []
  function branch(x, y, z, length, angle, n, secondary) {
    for (let i = 0; i < n; i++) {
      const step = length / n
      const a = angle + (Math.random() - 0.5) * 1.9
      const dx = Math.sin(a) * step,
        dy = -Math.cos(a) * step,
        dz = (Math.random() - 0.5) * step
      positions.push(x, y, z, x + dx, y + dy, z + dz)
      x += dx
      y += dy
      z += dz
      if (!secondary && i % 9 === 4)
        branch(x, y, z, 8 + Math.random() * 17, a * 0.5 + (i % 2 ? -0.95 : 0.95), 12, true)
    }
  }
  branch(0, 52, 0, 127, 0.14, 70, false)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  return new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({
      color: 0xcee4ff,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
}

export function createAbyss(body) {
  const planet = Object.keys(palettes).indexOf(body.id)
  const [shade, cloud, belt, sky, currents] = palettes[body.id].map(color)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(55, 1, 0.1, 2500)
  const effect = new T.Scene()
  const volume = cloudVolume()
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false })
  const plane = new T.PlaneGeometry(2, 2)
  const site = stormSites[body.id]
  const core = coreSite(body.id)
  const dynamo = createDynamo(scene, effect, body.id, volume, core)
  const uniforms = {
    center: { value: vec(site.x, -site.depth * 1250, site.z) },
    radii: { value: new T.Vector2(site.rx, site.rz) },
    axes: { value: new T.Matrix3() },
    origin: { value: camera.position },
    nucleus: { value: new T.Vector4(core.x, core.y, core.z, core.radius) },
    focal: { value: new T.Vector2() },
    depth: { value: 0 },
    time: { value: 0 },
    flash: { value: 0 },
    planet: { value: planet },
    stepScale: { value: 1 },
    bolt: { value: vec(0, 0, 0) },
    field: { value: volume },
    shade: { value: shade },
    cloud: { value: cloud },
    belt: { value: belt },
    sky: { value: sky },
    currents: { value: currents },
  }
  const bolts = planet === 0 ? jovianLightning(uniforms.center.value) : null
  if (bolts) scene.add(bolts.mesh)
  const volumePass = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: fullscreen,
      fragmentShader: clouds(planet),
    }),
  )
  volumePass.frustumCulled = false
  effect.add(volumePass)
  const backdrop = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: { frame: { value: target.texture } },
      vertexShader: fullscreen,
      fragmentShader: `
      uniform sampler2D frame;
      varying vec2 vUv;
      void main(){
        ${planet === 3 ? `
        // A separable 1:2:1 kernel from four bilinear samples smooths
        // the stratified ray offsets without blurring the icy rim.
        vec2 d=.5/vec2(textureSize(frame,0));
        vec3 rgb=.25*(texture2D(frame,vUv+d).rgb+texture2D(frame,vUv-d).rgb+
          texture2D(frame,vUv+vec2(-d.x,d.y)).rgb+texture2D(frame,vUv+vec2(d.x,-d.y)).rgb);
        ` : `
        vec2 d=.71/vec2(textureSize(frame,0));
        vec3 rgb=texture2D(frame,vUv).rgb*.32;
        rgb+=.17*(texture2D(frame,vUv+d).rgb+texture2D(frame,vUv-d).rgb+
          texture2D(frame,vUv+vec2(-d.x,d.y)).rgb+texture2D(frame,vUv+vec2(d.x,-d.y)).rgb);
        `}
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor=vec4(rgb+(.5-grain)*.009,1.);
      }`,
    }),
  )
  backdrop.frustumCulled = false
  backdrop.renderOrder = -100
  const drops = precipitation(planet >= 2, currents),
    lightning = discharge()
  // Neptune's mantle has its own diamond rain in the descent scene.
  const hail = planet === 3 ? null : condensates(planet >= 2)
  const trails = gusts(uniforms)
  const traces = thermalTraces(uniforms)
  scene.add(backdrop, drops, lightning, trails, traces)
  if (hail) scene.add(hail)
  const size = new T.Vector2()
  let budget = 0,
    coarse = false,
    quality = 'auto'
  scene.onBeforeRender = (renderer) => {
    const previous = renderer.getRenderTarget()
    renderer.getDrawingBufferSize(size)
    const high = quality === 'high'
    const low = quality === 'low' || (!high && coarse)
    uniforms.stepScale.value = low ? 1.44 : 1
    const pixels = high ? 550000 : low ? 43500 : 177000
    const scale = Math.min(high ? 1 : 0.74, Math.sqrt(pixels / (size.x * size.y)))
    target.setSize(Math.max(1, Math.round(size.x * scale)), Math.max(1, Math.round(size.y * scale)))
    renderer.setRenderTarget(target)
    renderer.render(effect, camera)
    renderer.setRenderTarget(previous)
  }
  let electricalTime = 0
  let time = 0,
    lastStrike = -10,
    nextStrike = 0
  function update(dt, input) {
    const { depth = 0, x = 0, z = 0, yaw = 0, pitch = 0, aspect = 1, boost = false } = input
    quality = input.quality ?? quality
    time += dt
    // Hysteresis avoids reallocating targets when the frame time oscillates.
    budget = clamp(budget + (dt > 0.053 ? 1 : dt < 0.023 ? -1 : 0), 0, 10)
    if (budget >= 6) coarse = true
    if (budget === 0) coarse = false
    camera.position.set(x, -depth * 1250, z)
    camera.rotation.set(pitch, -yaw, 0, 'YXZ')
    if (camera.aspect !== aspect) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
    input.view?.(camera)
    camera.updateMatrixWorld()
    const extent = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom
    uniforms.focal.value.set(aspect * extent, extent)
    uniforms.axes.value.setFromMatrix4(camera.matrixWorld)
    uniforms.depth.value = depth
    dynamo.update(time, depth, coarse && quality === 'auto' ? 'low' : quality, !!input.scan)
    uniforms.time.value = time
    const range = Math.hypot((x - site.x) / site.rx, (z - site.z) / site.rz)
    const offset = Math.abs(site.depth - depth) * 1250
    traces.visible = depth > 0.45
    trails.visible = range < 2.2 && offset < 126
    const nearby = (1 - smooth(range, 0.65, 1.1)) * (1 - smooth(offset, 28, 64))
    const activity = Math.max(nearby * 0.88, smooth(depth, 0.11, 0.21) * (1 - smooth(depth, 0.31, 0.42)))
    const inSpot = !!bolts && depth < 0.15
    if (bolts) {
      electricalTime = input.chaseTime ?? electricalTime + dt
      bolts.mesh.visible = false
    }
    if (!inSpot && activity > 0.38 && time >= nextStrike) {
      lastStrike = time
      nextStrike = time + 3.1 + Math.random() * 3.2
      const angle = yaw + (Math.random() > 0.5 ? 1 : -1) * (0.19 + Math.random() * 0.31)
      const scale = nearby > 0.38 ? 0.32 : 1
      lightning.position
        .set(Math.sin(angle) * 107 * scale, scale < 1 ? -2.8 : 4, -Math.cos(angle) * 107 * scale)
        .add(camera.position)
      lightning.scale.setScalar(scale)
      if (Math.random() > 0.5) lightning.scale.x *= -1
      uniforms.bolt.value.copy(lightning.position)
    }
    const age = time - lastStrike
    const strength = activity * smooth(age, 0, 0.15) * (1 - smooth(age, 0.2, 0.84))
    uniforms.flash.value = inSpot ? bolts.update(electricalTime, uniforms.bolt.value) : strength
    lightning.visible = !inSpot && strength > 0.005
    lightning.material.opacity = strength * 0.86
    // Integrate the changing drift. Multiplying the current speed by total
    // flight time would make particles jump during late layer crossings.
    const particles = drops.material.uniforms
    const rain = smooth(depth, 0.06, 0.21) * (1 - smooth(depth, 0.32, 0.48))
    const thermal = smooth(depth, 0.72, 0.94)
    const drift = particles.offset.value
    drift.x -= (3 + 11 * rain) * dt
    drift.y += (6 * thermal - 4 - 9 * rain) * dt
    drift.z -= dt
    particles.rain.value = rain
    particles.thermal.value = thermal
    const mantle = smooth(depth, 0.43, 0.6) * (1 - smooth(depth, 0.79, 0.9))
    if (hail) particles.mantle.value = mantle
    else drops.geometry.setDrawRange(0, Math.round(drops.geometry.attributes.position.count * (1 - 0.7 * mantle)))
    particles.boost.value = Number(boost)
    if (!hail) return
    const lowerLimit = planet === 0 ? smooth(depth, 0.56, 0.69) : smooth(depth, 0.76, 0.85)
    const opacity = smooth(depth, 0.36, 0.5) * (1 - lowerLimit)
    hail.visible = opacity > 0.001
    hail.material.uniforms.opacity.value = opacity
    hail.material.uniforms.fall.value = time
  }
  function dispose() {
    scene.onBeforeRender = () => {}
    target.dispose()
    dynamo.dispose()
    bolts?.dispose()
    volume.dispose()
    plane.dispose()
    drops.geometry.dispose()
    trails.geometry.dispose()
    trails.material.dispose()
    traces.geometry.dispose()
    traces.material.dispose()
    hail?.dispose()
    hail?.geometry.dispose()
    hail?.material.dispose()
    lightning.geometry.dispose()
    for (const mesh of [drops, lightning, backdrop, volumePass]) mesh.material.dispose()
    scene.clear()
    effect.clear()
  }
  update(0, {})
  return { scene, camera, update, dispose, core }
}
