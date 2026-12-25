import * as T from 'three'
import { energyPoint } from './light-flight.js'

// Camera-facing filaments are drawn along a short world-space history.
// Adjacent vertices share their tangent so turns do not open cracks.
export function lightTrace(scene) {
  const n = 92,
    strands = 9
  const path = new Float32Array(n * 3)
  const stream = new T.InstancedBufferAttribute(new Float32Array(strands), 1)
  for (let i = 0; i < strands; i++) stream.setX(i, i)
  const geo = new T.InstancedBufferGeometry()
  const line = new Float32Array(2 * n * 3)
  const tangent = new Float32Array(line.length)
  const indices = []
  for (let i = 0; i < 2 * n - 2; i += 2) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  geo.setIndex(indices)
  geo.setAttribute('position', new T.BufferAttribute(line, 3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('tangentV', new T.BufferAttribute(tangent, 3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('strand', stream)
  const uniforms = { age: { value: 0 }, intensity: { value: 0 }, tint: { value: new T.Color() } }
  const settings = {
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    forceSinglePass: true,
  }
  const plasma = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      ...settings,
      vertexShader: `
    attribute vec3 tangentV;
    attribute float strand;
    uniform float age;
    varying vec3 trace;
    void main(){
      float k=floor(float(gl_VertexID)*.5)/${n - 1}.;
      float signV=mod(float(gl_VertexID),2.)*2.-1.;
      vec3 u=normalize(tangentV);
      vec3 a=normalize(cross(u,vec3(.98,.08,.03))),b=cross(u,a);
      float angle=strand*2.4+k*(12.+strand*.55)-age*3.7;
      float amount=(.85+.22*strand)*smoothstep(0.,.37,k)*(.84+.27*sin(k*12.+age*2.+strand));
      vec3 p=position+(a*cos(angle)+b*sin(angle))*amount*step(.5,strand);
      vec3 side=normalize(cross(u,cameraPosition-p));
      float width=(1.-.56*k)*(strand<.5?2.6:.44);
      gl_Position=projectionMatrix*viewMatrix*vec4(p+signV*width*side,1.);
      trace=vec3(k,signV,strand);
    }`,
      fragmentShader: `
      uniform float intensity,age;
      uniform vec3 tint;
      varying vec3 trace;
      void main(){
        float a=abs(trace.y);
        float fade=1.-smoothstep(.05,1.,trace.x);
        float glint=.5+.5*sin(37.*trace.x+age*7.+trace.z);
        float beam=exp(-a*4.)+.64*exp(-a*19.);
        float gain=trace.z<.5?1.:.36+glint*.46;
        gl_FragColor=vec4(mix(tint,vec3(1.),exp(-a*12.)),gain*beam*intensity*fade);
      }`,
    }),
  )
  const source = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      ...settings,
      vertexShader: `
      varying vec2 v;
      void main(){
        v=position.xy*2.;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=v*min(23.,-p.z*.26);
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform float age,intensity;
      uniform vec3 tint;
      varying vec2 v;
      void main(){
        float r=length(v);
        float corona=.7+.3*sin(11.*atan(v.y,v.x)+age*5.+r*7.);
        float halo=exp(-r*5.1)*corona;
        float flare=exp(-abs(v.y)*98.-abs(v.x)*4.);
        float pulse=exp(-abs(r-fract(age*1.4)*.73)*56.)*.19*(1.-fract(age*1.4));
        vec3 color=tint*(2.3*halo+.59*flare+pulse)+vec3(.9,1.,1.)*exp(-r*r*118.);
        gl_FragColor=vec4(color,intensity*(1.-smoothstep(.71,.99,r)));
      }`,
    }),
  )
  plasma.frustumCulled = source.frustumCulled = false
  plasma.renderOrder = 8
  source.renderOrder = 9
  source.name = 'energy-source'
  source.visible = plasma.visible = false
  scene.add(plasma, source)
  const v = new T.Vector3(),
    gold = new T.Color(1, 0.54, 0.105)
  return (t) => {
    const show = t > 1.9 && t < 23.4
    source.visible = plasma.visible = show
    if (!show) return
    const { smoothstep } = T.MathUtils
    uniforms.age.value = t
    uniforms.intensity.value = smoothstep(t, 1.9, 2.35) * (1 - smoothstep(t, 22.7, 23.4))
    uniforms.tint.value
      .setRGB(0.09, 0.81, 1)
      .lerp(gold, smoothstep(t, 4.5, 6.6) * (1 - smoothstep(t, 11.4, 13.5)))
    for (let i = 0; i < n; i++) {
      energyPoint(t - (Math.min(1.37, t - 1.89) * i) / (n - 1), v).toArray(path, 3 * i)
      if (!i) source.position.copy(v)
    }
    plasma.visible = t > 2.1
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        line[6 * i + k] = line[6 * i + k + 3] = path[3 * i + k]
        const d = path[3 * Math.max(0, i - 1) + k] - path[3 * Math.min(n - 1, i + 1) + k]
        tangent[6 * i + k] = tangent[6 * i + k + 3] = d + (k === 2 ? 0.00001 : 0)
      }
    }
    geo.attributes.position.needsUpdate = geo.attributes.tangentV.needsUpdate = true
  }
}
