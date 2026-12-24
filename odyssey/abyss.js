import * as T from 'three'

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
const clouds = `
  precision highp sampler3D;
  uniform sampler3D field;
  uniform vec3 origin, shade, cloud, belt, sky, currents, bolt;
  uniform mat3 axes;
  uniform vec2 focal;
  uniform float time, depth, flash, planet, stepScale;
  varying vec2 vUv;
  float hash(vec2 v){
    return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));
  }
  vec4 noise3(vec3 p){
    return texture(field,p);
  }
  void main(){
    vec3 rd=axes*normalize(vec3((vUv*2.-1.)*focal,-1.));
    float ice=step(1.5,planet);
    float storm=smoothstep(.06,.22,depth);
    float pressure=smoothstep(.30,.48,depth);
    float mantle=smoothstep(.48,.63,depth);
    float core=smoothstep(.78,.96,depth);
    float top=1.-storm;
    vec3 sun=normalize(vec3(-.48,.245,-1.));
    float s=distance(rd,sun);
    float horizon=exp(-max(0.,rd.y)*5.8);
    vec3 haze=mix(cloud,belt,.46);
    vec3 bg=mix(sky,haze,horizon)+vec3(1.,.84,.66)*(.009/(s*s+.015));
    bg+=.32*exp(-s*23.)+1.-smoothstep(.018,.022,s);
    // Oblique ring plane seen from the upper atmosphere. Several fine
    // optical-depth bands on Saturn, very narrow dark arcs on Uranus.
    if((planet==1.||planet==2.) && top>.0){
      vec3 pole=vec3(planet==1.?-.17:.31,.57,.79);
      float denom=dot(pole,rd);
      float dist=-pole.y/min(-.01,denom);
      float r=length(vec3(0.,1.,0.)+rd*dist);
      float bands=smoothstep(1.34,1.39,r)*(1.-smoothstep(2.23,2.24,r));
      float line=sin(r*112.)*.12+sin(r*51.)*.07+sin(r*310.)*.09;
      bands*=1.-.94*step(1.942,r)*step(r,2.018);
      bands*=1.-.41*step(r,1.54);
      bands*=1.-.36*step(2.018,r);
      float iceRings=smoothstep(.88,.95,sin(r*103.))*step(1.86,r)*step(r,2.08);
      vec3 band=mix(vec3(.93,.76,.57),vec3(.88,.94,.99),ice)+line;
      bg=mix(bg,band,mix(bands*.84,iceRings*.56,ice)*smoothstep(.04,.31,rd.y));
    }
    vec3 under=mix(shade*.36,cloud*.72,exp(-abs(rd.y)*8.)*.65);
    under+=vec3(.43,.53,.81)*(.035/(s*s+.11));
    bg=mix(bg,under,storm);
    vec3 hot=mix(vec3(.94,.27,.07),vec3(.08,.47,.7),ice);
    vec3 metal=mix(vec3(.24,.44,.65),currents,ice);
    vec3 light=mix(hot,metal,mantle);
    light=mix(light,vec3(1.,.42,.11),core);
    bg=mix(bg,light*(.084+.3*exp(-abs(rd.y)*8.)),pressure);
    float facing=max(dot(rd,normalize(vec3(.28,.07,-1.))),0.);
    if(pressure>.0){
      // Stretched, thermally glowing cells behind the deep rolling currents.
      vec3 p=origin*.0018+rd*vec3(.56,1.33,.77);
      vec4 v=noise3(p+vec3(time*.013,0.,0.));
      vec4 eddy=noise3(p*2.64+.41*v.zwx-vec3(0.,.019*time,0.));
      float line=exp(-abs(eddy.x-.49)*41.);
      bg+=mix(hot,currents,mantle)*(.5*line+.35)*pressure*eddy.z;
    }
    if(core>.0){
      vec3 q=rd*1.32+origin*.0009+vec3(.0,.011*time,0.);
      vec4 flow=noise3(q);
      vec3 curl=(flow.zwx-.5)*.29;
      vec4 cells=noise3(q*2.4+curl*2.5);
      float vein=exp(-abs(cells.r-.54)*22.);
      vec3 molten=mix(vec3(.22,.02,.04),vec3(1.14,.37,.04),flow.r);
      molten+=vec3(1.,.75,.34)*(vein+.21*cells.z);
      float rim=smoothstep(.987-.115*core,1.-.115*core,facing+flow.r*.011);
      bg=mix(bg,molten,core*rim)+vec3(1.,.37,.15)*core*(.3*pow(facing,8.)+.41*rim*(1.-rim));
    }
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
      float vortex=0.;
      float eye=0.;
      if((planet==0.||planet==3.) && top>.0){
        vec2 a=(origin.xz+delta.xz-vec2(63.,-120.))*vec2(.012,.019);
        float r2=dot(a,a);
        vortex=top*(1.-smoothstep(.58,2.1,r2));
        eye=top*(1.-smoothstep(.04,.93,r2));
        float theta=(2.4+.57*sin(time*.19))*vortex;
        vec2 swirl=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*a;
        q.xz+=.28*(swirl-a);
      }
      q.x+=sin(p.z*.024+p.y*.012)*.09;
      vec4 a=noise3(q);
      vec3 warp=a.bra-.5;
      vec4 b=noise3(p*.014+warp*.18-advection*.007);
      float billow=a.r+.46*(b.r-.5);
      if(top>.0 && stepScale<1.1) billow+=top*.153*(noise3(p*.059+b.gbr*.23).r-.5);
      float localY=delta.y+warp.z*24.+mantle*warp.x*47.-33.*vortex+12.*eye;
      float nearBias=1.-smoothstep(13.,95.,t);
      float ceilingCloud=smoothstep(ceiling-20.,ceiling+26.,localY);
      float bed=smoothstep(floorLevel-25.,floorLevel+19.,localY);
      float fill=1.-bed+ceilingCloud;
      float clouds=billow+fill*.42-.693+.032*storm-.09*nearBias;
      // The turbulent belt is stretched along latitude, then bent by local eddies.
      float lane=sin(p.z*.055+a.b*3.5+time*.13);
      float density=clouds+.05*lane;
      float channel=abs(a.r-.5+.127*(b.r-.5)+.07*sin(q.z*12.+time*.5));
      float sheet=.044-channel;
      density=mix(density,.52*clouds+sheet*.86+.02,pressure);
      density=mix(density,sheet*.83+fill*.062-.015-.033*nearBias,mantle);
      float fog=max(density,0.)*.53;
      if(fog>.001){
        float normal=clamp(a.g*.61+b.g*.39,0.,1.);
        float lit=clamp(normal*1.9-.32-.59*fill+.15*top+.23*max(0.,-rd.y),0.,1.);
        float striped=smoothstep(-.63,.86,lane+warp.y);
        vec3 tint=mix(cloud,belt,striped*(.45+.29*top));
        tint=mix(tint,mix(vec3(.99,.35,.12),vec3(.055,.085,.33),ice),vortex*.36+eye*.63);
        vec3 cloudColor=mix(shade,tint,lit);
        cloudColor+=cloud*pow(normal,3.)*.24*(1.-eye*.81);
        cloudColor*=1.-.50*storm;
        cloudColor+=cloud*max(0.,normal-.47)*.31*storm;
        cloudColor+=vec3(.25,.39,.69)*storm*.028/(s*s+.048);
        cloudColor+=vec3(1.,.77,.53)*top*.005/(s*s+.014);
        vec3 glow=mix(hot,currents,mantle);
        glow=mix(glow,vec3(1.,.43,.09),core);
        vec3 fluid=mix(light*.072,light*.75,normal);
        float edge=exp(-abs(channel-.025)*87.);
        float glint=pow(clamp(normal*1.38,0.,1.),9.);
        fluid+=vec3(.54,.74,1.)*mantle*glint*.52;
        fluid*=.43+.74*normal;
        fluid+=glow*(edge+.045)*(.62+.63*mantle)*smoothstep(.23,.78,b.b);
        fluid+=vec3(.9,.94,1.)*pow(normal,7.)*mantle;
        vec3 c=mix(cloudColor,fluid,pressure);
        c+=core*vec3(.94,.49,.06)*pow(facing,8.)*.27;
        if(flash>0.) c+=vec3(.52,.68,1.)*flash*1150./(dot(delta-strike,delta-strike)+1300.);
        float mist=1.-exp(-t*.0038);
        c=mix(c,bg,mist*.52);
        float alpha=1.-exp(-fog*stepSize*smoothstep(3.,36.,t));
        result+=transmit*alpha*c;
        transmit*=1.-alpha;
      }
      if(transmit<.016)break;
    }
    vec3 rgb=result+bg*transmit;
    rgb=rgb*1.12-.054;
    rgb*=1.-.26*dot(vUv-.5,vUv-.5);
    gl_FragColor=vec4(rgb,1.);
  }`

