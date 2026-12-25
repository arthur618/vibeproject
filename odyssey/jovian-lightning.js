import * as T from 'three'
import { cells } from './storm-chase.js'

// Build tapering, forked channels by recursively displacing the midpoint.
// Different leaders have different silhouettes. All share one draw call.
export function jovianLightning(center) {
  return cloudLightning(center, cells, 28)
}

export function cloudLightning(center, cells, period, reach = 1) {
  const positions = [],
    edges = [],
    uvs = [],
    indices = []
  const { lerp, smoothstep } = T.MathUtils
  let seed = 49731
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const delta = () => rand() - 0.5
  const V = (x, y, z) => new T.Vector3(x, y, z)
  function fork(from, to, strength, start, length, level) {
    const steps = [8, 16, 32, 128][level]
    const pts = [from]
    pts[steps] = to
    for (let span = steps; span > 1; span /= 2) {
      for (let i = 0; i < steps; i += span) {
        const a = pts[i],
          b = pts[i + span]
        const jitter = a.distanceTo(b) * (0.22 + 0.33 * rand())
        pts[i + span / 2] = a
          .clone()
          .lerp(b, 0.5)
          .addScaledVector(V(delta(), 0.64 * delta(), delta()), jitter)
      }
    }
    for (let i = 0; i < steps; i++) {
      const a = pts[i],
        b = pts[i + 1],
        v = b.clone().sub(a)
      const k = positions.length / 3
      for (const j of [i, i + 1]) {
        for (const side of [-1, 1]) {
          positions.push(...pts[j].toArray())
          edges.push(v.x, v.y, v.z, side)
          uvs.push(start + (length * j) / steps, strength * (1 - (0.72 * j) / steps))
        }
      }
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      if (level > 0 && i > 0 && i < steps * 0.83 && rand() < (level === 3 ? 0.094 : 0.088)) {
        const reach = from.distanceTo(to) * (0.12 + 0.33 * rand())
        const dest = a
          .clone()
          .addScaledVector(V(delta() * 1.77, -0.19 - rand() * 0.72, delta() * 1.55), reach)
        fork(a, dest, strength * 0.55, start + (length * i) / steps, length * 0.4, level - 1)
      }
    }
  }
  const ranges = cells.map(() => {
    const start = indices.length
    fork(V(14 * delta(), 41, 13 * delta()), V(24 * delta(), -44, 22 * delta()), 1, 0, 1, 3)
    return [start, indices.length - start]
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('edge', new T.Float32BufferAttribute(edges, 4))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  const uniforms = { age: { value: 0 }, power: { value: 0 }, reach: { value: reach } }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    vertexShader: `
     attribute vec4 edge;
     uniform float reach;
     varying vec4 trace;
     varying vec2 cap;
     void main(){
       vec3 v=(modelViewMatrix*vec4(position,1.)).xyz;
       vec3 path=mat3(modelViewMatrix)*edge.xyz;
       vec3 normal=cross(path,v);
       float d=length(v);
       float fade=smoothstep(2.,12.,d)*(1.-smoothstep(70.,136.,d/reach));
       vec3 side=normal/max(length(normal),.0001);
       float width=(.44+uv.y*1.6)*clamp(d*.024,.55,1.8);
       // Extend both ends in the image plane. A rounded cap eliminates
       // bright triangular spikes where adjacent branches change direction.
       vec3 along=cross(v,side)/max(.001,d);
       float end=mod(float(gl_VertexID),4.)<2.?-1.:1.;
       float halfLen=abs(dot(along,path))/(2.*width);
       v+=width*(side*edge.w+along*end);
       cap=vec2(end*(halfLen+1.),halfLen);
       trace=vec4(edge.w,uv,fade);
       gl_Position=projectionMatrix*vec4(v,1.);
     }`,
    fragmentShader: `
     uniform float age,power;
     varying vec4 trace;
     varying vec2 cap;
     void main(){
       float gap=max(0.,abs(cap.x)-cap.y);
       float d=length(vec2(trace.x,gap));
       float leader=smoothstep(trace.y-.09,trace.y+.03,age*3.8);
       float level=pow(trace.z,.61);
       float core=1.-smoothstep(.013,.047+.027*level,d);
       float atten=clamp(4.*cap.y,.08,1.)*exp(-gap*6.);
       vec3 glow=(vec3(.19,.33,1.)*exp(-6.5*d)+vec3(.22,.4,.8)*exp(-21.*d))*atten;
       gl_FragColor=vec4(core+glow,leader*level*trace.w*power);
     }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  function update(clock, bolt) {
    const t = clock % period
    mesh.visible = false
    for (let i = 0; i < cells.length; i++) {
      const [peak, x, y, z] = cells[i],
        age = t - peak + 0.32
      if (age < 0 || age > 1.55) continue
      const flicker =
        0.54 + 0.46 * Math.exp(-Math.abs(age - 0.33) * 11) + 0.36 * Math.exp(-Math.abs(age - 0.66) * 19)
      const light = flicker * smoothstep(age, 0, 0.29) * (1 - smoothstep(age, 0.75, 1.55))
      uniforms.age.value = age
      uniforms.power.value = lerp(0.06, 1.54, light) * (1 - smoothstep(age, 1.25, 1.55))
      geo.setDrawRange(...ranges[i])
      mesh.position.set(x, y, z).add(center)
      bolt.copy(mesh.position)
      mesh.visible = true
      return light
    }
    return 0
  }
  return {
    mesh,
    update,
    dispose() {
      geo.dispose()
      mat.dispose()
    },
  }
}
