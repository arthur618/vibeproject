import * as T from 'three'

// Local coordinates in the three open reaches of the valley. Each
// column meanders with the crosswind, but stays in its own catchment.
export const vortices = [
  { name: '拱门西谷', x: -41, z: -148, r: 11, h: 96 },
  { name: '赤沙河弯', x: 0, z: -247, r: 16, h: 139 },
  { name: '东崖风口', x: 42, z: -349, r: 20, h: 182 },
]
const { smoothstep } = T.MathUtils
export function dustField(time, weather, height, position) {
  return vortices.map(({ x, z, r, h, name }, i) => {
    const a = time * (0.43 - 0.063 * i) + i * 2.5
    x += Math.sin(a) * r * 0.44
    z += Math.cos(a * 0.86) * r * 0.39
    const y = height(x, z)
    const width = r * (0.93 + 0.13 * Math.sin(a * 1.33) + 0.22 * weather)
    const range = Math.hypot(position.x - x, position.z - z)
    const above = position.y - y
    const strength =
      (1 - smoothstep(range, width * 0.61, width * 1.99)) * (1 - smoothstep(above, 0.39 * h, h))
    return { x, y, z, h, width, name, range, strength, ready: range <= 43 && above < 61 && above > 0 }
  })
}

export function targetWind(state, log) {
  let target = null
  for (const [id, v] of state.dust.entries()) {
    if (log.has(id) || (target && v.range >= target.range)) continue
    const d = Math.atan2(v.x - state.x, state.z - v.z) - state.heading
    target = { ...v, id, angle: Math.atan2(Math.sin(d), Math.cos(d)) }
  }
  return target
}

// Bake the soft radial falloff and fine turbulence once instead of
// recomputing three octaves per fragment for overlapping layers of dust.
function dustSprite() {
  const n = 128,
    data = new Uint8Array(n * n)
  let seed = 119
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const grid = Float32Array.from({ length: 4096 }, random)
  const mix = T.MathUtils.lerp
  function sample(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y) * 64
    const u = smoothstep(x - i, 0, 1),
      v = smoothstep(y - Math.floor(y), 0, 1)
    const row = (k) => mix(grid[k + i], grid[k + i + 1], u)
    return mix(row(j), row(j + 64), v)
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n,
        y = (j + 0.5) / n
      const r = Math.hypot(x - 0.5, y - 0.5)
      const noise =
        0.45 * sample(x * 6, y * 6) +
        0.27 * sample(x * 15, y * 15) +
        0.18 * sample(x * 31, y * 31) +
        0.1 * sample(x * 62, y * 62)
      data[j * n + i] = 255 * (1 - smoothstep(r, 0.1, 0.49)) * smoothstep(noise, 0.22, 0.8)
    }
  const map = new T.DataTexture(data, n, n, T.RedFormat)
  map.generateMipmaps = true
  map.minFilter = T.LinearMipMapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Rotating cloudlets, a skirt of sand scoured from the valley floor
