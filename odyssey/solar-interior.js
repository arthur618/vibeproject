import * as T from 'three'
import { fusionCenter } from './light-flight.js'

// Four independently seeded, smooth, periodic displacement fields. Store
// them together so each sample can displace the next in all three axes.
let eddies
function turbulence() {
  const size = 48
  if (!eddies) {
    let seed = 719
    const cells = new Uint8Array(8 ** 3 * 4)
    for (let i = 0; i < cells.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      cells[i] = seed >>> 24
    }
    const sample = (x, y, z, c) => cells[4 * ((x & 7) + 8 * (y & 7) + 64 * (z & 7)) + c]
    const t = Array.from({ length: size }, (_, i) => T.MathUtils.smoothstep(i % 6, 0, 6))
    const lerp = T.MathUtils.lerp
    eddies = new Uint8Array(size ** 3 * 4)
    let i = 0
    for (let z = 0; z < size; z++)
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const a = Math.floor(x / 6),
            b = Math.floor(y / 6),
            c = Math.floor(z / 6)
          for (let k = 0; k < 4; k++) {
            const row = (v, w) => lerp(sample(a, v, w, k), sample(a + 1, v, w, k), t[x])
            const slice = (w) => lerp(row(b, w), row(b + 1, w), t[y])
            eddies[i++] = lerp(slice(c), slice(c + 1), t[z])
          }
        }
  }
  const map = new T.Data3DTexture(eddies, size, size, size)
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

const screen = `
  varying vec2 uv0;
  void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`

const field = `
  precision highp sampler3D;
  uniform sampler3D eddy;
  uniform vec4 focus;
  uniform float seconds,depth,ratio,pulse,extent,burst,front;
  uniform mat3 axes;
  varying vec2 uv0;
  vec3 direction(){
    return axes*normalize(vec3((uv0*2.-1.)*vec2(ratio,1.)*extent,-1.));
  }
  mat2 spin(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  vec4 flow(vec3 p){return texture(eddy,p)-.5;}
  float grain(){return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));}
`

// Farther into the Sun, overturning plumes give way to cooler false-colour
// sheets. Each cell has a fast, narrow updraft and a wide, slower return.
const plasma =
  field +
  `
  uniform int steps;
  void main(){
    vec3 rd=direction(),ro=cameraPosition-focus.xyz;
    float rad=smoothstep(.54,.69,depth),core=smoothstep(.76,.95,depth);
    vec3 dark=mix(vec3(.095,.008,.021),vec3(.013,.012,.071),rad);
    dark=mix(dark,vec3(.053,.006,.036),core);
    vec3 fire=mix(vec3(1.5,.22,.014),vec3(.22,.15,1.1),rad);
    fire=mix(fire,vec3(.88,.078,.052),core);
    vec3 cap=mix(vec3(1.6,1.1,.24),vec3(1.18,.37,.9),rad);
    cap=mix(cap,vec3(1.45,.54,.11),core);
    vec3 light=vec3(0.);
    float trans=1.,dt=1./float(steps),noise=grain();
    float time=seconds*.017;
    float toward=dot(rd,-ro)/max(1.,length(ro));
    for(int i=0;i<32;i++){
      if(i>=steps || trans<.035)break;
      float f=(float(i)+.31+.38*fract(noise+.618*float(i)))*dt;
      float t=12.+f*(84.+f*168.);
      vec3 p=ro+rd*t;
      vec3 q=p*vec3(.00184,.0012,.00184);
      q.y+=.21;
      vec4 roll=flow(q+vec3(.16,time*.23,.0));
      vec3 u=q+vec3(.06*roll.y,-.48*time+.17*sin(roll.x*5.-time*3.),.045*roll.z);
      u.z+=rad*(.162*sin(p.y*.021+p.x*.007)+time*.44);
      vec4 cell=flow(u*2.32+.16*roll.bga);
      vec4 w=flow(u*5.91+.12*cell.gab+.21*roll.bga+vec3(time,.0,-time*.28));
      float phase=mix(roll.x*3.8+cell.x*1.8,2.*roll.b+.062*p.y+.017*p.x+cell.a,rad);
      float ridge=sin(phase*2.2+.53*w.g);
      float slab=roll.g*.97+cell.z*.86+w.a*.31+.48*ridge;
      float density=smoothstep(-.18,.62,slab)*smoothstep(12.,44.,t);
      float alpha=1.-exp(-density*(84.+336.*f)*dt*.027);
      float rim=exp(-abs(slab-.14)*8.);
      float knots=smoothstep(-.14,.44,.66*cell.y+.6*roll.w+.45*w.x);
      float burn=.17+.90*knots+rim*(.31+.34*ridge);
      vec3 c=dark+fire*burn*burn+cap*knots*(rim+.32*knots);
      c+=vec3(.043,.8,1.)*rad*(1.-core)*smoothstep(.15,.43,roll.z)*rim;
      light+=trans*alpha*c;
      trans*=1.-alpha;
    }
    light+=trans*(dark+fire*.15);
    light*=1.-rad*(.14+.57*core*max(0.,toward));
    gl_FragColor=vec4(1.-exp(-light*1.52),1.);
  }`