// Precipitation follows a moving volume centred on the craft. The near-field
// crystals and droplets are rendered at canvas resolution, in front of haze.
function precipitation(ice) {
  const points = new Float32Array(2200 * 3)
  for (let i = 0; i < points.length; i++) points[i] = Math.random() * 90 - 45
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(points, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, depth: { value: 0 }, ice: { value: +ice }, boost: { value: 0 } },
    vertexShader: `
      uniform float time,depth,ice,boost;
      varying vec3 tint;
      varying float shine,crystal,stretch;
      void main(){
        float rain=smoothstep(.06,.21,depth)*(1.-smoothstep(.32,.48,depth));
        float mantle=smoothstep(.43,.60,depth)*(1.-smoothstep(.79,.9,depth));
        crystal=ice*mantle;
        float thermal=smoothstep(.72,.94,depth);
        vec3 wind=vec3(-3.-rain*11.,-(4.+rain*9.)+thermal*6.,-1.);
        vec3 p=mod(position+wind*time-cameraPosition+45.,90.)-45.;
        vec3 eye=mat3(viewMatrix)*p;
        gl_Position=projectionMatrix*vec4(eye,1.);
        float seed=fract(position.x*76.);
        float alpha=smoothstep(1.,7.,length(p))*(1.-smoothstep(26.,44.,length(p)));
        shine=alpha*(.37+.67*rain+.71*mantle+.70*thermal)*(.43+.47*seed);
        tint=mix(vec3(.94,.96,1.),vec3(1.,.5,.19),thermal);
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
  const effect = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const volume = cloudVolume()
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false })
  const plane = new T.PlaneGeometry(2, 2)
  const uniforms = {
    axes: { value: new T.Matrix3() },
    origin: { value: camera.position },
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
  const volumePass = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: fullscreen,
      fragmentShader: clouds,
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
        vec2 d=.71/vec2(textureSize(frame,0));
        vec3 rgb=texture2D(frame,vUv).rgb*.32;
        rgb+=.17*(texture2D(frame,vUv+d).rgb+texture2D(frame,vUv-d).rgb+
          texture2D(frame,vUv+vec2(-d.x,d.y)).rgb+texture2D(frame,vUv+vec2(d.x,-d.y)).rgb);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor=vec4(rgb+(.5-grain)*.009,1.);
      }`,
    }),
  )
  backdrop.frustumCulled = false
  backdrop.renderOrder = -100
  const drops = precipitation(planet >= 2),
    lightning = discharge()
  const hail = condensates(planet >= 2)
  scene.add(backdrop, drops, lightning, hail)
  const size = new T.Vector2()
  let budget = 0,
    coarse = false
  scene.onBeforeRender = (renderer) => {
    const previous = renderer.getRenderTarget()
    renderer.getDrawingBufferSize(size)
    uniforms.stepScale.value = coarse ? 1.44 : 1
    const scale = Math.min(0.74, Math.sqrt((coarse ? 43500 : 177000) / (size.x * size.y)))
    target.setSize(Math.max(1, Math.round(size.x * scale)), Math.max(1, Math.round(size.y * scale)))
    renderer.setRenderTarget(target)
    renderer.render(effect, ortho)
    renderer.setRenderTarget(previous)
  }
  let time = 0,
    lastStrike = -10,
    nextStrike = 0
  function update(dt, input) {
    const { depth = 0, x = 0, z = 0, yaw = 0, pitch = 0, aspect = 1, boost = false } = input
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
    camera.updateMatrixWorld()
    const extent = Math.tan((camera.fov * Math.PI) / 360)
    uniforms.focal.value.set(aspect * extent, extent)
    uniforms.axes.value.setFromMatrix4(camera.matrixWorld)
    uniforms.depth.value = depth
    uniforms.time.value = time
    const activity = smooth(depth, 0.11, 0.21) * (1 - smooth(depth, 0.31, 0.42))
    if (activity > 0.38 && time >= nextStrike) {
      lastStrike = time
      nextStrike = time + 3.1 + Math.random() * 3.2
      const angle = yaw + (Math.random() > 0.5 ? 1 : -1) * (0.19 + Math.random() * 0.31)
      lightning.position.set(Math.sin(angle) * 107, 4, -Math.cos(angle) * 107).add(camera.position)
      lightning.scale.x = Math.random() > 0.5 ? 1 : -1
      uniforms.bolt.value.copy(lightning.position)
    }
    const age = time - lastStrike
    const strength = activity * smooth(age, 0, 0.15) * (1 - smooth(age, 0.2, 0.84))
    uniforms.flash.value = strength
    lightning.visible = strength > 0.005
    lightning.material.opacity = strength * 0.86
    const rain = drops.material.uniforms
    rain.time.value = time
    rain.depth.value = depth
    rain.boost.value = Number(boost)
    const opacity =
      smooth(depth, 0.36, 0.5) * (1 - smooth(depth, planet < 2 ? 0.56 : 0.76, planet < 2 ? 0.69 : 0.85))
    hail.visible = opacity > 0.001
    hail.material.uniforms.opacity.value = opacity
    hail.material.uniforms.fall.value = time
  }
  function dispose() {
    scene.onBeforeRender = () => {}
    target.dispose()
    volume.dispose()
    plane.dispose()
    drops.geometry.dispose()
    hail.dispose()
    hail.geometry.dispose()
    lightning.geometry.dispose()
    for (const mesh of [drops, hail, lightning, backdrop, volumePass]) mesh.material.dispose()
    scene.clear()
    effect.clear()
  }
  update(0, {})
  return { scene, camera, update, dispose }
}
