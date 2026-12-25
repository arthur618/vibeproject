import * as T from 'three'
import { noise, hash } from './surface-terrain.js'

export const SHAFT_LENGTH = 360
const looseIce = 180

// Local simulation metres. A constant z step keeps the pilot's lateral
// coordinates independent of the pitch and yaw of the follow camera.
export function shaftCenter(d, out = new T.Vector3()) {
  return out.set(
    9 * Math.sin(d / 24) + 3.4 * Math.sin(d / 14),
    6.2 * Math.sin(d / 29) - 2.3 * Math.sin(d / 14),
    -d,
  )
}

// A long slot cut across a succession of twisted shelves. The profile opens
// up alternately to either side, leaving a clear bore for the survey craft.
function radius(a, d) {
  const x = Math.cos(a),
    y = Math.sin(a),
    across = x * 9 + y * 5 + d * 0.24,
    along = y * 9 - x * 5
  const shelf = d + 2.6 * y - 5 * x + 3 * noise(across * 0.1, along * 0.1)
  const fold = Math.abs(noise(across * 0.104, shelf * 0.14 + y) * 2 - 1)
  const slot = Math.abs(Math.sin(a + 0.52 * Math.sin(0.038 * d) + 0.14))
  return (
    10.6 +
    6.7 * slot ** 5 +
    4.2 * noise(0.065 * d + 2.4 * x, 0.034 * d + 2 * y) +
    5 * fold ** 2 +
    1.05 * noise(0.54 * across, 0.52 * shelf) +
    0.54 * noise(along * 1.4, shelf * 1.3)
  )
}

