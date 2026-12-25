import * as THREE from 'three'
import { caches } from './ice-dive.js'
import { hash, noise } from './surface-terrain.js'

// All opaque objects and the underside of the waves share a single
// extinction curve. Red is lost first, even in the shallow inlet.
export const seawater = `
  vec3 throughWater(vec3 color,vec3 point){
    vec3 v=point-cameraPosition;
    float d=max(.001,length(v));
    vec3 ray=v/d;
    float depth=max(0.,seaLevel-cameraPosition.y);
    float sky=smoothstep(-.46,.69,ray.y);
    float glow=pow(max(0.,dot(ray,vec3(-.38,.76,-.52))),5.);
    vec3 blue=mix(vec3(.001,.009,.029),vec3(.006,.305,.395),sky*sky);
    blue+=vec3(.053,.35,.32)*glow;
    blue*=mix(vec3(1.),vec3(.42,.63,.85),polar)*exp(-depth*.052);
    return mix(blue,color,exp(-d*vec3(.13,.064,.056))*(1.-smoothstep(39.,64.,d)));
  }
`

export const seabedLight = `
  ${seawater}
  // Project three scales of cellular noise along the path of the
  // refracted light. Their moving edges trace loops on the slopes.
  float caustic(vec2 p){
    vec3 q=vec3(p*.28,time*.066);
    mat3 m=mat3(-1.,2.,2.,2.,2.,-1.,2.,-1.,2.);
    q=m*q;
    float a=length(.5-fract(q));
    q=m*q*.52+sin(q.yzx*4.)*.064;
    float b=length(.5-fract(q));
    q=m*q*.53;
    float c=length(.5-fract(q));
    float r=min(a,min(b,c));
    return smoothstep(.27,.57,r)*smoothstep(.32,.55,r);
  }
  vec3 submergedRock(vec3 color,vec3 wp,vec3 normal){
    float depth=max(0.,seaLevel-wp.y);
    vec2 p=wp.xz-vec2(.5,.68)*depth;
    vec3 gritTex=texture2D(grit,p*.014).rgb;
    float light=caustic(p+gritTex.xz*.045+sin(wp.xz+wp.y*.17)*.085);
    float lit=max(.05,dot(normal,vec3(-.38,.76,-.52)));
    float shoal=texture2D(grit,p*.00038).r;
    vec3 stone=mix(vec3(.011,.057,.08),vec3(.23,.34,.31),smoothstep(.25,.78,shoal)*max(.0,normal.y));
    stone*=(.41+gritTex.x+gritTex.y*.32)*(.17+lit)*mix(vec3(1.),vec3(.45,.61,.84),polar);
    vec3 base=stone+color*vec3(.6,1.14,1.62);
    base*=vec3(.43,1.,1.08)+light*vec3(.96,2.84,3.13);
    base*=exp(-depth*vec3(.064,.042,.039));
    return mix(color,throughWater(base,wp),submerged);
  }
`

const oceanUniforms = `
  uniform float time,seaLevel,polar,submerged;
  uniform sampler2D grit;
  ${seawater}
`

