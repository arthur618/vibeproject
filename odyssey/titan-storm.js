import * as THREE from 'three'
import { hash } from './surface-terrain.js'

// Lake coordinates and horizontal rain radii, in the same units as flight.
// There is precipitation beneath the convective cells even under light haze.
export const methaneCells = [
  { x: -28, z: -250, radius: 55 },
  { x: 85, z: -310, radius: 31 },
]

// Broken high cloud over the convective layer. Sweep two scales of wind
// across the canopy and use an offset towards the sun for the bright lip.
export const methaneSky = `
  vec3 titanSky(vec3 sky,vec3 d){
    float h=max(.045,d.y), storm=weather.x;
    vec2 q=(cameraPosition.xz+d.xz*(490.-cameraPosition.y)/h)*vec2(.000013,.000024);
    q-=vec2(.00019,.00006)*time;
    float small=.24*texture2D(grit,q*5.3+.17+time*.00011).r+.13*texture2D(grit,q*13.).r;
    float a=.63*texture2D(grit,q).r+small;
    float b=.63*texture2D(grit,q+sun.xz*.00095).r+small;
    float veil=smoothstep(.4-.15*storm,.71-.12*storm,a);
    float sunward=pow(max(dot(sun,d),0.),9.);
    vec3 shade=mix(vec3(.18,.066,.034),vec3(.024,.023,.049),storm);
    vec3 glow=mix(vec3(1.,.59,.21),vec3(.65,.27,.11),storm);
    float edge=clamp(.24+3.8*(a-b)+1.9*(.55-a),0.,1.);
    vec3 cloud=shade+glow*edge*(.56+sunward);
    sky=mix(sky,cloud,veil*smoothstep(.04,.24,h)*.86);
    return sky+glow*sunward*(1.-veil)*(.24+.43*storm);
  }
`

// A low-frequency silhouette for the lake. Intersect the reflected ray
// with the two cloud centres; wind-ruffled water filters out fine detail.
export const methaneMirror = `
  vec3 reflectStorm(vec3 sky,vec3 origin,vec3 dir){
    vec2 q=origin.xz+dir.xz*(67.-origin.y)/max(.01,dir.y);
    float a=length((q-vec2(-33.,-250.))/vec2(100.,78.));
    float b=length((q-vec2(82.,-310.))/vec2(56.,48.));
    float n=texture2D(grit,q*.00022-time*.00017).r;
    float cover=1.-smoothstep(.64,1.23,min(a,b)+.57*(n-.5));
    vec3 bank=mix(vec3(.18,.078,.053),vec3(.025,.028,.058),weather.x);
    return mix(sky,bank*(.57+.81*n),cover*.89);
  }
`

