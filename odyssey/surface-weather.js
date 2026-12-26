import * as THREE from 'three'
import { hash } from './surface-terrain.js'
// Airless worlds cycle illumination and local ejecta instead of rain.
const cycles = {
  mercury: ['日照', '日冕辉光', '晨昏线'],
  venus: ['硫酸云海', '高空闪电', '浓雾'],
  earth: ['极光夜', '极昼晴空', '阵雪', '暴风雪'],
  moon: ['斜阳', '地照', '日冕辉光'],
  mars: ['晴空', '扬尘', '沙尘暴'],
  phobos: ['日照', '火星反照', '星夜'],
  ceres: ['星夜', '晨光', '日照'],
  io: ['熔岩潮', '火山喷发', '火山灰'],
  europa: ['星夜', '木星反照', '冰粒喷流'],
  titan: ['薄霾', '甲烷阵雨', '甲烷风暴'],
  enceladus: ['冰羽', '潮汐强喷', '静夜'],
  titania: ['晨光', '日照', '星夜'],
  triton: ['薄霾', '氮冰喷流', '冰尘'],
  pluto: ['晨光', '蓝霾', '星夜'],
}
const vents = new Set(['io', 'enceladus', 'europa', 'triton'])
const atmospheres = new Set(['earth', 'mars', 'titan', 'venus'])

// An index change sets a target. Light, density and suspended particles
// approach it continuously, even if the player cycles twice mid-transition.
export function weatherCycle(id, scene, shared, sky, height) {
  const names = cycles[id] || cycles.moon
  const air = atmospheres.has(id)
  const vent = vents.has(id)
  const daylight = {
    冰羽: 0.83,
    潮汐强喷: 1,
    冰尘: 0.42,
    静夜: 0.2,
    熔岩潮: 0.72,
    火山喷发: 0.42,
    火山灰: 0.22,
    极光夜: 0.25,
    日照: 1,
    日冕辉光: 1.38,
    晴空: 1,
    晨光: 0.74,
    星夜: 0.25,
    地照: 0.42,
    斜阳: 1,
    木星反照: 0.65,
    火星反照: 0.63,
    晨昏线: 0.28,
    蓝霾: 0.57,
  }
  const light = daylight[names[0]] ?? 1
  const state = new THREE.Vector3(0, light, 0)
  const haze = shared.haze.value
  const normal = haze.clone()
  const murk = new THREE.Color(
    { enceladus: 0x324869, mars: 0xaa5030, earth: 0x859cba, titan: 0x786773, venus: 0x91765e, io: 0x884943 }[
      id
    ] || 0x83bada,
  )
  const nightHaze = new THREE.Color(0x244665)
  const polar = (shared.polar = sky.uniforms.polar = { value: Number(id === 'earth') })
  shared.weather = sky.uniforms.weather = { value: state }
  let elapsed = 0,
    index = 0,
    manual = false,
    touring = false
  if (id === 'titan') sky.defines.TITAN = 1
  if (
    (air && id !== 'venus' && id !== 'titan') ||
    (vent && id !== 'io' && id !== 'enceladus' && id !== 'triton')
  )
    particles(scene, shared, id, height, vent)
  if (id === 'triton') particles(scene, shared, id, height, false)
  if (id === 'io') particles(scene, shared, 'ash', height, false)
  return (dt, advance, onTour, observe) => {
    if (!onTour) elapsed += dt
    // Keep a stationary observation in daylight for the full transit,
    // even when the automatic cycle was about to switch to night.
    if (id === 'pluto' && observe) {
      elapsed = 0
      if (index === 2) index = 0
      manual = true
    } else if (onTour && !touring && !advance) {
      elapsed = 0
      index = id === 'io' || id === 'venus' ? 1 : 0
      manual = false
    } else if (advance || elapsed > 24) {
      elapsed = 0
      index = (index + 1) % names.length
      manual = advance
    }
    touring = onTour
    const k = 1 - Math.exp(-dt * (manual ? 3.6 : 0.85))
    polar.value += (Number(names[index] === '极光夜') - polar.value) * k
    const density =
      id === 'earth'
        ? [0, 0, 0.54, 1][index]
        : air || vent
          ? [0, 0.54, 1][index]
          : names[index] === '蓝霾'
            ? 0.36
            : 0
    if (id === 'triton') shared.jetPower.value += ([1, 1.52, 0.62][index] - shared.jetPower.value) * k
    if (id === 'enceladus') shared.jetPower.value += ([1, 1.4, 0.26][index] - shared.jetPower.value) * k
    if (id === 'io') shared.eruption.value += ([0.43, 1, 0.13][index] - shared.eruption.value) * k
    state.x += (density - state.x) * k
    state.y += ((daylight[names[index]] ?? 1) - state.y) * k
    state.z = 0
    haze
      .copy(normal)
      .lerp(murk, state.x * 0.92)
      .multiplyScalar(0.2 + 0.8 * state.y + state.z * 0.34)
    if (id === 'earth') haze.lerp(nightHaze, polar.value)
    return names[index]
  }
}