function walls() {
  // Extend the lip past both turnarounds for wide-angle views of the openings.
  const sections = 470,
    sides = 96
  const p = new Float32Array((sections + 1) * sides * 3)
  const faces = new Uint16Array(sections * sides * 6)
  let vertex = 0,
    index = 0
  for (let j = 0; j <= sections; ++j) {
    const d = ((j - 10) * SHAFT_LENGTH) / (sections - 20)
    const lip = Math.min(d, SHAFT_LENGTH - d, 0) ** 2
    const center = shaftCenter(d)
    for (let i = 0; i < sides; ++i) {
      const a = ((i + 0.28 * hash(i, j)) * 2 * Math.PI) / sides
      const r = radius(a, d) + lip
      p[vertex++] = center.x + r * Math.cos(a)
      p[vertex++] = center.y + r * Math.sin(a)
      p[vertex++] = -d
      if (j === 0) continue
      const k = j * sides + i,
        l = j * sides + ((i + 1) % sides)
      faces[index++] = k - sides
      faces[index++] = l - sides
      faces[index++] = k
      faces[index++] = k
      faces[index++] = l - sides
      faces[index++] = l
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  g.setIndex(new T.BufferAttribute(faces, 1))
  g.computeVertexNormals()
  return g
}

// Wrap lattice coordinates so no hard seam appears across a large shelf.
function periodic(x, y, size) {
  let i = Math.floor(x),
    j = Math.floor(y)
  const a = (i + 1) % size,
    b = (j + 1) % size
  x -= i
  y -= j
  x *= x * (3 - 2 * x)
  y *= y * (3 - 2 * y)
  const mix = T.MathUtils.lerp
  return mix(mix(hash(i, j), hash(a, j), x), mix(hash(i, b), hash(a, b), x), y)
}

function frostMap() {
  const n = 256,
    pixels = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; ++i) {
    const x = i % n,
      y = i >> 8
    pixels[4 * i] = periodic(x * 0.0625, y * 0.0625, 16) * 255
    pixels[4 * i + 1] = periodic(y * 0.125, x * 0.125, 32) * 255
    pixels[4 * i + 2] = periodic(x * 0.3125, y * 0.3125, 80) * 255
    pixels[4 * i + 3] = hash(x, y) * 255
  }
  const grit = new T.DataTexture(pixels, n, n)
  grit.wrapS = grit.wrapT = T.RepeatWrapping
  grit.magFilter = T.LinearFilter
  grit.minFilter = T.LinearMipmapLinearFilter
  grit.generateMipmaps = grit.needsUpdate = true
  return grit
}

function ice(uniforms, crystal = false) {
  return new T.ShaderMaterial({
    uniforms,
    defines: crystal ? { CRYSTAL: 1 } : {},
    vertexShader: `
      varying vec3 world, N;
      uniform float clock;
      void main(){
        world=position;
        N=normal;
        #ifdef USE_INSTANCING
          mat3 basis=mat3(instanceMatrix);
          if(gl_InstanceID<${looseIce}){
            float a=clock*.45+float(gl_InstanceID);
            float c=cos(a), s=sin(a);
            basis=mat3(c,0.,-s,0.,1.,0.,s,0.,c)*basis;
          }
          world=basis*position+instanceMatrix[3].xyz;
          N=normalize(basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      uniform sampler2D grit;
      uniform float clock;
      varying vec3 world,N;
      void main(){
        vec3 v=world-cameraPosition;
        float d=length(v);
        vec3 ray=v/d;
        float z=-world.z;
        vec2 p=world.xy+world.z*vec2(.48,-.76);
        vec4 broad=texture2D(grit,p*.006);
        vec4 frost=texture2D(grit,p*.037+.009*broad.xy);
        vec4 grain=texture2D(grit,p*.24+frost.rg*.007);
        vec3 n=normalize(N+.21*(frost.gbr-.5)+.093*(grain.rgb-.5));
        float face=clamp(dot(n,-ray),0.,1.);
        float edge=pow(1.-face,3.);
        // Two optical depths. Inclusions drift apart on oblique surfaces.
        vec3 bent=refract(ray,n,.78);
        vec3 inside=world+bent*(2.4+1.4*broad.g);
        vec4 cloud=texture2D(grit,(inside.xz-.47*inside.y)*.011);
        float depth=smoothstep(33.,314.,z);
        float salt=smoothstep(108.,136.,z)*(1.-smoothstep(198.,247.,z));
        float layer=z+.39*world.x-.22*world.y+2.7*broad.r+.53*frost.r+.054*grain.g;
        float ridge=abs(sin(layer*.53+3.9*broad.g));
        float band=abs(sin(layer*2.86+2.1*frost.r));
        float seam=exp(-9.*ridge)+.32*exp(-8.*band);
        float streak=smoothstep(.42,.8,.85*cloud.r+.35*cloud.g);
        float mineral=salt*smoothstep(.16,.74,broad.r+.26*seam+.22*streak);
        vec3 blue=mix(vec3(.018,.37,.64),vec3(.005,.099,.29),depth);
        vec3 tint=mix(blue,vec3(.65,.138,.05),mineral);
        vec3 glow=mix(vec3(.21,1.,1.41),vec3(1.52,.54,.12),mineral);
        float sky=clamp(.43+.43*n.y+.23*n.x+.17*n.z,.0,1.);
        float cone=smoothstep(.52,.98,-(mat3(viewMatrix)*ray).z);
        float lamp=cone*face/(1.+d*d*.003);
        float scatter=.023+1.33*streak*streak+seam*(.13+1.3*cloud.g);
        float light=(.07+1.99*sky*sky)*(.26+.58*broad.b+.4*frost.r);
        vec3 col=tint*scatter*light;
        col+=glow*(.14*streak+.45*seam)*light*(.33+.67*cloud.b);
        col+=mix(vec3(.28,.77,1.),vec3(1.,.7,.46),mineral)*lamp*(.031+.22*frost.g+.37*grain.a);
        // Broken glints from the luminous opposite bank and the probe lamp.
        vec3 bounce=reflect(ray,n);
        float flare=pow(max(0.,dot(bounce,vec3(.36,.72,-.59))),26.);
        col+=glow*(edge*(.042+1.17*broad.g*streak)+flare*1.65);
        col+=vec3(.85,1.,1.)*pow(face,36.)*cone*.42;
        #ifdef CRYSTAL
          col+=glow*(.072+.32*edge+.38*sky*sky)*(.33+cloud.g);
          col+=vec3(.72,.9,1.)*pow(max(0.,bounce.y),56.);
        #endif
        float shimmer=.42*sin(.58*clock+frost.g+layer*.5);
        float split=sin(p.x*.32+p.y*.15+3.6*broad.r+.32*frost.b+shimmer);
        float blur=.016+fwidth(split)*.56;
        col+=glow*(.18*exp(-abs(split)*7.)+.015*exp(-abs(split)/blur)/blur)*broad.g;
        float exitLight=1.-smoothstep(0.,25.,min(z,${SHAFT_LENGTH}.-z));
        float mid=-cameraPosition.z-ray.z*min(43.,d*.64);
        vec3 haze=mix(vec3(.006,.125,.24),vec3(.003,.021,.087),smoothstep(19.,304.,mid));
        haze+=vec3(.22,.037,.008)*smoothstep(94.,167.,mid)*(1.-smoothstep(167.,233.,mid));
        haze*=.36+.64*smoothstep(-.55,.36,ray.y);
        col+=glow*exitLight*(.16*light+edge);
        col=mix(haze,col,exp(-pow(d*.018,2.)));
        col+=glow*exitLight*.12;
        col+=vec3(.086,.23,.21)*exitLight*exitLight*smoothstep(.2,.8,ray.z);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// Crystals occur in fans along the banks. A few loose plates tumble in the current.
function shards(uniforms) {
  const shape = new T.CylinderGeometry(0.55, 1, 1, 6, 1).toNonIndexed()
  const pos = shape.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    pos.setY(i, y + 0.5 + 0.21 * x + (y > 0.1 && Math.hypot(x, z) < 0.1 ? 0.32 : 0))
  }
  shape.computeVertexNormals()
  const shards = new T.InstancedMesh(shape, ice(uniforms, true), 912)
  const obj = new T.Object3D()
  for (let i = 0; i < shards.count; i++) {
    const loose = i < looseIce
    const k = loose ? i + looseIce : Math.floor(i / 6)
    const a = hash(k, 72) * Math.PI * 2 + (hash(i, 73) - 0.5) * 0.23,
      d = hash(k, 74) * SHAFT_LENGTH + hash(i, 75)
    const r = loose ? 8.5 + hash(i, 76) * 5 : radius(a, d) + 0.44
    shaftCenter(d, obj.position)
    obj.position.x += Math.cos(a) * r
    obj.position.y += Math.sin(a) * r
    obj.rotation.set((hash(i, 77) - 0.5) * 0.88, 0, a + Math.PI * 0.5 + (hash(i, 78) - 0.5) * 0.85, 'ZXY')
    const size = loose ? 0.16 + 0.54 * hash(i, 79) ** 3 : Math.min((r - 10.6) * 0.65, 1.5 + hash(i, 79) * 3.9)
    obj.scale.set(size * (0.15 + 0.19 * hash(i, 80)), size, size * 0.17)
    obj.updateMatrix()
    shards.setMatrixAt(i, obj.matrix)
  }
  return shards
}

function bubbles(uniforms) {
  const geom = new T.BufferGeometry()
  const p = new Float32Array(6000 * 3)
  const v = new T.Vector3()
  for (let i = 0; i < p.length; i += 3) {
    const d = hash(i, 48) * (SHAFT_LENGTH + 68) - 34,
      a = 2 * Math.PI * hash(i, 49),
      r = 15 * Math.sqrt(hash(i, 50))
    shaftCenter(d, v)
    p[i] = v.x + r * Math.cos(a)
    p[i + 1] = v.y + r * Math.sin(a)
    p[i + 2] = -d
  }
  geom.setAttribute('position', new T.BufferAttribute(p, 3))
  return new T.Points(
    geom,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float clock;
      varying float brightness, large;
      void main(){
        float id=float(gl_VertexID);
        float seed=fract(sin(id)*4253.);
        float t=clock*(.3+.4*seed)+id*1.4;
        vec3 p=position+vec3(.64*sin(t),.82*cos(t),3.4*sin(.4*t));
        vec4 eye=viewMatrix*vec4(p,1.);
        float d=length(eye.xyz);
        float size=(.035+.16*pow(seed,5.))*520.*projectionMatrix[1][1]/max(1.,-eye.z);
        brightness=smoothstep(.7,3.,d)*(1.-smoothstep(13.,43.,d))*(.51+.28*sin(t)+.21*seed);
        large=smoothstep(5.,14.,size);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size,1.,42.);
      }`,
      fragmentShader: `
      varying float brightness, large;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p);
        float ring=exp(-27.*abs(r-.37))*.56+1.26*exp(-89.*dot(p+.21,p+.21));
        float a=mix(1.-smoothstep(.02,.5,r),ring,large);
        gl_FragColor=vec4(.61,.92,1.,brightness*a);
      }`,
    }),
  )
}