// Pack periodic fractal turbulence and a sunward difference in one
// trilinear read. The 64³ tile costs 512 KiB and is built only on Titan.
function turbulence() {
  const n = 64,
    count = n ** 3
  const field = new Float32Array(count)
  const index = (x, y, z) => (x & 63) + ((y & 63) << 6) + ((z & 63) << 12)
  const grid = new Float32Array(count)
  const weight = new Float32Array(n)
  for (let step = 16; step >= 1; step /= 2) {
    const amp = (step / 16) ** 0.73
    for (let i = 0; i < count; i += step) grid[i] = (hash(i, step + 111) - 0.5) * amp
    if (step === 1) {
      for (let i = 0; i < count; i++) field[i] += grid[i]
      break
    }
    for (let i = 0; i < n; i++) {
      const f = (i % step) / step
      weight[i] = f * f * (3 - 2 * f)
    }
    for (let z = 0; z < n; z++) {
      const iz = z - (z % step),
        w = weight[z]
      for (let y = 0; y < n; y++) {
        const iy = y - (y % step),
          v = weight[y]
        let b = 0
        for (let x = 0; x <= n; x += step) {
          const m = grid[index(x, iy, iz)] * (1 - v) + grid[index(x, iy + step, iz)] * v
          const l = grid[index(x, iy, iz + step)] * (1 - v) + grid[index(x, iy + step, iz + step)] * v
          const a = b
          b = m * (1 - w) + l * w
          if (x === 0) continue
          const offset = index(x - step, y, z)
          for (let i = 0; i < step; i++) field[offset + i] += a + (b - a) * weight[i]
        }
      }
    }
  }
  const data = new Uint8ClampedArray(count * 2)
  for (let i = 0; i < count; i++) {
    const x = i & 63,
      y = (i >> 6) & 63,
      z = i >> 12
    const shade = field[index(x - 2, y + 2, z - 3)]
    data[2 * i] = 128 + field[i] * 172
    data[2 * i + 1] = 128 + (field[i] - shade) * 433
  }
  const map = new THREE.Data3DTexture(new Uint8Array(data.buffer), n, n, n)
  map.format = THREE.RGFormat
  map.wrapS = map.wrapT = map.wrapR = THREE.RepeatWrapping
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

function thunderhead(shared) {
  const map = turbulence()
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, turbulence: { value: map } },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform highp sampler3D turbulence;
      uniform mat4 projectionMatrix;
      uniform vec3 weather,haze,sun;
      uniform float time;
      float ellipsoid(vec3 p,vec3 scale){
        vec3 q=p/scale;
        return dot(q,q);
      }
      // Bound the integration interval tightly. A single rectangular
      // proxy can leave most samples in empty air, especially from camp.
      vec2 interval(vec3 p, vec3 d, vec3 scale){
        vec3 o=p/scale, v=d/scale;
        float iv=1./dot(v,v);
        float t=-dot(o,v)*iv;
        float delta=t*t-(dot(o,o)-1.)*iv;
        if(delta<0.) return vec2(1000.,-1000.);
        return t+vec2(-1.,1.)*sqrt(delta);
      }
      void main(){
        vec3 d=normalize(ray);
        vec2 a=interval(cameraPosition-vec3(-38.,74.,-250.),d,vec3(130.,49.,94.));
        vec2 b=interval(cameraPosition-vec3(78.,65.,-310.),d,vec3(76.,31.,63.));
        float start=max(0.,min(a.x,b.x));
        float span=min(length(ray),max(a.y,b.y))-start;
        if(span<.01 || start>660.) discard;
        float ds=span/19.;
        vec3 rnd=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
        rnd+=dot(rnd,rnd.yzx+33.33);
        float jitter=.41+.18*fract((rnd.x+rnd.y)*rnd.z);
        float transmission=1., depth=0.;
        vec3 radiance=vec3(0.);
        float storm=weather.x;
        vec3 shadow=mix(vec3(.094,.044,.046),vec3(.016,.017,.041),storm);
        vec3 light=mix(vec3(1.,.61,.28),vec3(.74,.38,.21),storm);
        float rim=pow(max(0.,dot(sun,d)),11.);
        for(int i=0;i<19;i++){
          float t=start+(float(i)+jitter)*ds;
          vec3 p=cameraPosition+d*t;
          vec3 q=p-vec3(-35.,68.,-250.);
          q.x-=.33*q.y;
          // Staggered updrafts lean downwind and merge into the shelf.
          float broad=ellipsoid(q,vec3(90.,17.,63.));
          float tower=ellipsoid(q-vec3(-35.,12.,-10.),vec3(56.,27.,43.));
          float peak=ellipsoid(q-vec3(13.,16.,-12.),vec3(30.,24.,42.));
          float small=ellipsoid(q-vec3(110.,-4.,-60.),vec3(51.,18.,43.));
          float shape=min(min(broad,tower),min(peak,small));
          if(shape>1.95) continue;
          vec3 uv=p*vec3(.009,.011,.009)-time*vec3(.007,.001,.001);
          uv.x+=sin(uv.y*8.+time*.16)*.036;
          vec2 n=textureLod(turbulence,uv,0.).rg;
          float f=shape+(n.r-.5)*2.18;
          float density=1.-smoothstep(.27,1.06+.18*storm,f);
          if(density<.001) continue;
          float weight=transmission*(1.-exp(-density*ds*.083));
          float top=smoothstep(50.,109.,p.y);
          float sunward=clamp(.47-.83*n.g+top*.55-q.x*.0034,0.,1.);
          float edge=smoothstep(.39,1.16,f);
          float scatter=.13*top+sunward*(.16+.82*edge+.72*top);
          vec3 lit=shadow+light*(scatter+rim*edge*(.19+1.5*sunward));
          radiance+=lit*weight;
          depth+=t*weight;
          transmission-=weight;
          if(transmission<.012) break;
        }
        float alpha=1.-transmission;
        if(alpha<.003) discard;
        depth/=alpha;
        // Depth at the visible cloud face, not the far wall of the box.
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*d*depth,1.);
        gl_FragDepth=.5+.5*clip.z/clip.w;
        vec3 c=mix(radiance/alpha,haze,.23*smoothstep(75.,490.,depth));
        gl_FragColor=vec4(c,alpha*(1.-smoothstep(430.,660.,depth)));
        #include <colorspace_fragment>
      }`,
  })
  mat.addEventListener('dispose', () => map.dispose())
  const cloud = new THREE.Mesh(new THREE.BoxGeometry(336, 110, 259), mat)
  cloud.position.set(-2, 89, -266.5)
  cloud.renderOrder = 2.4
  return cloud
}

// Wind shears each sheet between the cloud base and lake. Crossed,
// bowed curtains retain depth on a turn and disappear at close range.
function rainCurtains(scene, shared) {
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      varying vec3 world;
      varying vec2 st;
      uniform vec3 weather;
      void main(){
        st=position.xy;
        world=(modelMatrix*vec4(position,1.)).xyz;
        world.x-=world.y*(.17+.16*weather.x);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying vec3 world;
      uniform vec3 weather;
      uniform sampler2D grit;
      uniform float time;
      void main(){
        float dist=distance(world,cameraPosition);
        vec3 surface=normalize(cross(dFdx(world),dFdy(world)));
        float facing=abs(dot(surface,normalize(world-cameraPosition)));
        float h=st.y*.5+.5;
        float q=st.x+.02*sin(4.*h+time*.42+st.x*3.)-.025*time;
        vec2 uv=vec2(q*.017,h*.002+time*.00017);
        float drop=.51*texture2D(grit,uv).r+.29*texture2D(grit,uv*vec2(6.,1.7)).r;
        drop+=.20*texture2D(grit,uv*vec2(25.,3.)).r;
        float fringe=smoothstep(.16,.94,drop);
        float edge=1.-smoothstep(.41,1.07,abs(st.x)+.4*(drop-.5));
        float fall=1.-smoothstep(.69,1.,h);
        float a=smoothstep(4.,39.,dist)*(1.-smoothstep(385.,580.,dist));
        a*=smoothstep(.05,.42,facing)*fall*edge*(.18+.84*fringe)*(.68+.57*weather.x);
        // At a distance the foot of the shower vanishes into spray and
        // haze. Keep the base diffuse even where a hidden island cuts it.
        float mist=smoothstep(85.,265.,dist)*(.46+.54*weather.x);
        a*=mix(1.,smoothstep(.01,.41+.32*weather.x,h+.19*(fringe-.5)),mist);
        vec3 dark=mix(vec3(.088,.043,.047),vec3(.016,.022,.039),weather.x);
        vec3 spray=mix(vec3(1.,.54,.22),vec3(.37,.25,.27),weather.x);
        vec3 c=mix(dark,spray,(.15+.26*fringe)*exp(-h*3.5)+.28*max(-st.x,0.));
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  })
  for (const { x, z, radius } of methaneCells) {
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.PlaneGeometry(2, 2, 20, 1)
      const pos = geo.attributes.position
      for (let j = 0; j < pos.count; j++) pos.setZ(j, 0.13 * Math.sin(pos.getX(j) * 4 + i))
      const sheet = new THREE.Mesh(geo, mat)
      sheet.position.set(x, 32, z + radius * (i - 1) * 0.39)
      sheet.scale.set(radius * 1.3, 35, radius)
      sheet.rotation.y = i === 3 ? 1.43 : i * 0.37 - 0.45
      sheet.renderOrder = 2.3
      scene.add(sheet)
    }
  }
}

function droplets(shared) {
  const count = 6500
  const geo = new THREE.BufferGeometry()
  const ends = new Float32Array(count * 6)
  for (let i = 0; i < count; i++) {
    const q = [hash(i, 49), hash(i, 328), hash(i, 182)]
    ends.set(q, i * 6)
    ends.set(q, i * 6 + 3)
  }
  geo.setAttribute('position', new THREE.BufferAttribute(ends, 3))
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, velocity: { value: new THREE.Vector3() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time,methaneRain;
      uniform vec3 velocity;
      varying float alpha;
      void main(){
        float end=mod(float(gl_VertexID),2.);
        vec3 wind=vec3(1.05,-4.3,.29)*(.71+.63*position.x);
        vec3 p=mod(position*28.+time*wind-cameraPosition+14.,28.)-14.;
        float d=length(p);
        alpha=smoothstep(.65,2.1,d)*(1.-smoothstep(7.,14.,d));
        alpha*=methaneRain*(1.-.92*end)*(.52+.52*position.z);
        vec3 trail=wind-velocity;
        p-=end*trail*min(.048,.058*d/max(.1,length(trail)));
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        gl_FragColor=vec4(.99,.86,.69,alpha);
      }`,
  })
  const rain = new THREE.LineSegments(geo, mat)
  rain.frustumCulled = false
  rain.renderOrder = 4
  return rain
}

export function addTitanStorm(scene, shared) {
  shared.methaneRain = { value: 0 }
  const rain = droplets(shared)
  scene.add(thunderhead(shared), rain)
  rainCurtains(scene, shared)
  const previous = new THREE.Vector3()
  let last = 0
  return (eye) => {
    const storm = shared.weather.value.x
    let local = 0
    for (const { x, z, radius } of methaneCells) {
      const d = Math.hypot(eye.x - x + eye.y * (0.17 + 0.16 * storm), eye.z - z)
      local = Math.max(local, 1 - THREE.MathUtils.smoothstep(d / radius, 0.31, 1.21))
    }
    const below = 1 - THREE.MathUtils.smoothstep(eye.y, 43, 79)
    const strength = below * Math.min(1, storm * 0.75 + local * 0.79)
    shared.methaneRain.value = strength
    const now = shared.time.value
    if (now > last)
      rain.material.uniforms.velocity.value.subVectors(eye, previous).multiplyScalar(1 / (now - last))
    previous.copy(eye)
    last = now
    rain.visible = strength > 0.003
    return strength
  }
}