// Resolve fine folds on the far side of the flow even when the volume
// buffer is downsampled. These are sampled in world space for parallax.
export const deepLight =
  field +
  `
  uniform sampler2D clouds;
  vec3 interior(vec3 ray){
    float rad=smoothstep(.54,.69,depth),core=smoothstep(.76,.94,depth);
    vec3 eye=cameraPosition-focus.xyz;
    float dist=-dot(ray,eye)/focus.w;
    float impact=length(eye/focus.w+ray*max(0.,dist));
    float hot=smoothstep(.70,.84,depth)*(1.-smoothstep(.68,1.31,impact));
    vec3 p=eye*.56+ray*137.;
    float t=seconds*.023;
    vec3 q=p*mix(vec3(.0017,.0011,.0017),vec3(.0012,.002,.0014),rad);
    if(hot>0.){
      // Follow the front of the reaction cloud and sweep through to the
      // far side once inside. Project across a soft chord to avoid a limb.
      vec3 nearP=eye/focus.w+ray*max(.55,dist-.63);
      nearP.xy=spin(.48)*nearP.xy;
      nearP.xz=spin(t*.67+.76*length(nearP)-.71*nearP.y)*nearP.xz;
      q=mix(q,nearP*.42,hot);
    }
    vec4 a=flow(q+vec3(.0,-t*.25,.0));
    vec4 b=flow(2.3*q+.21*a.gba+vec3(.0,-t,.0));
    vec4 w=flow(q*5.5+.21*b.bra+.22*a.agr+vec3(-.37*t,.0,t));
    vec4 f=flow(q*13.+.18*w.bga+.04*b.xzy);
    vec4 g=flow(q*32.+f.agr*.22+w.abr*.13+vec3(t*.86,0.,-t*.56));
    float ribbon=mix(p.x*.041+p.z*.05,p.y*.061+p.x*.019,rad);
    ribbon=mix(ribbon,q.y*6.+q.z*4.,hot)+a.x*4.8+b.y*2.3+w.r*.69+f.b*.25+g.x*.11;
    float fold=sin(ribbon*2.7+.52*a.b-t*3.5);
    float beam=exp(-abs(fold)*6.);
    float thread=exp(-abs(sin(ribbon*11.+w.b*4.+f.x*1.3))*5.);
    float high=smoothstep(-.28,.47,.53*a.w+.57*b.w+.51*w.a+.23*f.z);
    vec3 c=texture2D(clouds,uv0).rgb;
    float lace=sin(3.7*w.x+4.8*f.g+1.4*g.b);
    float detail=1.-smoothstep(.035,.16,length(fwidth(q)));
    thread*=detail;
    float brighten=high*(.14+.85*thread)*(.19+beam)*(1.+f.g);
    c*=.96+(.107*fold+.28*w.y+.12*f.r+.08*g.w+.063*lace)*detail;
    vec3 hue=mix(vec3(1.,.53,.08),mix(vec3(.29,.74,1.),vec3(.95,.33,1.),a.z+.5),rad);
    hue=mix(hue,vec3(1.,.42,.1),core);
    c+=hue*brighten;
    c+=hue*high*high*(.54+.5*thread)*smoothstep(.08,.37,w.b+f.a*.41);
    if(hot>0.){
      float fusionVein=detail*exp(-abs(lace)*6.);
      c+=hot*vec3(1.,.78,.32)*(.59*fusionVein+.74*thread)*high;
      c*=1.-hot*.29*detail*smoothstep(.05,.4,f.r+.34*g.y+.47*a.w);
    }
    // A single ripple follows the energy release outwards in world space.
    if(front>0. && dist>0.){
      float rim=abs(impact-front+.061*a.b+.026*b.x+.011*w.z);
      c+=burst*vec3(.69,.77,1.)*(.41*exp(-rim*25.)+.11*exp(-rim*5.));
    }
    c*=1.-.31*dot(uv0-.5,uv0-.5);
    c+=vec3(.18,.63,1.)*pulse*exp(-abs(length((uv0-.5)*vec2(ratio,1.))-.31)*120.);
    return c+(.5-grain())*.022;
  }`

