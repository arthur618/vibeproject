import * as T from 'three'

// Science overlays use a compressed timeline. The fragments move on
// ballistic paths, without air drag or a smoke trail in the lunar vacuum.
export const strikes = [
  { x: 1, z: -105, name: '玄武岩屑', note: '静海的暗色岩屑来自古老的玄武质熔岩。' },
  { x: -21, z: -265, name: '冲击玻璃', note: '撞击瞬间熔化的月壤，飞溅后快速冷却成玻璃。' },
  { x: 85, z: -372, name: '角砾岩', note: '不同岩石的碎屑经撞击压实，胶结在同一块标本中。' },
]

export const lunarSky = `
  vec3 stars=texture2D(galaxy,uv).rgb;
  float night=1.-smoothstep(.43,.95,weather.y);
  vec3 c=vec3(.001,.001,.003)+stars*(.24+.58*night);
  float r=length(d-sun);
  float blaze=(1.-night)*smoothstep(.95,1.38,weather.y);
  c+=vec3(1.,.91,.8)*(1.-night)*(.044/(1.+r*r*92.)+1.-smoothstep(.012,.015,r));
  float a=atan(d.y-sun.y,dot(d-sun,normalize(vec3(sun.z,0.,-sun.x))));
  c+=vec3(1.,.83,.63)*blaze*(.95*exp(-r*17.)+pow(abs(cos(6.*a)),36.)*exp(-r*11.));
`

// Share the maps and geometry with the orbital globe. Only the lighting
// and the rotation belong to this local sky, independent of the pilot.
export function earthFromMoon(globe) {
  const source = globe.children[0].material.uniforms
  const sun = { value: new T.Vector3() }
  const clock = { value: source.clock.value }
  const materials = globe.children.map((mesh) => {
    const m = mesh.material
    const copy = new T.ShaderMaterial({
      vertexShader: m.vertexShader,
      fragmentShader: m.fragmentShader,
      side: m.side,
      transparent: m.transparent,
      depthWrite: m.depthWrite,
      blending: m.blending,
      uniforms: { ...source, sun, clock },
    })
    mesh.material = copy
    return copy
  })
  globe.children[0].rotation.y = -1.24
  function update(dt, parent, camera, aspect, weatherLevel) {
    const narrow = 1 - T.MathUtils.smoothstep(aspect, 0.5, 1.45)
    parent.position
      .set(0.37 - 0.28 * narrow, 0.245 + 0.025 * narrow, -1)
      .multiplyScalar(520)
      .add(camera.position)
    parent.scale.setScalar(84 - narrow * 24)
    globe.children[0].rotation.y += dt * 0.025
    clock.value += dt
    // The three lighting presets blend into the local evening and night.
    const night = 1 - T.MathUtils.smoothstep(weatherLevel, 0.42, 1)
    sun.value.set(-0.81, 0.28, -0.43 + 1.9 * night).normalize()
  }
  update.dispose = () => materials.forEach((m) => m.dispose())
  return update
}

export function lunarImpact(scene, shared, height) {
  const centers = strikes.map((s) => new T.Vector3(s.x, height(s.x, s.z) + 0.35, s.z))
  const impact = (shared.impact = { value: new T.Vector4(0, 0, 0, -10) })
  const effect = new T.Group()
  effect.visible = false
  scene.add(effect)
  const age = { value: -10 }
  const debris = ejecta(age)
  effect.add(debris, trajectories(age))
  let id = -1,
    wasTour = false
  const ages = strikes.map(() => -Infinity)
  return (dt, pos, yaw, airborne, touring) => {
    if (touring && !wasTour) {
      ages.fill(-Infinity)
      id = -1
    }
    wasTour = touring
    let nearest = Infinity,
      index = 0
    for (let i = 0; i < centers.length; i++) {
      ages[i] += dt
      const d = Math.hypot(pos.x - centers[i].x, pos.z - centers[i].z)
      if (d < nearest) {
        nearest = d
        index = i
      }
    }
    const at = centers[index]
    const diff = Math.atan2(at.x - pos.x, pos.z - at.z) - yaw
    const angle = Math.atan2(Math.sin(diff), Math.cos(diff))
    if (
      airborne &&
      nearest <= 98 &&
      (Math.abs(angle) < 0.66 || nearest < 40) &&
      (ages[index] === -Infinity || (!touring && ages[index] > 12)) &&
      (id < 0 || ages[id] > 4 || ages[id] === -Infinity)
    ) {
      id = index
      ages[id] = 0
      effect.position.copy(at)
    }
    const t = ages[id] ?? -Infinity
    effect.visible = t >= 0 && t < 9
    age.value = t
    if (id >= 0 && Number.isFinite(t))
      impact.value.set(centers[id].x, centers[id].y + 2, centers[id].z, Math.min(40, t))
    else impact.value.w = -10
    const elapsed = ages[index]
    const range = pos.distanceTo(at)
    const ready = airborne && id === index && range < 57 && elapsed >= 0.3 && elapsed < 7.2
    return { id: index, range, angle, ready, elapsed, active: id, age: t }
  }
}