// The two mouths look out into different media. The background follows
// camera rotation only and sits behind the entire shaft in the depth buffer.
function beyond(uniforms) {
  return new T.Mesh(
    new T.SphereGeometry(1, 32, 16),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
      fragmentShader: `
      uniform float clock;
      uniform sampler2D grit;
      varying vec3 dir;
      void main(){
        vec3 ray=normalize(dir);
        vec2 uv=ray.xy/(1.6+ray.y);
        float phase=uv.x+.23*uv.y+.004*clock;
        float shaft=texture2D(grit,vec2(phase,.22)).r;
        float streak=texture2D(grit,vec2(phase*1.6,.3)).g;
        float beams=pow(.7*shaft+.3*streak,3.);
        float light=pow(max(0.,dot(ray,normalize(vec3(.17,.43,-1.)))),4.);
        vec3 water=vec3(.004,.062,.129)+vec3(.033,.43,.48)*light*(.56+2.2*beams);
        float halo=pow(max(0.,dot(ray,normalize(vec3(-.42,.24,1.)))),4.);
        vec3 sky=vec3(.034,.15,.29)+vec3(.95,.85,.76)*(.23+.69*halo+beams);
        gl_FragColor=vec4(mix(water,sky,step(0.,ray.z)),1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
}

export function europaShaft() {
  const scene = new T.Scene()
  const uniforms = {
    grit: { value: frostMap() },
    clock: { value: 0 },
  }
  const sky = beyond(uniforms)
  sky.frustumCulled = false
  const objects = [new T.Mesh(walls(), ice(uniforms)), shards(uniforms), sky, bubbles(uniforms)]
  scene.add(...objects)
  return {
    scene,
    update(time) {
      uniforms.clock.value = time
    },
    dispose() {
      for (const m of objects) {
        if (m.isInstancedMesh) m.dispose()
        m.geometry.dispose()
        m.material.dispose()
      }
      scene.remove(...objects)
      uniforms.grit.value.dispose()
    },
  }
}
