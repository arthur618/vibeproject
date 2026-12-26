import * as T from 'three'
import { faults } from './titania-flight.js'

// Display a travelling wave on the real surface, including the bridge,
// boulders and cliff faces. The colours encode simulated return channels.
export const echoLight = `
 if(ping.w<5.){
   vec3 p=wp-ping.xyz;
   float front=length(p)-ping.w*53.;
   float wake=smoothstep(-30.,0.,front)*(1.-smoothstep(0.,2.,front));
   float ridge=exp(-abs(front)*1.45)+.42*exp(-abs(front+6.)*2.);
   color+=vec3(.19,.68,1.)*(1.-smoothstep(1.15,2.35,ping.w))*(ridge+.14*wake);
   vec3 f=wp-epicenter.xyz;
   float r=length(f);
   float dt=epicenter.w;
   float band=abs(r-dt*36.);
   float ring=exp(-band*.53)+.35*exp(-abs(band-4.)*1.1);
   float line=abs(fract((f.y+f.x*.22+1.8*field)*.29)-.5);
   float strata=exp(-line*12.)*(.23+rock.r*.88);
   float traced=smoothstep(-2.,2.,dt*36.-r)*(1.-smoothstep(49.,89.,r));
   color+=echoHue*(ring+traced*(strata+.085))*(1.-smoothstep(1.8,3.4,dt));
 }
`

function spray() {
  const geometry = new T.BufferGeometry()
  const data = []
  for (let i = 0; i < 1160; i++) data.push(i * 2.399963, (i % 97) / 97, ((i * 37) % 151) / 151)
  geometry.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { age: { value: 0 }, tone: { value: new T.Color() }, kind: { value: 0 } },
    vertexShader: `
 uniform float age,kind;
 varying float bright;
 void main(){
 float t=max(0.,age-position.z*.64);
 vec2 dir=vec2(cos(position.x),sin(position.x));
 float speed=position.y;
 vec2 offset=dir*(2.+t*(4.+11.*speed));
 if(kind<1.5) offset.y*=.29;
 if(kind>.5&&kind<1.5) offset.y+=offset.x*.87;
 float h=t*(12.+15.*position.z-9.*speed)-11.*t*t;
 vec3 p=vec3(offset.x,h,offset.y);
 vec4 view=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*view;
 gl_PointSize=clamp((58.+50.*speed)/max(1.,-view.z),1.,7.);
 bright=smoothstep(.0,.12,t)*(1.-smoothstep(1.4,2.3,t))*smoothstep(-.1,1.,h);
 }`,
    fragmentShader: `
 varying float bright;
 uniform vec3 tone;
 void main(){
 vec2 p=gl_PointCoord-.5;
 gl_FragColor=vec4((tone+.31)*bright*exp(-dot(p,p)*12.),1.);
 }`,
  })
  return new T.Points(geometry, material)
}

export function seismometer(scene, height, shared) {
  const ping = (shared.ping = { value: new T.Vector4(0, 0, 0, 8) })
  const center = (shared.epicenter = { value: new T.Vector4(0, 0, 0, 8) })
  const tint = (shared.echoHue = { value: new T.Color() })
  const plume = spray()
  plume.visible = false
  plume.frustumCulled = false
  scene.add(plume)
  const stations = faults.map(({ x, z, color }) => {
    const base = new T.Group()
    base.position.set(x, height(x, z), z)
    const mat = new T.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    const disc = new T.Mesh(new T.RingGeometry(3.8, 4, 42), mat)
    disc.rotation.x = -Math.PI / 2
    disc.position.y = 0.38
    const crystal = new T.Mesh(new T.OctahedronGeometry(0.72), mat)
    crystal.scale.y = 2.2
    base.add(disc, crystal)
    scene.add(base)
    return { base, mat, crystal, disc }
  })
  let active = -1,
    recorded = false
  function transmit(player, id) {
    const point = stations[id].base.position
    ping.value.set(player.x, player.y + 1, player.z, 0)
    center.value.set(point.x, point.y, point.z, -point.distanceTo(player) / 53)
    tint.value.set(faults[id].color)
    plume.position.copy(point)
    plume.material.uniforms.tone.value.copy(tint.value)
    plume.material.uniforms.kind.value = id
    active = id
    recorded = false
  }
  function update(dt, player) {
    let next = 0,
      distance = Infinity
    const time = shared.time.value
    for (const [i, s] of stations.entries()) {
      const d = s.base.position.distanceTo(player)
      if (d < distance) {
        distance = d
        next = i
      }
      s.base.visible = d < 152
      s.mat.opacity = (1 - T.MathUtils.smoothstep(d, 95, 152)) * (0.6 + 0.31 * Math.sin(time * 3.8))
      s.crystal.rotation.y = time
      s.crystal.position.y = 3.9 + Math.sin(time * 2.3) * 0.55
      s.disc.scale.setScalar(1 + 0.13 * Math.sin(time * 3.8))
    }
    let finished = -1,
      missed = false
    if (active >= 0) {
      ping.value.w += dt
      const age = (center.value.w += dt)
      plume.visible = age > 0 && age < 3
      plume.material.uniforms.age.value = age
      if (!recorded && age >= 0.92) {
        recorded = true
        if (stations[active].base.position.distanceTo(player) < 64) finished = active
        else missed = true
      }
      if (age >= 3.4) active = -1
    }
    const id = active >= 0 ? active : next
    const range = stations[id].base.position.distanceTo(player)
    return {
      id,
      range,
      ready: active < 0 && range <= 39,
      active: active >= 0,
      received: recorded && active >= 0,
      finished,
      missed,
    }
  }
  return { update, transmit }
}