function ejecta(age) {
  const geo = new T.BufferGeometry()
  const data = new Float32Array(3 * 9700)
  let seed = 8771
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    data[i] = seed / 4294967296
  }
  geo.setAttribute('position', new T.BufferAttribute(data, 3))
  const points = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { age },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
     varying vec4 tint;
     uniform float age;
     void main(){
       vec3 q=position;
       // Azimuthal jets of fine grains between slower, chunkier fragments.
       float a=q.x*6.2831853;
       float stream=floor(q.x*41.)*.1532484;
       float jet=fract(sin(stream*77.8)*3768.456);
       bool fines=q.z<.33;
       bool rock=q.z>.95;
       float t=max(0.,age-.32*q.y-.36*q.z);
       float v=(.21+.79*q.y)*(.64+.61*jet);
       float angle=mix(stream,a,fines?1.:.22);
       float span=(1.5+14.*v+7.*fract(q.x*43.))*t;
       float h=t*((9.+17.*v)*(1.17-.59*q.z)-3.64*t);
       vec3 p=vec3(cos(angle)*span,h,sin(angle)*span);
       vec4 mv=modelViewMatrix*vec4(p,1.);
       float fade=(1.-smoothstep(4.,8.,t))*smoothstep(-.7,1.4,h)*smoothstep(1.,6.,-mv.z);
       float heat=exp(-t*(.68+.75*q.z));
       vec3 color=mix(vec3(.48,.52,.63),vec3(1.56,.63,.19),heat);
       // Dim the initial dense cloud before the grains separate.
       float strength=(fines?.033:rock?1.:.46)*mix(.18,1.,smoothstep(.73,1.8,age));
       tint=vec4(color,fade*strength*(.3+jet)*(.56+heat*1.3));
       float size=fines?1140.:rock?182.:81.;
       gl_Position=projectionMatrix*mv;
       gl_PointSize=clamp(size/max(-mv.z,1.),1.,fines?62.:7.);
     }`,
      fragmentShader: `
     varying vec4 tint;
     void main(){
       vec2 p=gl_PointCoord*2.-1.;
       gl_FragColor=vec4(tint.rgb,tint.a*max(0.,1.-dot(p,p)));
     }`,
    }),
  )
  points.frustumCulled = false
  return points
}

// A short exposure traces the brightest melt droplets. The vertices at
// the head and tail sample the same parabola at different instants.
function trajectories(age) {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, 1, 7))
  geo.instanceCount = 244
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { age },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexShader: `
     uniform float age;
     varying vec3 streak;
     float rand(float x){return fract(sin(x)*6274.42);}
     void main(){
       float i=float(gl_InstanceID)+1.;
       float a=6.283185*rand(17.*i);
       float speed=6.+rand(i*31.)*14.;
       vec3 v=vec3(cos(a)*speed,9.+rand(i*71.)*17.,sin(a)*speed);
       float t=max(0.,age-rand(i)*.45-(1.-uv.y)*(.16+.49*rand(i*44.)));
       vec3 p=v*t-vec3(0.,3.64*t*t,0.);
       vec4 mv=modelViewMatrix*vec4(p,1.);
       vec3 dv=mat3(modelViewMatrix)*(v-vec3(0.,7.28*t,0.));
       vec2 side=normalize(vec2(-dv.y,dv.x)+vec2(.00001));
       float w=(.025+.149*rand(i*4.))*uv.y;
       mv.xy+=side*position.x*w;
       streak=vec3(position.x*2.,uv.y,smoothstep(0.,1.,p.y)*smoothstep(2.,12.,-mv.z)*exp(-.44*t));
       gl_Position=projectionMatrix*mv;
     }`,
      fragmentShader: `
     varying vec3 streak;
     void main(){
       float b=streak.y;
       vec3 c=mix(vec3(1.,.155,.014),vec3(1.8,1.18,.41),b*b);
       gl_FragColor=vec4(c,b*(1.-abs(streak.x))*streak.z);
     }`,
    }),
  )
  mesh.frustumCulled = false
  return mesh
}
