import { surveyProbe } from './europa-probe.js'
import * as T from 'three'
import { noise, hash } from './surface-terrain.js'
const { clamp, smoothstep, damp } = T.MathUtils

// A fictional local survey in metres. Elevations are relative to the
// seafloor, not depths from the planetary profile.
export const vents = [
  {
    x: 0,
    z: -58,
    height: 17,
    tint: 0xff8434,
    name: '琥珀烟囱',
    sample: '硫化物',
    note: '热流遇冷后，溶解的矿物可能析出，逐层垒起烟囱。',
  },
  {
    x: 56,
    z: -118,
    height: 26,
    tint: 0x41f0db,
    name: '翡翠断层',
    sample: '盐水',
    note: '木卫二周围变化的磁场，支持冰下存在导电盐水的推测。',
  },
  {
    x: -37,
    z: -154,
    height: 21,
    tint: 0xfe7ec4,
    name: '绯红石林',
    sample: '硅质沉积',
    note: '海底岩石与水可能发生反应，热源与矿物组成仍有待探索。',
  },
]
const chimneys = []
for (const [i, v] of vents.entries()) {
  for (let j = 0; j < 16; j++) {
    const a = j * 2.4,
      r = j === 0 ? 0 : 4 + hash(j, 61 + i) * 10
    chimneys.push({
      x: v.x + r * Math.cos(a) * (i === 1 ? 1.36 : 1),
      z: v.z + r * Math.sin(a) * (i === 1 ? 0.65 : 1),
      h: v.height * (j === 0 ? 1 : i === 2 ? 0.44 + 0.42 * hash(j, i) : 0.16 + 0.56 * hash(j, i)),
      w: j === 0 ? 2.8 : (1.12 + hash(j, 51 + i)) * (i === 2 ? 0.68 : 1),
      id: i,
    })
  }
}
function floor(x, z) {
  const rim = smoothstep(Math.hypot(x, z + 82), 90, 153)
  const r = 1 - Math.abs(noise(x * 0.03, z * 0.035) * 2 - 1)
  return (
    -7 +
    noise(x * 0.019, z * 0.019) * 7 +
    (4 + rim * 34) * r * r +
    noise(x * 0.16, z * 0.16) * 1.8 +
    noise(x * 0.49, z * 0.45) * 0.45
  )
}
function roof(x, z) {
  const r = 1 - Math.abs(noise(x * 0.028, z * 0.039) * 2 - 1)
  return 67 - 15 * r * r - 7 * noise(x * 0.12, z * 0.107) - 2 * noise(x * 0.38, z * 0.38)
}
for (const c of chimneys) c.y = floor(c.x, c.z) + c.h
const targets = vents.map((v, i) => new T.Vector3(v.x, chimneys[16 * i].y + 2, v.z))

function terrain(ice) {
  const g = new T.PlaneGeometry(476, 476, 318, 318)
  g.rotateX(-Math.PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i) - 82
    p.setXYZ(i, x, (ice ? roof : floor)(x, z), z)
  }
  g.computeVertexNormals()
  return g
}

