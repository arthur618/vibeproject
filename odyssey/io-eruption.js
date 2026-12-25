import * as THREE from 'three'
import { hash } from './surface-terrain.js'

// The two populations share a vent but have different ranges. Molten clasts
// trace parabolas through the lake surface. The finer condensate climbs in a
// dense column before spreading into a thin canopy above the fountain.
const common = `
  attribute vec4 launch,grain;
  uniform float time,eruption;
  varying vec2 st;
  varying vec4 tint;
  float visibility(float d){
    return smoothstep(.65,4.,d)*(1.-smoothstep(390.,585.,d));
  }
`

const jets = `
  ${common}

  void main(){
    float life=fract(launch.w+time*launch.z);
    float span=grain.w;
    // Evaluate the whole curved tail at earlier times along this trajectory.
    #ifdef BOMB
      float v=0.;
    #else
      float v=position.y;
    #endif
    float t=max(0.,1.23*life-v*span);
    float energy=.56+.56*eruption;
    float h=launch.y*energy;
    float r=launch.x*energy;
    vec2 dir=vec2(cos(grain.x),sin(grain.x));
    vec2 xz=dir*(grain.y+t*r);
    vec3 p=vec3(xz.x,4.*h*t*(1.-t)-.72,xz.y);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    float heat=(1.-smoothstep(.0,1.25,t))*(.8+.2*sin(grain.x*14.));
    #ifdef BOMB
      float spin=grain.x+time*(2.+grain.y);
      vec3 axis=normalize(vec3(dir.x,.4,dir.y));
      vec3 rock=position*vec3(.73,1.23,.92);
      vec3 rotated=cos(spin)*rock+sin(spin)*cross(axis,rock)+(1.-cos(spin))*dot(axis,rock)*axis;
      float light=clamp(.63+.76*heat-.43*rotated.y,.18,1.);
      tint=vec4(light,heat,.0,1.);
      st=uv;
      float radius=.38*grain.z*visibility(length(eye.xyz));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p+rotated*radius,1.);
    #else
      vec3 tangent=normalMatrix*vec3(dir.x*r,4.*h*(1.-2.*t),dir.y*r);
      vec3 side=cross(eye.xyz,tangent);
      float d=length(eye.xyz);
      float width=grain.z*(1.-.71*v)*length(modelMatrix[0].xyz);
      eye.xyz+=side*inversesqrt(max(1.e-8,dot(side,side)))*width*position.x;
      st=position.xy;
      float pulse=.73+.27*cos((time-life/launch.z)*3.82);
      float alpha=visibility(d)*pulse*(.55+.65*eruption);
      tint=vec4(1.,.13+.51*heat,.023+.103*heat*heat,alpha);
      gl_Position=projectionMatrix*eye;
    #endif
  }
`
const molten = `
  varying vec2 st;
  varying vec4 tint;

  void main(){
    float x=abs(st.x);
    float core=1.-smoothstep(.035,.31,x);
    float glow=1.-x;
    float a=(1.-st.y)*smoothstep(0.,.065,st.y)*(core+.24*glow*glow);
    vec3 c=tint.rgb*vec3(1.,.56+.44*core,.4+.6*core);
    gl_FragColor=vec4(c,tint.a*a);
  }
`

const crust = `
  varying vec2 st;
  varying vec4 tint;
  uniform sampler2D grit;
  void main(){
    float f=texture2D(grit,st*.021).r+.38*texture2D(grit,st*.092).g;
    float heat=smoothstep(.33,.86,f+.31*tint.g);
    vec3 c=mix(vec3(.23,.042,.019),vec3(1.,.36+.42*tint.g,.076),heat);
    gl_FragColor=vec4(c*tint.r,1.);
  }
`

const vapour = `
  ${common}
  varying vec2 seed;
  void main(){
    float phase=fract(launch.w+time*launch.z);
    float k=.71+.36*eruption;
    float t=phase*1.65;
    float r=launch.x*k*t*t*(.14+.86*t);
    float h=launch.y*k*t*(2.-t);
    float angle=grain.x+.09*sin(4.*t+grain.y);
    vec3 p=vec3(cos(angle)*r,h,sin(angle)*r);
    float size=grain.z*(.55+.55*t)*k*length(modelMatrix[0].xyz);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    float d=length(eye.xyz);
    float fade=smoothstep(.04,.18,phase)*(1.-smoothstep(.64,.93,phase));
    float blue=smoothstep(.14,.34,phase);
    vec3 c=mix(vec3(1.,.26,.04),vec3(.24,.53,.92),blue);
    c+=vec3(.36,.23,.04)*smoothstep(.82,.98,t)*grain.w;
    float alpha=(.09+.046*eruption)*fade*visibility(d)*smoothstep(.46,1.65,d/size);
    // In the cap, spin the long axis of each wisp into the direction
    // of outward travel. The projected tangent changes as you bank.
    float spread=smoothstep(.63,.96,t);
    c+=spread*vec3(.071,.14,.1);
    alpha*=1.+spread*(1.2+2.1*grain.w);
    tint=vec4(c,alpha);
    seed=vec2(grain.y,grain.x)+time*.002;
    st=vec2(position.x,position.y*2.-1.);
    vec2 along=(normalMatrix*vec3(cos(angle)*r*3.,2.*launch.y*k*t*(1.-t),sin(angle)*r*3.)).xy;
    vec2 a=along*inversesqrt(max(dot(along,along),1.e-6));
    vec2 b=vec2(-a.y,a.x);
    // Bound screen coverage inside the column, even in a low pass.
    eye.xy+=min(size,d*.27)*(a*st.x*(1.+.56*spread)+b*st.y*(1.-spread*.61));
    gl_Position=alpha<.001 ? vec4(2.,2.,2.,1.) : projectionMatrix*eye;
  }
`
const condensate = `
  uniform sampler2D grit;
  varying vec2 st,seed;
  varying vec4 tint;
  void main(){
    float f=max(0.,1.-dot(st,st));
    vec2 uv=st*.009+seed;
    float cloud=texture2D(grit,uv).r;
    cloud+=.51*texture2D(grit,uv*3.6).r+.25*texture2D(grit,uv*11.4).g;
    float a=tint.a*f*f*smoothstep(.38,1.42,cloud);
    gl_FragColor=vec4(tint.rgb*a,a*.88);
  }
`