function marineSnow(shared) {
  const geo = new THREE.BufferGeometry()
  const pos = Float32Array.from({ length: 3900 * 3 }, (_, i) => hash(i, 918))
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float time,seaLevel,submerged;
      varying float alpha;
      void main(){
        vec3 drift=vec3(.08,-.043,.033)*time*(.7+position.z);
        drift.x+=sin(position.y*25.+time*.55)*.18;
        vec3 p=mod(position*26.+drift-cameraPosition+13.,26.)-13.;
        float d=length(p);
        alpha=submerged*smoothstep(.52,2.,d)*(1.-smoothstep(5.,13.,d))*(.32+.68*position.x);
        p+=cameraPosition;
        alpha*=smoothstep(.0,.4,seaLevel-p.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp((9.+position.z*21.)/d,1.,14.);
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.45,.97,1.,alpha*pow(max(.0,1.-d*2.),2.));
      }`,
  })
  return new THREE.Points(geo, mat)
}

export function createUnderwater(scene, shared, relief) {
  const group = new THREE.Group()
  const distance = new THREE.Mesh(
    new THREE.SphereGeometry(68, 24, 14),
    new THREE.ShaderMaterial({
      uniforms: shared,
      side: THREE.BackSide,
      vertexShader: `varying vec3 wp;
      void main(){
        wp=position+cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
      fragmentShader: `${oceanUniforms}
      varying vec3 wp;
      void main(){
        gl_FragColor=vec4(throughWater(vec3(.0),wp),1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  const fish = herring(shared),
    grass = kelp(shared, relief),
    rays = lightShafts(shared)
  group.add(distance, marineSnow(shared), fish.mesh, grass.mesh, rays.mesh)
  group.children.forEach((obj) => (obj.frustumCulled = false))
  scene.add(group)
  return (dt, camera) => {
    group.visible = shared.submerged.value > 0.001
    if (!group.visible) return
    fish.update(camera.position)
    grass.update(camera.position)
    rays.update(camera.position)
    distance.visible = camera.position.y < shared.seaLevel.value
  }
}

// Rings follow the fusiform body. Separate, thin triangles form the two
// lobes of the caudal fin, dorsal and paired pectoral fins.
function herring(shared) {
  const coords = [],
    tri = []
  const profile = [
    [0.5, 0.012],
    [0.42, 0.062],
    [0.32, 0.094],
    [0.12, 0.115],
    [-0.08, 0.095],
    [-0.25, 0.057],
    [-0.36, 0.021],
  ]
  profile.forEach(([x, r], i) => {
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      coords.push(x, r * Math.sin(a), 0.56 * r * Math.cos(a))
      if (i) {
        const k = i * 8 + j,
          l = i * 8 + ((j + 1) % 8)
        tri.push(k - 8, k, l, l, l - 8, k - 8)
      }
    }
  })
  function fin(...points) {
    const i = coords.length / 3
    coords.push(...points)
    tri.push(i, i + 1, i + 2)
  }
  for (const s of [-1, 1]) {
    fin(-0.31, 0.026 * s, 0, -0.52, 0.127 * s, 0, -0.44, 0, 0)
    fin(-0.33, 0.026 * s, 0, -0.44, 0, 0, -0.33, -0.026 * s, 0)
    fin(0.24, 0, s * 0.045, 0.19, -0.04, s * 0.046, 0.03, -0.086, s * 0.115)
  }
  fin(0.125, 0.09, 0, -0.125, 0.079, 0, -0.085, 0.18, 0)
  fin(-0.036, -0.08, 0, -0.154, -0.14, 0, -0.183, -0.06, 0)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3))
  geo.setIndex(tri)
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float time;
      varying vec3 wp,body;
      varying float tint;
      void main(){
        body=position;
        tint=instanceColor.y;
        vec3 p=position;
        float beat=time*(8.+tint*3.)+instanceColor.x+p.x*6.;
        p.z+=sin(beat)*(.015+.15*pow(.51-p.x,2.));
        wp=(instanceMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `${oceanUniforms}
      varying vec3 wp,body;
      varying float tint;
      void main(){
        vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
        float streak=abs(body.y-.018+.046*body.x*body.x);
        vec3 silver=mix(vec3(.34,.59,.62),vec3(.83,.93,.87),tint);
        vec3 skin=mix(silver,vec3(.005,.064,.112),smoothstep(-.018,.042,body.y));
        skin*=.47+.38*sin(body.x*127.+body.y*38.)*smoothstep(.04,.067,body.y);
        skin+=vec3(.23,.63,.71)*(1.-smoothstep(.002,.011,streak));
        if(body.x<-.348||abs(body.y)>.117) skin=vec3(.08,.21,.24);
        float eye=distance(body.xy,vec2(.375,.019));
        if(eye<.028)skin=mix(vec3(.0),vec3(.98,.75,.32),smoothstep(.015,.02,eye));
        float flash=pow(max(.0,dot(n,normalize(normalize(cameraPosition-wp)+vec3(-.38,.76,-.52)))),23.);
        vec3 c=skin*(.52+.58*n.y+flash*3.)*mix(vec3(1.),vec3(.55,.75,.97),polar);
        gl_FragColor=vec4(throughWater(c,wp),1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.InstancedMesh(geo, mat, 400)
  const schools = [
    [1, -39, 3.8],
    [1, -51, 5.8],
    [-5, -64, 3.5],
    [7, -70, 9.5],
    [-6, -82, 6.8],
    [-14, -97, 11],
    [-24, -114, 5.8],
    [-36, -134, 8.7],
    [-41, -157, 4.7],
    [-37, -178, 8.4],
    [-23, -211, 4.8],
    [1, -241, 7.5],
    [11, -266, 5.2],
    [32, -297, 8.1],
    [41, -326, 4.9],
    [41, -357, 7.5],
    [30, -393, 5.4],
    [10, -427, 6.1],
    [-13, -455, 4.2],
    [-24, -480, 8.5],
  ]
  const color = new THREE.Color(),
    obj = new THREE.Object3D()
  // An isolated cove can be the first dive. Bind the tint attribute
  // before material compilation even when no school is in range.
  mesh.setColorAt(0, color)
  function update(camera) {
    const t = shared.time.value
    let used = 0
    for (const [x, z, depth] of schools) {
      if (Math.hypot(camera.x - x, camera.z - z) > 47) continue
      const count = Math.floor(20 + hash(z, 42) * 32)
      const orbit = t * 0.29 + z
      for (let i = 0; i < count && used < mesh.instanceMatrix.count; i++) {
        const seed = hash(z, i)
        const a = orbit + seed * 2.1 - 1 + 0.12 * Math.sin(t + i)
        const r = 3 + hash(z + 1, i) * 4
        const u = x + r * Math.sin(a)
        const w = z + Math.cos(a) * r * 0.64
        const y = shared.seaLevel.value - depth + (hash(z + 2, i) - 0.5) * 2.9 + Math.sin(i + t * 1.4) * 0.24
        const delta = obj.position.set(u, y, w).sub(camera)
        const d = delta.length()
        if (d < 2) delta.multiplyScalar(1 + 0.64 * (2 - d))
        obj.position.add(camera)
        obj.rotation.set(0, Math.atan2(Math.sin(a) * 0.64, Math.cos(a)), 0.13 * Math.cos(t * 1.4 + i))
        obj.scale.setScalar(0.49 + 0.53 * hash(i, z + 4))
        obj.updateMatrix()
        mesh.setMatrixAt(used, obj.matrix)
        mesh.setColorAt(used++, color.setRGB(i * 7.3, hash(i, z + 5), 0))
      }
    }
    mesh.count = used
    mesh.visible = used > 0
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
  }
  return { mesh, update }
}

// One clump has several twisting blades on a common holdfast. Pin the
// roots to the local terrain and let only the free ends follow the surge.
function kelp(shared, relief) {
  const pos = [],
    uv = [],
    index = []
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4,
      reach = 0.055 + i * 0.034
    for (let j = 0; j <= 12; j++) {
      const t = j / 12
      const width = 0.024 * Math.pow(Math.sin(t * 3.14), 0.52) * (0.79 + 0.22 * Math.sin(t * 25 + i))
      const bend = t * (reach + 0.04 * Math.sin(7 * t + i))
      const turn = angle + t * 4 + i * 0.61
      const k = pos.length / 3
      for (const s of [-1, 1]) {
        pos.push(
          Math.cos(angle) * bend + s * Math.cos(turn) * width,
          t * (1 - 0.067 * i),
          Math.sin(angle) * bend + s * Math.sin(turn) * width,
        )
        uv.push(s, t)
      }
      if (j) index.push(k - 2, k - 1, k, k + 1, k, k - 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 wp;
      varying vec2 leaf;
      varying float tint;
      uniform float time;
      void main(){
        tint=instanceColor.x;
        leaf=uv;
        wp=(instanceMatrix*vec4(position,1.)).xyz;
        float phase=time*.86+wp.x*.38+wp.z*.22;
        float h=wp.y-instanceMatrix[3].y;
        wp.y-=h*smoothstep(21.,26.,length(cameraPosition.xz-wp.xz));
        wp.xz+=h*vec2(.106+.09*sin(phase-h*1.2),.087*sin(phase*.61-h));
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `${oceanUniforms}
      varying vec3 wp;
      varying vec2 leaf;
      varying float tint;
      void main(){
        vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
        float t=leaf.y;
        float lit=abs(dot(n,vec3(-.38,.76,-.52)));
        vec3 dye=mix(vec3(.008,.295,.178),vec3(.45,.36,.064),smoothstep(.28,1.,tint));
        float veins=sin(leaf.x*18.+t*5.);
        float rim=smoothstep(.81,.99,abs(leaf.x));
        vec3 c=dye*(.12+.91*t)*(.23+lit*lit+.062*veins+.24*rim);
        c+=vec3(.12,.67,.36)*rim*t*t*.34;
        c*=mix(vec3(1.),vec3(.46,.79,1.),polar);
        gl_FragColor=vec4(throughWater(c,wp),1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.InstancedMesh(geo, mat, 620)
  const obj = new THREE.Object3D(),
    color = new THREE.Color()
  mesh.setColorAt(0, color)
  let ix, iz
  function update(camera) {
    const cx = Math.round(camera.x / 8),
      cz = Math.round(camera.z / 8)
    if (ix === cx && iz === cz) return
    ix = cx
    iz = cz
    let used = 0
    for (let i = cx - 4; i <= cx + 4; i++)
      for (let j = cz - 4; j <= cz + 4; j++) {
        for (let k = 0; k < 17; k++) {
          const seed = 17 * i + k
          const x = (i + hash(seed, j) - 0.5) * 8
          const z = (j + hash(seed, j - 25) - 0.5) * 8
          const cover = noise(x * 0.17, z * 0.17)
          if (cover < 0.39 || used === mesh.instanceMatrix.count) continue
          if ((x - cx * 8) ** 2 + (z - cz * 8) ** 2 > 30 ** 2) continue
          if (caches.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < 4.5 ** 2)) continue
          const y = relief(x, z),
            depth = shared.seaLevel.value - y
          if (depth < 2.3) continue
          const w = Math.min(depth - 1, 0.51 + Math.pow(hash(seed, j + 4), 2) * (cover * 9))
          if (w > 2.4 && Math.abs(x) < 2.65 && z > -72) continue
          obj.position.set(x, y - 0.23, z)
          obj.rotation.set(0, hash(seed, j + 48) * 6.28, 0)
          obj.scale.set(0.52 + 0.61 * w, w, 0.52 + 0.61 * w)
          obj.updateMatrix()
          mesh.setMatrixAt(used, obj.matrix)
          mesh.setColorAt(used++, color.setScalar(hash(seed, j + 88)))
        }
      }
    mesh.count = used
    mesh.visible = used > 0
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
  }
  return { mesh, update }
}

// Slanted light curtains anchored to a world-space grid. Separate
// frequencies on each sheet split the beams into flickering strands.
function lightShafts(shared) {
  const geo = new THREE.PlaneGeometry(1, 1)
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    side: THREE.DoubleSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      uniform float seaLevel;
      varying vec2 tex;
      varying vec3 wp;
      varying float seed;
      void main(){
        vec3 anchor=instanceMatrix[3].xyz;
        seed=anchor.y;
        float depth=.02+(1.-uv.y)*26.;
        wp=vec3(anchor.x,seaLevel,anchor.z)+vec3(.5,-1.,.68)*depth;
        wp.xz+=instanceMatrix[0].xz*position.x*(1.+.032*depth);
        tex=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `
      uniform sampler2D grit;
      uniform float polar,time,submerged;
      varying vec3 wp;
      varying vec2 tex;
      varying float seed;
      void main(){
        float d=length(cameraPosition-wp);
        float v=smoothstep(1.5,7.,d)*(1.-smoothstep(10.,36.,d));
        float u=tex.x+.005*sin(time*.87+seed+.36*tex.y);
        float width=1.-smoothstep(.05,.5,abs(tex.x-.5));
        // A grazing sheet would collapse into a bright hard line.
        vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
        float facing=abs(dot(n,normalize(cameraPosition-wp)));
        v*=smoothstep(.015,.17,facing)*smoothstep(.0,.055,1.-tex.y);
        vec2 uv=vec2(u*.014+seed,time*.00046);
        float grain=texture2D(grit,uv).r;
        float threads=texture2D(grit,uv*5.4).r;
        float volume=pow(max(0.,tex.y),2.3)*width*width*v;
        float strength=volume*(.16+2.9*grain*grain)*(.64+.77*threads);
        gl_FragColor=vec4(.38,.94,1.,.255*strength*submerged*(1.-.24*polar));
      }`,
  })
  const mesh = new THREE.InstancedMesh(geo, mat, 81)
  const obj = new THREE.Object3D()
  let ix, iz
  function update(camera) {
    const cx = Math.round(camera.x / 11),
      cz = Math.round(camera.z / 11)
    if (ix === cx && iz === cz) return
    ix = cx
    iz = cz
    let used = 0
    for (let i = cx - 4; i <= cx + 4; i++)
      for (let j = cz - 4; j <= cz + 4; j++) {
        obj.position.set((i + hash(i, j) - 0.5) * 11, hash(i, j + 18) * 26, (j + hash(i + 17, j) - 0.5) * 11)
        obj.scale.x = 5 + hash(i, j - 25) * 13
        obj.rotation.y = 0.19 + hash(j, i) * 2
        obj.updateMatrix()
        mesh.setMatrixAt(used++, obj.matrix)
      }
    mesh.instanceMatrix.needsUpdate = true
  }
  return { mesh, update }
}
