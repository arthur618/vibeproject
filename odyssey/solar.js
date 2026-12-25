import * as T from 'three'
import { solarAltitude } from './solar-route.js'
import { plasmaArches, closeSurface, solarRadius, granulation } from './solar-plasma.js'

const globeVert = `
  varying vec3 point,normalV,view;
  void main(){
    point=position;
    normalV=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    view=-p.xyz;
    gl_Position=projectionMatrix*p;
  }
`
const globeFrag = `
  uniform float seconds;
  uniform sampler2D albedo;
  varying vec3 point,normalV,view;
  void main(){
    vec3 d=normalize(point);
    float limb=max(0.,dot(normalize(normalV),normalize(view)));
    vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5, asin(d.y)/3.1415926+.5);
    vec2 drift=vec2(seconds*.00088,.00028*seconds);
    vec2 current=texture2D(albedo,uv*vec2(1.,2.)+drift).gr;
    vec3 c=texture2D(albedo,uv+current*.0035).rgb;
    float mottling=texture2D(albedo,uv*5.-drift+current*.0004).g;
    float cells=texture2D(albedo,uv*18.+drift*2.).g;
    vec3 light=c*(.76+.41*mottling+.18*cells)*(.74+.36*pow(limb,.45));
    light+=vec3(1.,.34,.04)*pow(1.-limb,4.)*.49;
    light+=vec3(.5,.30,.06)*max(0.,current.r-.57)*(.75+.25*sin(seconds*2.+cells*16.));
    gl_FragColor=vec4(light,1.);
  }
`
const starMap = new T.TextureLoader().load('./assets/planets/sun.jpg')
starMap.wrapS = starMap.wrapT = T.RepeatWrapping
const clock = { value: 0 }
function photosphere(near = false) {
  return new T.Mesh(
    new T.SphereGeometry(1, 128, 88),
    new T.ShaderMaterial({
      uniforms: { albedo: { value: starMap }, seconds: clock },
      vertexShader: globeVert,
      fragmentShader: near ? closeSurface : globeFrag,
    }),
  )
}

