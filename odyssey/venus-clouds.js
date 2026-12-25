import * as T from 'three'
import { cloudLightning } from './jovian-lightning.js'

// A small, tileable 3D field. Bake the turbulent octaves and the optical
// depth towards the sun together. Two filtered lookups per marching step.
function billows() {
  const n = 64
  const field = new Float32Array(n ** 3)
  let seed = 47917
  for (let m = 4; m <= n; m *= 2) {
    const base = Float32Array.from(
      { length: m ** 3 },
      () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    )
    const sample = (x, y, z) => base[((x & (m - 1)) * m + (y & (m - 1))) * m + (z & (m - 1))]
    const lerp = T.MathUtils.lerp
    const fade = (x) => x * x * (3 - 2 * x)
    const w = 0.497 * (4 / m) ** 0.9
    for (let x = 0; x < n; x++)
      for (let y = 0; y < n; y++) {
        const i = ((x * m) / n) | 0,
          j = ((y * m) / n) | 0
        const u = fade((x * m) / n - i),
          v = fade((y * m) / n - j)
        const slice = (k) =>
          lerp(
            lerp(sample(i, j, k), sample(i + 1, j, k), u),
            lerp(sample(i, j + 1, k), sample(i + 1, j + 1, k), u),
            v,
          )
        for (let z = 0; z < n; z++) {
          const k = ((z * m) / n) | 0
          field[(x * n + y) * n + z] += w * lerp(slice(k), slice(k + 1), fade((z * m) / n - k))
        }
      }
  }
  const data = new Uint8Array(n ** 3 * 2)
  for (let i = 0; i < field.length; i++) {
    const x = i % 64,
      y = (i >> 6) % 64,
      z = i >> 12
    const up = (k) => field[(((z - k) & 63) * n + ((y + k) & 63)) * n + ((x - k) & 63)]
    data[2 * i] = Math.min(255, field[i] * 255)
    data[2 * i + 1] = Math.min(255, (up(1) * 0.64 + up(3) * 0.36) * 255)
  }
  const map = new T.Data3DTexture(data, n, n, n)
  map.format = T.RGFormat
  map.minFilter = map.magFilter = T.LinearFilter
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping
  map.needsUpdate = true
  return map
}

export const venusSky = `
  float above=smoothstep(126.,183.,cameraPosition.y);
  float bend=pow(max(0.,dot(sun,d)),8.);
  vec3 horizon=mix(haze,vec3(1.15,.74,.37),above);
  c=mix(horizon,mix(vec3(.19,.067,.024),vec3(.026,.013,.041),above),smoothstep(-.02,.63,d.y));
  c+=vec3(1.,.57,.18)*bend*(.52+above*.64)*(1.-.7*weather.x);
  c+=vec3(.32,.29,.68)*weather.z;
  c=mix(c,vec3(.002,.019,.046)*(1.+max(0.,d.y)),radar);
`

export function venusAtmosphere(scene, shared) {
  const map = billows()
  const strike = { value: new T.Vector3() }
  const flash = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { ...shared, billows: { value: map }, strike, flash },
    side: T.BackSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D billows;
      uniform mat4 projectionMatrix;
      uniform float time,radar,flash;
      uniform vec3 weather, sun, haze, strike;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float s=(d.y<0.?-1.:1.)*max(.0001,abs(d.y));
        vec2 t=(vec2(86.,174.)-cameraPosition.y)/s;
        float start=clamp(min(t.x,t.y),0.,665.);
        float end=clamp(max(t.x,t.y),0.,665.);
        if(start>=end) discard;
        // Reject the volume if a nearby ridge lies in front of the layer.
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*d*max(.13,start),1.);
        gl_FragDepth=.5+.5*clip.z/clip.w;
        float stride=(end-start)/18.;
        vec3 seed=fract(vec3(gl_FragCoord.xyx)*.1031);
        seed+=dot(seed,seed.yzx+33.33);
        float jitter=fract((seed.x+seed.y)*seed.z);
        float focus=smoothstep(100.,400.,end-start)*.84;
        float distanceAlong=start;
        vec3 sum=vec3(0.);
        float transmission=1.;
        float forward=pow(max(0.,dot(sun,d)),6.);
        float storm=weather.x;
        for(int i=0;i<18;i++){
          float u=float(i)/18.;
          float spacing=stride*mix(1.,2.*u+1./18.,focus);
          vec3 p=cameraPosition+(distanceAlong+spacing*(.43+.14*jitter))*d;
          float h=(p.y-130.)/44.;
          vec3 q=p*vec3(.0036,.0065,.0048)+vec3(.019,.001,.004)*time;
          q.x+=h*.057;
          vec2 fine=texture(billows,q*3.87+vec3(.0,.005,.002)*time).rg;
          vec2 f=texture(billows,q+(.12*fine.r-.06)).rg;
          f+=.39*(fine-.5);
          float mass=smoothstep(.394,.58,f.r+.046*storm-.32*h*h);
          float depth=mass*(1.-smoothstep(.63,1.,abs(h)))*(1.-smoothstep(330.,665.,distanceAlong));
          float absorb=1.-exp(-depth*spacing*.136);
          float light=clamp(.27+.45*h+4.1*(f.r-f.g)-.86*(f.g-.5),.0,1.);
          vec3 shadow=mix(vec3(.083,.032,.019),vec3(.017,.012,.03),storm);
          vec3 lit=mix(vec3(1.75,1.22,.6),vec3(.88,.54,.27),storm);
          vec3 color=mix(shadow,lit,light*light);
          color+=vec3(1.,.56,.17)*forward*(.2+light*1.2)*(1.-.68*storm);
          vec3 v=p-strike;
          color+=vec3(.52,.58,1.9)*flash*3300./(980.+dot(v,v));
          color=mix(color,haze,.33*smoothstep(135.,570.,distanceAlong));
          sum+=color*(transmission*absorb);
          transmission*=1.-absorb;
          if(transmission<.02)break;
          distanceAlong+=spacing;
        }
        gl_FragColor=vec4(sum/max(.001,1.-transmission),(1.-transmission)*(1.-radar));
        #include <colorspace_fragment>
      }`,
  })
  const layer = new T.Mesh(new T.SphereGeometry(1, 24, 16), material)
  layer.frustumCulled = false
  layer.renderOrder = 5
  const arc = cloudLightning(
    new T.Vector3(),
    [
      [0.45, -32, 71, -152],
      [2.32, -28, 68, -159],
      [4.52, -76, 74, -246],
      [8.4, 66, 135, -233],
      [12.1, -45, 116, -246],
      [16.3, -20, 95, -184],
      [20.3, 44, 112, -281],
      [24.3, 62, 103, -204],
      [28.1, 2, 102, -276],
    ],
    32,
    2.5,
  )
  arc.mesh.scale.set(1.85, 1, 1.42)
  arc.mesh.renderOrder = 4
  scene.add(layer, arc.mesh)
  material.addEventListener('dispose', () => map.dispose())
  let age = 0
  return (dt, weather) => {
    layer.visible = shared.radar.value < 0.999
    const active = weather === '高空闪电'
    age = active ? age + dt : 0
    flash.value = active ? arc.update(age, strike.value) : 0
    arc.mesh.visible = active && flash.value > 0 && layer.visible
    arc.mesh.material.uniforms.power.value *= 1 - shared.radar.value
    shared.weather.value.z = flash.value * 0.67
  }
}