// Irregular vent flutes, with a recessed hot throat and scalloped rim.
function pipes() {
  const pts = [],
    faces = [],
    heat = []
  for (const c of chimneys) {
    const start = heat.length
    const sides = 22
    for (let j = 0; j <= 20; j++) {
      const u = Math.min(j, 18) / 18
      for (let k = 0; k < sides; k++) {
        const a = (k * 2 * Math.PI) / sides
        const lobe = 1 + 0.09 * Math.sin(5 * a + c.x) + 0.08 * Math.sin(9 * a + 2 * u) + 0.14 * hash(k, c.id)
        const flare = c.id === 1 ? 0.38 * (j % 3 === 0 ? 1 : 0.06) : 0
        const r =
          c.w *
          (j >= 19
            ? 0.34
            : 0.54 + 1.65 * (1 - u) ** 4 + 0.12 * Math.sin(11 * u + c.x) + 0.15 * hash(j, c.id) + flare) *
          lobe
        const h =
          j === 20
            ? c.y - 2.7
            : c.y - (1 - u) * (c.h + 3) + (0.7 * hash(k, c.id) - 0.3) * u + 0.28 * (hash(k, j) - 0.5)
        pts.push(c.x + Math.cos(a) * r, h, c.z + Math.sin(a) * r)
        heat.push(j >= 19 ? 1 : j === 18 ? 0.42 : 0)
        if (j > 0) {
          const i = start + j * sides + k,
            b = start + j * sides + ((k + 1) % sides)
          faces.push(i - sides, i, b, b, b - sides, i - sides)
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('heat', new T.Float32BufferAttribute(heat, 1))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

function rockMaterial(uniforms, kind) {
  return new T.ShaderMaterial({
    uniforms,
    defines: { [kind]: 1 },
    side: T.DoubleSide,
    vertexShader: `
     varying vec3 world,N;
     varying float hot;
     #ifdef PIPE
       attribute float heat;
     #endif
     void main(){
       world=(modelMatrix*vec4(position,1.)).xyz;
       N=normal;
       hot=0.;
       #ifdef PIPE
         hot=heat;
       #endif
       gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
     }`,
    fragmentShader: `
     uniform float clock,thermal,echo;
     uniform vec3 sources[3],tints[3],origin;
     uniform sampler2D grit;
     varying vec3 world,N;
     varying float hot;
     void main(){
       vec3 delta=world-cameraPosition;
       float d=length(delta);
       vec3 eye=normalize(delta);
       vec2 p=world.xz+world.y*vec2(.67,-.41);
       vec3 n=texture2D(grit,p*.007).rgb;
       vec3 f=texture2D(grit,p*.048+.007*n.rg).rgb;
       float vein=sin(world.y*3.7+4.*n.x+3.*f.x+world.z*.83);
       float detail=.18+.69*n.r+.67*f.g+.15*vein;
       vec3 normal=normalize(N+(f-.5)*.49);
       float face=abs(dot(normal,eye));
       float cone=smoothstep(.71,.965,-(mat3(viewMatrix)*eye).z);
       float lamp=cone*face/(1.+d*d*.003);
       vec3 light=vec3(.014,.053,.089)*(.53+.59*normal.y)+vec3(.31,.58,.69)*lamp;
       vec3 fog=vec3(.004,.065,.104)+vec3(.03,.29,.32)*smoothstep(-.24,.85,eye.y);
       vec3 color=light*detail*detail;
       float temp=0.;
       #ifdef ROOF
         float fissure=abs(sin(1.3*n.g+.82*f.r+.081*p.x-.032*p.y));
         color=vec3(.015,.13,.23)*detail+vec3(.42,1.24,1.45)*exp(-fissure*5.)*(.5+n.b);
         color+=vec3(.13,.45,.66)*pow(1.-face,3.);
       #else
         for(int i=0;i<3;i++){
           vec3 q=sources[i]-world;
           float rad=length(q.xz);
           float heat=1./(1.+dot(q,q)*.018);
           float band=abs(sin(rad*.64+n.r*1.17+f.g*.65));
           float glow=exp(-band*12.)*exp(-rad*.11);
           color+=tints[i]*(heat*(.11+.83*max(0.,dot(normal,normalize(q))))*detail+glow*.83);
           temp+=heat+.54*glow;
           #ifdef PIPE
             if(rad<17.){
               float pore=smoothstep(.52,.95,n.b*f.r+.41*f.g);
               color+=tints[i]*(hot*3.+pore*.28+pow(max(vein,0.),8.)*.06)*(.83+.17*sin(clock*2.+world.y));
               temp+=hot+pore*.34;
             }
           #endif
         }
       #endif
       float caustic=abs(sin(p.x*.84+clock*.6+2.*n.b)+sin(p.y*.49-clock*.36+n.g));
       color+=vec3(.02,.21,.29)*exp(-caustic*15.)*max(normal.y,0.);
       vec3 infrared=mix(vec3(.018,.009,.071),vec3(.51,.042,.19),smoothstep(0.,.53,temp));
       infrared=mix(infrared,vec3(1.5,.79,.12),smoothstep(.33,1.,temp));
       color=mix(color,infrared*(.27+detail)+color*.19,thermal);
       fog=mix(fog,vec3(.028,.008,.085),thermal);
       float shafts=eye.x*24.+eye.z*16.+.21*clock+sin(eye.x*34.);
       float beam=pow(max(.0,sin(shafts)*.83+.17*sin(shafts*5.+.28*clock)),6.);
       fog+=vec3(.03,.15,.17)*beam*smoothstep(-.39,.53,eye.y)*(1.-thermal);
       color=mix(fog,color,exp(-max(0.,d-4.)*.023)*(1.-smoothstep(79.,110.,d)));
       float shell=abs(length(world-origin)-echo);
       color+=vec3(.05,1.,.93)*exp(-shell*1.55)*(1.-smoothstep(79.,132.,echo));
       gl_FragColor=vec4(color,1.);
       #include <colorspace_fragment>
     }`,
  })
}

// Turbulent columns of suspended minerals and distant drifting particles.
function plumeField(uniforms) {
  const count = 6600,
    source = new Float32Array(3 * count),
    kind = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    if (i < 3300) {
      const id = i % 3,
        vent = chimneys[id * 16 + (i % 7 < 4 ? 0 : 1 + (i % 15))]
      source.set([vent.x, vent.y, vent.z], 3 * i)
      kind[i] = id
    } else {
      source.set([hash(i, 1) * 88, hash(i, 2) * 88, hash(i, 3) * 88], 3 * i)
      kind[i] = -1
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(source, 3))
  g.setAttribute('kind', new T.BufferAttribute(kind, 1))
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
     attribute float kind;
     uniform float clock,thermal;
     uniform vec3 tints[3];
     varying vec3 color;
     varying float strength;
     void main(){
       float i=float(gl_VertexID);
       vec3 rand=fract(sin(vec3(i*1.78,i+44.,i*3.2))*4135.13);
       vec3 p=position;
       float scale;
       if(kind>=0.){
         float t=fract(rand.x+clock*(.074+.053*rand.z));
         float a=rand.y*6.283+t*5.;
         p.y+=t*28.;
         p.xz+=vec2(cos(a),sin(a))*(.8+5.*t)*sqrt(rand.z)+vec2(sin(.4*p.y-clock*.6)+t*4.,cos(.34*p.y+clock*.73))*t*2.;
         bool hot=rand.z<.27;
         scale=hot?.15+rand.x*.27:1.72+t*4.;
         strength=(hot?.73:.014)*(1.-smoothstep(.4,1.,t));
         color=mix(tints[int(kind)],vec3(.17,.52,.7),smoothstep(.03,.76,t));
         color=mix(color,vec3(1.,.34,.024),thermal);
       }else{
         p=mod(p+vec3(1.4*clock,-clock*.32,.51*clock)-cameraPosition+44.,88.)-44.+cameraPosition;
         scale=.09+rand.z*.16;
         strength=.12+.47*rand.y;
         color=vec3(.45,.87,1.);
       }
       vec4 eye=viewMatrix*vec4(p,1.);
       float d=length(eye.xyz);
       strength*=smoothstep(.6,4.,d)*(1.-smoothstep(25.,kind<0.?44.:106.,d));
       gl_PointSize=clamp(scale*534.*projectionMatrix[1][1]/max(.1,-eye.z),1.,174.);
       gl_Position=projectionMatrix*eye;
     }`,
    fragmentShader: `
     varying vec3 color;
     varying float strength;
     void main(){
       float r=length(gl_PointCoord-.5);
       gl_FragColor=vec4(color,strength*(1.-smoothstep(.0,.5,r)));
     }`,
  })
  const p = new T.Points(g, mat)
  p.frustumCulled = false
  return p
}

export function createOcean(collected) {
  const scene = new T.Scene()
  const craft = surveyProbe()
  const camera = new T.PerspectiveCamera(65, 1, 0.08, 360)
  const pos = camera.position
  pos.set(0, 28, 0)
  const data = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < 256 * 256; i++) {
    const x = i % 256,
      z = i >> 8
    data.set([noise(x * 0.22, z * 0.22) * 255, hash(x, z) * 255, noise(x * 0.09, z * 0.09) * 255, 255], 4 * i)
  }
  const grit = new T.DataTexture(data, 256, 256, T.RGBAFormat)
  grit.wrapS = grit.wrapT = T.RepeatWrapping
  grit.magFilter = T.LinearFilter
  grit.minFilter = T.LinearMipmapLinearFilter
  grit.generateMipmaps = grit.needsUpdate = true
  const uniforms = {
    clock: { value: 0 },
    thermal: { value: 0 },
    echo: { value: 0 },
    origin: { value: pos.clone() },
    grit: { value: grit },
    sources: { value: targets },
    tints: { value: vents.map((v) => new T.Color(v.tint)) },
  }
  scene.background = new T.Color(0.004, 0.065, 0.104)
  for (const [geometry, type] of [
    [terrain(false), 'BED'],
    [terrain(true), 'ROOF'],
    [pipes(), 'PIPE'],
  ])
    scene.add(new T.Mesh(geometry, rockMaterial(uniforms, type)))
  // Extend the same scattering beyond both finite terrain sheets.
  const far = new T.Mesh(new T.SphereGeometry(321, 48, 24), rockMaterial(uniforms, 'DISTANT'))
  scene.add(far, plumeField(uniforms))
  let thermal = false,
    speed = 0,
    vertical = 0,
    next = 0
  const current = () => {
    for (let i = 0; i < targets.length; i++) {
      const id = (next + i) % targets.length
      if (!collected.has(id)) return id
    }
    return next
  }
  function sonar() {
    uniforms.echo.value = 0
    uniforms.origin.value.copy(pos)
  }
  function sample() {
    const index = current()
    sonar()
    if (collected.has(index) || pos.distanceTo(targets[index]) > 20) return
    collected.add(index)
    next = collected.size === targets.length ? index : (index + 1) % targets.length
    return vents[index]
  }
  function course(id) {
    if (id !== undefined) next = id
    else if (collected.size === targets.length && pos.distanceTo(targets[next]) < 20)
      next = (next + 1) % targets.length
    const initial = Math.max(1, pos.distanceTo(targets[current()]) - 15)
    let progress = 0
    return (dt, state, yaw, pitch) => {
      const turn = clamp(state.bearing * 2.4, -1, 1)
      const forward = clamp((state.horizontal - 14) / 12, 0, 1) * Math.max(0, Math.cos(state.bearing)) ** 4
      progress = Math.max(progress, clamp(100 * (1 - (state.distance - 15) / initial), 0, 100))
      return {
        yaw: yaw + turn * dt * 1.43,
        pitch: damp(pitch, state.aimPitch - 0.23 * (1 - smoothstep(state.horizontal, 16, 39)), 3.6, dt),
        turn,
        forward,
        progress,
        diveTarget: state.site.y + 4,
        done: state.distance < 16.7 && Math.abs(state.bearing) < 0.08 && Math.abs(state.dy + 4) < 1.5,
      }
    }
  }
  function update(dt, input) {
    const { yaw, pitch, aspect, boost } = input
    const mult = boost ? 1.9 : 1
    uniforms.clock.value += dt
    uniforms.echo.value += dt * 39
    if (input.weatherCycle) thermal = !thermal
    uniforms.thermal.value = damp(uniforms.thermal.value, Number(thermal), 6, dt)
    speed = damp(speed, (input.forward || 0) * 18 * mult, 6, dt)
    const desired =
      input.diveTarget === undefined
        ? (input.vertical || 0) * 12 * mult
        : clamp((input.diveTarget - pos.y) * 2, -15, 15)
    vertical = damp(vertical, desired, 6, dt)
    const before = pos.clone()
    pos.x = clamp(pos.x + speed * Math.sin(yaw) * dt, -122, 122)
    pos.z = clamp(pos.z - speed * Math.cos(yaw) * dt, -206, 52)
    pos.y += dt * vertical
    let bed = floor(pos.x, pos.z)
    for (const c of chimneys) {
      const r = Math.hypot(pos.x - c.x, pos.z - c.z)
      bed = Math.max(bed, T.MathUtils.lerp(c.y, bed, smoothstep(r, c.w * 1.54 + 1, c.w * 2.8 + 4)))
    }
    pos.y = clamp(pos.y, bed + 3.1, roof(pos.x, pos.z) - 4)
    far.position.copy(pos)
    if (!input.touring) {
      const at = targets.findIndex((p, i) => !collected.has(i) && p.distanceTo(pos) <= 20)
      if (at >= 0) next = at
    }
    const id = current(),
      site = targets[id]
    const dx = site.x - pos.x,
      dz = site.z - pos.z,
      dy = site.y - pos.y
    const angle = Math.atan2(dx, -dz) - yaw
    const horizontal = Math.hypot(dx, dz)
    camera.rotation.set(pitch, -yaw, 0, 'YXZ')
    if (camera.aspect !== aspect) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
    input.view?.(camera)
    return {
      index: id,
      site,
      heading: yaw,
      dy,
      aimPitch: clamp(Math.atan2(dy, horizontal), -1.5, 1.5),
      bearing: Math.atan2(Math.sin(angle), Math.cos(angle)),
      horizontal,
      distance: pos.distanceTo(site),
      weather: thermal ? '热成像' : '探照灯',
      altitude: pos.y - bed,
      level: pos.y / 65,
      climbRate: dt ? (pos.y - before.y) / dt : 0,
      speed: dt ? pos.distanceTo(before) / dt : 0,
      gust: 0,
    }
  }
  function dispose() {
    scene.children.forEach((m) => {
      m.geometry.dispose()
      m.material.dispose()
    })
    craft.dispose()
    grit.dispose()
    scene.clear()
  }
  return { scene, camera, craft, update, dispose, sample, sonar, course }
}