// Integrate emission only along the part of each ray crossing the fusion
// region. The entry point follows the eye through the centre. No solid
// sphere or opaque boundary is rendered. Hot knots wind in opposite senses.
const fusion =
  field +
  `
  uniform int layers;
  void main(){
    vec3 rd=direction(),ro=(cameraPosition-focus.xyz)/focus.w;
    float nearT=-dot(rd,ro);
    float impact=length(ro+rd*nearT);
    float chord=sqrt(max(0.,2.56-impact*impact));
    float start=max(0.,nearT-chord),endT=nearT+chord;
    if(endT<=start)discard;
    float stepT=(endT-start)/float(layers);
    float k=seconds*.19;
    float trans=1.;
    float t=start+stepT*(.29+.42*grain());
    vec3 color=vec3(0.);
    for(int i=0;i<28;i++){
      if(i>=layers || trans<.017)break;
      vec3 p=ro+t*rd;
      t+=stepT;
      float r=length(p);
      p.xy=spin(.48)*p.xy;
      p.xz=spin(k*.4+1.36*r-.84*p.y)*p.xz;
      vec3 u=p*.166+vec3(.38,.34,.45);
      vec4 a=flow(u+vec3(0.,-.061*k,0.));
      vec4 b=flow(u*2.3+.16*a.gba+vec3(-.16*k,.0,.0));
      vec4 c=flow(u*5.8+.16*b.gra+.18*a.bgr);
      float r0=r-.39*a.g-.22*b.a-.091*c.y-.032*sin(k*4.);
      float envelope=1.-smoothstep(.41,1.15,r0);
      float ripple=sin(12.*r0+3.5*p.y+2.3*b.y-2.*k);
      float border=exp(-abs(r0-.85)*12.);
      float alpha=1.-exp(-stepT*(envelope*2.7+border)*smoothstep(.01,.28,t));
      float cell=smoothstep(-.34,.4,a.r*.75+b.g*.84+c.x*.47);
      float heat=cell*cell*(1.2+ripple*.58)+.09+border*.18+.19*envelope;
      float flash=exp(-abs(r0-.74-.37*sin(k*2.+3.7*a.g))*12.);
      heat+=flash*(.19+cell*.63)+pulse*.15+burst*(.17+border*.56);
      vec3 fire=vec3(.95,.18,.012)*heat+vec3(1.,.82,.29)*heat*heat;
      fire+=vec3(.78,.97,1.)*smoothstep(1.1,2.3,heat);
      color+=trans*alpha*fire;
      trans*=1.-alpha;
    }
    float alpha=1.-trans;
    color=1.-exp(-color*1.4/max(.001,alpha));
    gl_FragColor=vec4(color,alpha*smoothstep(.70,.84,depth));
  }`

// Streams of energy leaving local reaction sites fan into fine tendrils.
// Trace their shape in three dimensions so nearby strands cross the eye.
const ejections = `
  uniform vec4 focus;
  uniform float seconds,burst,depth;
  varying vec3 tint;
  varying float power,across;
  vec3 path(float id,float t,vec3 n,vec3 x,vec3 y){
    float seed=fract(id*.613);
    float a=t*3.+id*1.779+seconds*.2;
    float bend=t*(.53+.68*seed);
    float ripple=.057*sin(a*2.7-seconds*.34+id*.03);
    return (.39+t*(1.24+seed*1.8))*n+
      (cos(a)*bend+ripple)*x+(sin(a)*bend+ripple)*y;
  }
  void main(){
    float id=float(gl_InstanceID);
    float group=floor(id/11.);
    float az=group*2.39996+.047*seconds;
    float h=fract(group*.603)*1.98-.99;
    float r=sqrt(1.-h*h);
    vec3 n=vec3(r*cos(az),h,r*sin(az));
    vec3 x=vec3(-sin(az),0.,cos(az)),y=cross(n,x);
    float seed=fract(id*.7723);
    n+=x*(seed-.5)*.19+y*(fract(id*.431)-.5)*.21;
    float t=uv.x;
    float key=group+seed*.083;
    vec3 local=path(key,t,n,x,y),delta=path(key,t+.01,n,x,y)-local;
    vec3 eye=(cameraPosition-focus.xyz)/focus.w;
    vec3 ray=local-eye;
    vec3 closest=eye+ray*clamp(-dot(ray,eye)/max(.001,dot(ray,ray)),0.,1.);
    float fade=mix(.16,1.,smoothstep(.31,.83,length(closest)));
    float glow=step(.91,seed);
    float width=mix(.0038+.008*seed,.083,glow);
    across=uv.y*2.-1.;
    vec3 side=cross(ray,delta);
    width=max(width,.003*length(ray));
    local+=across*width*side/max(.0001,length(side));
    gl_Position=projectionMatrix*viewMatrix*vec4(focus.xyz+local*focus.w,1.);
    float bead=exp(-abs(fract(.64*t-seconds*.28+group*.239+seed*.19)-.5)*16.);
    power=fade*smoothstep(.69,.85,depth)*smoothstep(.04,.45,length(ray));
    power*=smoothstep(.08,.32,t)*(1.-smoothstep(.33,.99,t))*(1.-glow*.58);
    power*=.094+.39*bead+.12*burst;
    tint=mix(vec3(1.,.27,.055),vec3(1.,.88,.53),seed*.63+bead*.31);
  }`