// Wind-driven particles use a wrapping world-space volume. Vents use a
// ballistic arc instead, with one fixed source below the horizon line.
function particles(scene, shared, id, height, vent) {
  const dust = id === 'mars',
    ash = id === 'ash'
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array((vent ? 2300 : 3100) * 3)
  for (let i = 0; i < pos.length; i++) pos[i] = hash(i, 437)
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const source = new THREE.Vector3(-16, height(-16, -34), -34)
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, source: { value: source } },
    defines:
      id === 'triton' ? { FROST: 1 } : vent ? { PLUME: 1 } : dust ? { SAND: 1 } : ash ? { ASH: 1 } : {},
    transparent: true,
    depthWrite: false,
    blending: vent ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `
   uniform vec3 weather,source;
   uniform float time,submerged;
   varying float alpha;
   void main(){
     vec3 q=position;
     float size,storm=weather.x;
     vec3 p;
     #ifdef PLUME
       float t=fract(q.z+time*(.22+.18*q.x));
       float a=q.y*6.283185;
       float power=.22+.78*storm;
       p=source+vec3(cos(a)*15.*(q.x+.05)*t,4.*t*(1.-t)*(9.+q.x*27.),sin(a)*12.*q.x*t)*power;
       size=155.*(.25+q.y);
       alpha=(.26+storm)*smoothstep(.0,.13,t)*(1.-smoothstep(.44,.99,t));
     #else
       vec3 wind=vec3(4.,-1.5,1.);
       size=29.*(.4+q.y);
       #ifdef FROST
         wind=vec3(10.5,-.58,-2.8);
         size=18.+q.x*25.;
         storm=.52*smoothstep(.54,.97,storm);
       #endif
       #ifdef SAND
         wind=vec3(13.,-.3,1.5);
         size=21.+q.x*42.;
       #endif
       #ifdef ASH
         wind=vec3(1.7,-1.4,.24);
         size=34.+q.x*19.;
         storm=smoothstep(.51,.99,storm);
       #endif
       p=mod(q*32.+wind*time*(.76+q.y*.6)-cameraPosition+16.,32.)-16.;
       alpha=storm*(1.-smoothstep(8.,16.,length(p)))*smoothstep(.44,2.,length(p));
       p+=cameraPosition;
     #endif
     alpha*=1.-submerged;
     vec4 mv=viewMatrix*vec4(p,1.);
     gl_PointSize=clamp(size/max(-mv.z,.1),1.,46.);
     gl_Position=projectionMatrix*mv;
   }`,
    fragmentShader: `
   varying float alpha;
   uniform float volcanic;
   void main(){
      vec2 p=gl_PointCoord-.5;
      vec3 color=mix(vec3(.69,.89,1.),vec3(1.,.24,.035),volcanic);
      #ifdef FROST
        p.y*=2.4;
      #endif
      #ifdef SAND
        color=vec3(1.,.53,.27);
        p.y*=2.8;
      #endif
      #ifdef ASH
        color=vec3(.092,.052,.065);
      #endif
      gl_FragColor=vec4(color,alpha*(1.-smoothstep(.04,.49,length(p)))*.81);
   }`,
  })
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  points.renderOrder = 4
  scene.add(points)
}