// and short curved streaks of entrained grains. The three columns use
// the same two instanced geometries and a single alpha sprite.
function particles(shared, sand) {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, sand ? 4 : 1))
  geo.instanceCount = sand ? 1800 : 900
  const mat = new T.ShaderMaterial({
    uniforms: shared,
    defines: sand ? { SAND: 1 } : {},
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      uniform float time;
      uniform vec4 columns[3];
      uniform vec3 sun,haze,weather;
      varying vec2 coord;
      varying vec3 tint;
      varying float density;
      void main(){
        int index=gl_InstanceID%3;
        float i=float(gl_InstanceID);
        vec4 cell=columns[index];
        float height=index==0?96.:index==1?139.:182.;
        vec3 a=fract(vec3(.75487767,.56984029,.3295459)*(i+1.));
        vec3 b=fract(vec3(.437547,.348783,.926784)*(i+26.));

        float t=time;
        float h=fract(a.x+t*(.042+.034*b.z));
        float theta=a.y*6.283185+t*(1.75+.54*b.x)-h*7.;
        float braid=sin(2.*theta+16.*h-t*2.6);
        bool foot=a.z<.29;
        if(foot) h*=.135;
        float r=cell.w;
        float bulb=smoothstep(.57,1.,h);
        float radius=r*(.36+.72*h+bulb*1.19+.13*sin(h*10.+t*.8)+braid*.085);
        radius*=.63+.54*b.y;
        if(foot)radius=r*(.76+1.62*b.y+h*3.);
        #ifdef SAND
          theta+=uv.x*(.027+.126*b.z);
          h+=.003*uv.x;
        #endif
        vec2 swirl=vec2(cos(theta),sin(theta));
        vec2 tilt=vec2(1.65*h+.66*sin(7.*h+t*.5),.53*sin(h*9.+t*.6))*r*h;
        vec3 p=cell.xyz+vec3(radius*swirl.x+tilt.x,h*height-1.,radius*swirl.y+tilt.y);
        float light=.47+.49*dot(swirl,normalize(sun.xz));
        float dist=length(p-cameraPosition);
        float fog=1.-exp(-dist*(.0017+.008*weather.x*weather.x));
        vec3 lit=mix(vec3(.132,.041,.018),vec3(1.08,.6,.274),light);
        lit*=.78+.42*b.z+.53*h;
        lit*=1.-.42*weather.x;
        tint=mix(lit,haze,fog);
        density=(1.-smoothstep(220.,505.,dist))*(1.-smoothstep(.67,1.,h));
        vec4 view=modelViewMatrix*vec4(p,1.);
        coord=uv-.5;
        #ifdef SAND
          float w=(.014+.082*b.y)*max(1.,dist*.019);
          view.y+=coord.y*w;
          density*=smoothstep(1.,6.,dist)*(1.-smoothstep(65.,143.,dist))*(.37+.4*a.z);
          tint+=vec3(.55,.36,.17)*b.z;
        #else
          float s=r*(.48+.74*a.z+.77*h+.55*b.z);
          if(foot)s=r*(.52+.51*b.z);
          float rot=a.y*6.28+t*(.32+b.z*.58);
          coord=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*coord;
          // A cloudlet near the eye must not cover the whole framebuffer.
          float size=min(s,dist*.53);
          view.xy+=position.xy*vec2(size,size*(foot?.49:1.11));
          density*=smoothstep(.9,.57*s+1.,dist)*(.56+.19*b.z)*(.86+.38*braid);
          if(foot) density*=.62*(1.-smoothstep(.03,.135,h));
          else density*=.98-.56*bulb;
        #endif
        tint=sqrt(max(tint,vec3(0.)));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform sampler2D dustMap;
      varying vec2 coord;
      varying vec3 tint;
      varying float density;
      void main(){
        float alpha=density;
        vec3 c=tint;
        #ifdef SAND
          alpha*=1.-smoothstep(.12,.5,length(coord));
        #else
          float n=texture2D(dustMap,coord+.5).r;
          alpha*=n;
          c*=.93+.19*n;
        #endif
        gl_FragColor=vec4(c,alpha);

      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = sand ? 4 : 3
  return mesh
}

function sonde() {
  const rig = new T.Group()
  const shell = new T.Mesh(
    new T.SphereGeometry(1.22, 18, 8, 0, Math.PI * 2, 0, 1.23),
    new T.MeshBasicMaterial({ color: 0x75f6ff, side: T.DoubleSide }),
  )
  const lines = []
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    lines.push(1.15 * Math.cos(a), 0.42, 1.15 * Math.sin(a), 0, -1.6, 0)
  }
  const wires = new T.BufferGeometry()
  wires.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
  const sensor = new T.Mesh(new T.BoxGeometry(0.62, 0.83, 0.62), new T.MeshBasicMaterial({ color: 0xffc54a }))
  sensor.position.y = -1.78
  rig.add(shell, sensor, new T.LineSegments(wires, new T.LineBasicMaterial({ color: 0xefffff })))
  rig.visible = false
  return rig
}

export function martianWeather(scene, shared, height, log) {
  const centers = vortices.map(() => new T.Vector4())
  shared.columns = { value: centers }
  shared.dustMap = { value: dustSprite() }
  const probes = vortices.map(sonde)
  const releases = []
  scene.add(...probes, particles(shared, false), particles(shared, true))
  return (camera) => {
    const time = shared.time.value
    const cells = dustField(time, shared.weather.value.x, height, camera.position)
    cells.forEach(({ x, y, z, width, h }, i) => {
      centers[i].set(x, y, z, width)
      if (!log.has(i)) return
      const rig = probes[i]
      if (!rig.visible) {
        releases[i] = { start: camera.position.clone(), t: time < 0.01 ? -6 : time }
        rig.visible = true
      }
      const { t, start } = releases[i]
      const age = time - t,
        u = smoothstep(age, 0, 1.35)
      const a = time * 0.83 + i
      rig.position.set(
        x + Math.cos(a) * width * 1.23,
        y + 6 + h * 0.38 * smoothstep(age, 0.3, 5) + Math.sin(a * 0.84) * 4,
        z + Math.sin(a) * width * 1.23,
      )
      rig.position.lerp(start, 1 - u)
      rig.position.y += Math.sin(Math.PI * u) * 7
      rig.rotation.set(0.24 * Math.sin(a), a, 0.29 * Math.cos(a))
      rig.scale.setScalar(smoothstep(age, 0.17, 0.72))
    })
    return cells
  }
}