// Loops turn back on themselves near the photosphere. Individual parcels
// move rapidly through the stem before spilling over the rim of a cell.
const overturn = `
  uniform float seconds,depth;
  varying vec3 tint;
  varying float power,across;
  vec3 path(float t,float id,float band,float phase){
    float a=6.283185*t;
    float h=-cos(a);
    float tilt=id*3.53+.22*seconds+band*.29;
    float angle=tilt+sin(a)*1.24+h*.41;
    float r=16.-sin(a)*11.+band*4.;
    vec2 xz=vec2(cos(angle),sin(angle))*r+vec2(5.*sin(h*1.8+phase),6.*cos(h*2.6+phase));
    return vec3(xz.x,42.*h+5.*cos(angle*2.+phase),xz.y);
  }
  void main(){
    float i=float(gl_InstanceID),id=floor(i/13.);
    float seed=fract(i*.7537),band=seed-.5;
    vec3 origin=fract(vec3(.8191725,.6710436,.5497005)*(id+.23))*256.;
    vec3 base=mod(origin-cameraPosition+128.,256.)-128.;
    float phase=id+seconds*.34+band*.47;
    float t=uv.x;
    vec3 point=path(t,id,band,phase);
    vec3 tangent=path(t+.005,id,band,phase)-point;
    vec3 pin=base+point;
    vec3 side=cross(pin,tangent);
    across=2.*uv.y-1.;
    float plume=step(.93,seed);
    float width=mix(.24+.34*seed,4.6,plume);
    pin+=side*width*across/max(.001,length(side));
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*pin,1.);
    float wave=fract(1.+t-seconds*(.106+.042*fract(id*.67))+id*.491+band*.072);
    float bead=exp(-abs(wave-.5)*19.);
    float rise=sin(t*6.283185);
    power=smoothstep(.29,.41,depth)*(1.-smoothstep(.51,.66,depth));
    power*=smoothstep(9.,27.,length(pin))*(1.-smoothstep(87.,126.,length(base)));
    power*=(.119+.54*bead)*(1.-.45*plume)*(.73+.27*rise);
    tint=mix(vec3(.97,.18,.078),vec3(1.,.83,.21),.42+.36*rise+.21*bead);
  }`

// Light travels one straight leg at a time, changing direction at each
// scattering site. The broad and narrow strips share a moving wavefront.
const scatter = (knots) => `
  uniform float seconds,depth;
  ${knots ? 'varying vec2 corner;' : ''}
  varying vec3 tint;
  varying float power,across;
  vec3 site(float k,float id){
    vec3 dir=sin((id+42.)*vec3(11.23,2.97,7.12)+k*vec3(1.253,.734,.917));
    vec3 d=sin(id*12.+k*vec3(2.63,5.721,4.312));
    return 13.*dir+7.*d+vec3(0.,k*2.7-16.,0.);
  }
  void main(){
    float i=float(gl_InstanceID),id=floor(i/${knots ? '11.' : '2.'});
    float haze=mod(i,2.);
    vec3 origin=fract(vec3(.5497005,.8191725,.6710436)*(id+.43))*224.;
    origin.y+=seconds*(1.+fract(id*.571)*2.);
    vec3 base=mod(origin-cameraPosition+112.,224.)-112.;
    float k=${knots ? 'mod(i,11.)+1.' : 'uv.x*12.'};
    vec3 point=site(k,id);
    vec3 pin=base+point;
    ${
      knots
        ? `
    across=0.;
    vec4 eye=viewMatrix*vec4(pin+cameraPosition,1.);
    eye.xy+=(uv-.5)*min(5.6,length(pin)*.14);
    gl_Position=projectionMatrix*eye;
    corner=uv*2.-1.;`
        : `
    vec3 side=cross(pin,site(k+1.,id)-site(k-1.,id));
    across=2.*uv.y-1.;
    float width=mix(.22+.003*length(pin),2.1,haze);
    pin+=side*width*across/max(.001,length(side));
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*pin,1.);
    `
    }
    float wave=fract(1.+k*.06-seconds*(.27+.16*fract(id*.21))+id*.82);
    float bead=exp(-abs(wave-.5)*10.);
    float focus=smoothstep(4.,23.,length(pin))*(1.-smoothstep(65.,110.,length(base)));
    power=smoothstep(.54,.67,depth)*(1.-smoothstep(.76,.87,depth));
    power*=focus*sin(k*.261799)*${knots ? '(.13+1.64*bead)' : '(.041+.91*bead)*(1.-.77*haze)'};
    tint=mix(vec3(.26,.78,1.),vec3(.95,.57,1.),fract(id*.361));
  }`