// Curtains of individual field lines. Their footpoints stay anchored while
// the bundles arch, twist and brighten as plasma travels along them.
function prominences() {
  const positions = [],
    coordinates = [],
    indices = []
  let seed = 745
  function roll() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const tau = 2 * Math.PI
  function bundle(up, axis, rise, span, strands) {
    const tangent = axis.clone().addScaledVector(up, -up.dot(axis)).normalize()
    const across = new T.Vector3().crossVectors(up, tangent)
    const phase = roll() * tau
    for (let thread = 0; thread < strands; thread++) {
      const offset = roll() - 0.5,
        twist = roll() - 0.5
      const breadth = span * (1 + offset * 0.6)
      const h = rise * (1 + offset * 0.5 + twist * 0.22)
      const width = h * (thread < 2 ? 0.34 : 0.015 + roll() * 0.048)
      const start = positions.length / 3
      const steps = 58
      for (let n = 0; n <= steps; n++) {
        const t = n / steps,
          arch = Math.sin(Math.PI * t)
        const f = t * tau + phase
        const pos = up
          .clone()
          .multiplyScalar(1 - 0.002 + arch * h * (1 + 0.07 * Math.sin(f * 3 + twist * 2)))
          .addScaledVector(
            tangent,
            Math.cos(t * Math.PI) * breadth + h * arch * (twist * 0.31 + 0.17 * Math.cos(f)),
          )
          .addScaledVector(across, span * (0.34 * Math.cos(f + twist) + twist * 0.38))
        const edge = up
          .clone()
          .multiplyScalar(Math.cos(Math.PI * t))
          .addScaledVector(tangent, -arch)
        for (const s of [-1, 1]) {
          const v = pos
            .clone()
            .addScaledVector(edge, s * width)
            .addScaledVector(across, width * s * 0.45)
          positions.push(v.x, v.y, v.z)
          coordinates.push(t, s, phase + thread * 0.51, thread < 2 ? 0.11 : 0.31 + roll() * 0.48)
        }
        const i = start + 2 * n
        if (n) indices.push(i - 2, i - 1, i, i - 1, i + 1, i)
      }
    }
  }
  for (let i = 0; i < 39; i++) {
    const a = (i * tau) / 39
    const h = [4, 15, 25, 37].includes(i) ? 0.16 : 0.012 + roll() ** 3 * 0.08
    bundle(
      new T.Vector3(Math.cos(a), Math.sin(a), 0.26 + 0.29 * roll()).normalize(),
      new T.Vector3(-Math.sin(a), Math.cos(a), 0.4),
      h,
      h * 0.76,
      h > 0.1 ? 24 : 9,
    )
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('data', new T.Float32BufferAttribute(coordinates, 4))
  geo.setIndex(indices)
  const mat = new T.ShaderMaterial({
    uniforms: { seconds: clock, fade: { value: 1 } },
    vertexShader: `
      attribute vec4 data;varying vec4 info;
      uniform float seconds;
      void main(){
        info=data;
        float s=seconds*.62+data.z*.17;
        float h=length(position)-1.;
        vec3 p=position*(1.+h*(.13*sin(s)+.022*cos(44.*data.x+s*2.)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec4 info;uniform float seconds,fade;
      void main(){
        float phase=info.z+info.x*18.-seconds*1.55;
        float pulse=.53+.47*sin(phase+.4*sin(phase*4.));
        float density=(1.-abs(info.y))*(.22+.8*pulse)*info.w;
        gl_FragColor=vec4(1.,.19+.28*pulse,.035,density*fade);
      }`,
    side: T.DoubleSide,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  return mesh
}

export function createSun() {
  const root = new T.Group()
  const disk = photosphere()
  disk.add(prominences())
  root.add(disk)
  const corona = new T.Mesh(
    new T.PlaneGeometry(5.7, 5.7),
    new T.ShaderMaterial({
      uniforms: { albedo: { value: starMap }, seconds: clock },
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 plane;
      void main(){
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        float r=length(modelMatrix[0].xyz);
        plane=position.xy;
        vec3 normal=-normalize(center.xyz);
        vec3 right=normalize(cross(abs(normal.y)<.999?vec3(0.,1.,0.):vec3(1.,0.,0.),normal));
        vec3 up=cross(normal,right);
        center.xyz+=(right*plane.x+up*plane.y)*r*inversesqrt(max(.02,1.-r*r/dot(center.xyz,center.xyz)));
        gl_Position=projectionMatrix*center;
      }`,
      fragmentShader: `
      varying vec2 plane;uniform sampler2D albedo;uniform float seconds;
      void main(){
        float r=length(plane);
        float a=atan(plane.y,plane.x)/6.2831853;
        float d=max(r-1.,0.);
        vec2 p=vec2(a+.0007*seconds,.078*d-.011*seconds);
        float f=texture2D(albedo,p*vec2(1.,.45)).g;
        float g=texture2D(albedo,p*vec2(2.,.66)+.2).g;
        float h=mix(.16,1.,f)*(.52+g*.75);
        float v=exp(-d*(8.-f*3.))*.89*h+exp(-d*28.)*.77*g+.10*exp(-d*1.75);
        gl_FragColor=vec4(1.,.25+.36*exp(-d*15.),.08,v*(1.-smoothstep(2.,2.82,r)));
      }`,
    }),
  )
  corona.frustumCulled = false
  root.add(corona)
  root.userData.advance = (dt, distance) => {
    clock.value += dt
    corona.visible = distance > 1.1
    disk.children[0].visible = distance < 22
  }
  return root
}

// This is a false-colour volume visualisation. At the photosphere we
// transition from looking out across the limb to travelling inside plasma.
export function createSolarFlight() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.1, 6000)
  const globe = photosphere(true),
    arcs = plasmaArches(clock, starMap)
  globe.material.uniforms.granulesMap = { value: granulation() }
  globe.add(arcs)
  scene.add(globe)
  globe.scale.setScalar(solarRadius)
  globe.position.y = -solarRadius
  const u = {
    seconds: clock,
    plasma: { value: starMap },
    depth: { value: 0 },
    axes: { value: new T.Matrix3() },
    offset: { value: new T.Vector3() },
    ratio: { value: 1 },
    extent: { value: 0.543 },
    pulse: { value: 0 },
  }
  const volume = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    varying vec2 uv0;
    uniform float seconds,depth,ratio,pulse,extent;
    uniform sampler2D plasma;
    uniform mat3 axes; uniform vec3 offset;
    void main(){
      vec3 ray=axes*normalize(vec3((uv0*2.-1.)*vec2(ratio,1.)*extent,-1.));
      vec2 p=ray.xy*.34+ray.z*vec2(.23,.15);
      float t=seconds*.014;
      vec2 wander=offset.xz*.00045+vec2(-t,t*.24);
      float gas=texture2D(plasma,p*.5+wander).g;
      float flare=pow(max(0.,dot(ray,normalize(vec3(.31,.11,-1.)))),30.);
      float horizon=exp(-abs(ray.y+.16)*4.);
      float glow=horizon*(.34+gas*.65)+flare*.77;
      vec3 upper=vec3(.114,.007,.025)+vec3(.96,.33,.064)*glow;
      float chrom=smoothstep(.08,.225,depth);
      upper+=chrom*vec3(.44,.036,.055)*(.6+gas);
      float veil=.32*smoothstep(.02,.22,depth);
      veil+=.52*smoothstep(-.46,.02,ray.y)*(1.-smoothstep(.19,.255,depth));
      if(depth<.23){
        gl_FragColor=vec4(upper,veil);
        return;
      }
      vec3 light=vec3(0.);
      float cool=smoothstep(.54,.705,depth);
      float core=smoothstep(.79,.995,depth);
      vec3 o=offset*.0012;
      for(int i=0;i<10;i++){
        float f=float(i)/9.;
        vec3 pt=ray*(.12+f*f*1.1)+o;
        vec2 a=pt.xy+pt.z*vec2(.42,.63);
        float n=texture2D(plasma,a*.23+vec2(t*.5,-t)).g;
        vec2 b=pt.yz-pt.x*.38;
        vec2 flow=vec2(sin(17.*b.x+2.*n),cos(a.y*13.+t*3.))*.028;
        float v=texture2D(plasma,b*.38+flow+n*.023+vec2(t,-t*.6)).g;
        float arc=exp(-abs(v+.49*n-.61)*24.);
        vec3 hot=mix(vec3(.74,.046,.005),vec3(1.,.64,.125),n);
        vec3 radiation=mix(vec3(.24,.013,.23),vec3(.92,.43,.72),v);
        vec3 tint=mix(mix(hot,radiation,cool),vec3(1.,.7,.31),core);
        light+=tint*(arc*.31+(v*v)*.28+core*.038)*(1.1-f*.57);
      }
      vec3 center=normalize(vec3(.15,.11,-1.));
      float d=distance(center,ray);
      // Moving ridges of light distinguish the inner layers from the
      // outward-facing surface. Distort directions in world space to keep
      // the bright focus fixed as the pilot looks around.
      float bearing=atan(ray.y-center.y,ray.x-center.x)/6.2831853;
      float ruffle=texture2D(plasma,vec2(bearing*2.+t*.36,d*.37-t)).g;
      float curl=bearing+(.17+.05*sin(3.*d+seconds*.27))*d+ruffle*.027;
      float jet=texture2D(plasma,vec2(curl*4.,d*.12-t*1.8)).r;
      float filaments=pow(max(0.,jet*.7+ruffle*.45),5.)*(1.-smoothstep(.1,1.23,d));
      float stream=.5+.5*sin(28.*d-seconds*3.+ruffle*4.);
      light*=mix(1.,.41,core);
      light+=mix(vec3(.65,.22,.83),vec3(1.,.49,.09),core)*cool*filaments*(1.18+stream);
      light+=core*vec3(1.,.94,.72)*(.054/(d*d+.009));
      light+=vec3(.72,.47,1.)*cool*(1.-core)*(.029/(d*d+.057));
      light+=vec3(.26,.76,1.)*pulse*exp(-abs(d-.45)*59.);
      vec3 c=1.-exp(-light*1.42);
      float blend=smoothstep(.23,.312,depth);
      gl_FragColor=vec4(mix(upper,c,blend),mix(veil,1.,blend));
    }`,
    }),
  )
  volume.renderOrder = 4
  volume.frustumCulled = false
  scene.add(volume)
  const geom = new T.BufferGeometry()
  const starts = new Float32Array(3200 * 3)
  for (let i = 0; i < starts.length; i++) starts[i] = (Math.random() - 0.5) * 132
  geom.setAttribute('position', new T.BufferAttribute(starts, 3))
  const sparks = new T.Points(
    geom,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      uniform float seconds,depth;
      varying float a;
      void main(){
        vec3 axis=position+seconds*vec3(.9,1.2+fract(position.z)*7.,-1.);
        vec3 p=mod(axis-cameraPosition+66.,132.)-66.;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
        gl_PointSize=min(10.,(50.+40.*fract(position.x))/max(2.,length(p)));
        a=(1.-smoothstep(25.,65.,length(p)))*(.56+.4*sin(position.y+seconds*2.));
      }`,
      fragmentShader: `
      varying float a;uniform float depth;
      void main(){gl_FragColor=vec4(mix(vec3(1.,.58,.14),vec3(.74,.9,1.),smoothstep(.5,.72,depth)),
         a*(1.-smoothstep(.06,.5,distance(gl_PointCoord,vec2(.5)))));}
    `,
    }),
  )
  sparks.renderOrder = 6
  sparks.frustumCulled = false
  scene.add(sparks)
  function update(dt, { depth, x, z, yaw, pitch, aspect, scan, view, eruption = 0 }) {
    clock.value += dt
    const alt = solarAltitude(depth)
    // Follow a curved path, without ever driving off the surface patch.
    const a = z / solarRadius,
      b = x / solarRadius
    camera.position.set(x, alt, z)
    globe.position.set(x, -solarRadius, z)
    globe.rotation.set(-a, 0, b)
    globe.visible = depth < 0.312
    arcs.material.uniforms.eruption.value = eruption
    arcs.material.uniforms.fade.value = 1 - T.MathUtils.smoothstep(depth, 0.22, 0.31)
    camera.rotation.set(pitch - 0.16 * (1 - T.MathUtils.smoothstep(depth, 0.17, 0.34)), -yaw, 0, 'YXZ')
    if (camera.aspect !== aspect) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
    view?.(camera)
    camera.updateMatrixWorld()
    u.axes.value.setFromMatrix4(camera.matrixWorld)
    u.offset.value.set(x, -depth * 2200, z)
    u.depth.value = depth
    u.ratio.value = aspect
    u.extent.value = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom
    u.pulse.value = scan ? 1 : 0
  }
  function dispose() {
    globe.material.uniforms.granulesMap.value.dispose()
    scene.traverse((obj) => {
      if (!obj.isMesh && !obj.isPoints) return
      obj.geometry.dispose()
      obj.material.dispose()
    })
    scene.clear()
  }
  return { scene, camera, update, dispose }
}
