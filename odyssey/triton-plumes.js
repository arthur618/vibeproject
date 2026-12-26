import * as T from 'three'
import { hash } from './surface-terrain.js'
import { nitrogenVents } from './triton-geology.js'
import { geysers } from './triton-flight.js'

// The dark, entrained dust slows as it rises. The thin upper wind then
// shears the drifting cap east, over the fan below. Fast ice grains and
// large, translucent packets share a stream line but different lifetimes.
const vertex = `
  attribute vec4 parcel;
  varying vec2 uvw, seed;
  varying vec4 shade;
  uniform float time, power, cap, bend, phase;
  void main(){
    float t=fract(parcel.x+time*(.72+.47*parcel.y)*37./cap*.24);
    float angle=parcel.z*6.283185;
    float radius=sqrt(parcel.w);
    float age=1.-(1.-t)*(1.-t);
    float drift=t*t*t;
    float height=cap*power;
    float wave=.5+.5*sin(12.*t-time*2.6+phase);
    float w=(1.1+age*height*.071+drift*11.)*(.81+.34*wave);
    vec2 swirl=vec2(cos(angle+2.*t),sin(angle+2.*t));
    vec3 p=vec3(0.,height*(age*(.85+.25*parcel.y)-.22*drift),0.);
    p.xz=radius*w*swirl+vec2(1.,-.27)*(bend*drift+age*age*3.);
    p.xz+=w*.34*vec2(cos(12.*t+phase-time*.6),sin(8.*t+phase-time*.5));
    vec3 eye=(modelViewMatrix*vec4(p,1.)).xyz;
    float range=length(eye);
    float fade=smoothstep(.8,4.,range)*(1.-smoothstep(.52,1.,t));
    float light=.5-.5*swirl.x;
    uvw=position.xy;
    seed=parcel.yz;
    #ifdef GRAIN
      float spark=pow(.5+.5*sin(time*5.+parcel.z*87.),8.);
      float size=max(.018+parcel.y*.044,.00137*range);
      vec3 motion=mat3(viewMatrix)*vec3(3.*bend*t*t,height*(2.-2.*t-.66*t*t),-.81*bend*t*t);
      vec2 dir=motion.xy+motion.z*eye.xy/max(.01,-eye.z);
      vec2 along=dir/max(.001,length(dir));
      eye.xy+=vec2(along.y,-along.x)*uvw.x*size+along*uvw.y*(size+min(.036*range,.0032*length(dir)));
      vec3 cold=mix(vec3(.11,.24,.51),vec3(.73,.92,1.),light);
      shade=vec4(cold+.6*spark,fade*(.23+.48*spark+.32*parcel.y));
    #else
      float size=(.84+.89*parcel.y)*(.76+.54*w);
      if(parcel.w<.32)size*=.49;
      fade*=smoothstep(.6,3.1,range/size);
      vec2 span=min(vec2(size,size*(1.52-.57*t)),vec2(.22,.32)*range);
      eye.xy+=span*uvw;
      vec3 ash=mix(vec3(.009,.006,.024),vec3(.11,.061,.098),age*.78+wave*.22);
      vec3 ice=mix(vec3(.18,.31,.59),vec3(.93,.68,.63),light);
      float rim=smoothstep(.42,.99,radius)*(.32+.63*light);
      vec3 c=mix(ash,ice,rim);
      shade=vec4(c,fade*(.25+.16*wave)*(.8+power*.24));
    #endif
    gl_Position=shade.a<.003?vec4(2.,2.,2.,1.):projectionMatrix*vec4(eye,1.);
  }`
const fragment = `
  uniform sampler2D grit;
  varying vec2 uvw,seed;
  varying vec4 shade;
  void main(){
    float r=dot(uvw,uvw);
    if(r>=1.)discard;
    float alpha=1.-r;
    #ifndef GRAIN
      vec2 at=seed+uvw*.015;
      float cloud=texture2D(grit,at).r*.72+texture2D(grit,at*2.73).r*.28;
      alpha*=smoothstep(.015,.69,cloud+.22-.49*r);
    #endif
    gl_FragColor=vec4(shade.rgb,shade.a*alpha);
    #include <colorspace_fragment>
  }`

function spray(i, shared, grain) {
  const n = grain ? 1650 : 206
  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const data = new Float32Array(n * 4)
  for (let j = 0; j < data.length; j++) data[j] = hash(j + 100 * i, grain ? 287 : 308)
  geometry.setAttribute('parcel', new T.InstancedBufferAttribute(data, 4))
  geometry.instanceCount = n
  const material = new T.ShaderMaterial({
    uniforms: {
      time: shared.time,
      grit: shared.grit,
      power: shared.jetPower,
      cap: { value: geysers[i].height },
      bend: { value: geysers[i].bend },
      phase: { value: 2 * i },
    },
    defines: grain ? { GRAIN: 1 } : {},
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = grain ? 5 : 4
  return mesh
}

export function tritonPlumes(scene, shared, height) {
  const roots = nitrogenVents.map(([x, z], i) => {
    const root = new T.Group()
    root.position.set(x, height(x, z), z)
    root.add(spray(i, shared, false), spray(i, shared, true))
    scene.add(root)
    return root
  })
  return (pos, yaw) => {
    let id = 0,
      distance = Infinity
    roots.forEach((group, i) => {
      const d = Math.hypot(group.position.x - pos.x, group.position.z - pos.z)
      group.visible = d < 550
      if (d < distance) {
        distance = d
        id = i
      }
    })
    const source = roots[id].position
    const delta = source.y - pos.y
    const error = Math.atan2(source.x - pos.x, pos.z - source.z) - yaw
    return {
      id,
      distance,
      ready: distance < 29 && Math.abs(delta) < 32,
      angle: Math.atan2(Math.sin(error), Math.cos(error)),
    }
  }
}