const glint = `
  varying vec2 corner;
  varying float power;
  varying vec3 tint;
  void main(){
    float r=length(corner);
    float light=exp(-r*r*63.)+.38*exp(-r*4.8);
    gl_FragColor=vec4(tint+.16,light*power);
  }`

const shine = `
  varying vec3 tint;
  varying float power,across;
  void main(){
    float line=1.-abs(across);
    gl_FragColor=vec4(tint,power*line*line);
  }`

function strips(uniforms, count, segments, vertexShader, fragmentShader = shine) {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, segments))
  geo.instanceCount = count
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  return mesh
}

export function solarInterior(scene, camera, uniforms) {
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false })
  const { x, y, z, radius } = fusionCenter
  Object.assign(uniforms, {
    clouds: { value: target.texture },
    focus: { value: new T.Vector4(x, y, z, radius) },
    eddy: { value: turbulence() },
    burst: { value: 0 },
    front: { value: 0 },
    steps: { value: 24 },
    layers: { value: 20 },
  })
  const pass = new T.Scene()
  function screenPass(fragmentShader, transparent) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: screen,
        fragmentShader,
        transparent,
        depthWrite: false,
        depthTest: false,
      }),
    )
    mesh.frustumCulled = false
    return mesh
  }
  const clouds = screenPass(plasma, false)
  const heat = screenPass(fusion, true)
  pass.add(clouds, heat)
  const jets = strips(uniforms, 594, 32, ejections)
  const loops = strips(uniforms, 112 * 13, 34, overturn)
  const paths = 308
  const trails = strips(uniforms, paths * 2, 12, scatter(false))
  const nodes = strips(uniforms, paths * 11, 1, scatter(true), glint)
  scene.add(jets, loops, trails, nodes)
  const size = new T.Vector2()
  let budget = 0,
    coarse = false,
    quality = 'auto'
  scene.onBeforeRender = (renderer) => {
    if (uniforms.depth.value <= 0.23) return
    renderer.getDrawingBufferSize(size)
    const high = quality === 'high',
      low = quality === 'low' || (!high && coarse)
    const limit = high ? 660000 : low ? 54000 : 208000
    const scale = Math.min(1, Math.sqrt(limit / (size.x * size.y)))
    target.setSize(Math.max(1, Math.round(size.x * scale)), Math.max(1, Math.round(size.y * scale)))
    uniforms.steps.value = high ? 32 : low ? 15 : 24
    uniforms.layers.value = high ? 28 : low ? 12 : 20
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(pass, camera)
    renderer.setRenderTarget(previous)
  }
  function update(dt, preset, fusionTime) {
    quality = preset ?? quality
    budget = T.MathUtils.clamp(budget + (dt > 0.053 ? 1 : dt < 0.023 ? -1 : 0), 0, 10)
    if (budget >= 6) coarse = true
    if (!budget) coarse = false
    const depth = uniforms.depth.value
    heat.visible = jets.visible = depth > 0.69
    loops.visible = depth > 0.29 && depth < 0.66
    trails.visible = nodes.visible = depth > 0.54 && depth < 0.87
    const t = fusionTime ?? -1
    uniforms.front.value = Math.max(0, (t - 1.87) * 1.9)
    uniforms.burst.value = T.MathUtils.smoothstep(t, 0.7, 2) * (1 - T.MathUtils.smoothstep(t, 2, 3.25))
  }
  function dispose() {
    scene.onBeforeRender = () => {}
    uniforms.eddy.value.dispose()
    target.dispose()
    for (const obj of pass.children) {
      obj.geometry.dispose()
      obj.material.dispose()
    }
    pass.clear()
  }
  return { update, dispose }
}