// One strip per instance. The vertex shader widens it perpendicular to
// the viewing ray so the ribbon narrows correctly from any flight angle.
function strands(shared, count, steps, sample, mist) {
  const geo = new THREE.InstancedBufferGeometry()
  const strip = [],
    indices = []
  for (let i = 0; i <= steps; i++) {
    const j = 2 * i
    strip.push(-1, i / steps, 0, 1, i / steps, 0)
    if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  geo.setIndex(indices)
  geo.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3))
  const launches = [],
    grains = [],
    bombs = [],
    sizes = []
  for (let i = 0; i < count; i++) {
    const [launch, grain] = sample(i)
    launches.push(...launch)
    grains.push(...grain)
    if (!mist && i % 3 && grain[2] > 0.9) {
      bombs.push(...launch)
      sizes.push(...grain)
    }
  }
  geo.setAttribute('launch', new THREE.InstancedBufferAttribute(new Float32Array(launches), 4))
  geo.setAttribute('grain', new THREE.InstancedBufferAttribute(new Float32Array(grains), 4))
  geo.instanceCount = count
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: mist ? vapour : jets,
    fragmentShader: mist ? condensate : molten,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    premultipliedAlpha: mist,
    blending: mist ? THREE.NormalBlending : THREE.AdditiveBlending,
  })
  mat.forceSinglePass = true
  const mesh = new THREE.Mesh(geo, mat)
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 75, 0), mist ? 250 : 182)
  if (bombs.length) {
    // The largest projectiles share their launch data with the trail.
    const rock = new THREE.InstancedBufferGeometry()
    const base = new THREE.IcosahedronGeometry()
    rock.setAttribute('position', base.attributes.position)
    rock.setAttribute('uv', base.attributes.uv)
    rock.setAttribute('launch', new THREE.InstancedBufferAttribute(new Float32Array(bombs), 4))
    rock.setAttribute('grain', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 4))
    rock.instanceCount = bombs.length / 4
    rock.boundingSphere = geo.boundingSphere
    mesh.add(
      new THREE.Mesh(
        rock,
        new THREE.ShaderMaterial({
          defines: { BOMB: 1 },
          uniforms: shared,
          vertexShader: jets,
          fragmentShader: crust,
        }),
      ),
    )
  }
  mesh.renderOrder = mist ? 3 : 4
  return mesh
}

export function addEruptions(scene, shared) {
  for (const [x, z, scale] of [
    [26, -257, 1],
    [-175, -365, 0.49],
    [153, -400, 0.64],
  ]) {
    const vent = new THREE.Group()
    vent.position.set(x, -1.2, z)
    vent.scale.setScalar(scale)
    const rand = (i) => hash(i, z)
    const primary = scale === 1
    vent.add(
      strands(
        shared,
        primary ? 860 : 348,
        1,
        (i) => {
          const n = i * 7
          const edge = rand(n + 6)
          return [
            [43 + 41 * rand(n), 131 + 16 * edge, 0.063 + 0.035 * rand(n + 1), rand(n + 2)],
            [6.283 * rand(n + 3), 17 * rand(n + 4), (9 + 15 * rand(n + 5)) * (primary ? 1 : 1.47), edge],
          ]
        },
        true,
      ),
    )
    vent.add(
      strands(
        shared,
        primary ? 2150 : 810,
        4,
        (i) => {
          const n = i * 9,
            group = 24000 + Math.floor(i / 18) * 7
          const jet = i % 3 === 0
          const spread = jet ? 0.2 * rand(group) : rand(group)
          const height =
            (25 + 62 * rand(group + 1)) * (0.74 + 0.42 * rand(n)) * (jet ? 0.63 : 1) * (1 - spread * 0.31)
          const radius = (11 + 110 * spread * spread) * (0.89 + 0.23 * rand(n + 1))
          const angle = 6.283 * rand(group + 2) + 0.125 * rand(n + 2)
          const speed = (1.36 / Math.sqrt(height)) * (0.91 + 0.18 * rand(n + 3))
          const start = rand(group + 3) + 0.21 * rand(n + 4)
          const width =
            (jet ? 0.69 + 1.8 * rand(n + 5) : 0.32 + 1.58 * rand(n + 5) ** 4) * (primary ? 1 : 1.32)
          const tail = jet ? 0.046 + 0.063 * rand(n + 6) : 0.009 + 0.083 * rand(n + 6) ** 4
          return [
            [radius, height, speed, start],
            [angle, rand(group + 4) * 6, width, tail],
          ]
        },
        false,
      ),
    )
    scene.add(vent)
  }
}
