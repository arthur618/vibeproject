import * as THREE from 'three'

// Regolith, mineral veins, distant haze, upper sky, atmosphere, local gravity (game scale).
const worlds = {
  mercury: [0x897569, 0xdac2a6, 0xb59c87, 0x03050d, 0.04, 6],
  venus: [0x914324, 0xe6aa54, 0xffb955, 0x6e2c16, 1, 12],
  earth: [0x384c2c, 0x9d9a5d, 0xe1e8e8, 0x1751a1, 1, 13],
  moon: [0x686970, 0xc7c4bc, 0x8294ae, 0x03050c, 0.02, 4],
  mars: [0x7b3426, 0xe39059, 0xffb085, 0x451e2d, 0.79, 7],
  phobos: [0x443c3a, 0xa48a78, 0xad7465, 0x030510, 0.01, 2.6],
  ceres: [0x464145, 0xbcb9b8, 0x9295ad, 0x02030e, 0.01, 3],
  europa: [0x68818b, 0xffedd4, 0xb7ced2, 0x030614, 0.03, 4],
  io: [0x8c3723, 0xf3cb58, 0xdc984e, 0x150e17, 0.1, 4.3],
  titan: [0x533122, 0xd09242, 0xffc266, 0x662716, 0.85, 4],
  enceladus: [0x647e96, 0xe7fcff, 0xb0e3fd, 0x031025, 0.05, 2.7],
  titania: [0x434350, 0xb4bfbe, 0x7cbac7, 0x041017, 0.04, 3.5],
  triton: [0x927794, 0xe8e1e7, 0x9ba4dc, 0x0d0c1e, 0.1, 3.5],
  pluto: [0x754f4a, 0xe9cbc0, 0x99addd, 0x080717, 0.11, 3.2],
}

const clamp = THREE.MathUtils.clamp
const mix = THREE.MathUtils.lerp
const smooth = THREE.MathUtils.smoothstep
const TAU = Math.PI * 2
const vec = (x, y, z) => new THREE.Vector3(x, y, z)

function noise(x, z) {
  function hash(i, j) {
    let v = Math.imul(i & 255, 1597334677) ^ Math.imul(j & 255, 3812015801)
    v = Math.imul(v ^ (v >>> 16), 2246822507)
    return ((v ^ (v >>> 13)) >>> 0) / 4294967296
  }
  const i = Math.floor(x),
    j = Math.floor(z)
  x -= i
  z -= j
  x *= x * (3 - 2 * x)
  z *= z * (3 - 2 * z)
  return mix(mix(hash(i, j), hash(i + 1, j), x), mix(hash(i, j + 1), hash(i + 1, j + 1), x), z)
}

function texture(data, size, format) {
  const map = new THREE.DataTexture(data, size, size, format)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipMapLinearFilter
  map.needsUpdate = true
  return map
}

function gritMap() {
  const n = 512,
    data = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      z = Math.floor(i / n)
    const a = noise(x * 0.5, z * 0.5),
      b = noise(z * 5, x * 7)
    data[4 * i] = 255 * (a * 0.65 + b * 0.35)
    data[4 * i + 1] = 255 * b
    data[4 * i + 2] = 255 * Math.abs(a * 2 - 1)
    data[4 * i + 3] = 255
  }
  return texture(data, n, THREE.RGBAFormat)
}

// Height samples are 1.5 metres apart inside the basin. Extend the same grid
// towards the horizon with progressively wider triangles to avoid LOD seams.
function landscape(seed, rng, ice, desert) {
  const spacing = 1.5,
    half = 114,
    width = half * 2 + 1
  const positions = new Float32Array(width * width * 3)
  const indices = new Uint32Array((width - 1) ** 2 * 6)
  const coord = (x) => x * spacing + Math.sign(x) * Math.max(0, Math.abs(x) - 85) ** 2 * 0.52
  const craters = []
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      d = 32 + rng() * 122
    craters.push([d * Math.cos(a), d * Math.sin(a), 7 + rng() * 17])
  }
  const n = (x, z, s) => noise(x / s + seed, z / s - seed) - 0.5
  let k = 0
  for (let row = 0; row < width; row++) {
    const z = coord(row - half)
    for (let col = 0; col < width; col++) {
      const x = coord(col - half),
        i = row * width + col
      const r = Math.sqrt(x * x + z * z)
      let h = n(x, z, 30) * 8 + n(x, z, 11) * 2.2 + n(x, z, 4) * 0.54 + n(x, z, 1.5) * 0.19
      if (desert) h += Math.sin(x * 0.55 + z * 0.22 + n(x, z, 9) * 1.8) * 0.18
      if (ice) h += Math.abs(n(x, z, 14)) * 2.7
      if (!desert && !ice && r < 185) {
        for (const [cx, cz, radius] of craters) {
          const d = ((x - cx) ** 2 + (z - cz) ** 2) / (radius * radius)
          if (d < 1.7) h += radius * (0.091 * Math.exp(-((d - 0.84) ** 2) * 9) - 0.19 * Math.max(0, 1 - d))
        }
      }
      h *= 0.23 + 0.77 * smooth(Math.abs(x) + Math.max(0, z, -z - 23), 2, 17)
      const ridge = 1 - 2 * Math.abs(n(x, z, 61))
      const range = 6 + ridge * ridge * 25 + 14 * n(x, z, 23) + 7 * n(x, z, 10) + 3 * n(x, z, 4)
      h += smooth(r, 107, 173) * range + smooth(r, 184, 340) * (range * 1.05 + 20 * n(x, z, 95))
      positions.set([x, h, z], i * 3)
      if (row && col) {
        const j = i - width
        indices[k++] = j - 1
        indices[k++] = i - 1
        indices[k++] = j
        indices[k++] = j
        indices[k++] = i - 1
        indices[k++] = i
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  geometry.computeVertexNormals()
  function height(x, z) {
    x /= spacing
    z /= spacing
    const a = Math.floor(x),
      b = Math.floor(z)
    const i = ((b + half) * width + a + half) * 3 + 1
    const dx = x - a,
      dz = z - b,
      span = width * 3
    if (dx + dz < 1) return positions[i] * (1 - dx - dz) + positions[i + 3] * dx + positions[i + span] * dz
    return (
      positions[i + span + 3] * (dx + dz - 1) + positions[i + 3] * (1 - dz) + positions[i + span] * (1 - dx)
    )
  }
  return { geometry, height }
}

function atmosphere(sky, top, haze, air, sun, grit) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(720, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        galaxy: { value: sky },
        topColor: { value: top },
        haze: { value: haze },
        air: { value: air },
        sun: { value: sun },
        grit: { value: grit },
        time: { value: 0 },
      },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D galaxy,grit;
      uniform vec3 topColor,haze,sun;
      uniform float air,time;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=vec2(atan(d.z,d.x)*.159155+.5,asin(d.y)*.31831+.5);
        float height=max(d.y,0.);
        vec3 c=topColor+texture2D(galaxy,uv).rgb*pow(1.-air,2.)*.63;
        float fog=exp(-height*4.)*air+exp(-height*40.)*(1.-air)*.33;
        c=mix(c,haze,fog);
        vec2 p=d.xz/max(.03,height)+vec2(.009,.002)*time;
        float cloud=texture2D(grit,p*vec2(.002,.009)).r*.6+
          texture2D(grit,p*.018).r*.27+texture2D(grit,p*.06).r*.13;
        c+=smoothstep(.51,.72,cloud)*air*height*.44*haze;
        float r=distance(d,sun);
        c+=vec3(1.,.76,.51)*(.009/(r*r+.008))*(air+.12);
        vec3 viewSun=mat3(viewMatrix)*sun;
        vec3 viewRay=mat3(viewMatrix)*d;
        float disc=0.;
        if(viewSun.z<-.2 && viewRay.z<-.2){
          float offset=distance(viewRay.xy/viewRay.z,viewSun.xy/viewSun.z);
          disc=1.-smoothstep(.021,.024,offset);
        }
        c+=vec3(1.,.91,.71)*(.26*exp(-r*25.)+disc);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
}

function groundMaterial(shared, rock) {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    defines: rock ? { BOULDER: 1 } : {},
    vertexShader: `
      varying vec3 wp,n;
      varying float tone;
      void main(){
        #ifdef BOULDER
          wp=(instanceMatrix*vec4(position,1.)).xyz;
          n=mat3(instanceMatrix)*normal;
          tone=instanceColor.r;
        #else
          wp=position;
          n=normal;
          tone=1.;
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `
      varying vec3 wp,n;
      varying float tone;
      uniform sampler2D grit,shadows;
      uniform vec3 sun,low,high,haze,scanOrigin;
      uniform float air,ice,scanRadius,earth,volcanic,time;
      uniform vec4 relics[3];
      void main(){
        vec3 N=normalize(n);
        vec2 p=wp.xz+wp.y*vec2(.52,.31);
        vec3 grain=texture2D(grit,p*.28).rgb;
        vec3 detail=texture2D(grit,p*.042).rgb;
        vec3 rock=texture2D(grit,p*.007).rgb;
        float field=texture2D(grit,p*.00072).r;
        float veins=mix(rock.b,abs(field-.47)*2.6,.57);
        float blend=.59+(field-.5)*.81+(rock.r-.5)*.28+(detail.r-.5)*.2;
        blend-=smoothstep(.08,.55,1.-N.y)*.33;
        blend+=ice*(smoothstep(.05,.19,veins)-.7)*.7;
        blend+=earth*(smoothstep(4.,21.,wp.y)-.5);
        vec3 albedo=mix(low,high,clamp(blend,0.,1.));
        albedo=mix(albedo,vec3(.93,.95,1.),earth*smoothstep(15.,26.,wp.y+field*9.));
        albedo*=tone*(.45+.33*detail.r+.39*grain.r+.31*rock.r+.11*grain.b);
        vec3 bump=grain.xyz+detail.yzx*.55+rock.zxy*.52-1.035;
        N=normalize(N+bump*(.47-.24*ice));
        float diffuse=max(0.,dot(N,sun));
        float shadow=1.;
        #ifndef BOULDER
          shadow=texture2D(shadows,wp.xz/264.+.5).r;
          shadow=mix(shadow,1.,smoothstep(115.,128.,length(wp.xz)));
        #endif
        vec3 light=vec3(.22,.26,.35)*(.7+.3*N.y)+vec3(1.,.89,.74)*diffuse*1.89*shadow;
        vec3 color=albedo*light*(.44+.56*shadow);
        #ifndef BOULDER
          if(volcanic>.5){
            float fissure=abs(field+.21*rock.r+.046*detail.g-.53);
            float flow=exp(-fissure*35.)*(1.-smoothstep(-2.,.5,wp.y));
            color+=flow*vec3(2.7,.35,.015)*(.93+.16*sin(time*1.6+wp.x*.4));
          }
        #endif
        vec3 delta=wp-cameraPosition;
        float dist=length(delta);
        vec3 halfDir=normalize(sun-normalize(delta));
        color+=pow(max(0.,dot(N,halfDir)),48.)*(.046+ice*.39)*shadow;
        for(int i=0;i<3;i++){
          vec3 d=wp-relics[i].xyz;
          color+=relics[i].w*vec3(.91,.44,.065)*exp(-dot(d,d)*.27);
          float ring=abs(dot(d.xz,d.xz)-2.82);
          float width=.06+min(.8,dist*.006);
          color+=relics[i].w*vec3(1.,.68,.21)*(1.-smoothstep(.03,width,ring))*.065/width;
        }
        float scan=abs(length(wp.xz-scanOrigin.xz)-scanRadius);
        color+=vec3(.15,.82,1.)*exp(-scan*1.2)*(1.-smoothstep(56.,117.,scanRadius));
        float fog=1.-exp(-dist*(.002+air*.0047));
        color=mix(color,haze,fog*smoothstep(0.,42.,dist));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// Static shadows share one map. Project each rock opposite the sun and add
// a compact contact shadow at the base. No per-frame shadow pass is needed.
function scatter(scene, rng, height, shared, sites, ice, earth) {
  const size = 1024,
    density = size / 264,
    shade = new Uint8Array(size * size).fill(255)
  const sun = shared.sun.value,
    length = Math.hypot(sun.x, sun.z)
  const dx = -sun.x / length,
    dz = -sun.z / length
  const colliders = []
  function mark(x, z, w, h) {
    const reach = ((h * length) / sun.y) * 0.78
    const extent = Math.ceil((w + reach) * density + 1)
    const a = (x + 132) * density,
      b = (z + 132) * density
    for (let j = Math.max(0, Math.floor(b) - extent); j <= Math.min(size - 1, b + extent); j++) {
      for (let i = Math.max(0, Math.floor(a) - extent); i <= Math.min(size - 1, a + extent); i++) {
        const u = (i + 0.5 - a) / density,
          v = (j + 0.5 - b) / density
        const axial = (u * dx + v * dz - reach * 0.5) / (w + reach * 0.5)
        const radial = (v * dx - u * dz) / w
        const f = axial ** 2 + radial ** 2
        if (f < 1.4) shade[i + j * size] = Math.min(shade[i + j * size], 27 + 228 * smooth(f, 0.62, 1.4))
      }
    }
  }
  const mat = groundMaterial(shared, true)
  const obj = new THREE.Object3D()
  for (let family = 0; family < 4; family++) {
    const count = family === 0 ? 240 : family === 1 ? 900 : 2180
    const shards = ice && family < 2
    const geometry = shards
      ? new THREE.ConeGeometry(1, 2, 5, 1).toNonIndexed()
      : family >= 2
        ? new THREE.OctahedronGeometry(1)
        : new THREE.IcosahedronGeometry(1, family === 0 ? 1 : 0)
    const p = geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const scale = 0.69 + 0.53 * noise(8 * x + 3 * y, 6 * z + family)
      p.setXYZ(i, x * scale, (y + 0.09 * x) * scale, z * scale)
    }
    geometry.computeVertexNormals()
    const stones = new THREE.InstancedMesh(geometry, mat, count)
    const tint = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const d = Math.sqrt(rng()) * (family === 3 ? 48 : 124)
      const angle = rng() * TAU,
        x = Math.cos(angle) * d,
        z = Math.sin(angle) * d
      let w = [0.64 + rng() ** 3 * 3, 0.23 + rng() * 0.49, 0.085 + rng() * 0.22, 0.035 + rng() * 0.099][
        family
      ]
      if (
        (Math.abs(x) < w + 3.6 && z < 3 && z > -27) ||
        sites.some((s) => Math.hypot(x - s.x, z - s.z) < w + 3.6)
      )
        w *= 0.085
      const h = w * (0.52 + rng() * 0.72) * (shards ? 2.1 : 1)
      obj.position.set(x, height(x, z) - w * 0.078, z)
      obj.scale.set(w, h, w * (0.68 + rng() * 0.64))
      obj.rotation.set((rng() - 0.5) * 0.7, rng() * TAU, (rng() - 0.5) * 0.56)
      obj.updateMatrix()
      stones.setMatrixAt(i, obj.matrix)
      stones.setColorAt(i, tint.setScalar(0.51 + rng() * 0.81))
      if (w > 0.15) mark(x, z, w * 0.93, h)
      if (h > 0.93) colliders.push({ x, z, r: w * 0.87 })
    }
    scene.add(stones)
  }
  shared.shadows.value = texture(shade, size, THREE.RedFormat)
  if (earth) {
    const tufts = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.045, 0.65, 3, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x878e45 }),
      14000,
    )
    for (let i = 0; i < tufts.count; i++) {
      const a = rng() * TAU,
        d = Math.sqrt(rng()) * 72
      const x = Math.cos(a) * d,
        z = Math.sin(a) * d
      obj.position.set(x, height(x, z), z)
      obj.rotation.set(0.45 - rng(), a, rng() - 0.5)
      tufts.setColorAt(i, new THREE.Color().setScalar(0.36 + rng() * 0.7))
      obj.scale.setScalar(0.45 + rng() * 1.22)
      obj.updateMatrix()
      tufts.setMatrixAt(i, obj.matrix)
    }
    scene.add(tufts)
  }
  return colliders
}

function radiance() {
  const data = new Uint8Array(128 ** 2 * 4)
  for (let i = 0; i < 128 ** 2; i++) {
    const r = Math.hypot((i % 128) - 63.5, Math.floor(i / 128) - 63.5) / 64
    data.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 3], i * 4)
  }
  return texture(data, 128, THREE.RGBAFormat)
}

function beacon(site, map, rng) {
  const root = new THREE.Group()
  root.position.copy(site)
  const jewel = new THREE.Group()
  root.add(jewel)
  const gem = new THREE.OctahedronGeometry(0.66, 0)
  const colors = [0xffefad, 0xffad27, 0xf58119, 0xffcb52, 0xffc440, 0xfff8db, 0xff9921, 0xffdd77]
  const attribute = []
  colors.forEach((c) => {
    const rgb = new THREE.Color(c).toArray()
    attribute.push(...rgb, ...rgb, ...rgb)
  })
  gem.setAttribute('color', new THREE.Float32BufferAttribute(attribute, 3))
  const mineral = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ vertexColors: true }))
  mineral.scale.y = 1.68
  jewel.add(mineral)
  const line = new THREE.MeshBasicMaterial({ color: 0xffeb9b })
  const hoops = []
  for (let i = 0; i < 2; i++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.02 + 0.12 * i, 0.014, 5, 64, TAU * 0.82), line)
    hoop.rotation.x = 1.1 + 0.78 * i
    jewel.add(hoop)
    hoops.push(hoop)
  }
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color: 0xffaa28,
      transparent: true,
      opacity: 0.77,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  glow.scale.setScalar(6.8)
  jewel.add(glow)
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.115, 22, 8, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
      varying vec2 vUv;
      void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      varying vec2 vUv;
      void main(){
        gl_FragColor=vec4(1.,.72,.23,.61*pow(1.-vUv.y,2.));
      }`,
    }),
  )
  beam.position.y = 11
  root.add(beam)
  const motes = new THREE.BufferGeometry(),
    positions = []
  for (let i = 0; i < 54; i++) {
    const a = rng() * TAU,
      r = 0.51 + rng() * 0.98
    positions.push(r * Math.cos(a), rng() * 3.9, r * Math.sin(a))
  }
  motes.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const sparks = new THREE.Points(
    motes,
    new THREE.PointsMaterial({
      color: 0xffea89,
      map,
      transparent: true,
      size: 0.29,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  root.add(sparks)
  return {
    root,
    animate(t, scan) {
      jewel.position.y = 1.93 + 0.16 * Math.sin(t * 2)
      jewel.rotation.y = t * 1.1
      hoops[0].rotation.z = t * 0.89
      hoops[1].rotation.z = -t * 1.24
      sparks.rotation.y = t * 0.68
      sparks.position.y = 0.18 * Math.sin(t * 1.5)
      beam.scale.x = beam.scale.z = scan ? 2.8 : 1
      glow.material.opacity = 0.7 + 0.15 * Math.sin(t * 4)
      beam.material.depthTest = !scan
    },
  }
}

export function createSurface(body, collected, sky, parentMesh) {
  const [dark, light, hazeHex, topHex, air, gravity] = worlds[body.id] || worlds.moon
  const ice = ['europa', 'enceladus', 'titania', 'triton', 'pluto'].includes(body.id)
  const desert = ['mars', 'venus', 'titan'].includes(body.id)
  const earth = body.id === 'earth'
  let seed = 1
  for (const char of body.id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(66, 1, 0.065, 1000)
  const sun = vec(-0.53, 0.37, -0.86).normalize()
  const haze = new THREE.Color(hazeHex)
  const grit = gritMap()
  const dome = atmosphere(sky, new THREE.Color(topHex), haze, air, sun, grit)
  dome.renderOrder = -20
  scene.add(dome)
  const parent = new THREE.Group()
  if (parentMesh) {
    parent.add(parentMesh)
    parent.scale.setScalar(body.parent === 'saturn' ? 50 : 60)
    scene.add(parent)
  }
  const { height, geometry } = landscape(seed % 253, rng, ice, desert)
  const sites = [
    [0, -21],
    [47 + rng() * 20, -33 + rng() * 28],
    [-49 - rng() * 16, 22 + rng() * 31],
  ].map(([x, z]) => vec(x, height(x, z), z))
  const shared = {
    sun: { value: sun },
    haze: { value: haze },
    air: { value: air },
    ice: { value: Number(ice) },
    earth: { value: Number(earth) },
    time: dome.material.uniforms.time,
    volcanic: { value: Number(body.id === 'io') },
    low: { value: new THREE.Color(dark) },
    high: { value: new THREE.Color(light) },
    grit: { value: grit },
    shadows: { value: null },
    scanOrigin: { value: vec(0, 0, 0) },
    scanRadius: { value: 128 },
    relics: { value: sites.map((s) => new THREE.Vector4(s.x, s.y, s.z, 1)) },
  }
  scene.add(new THREE.Mesh(geometry, groundMaterial(shared, false)))
  const obstacles = scatter(scene, rng, height, shared, sites, ice, earth)
  const map = radiance()
  const beacons = sites.map((s) => beacon(s, map, rng))
  beacons.forEach((b) => scene.add(b.root))
  const player = vec(0, height(0, 0), 0),
    v = vec(0, 0, 0)
  const target = sites.filter((_, i) => !collected.has(i)).sort((a, b) => a.lengthSq() - b.lengthSq())[0]
  const heading = target ? Math.atan2(target.x, -target.z) : 0
  let time = 0,
    stride = 0,
    onGround = true,
    jumping = false,
    scanning = false
  function update(dt, input) {
    const { forward = 0, right = 0, yaw: turn = 0, pitch = 0, boost, jump, scan, aspect = 1 } = input
    const yaw = turn + heading
    dt = clamp(dt, 0, 0.08)
    time += dt
    shared.time.value = time
    const speed = (boost ? 17 : 7.4) / Math.max(1, Math.hypot(forward, right))
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      grip = 1 - Math.exp(-dt * 13)
    v.x = mix(v.x, (forward * sin + right * cos) * speed, grip)
    v.z = mix(v.z, (-forward * cos + right * sin) * speed, grip)
    player.x += v.x * dt
    player.z += v.z * dt
    if (jump && !jumping && onGround) {
      v.y = Math.sqrt(2 * gravity * (1.1 + 8 / gravity))
      onGround = false
    }
    jumping = jump
    for (const o of obstacles) {
      const x = player.x - o.x,
        z = player.z - o.z,
        d = Math.sqrt(x * x + z * z)
      if (d < o.r + 0.2 && d > 0 && onGround) {
        player.x = o.x + (x * (o.r + 0.2)) / d
        player.z = o.z + (z * (o.r + 0.2)) / d
      }
    }
    const boundary = Math.max(1, Math.hypot(player.x, player.z) / 120)
    player.x /= boundary
    player.z /= boundary
    const floor = height(player.x, player.z)
    if (!onGround) {
      v.y -= dt * gravity
      player.y += dt * v.y
      onGround = player.y <= floor
    }
    if (onGround) {
      player.y = floor
      v.y = 0
    }
    const rate = Math.hypot(v.x, v.z)
    stride += dt * rate * 1.58
    camera.position.copy(player)
    camera.position.y += 1.85 + (onGround ? 0.037 * Math.sin(stride) * Math.min(rate / 6, 1) : 0)
    camera.rotation.set(clamp(pitch, -1.54, 1.54), -yaw, 0, 'YXZ')
    const fov = mix(camera.fov, 66 + (boost ? 5 : 0), grip)
    if (camera.aspect !== aspect || Math.abs(camera.fov - fov) > 0.001) {
      camera.aspect = aspect
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    dome.position.copy(camera.position)
    parent.position
      .set(Math.min(0.46, aspect * 0.32), 0.36, -1)
      .multiplyScalar(355)
      .add(camera.position)
    if (scan && (!scanning || shared.scanRadius.value >= 120)) {
      shared.scanOrigin.value.copy(player)
      shared.scanRadius.value = 0
    }
    scanning = scan
    shared.scanRadius.value = Math.min(128, shared.scanRadius.value + dt * 49)
    let index = -1,
      distance = Infinity,
      bearing = 0
    for (let i = 0; i < sites.length; i++) {
      const active = !collected.has(i),
        b = beacons[i],
        s = sites[i]
      b.root.visible = active
      shared.relics.value[i].w = active ? 1 : 0
      if (!active) continue
      b.animate(time + i, scan)
      const x = s.x - player.x,
        z = s.z - player.z
      const d = Math.hypot(x, z)
      if (d < distance) {
        index = i
        distance = d
        bearing = Math.atan2(x * cos + z * sin, x * sin - z * cos)
      }
    }
    return { index, distance, bearing, speed: rate }
  }
  function dispose() {
    scene.remove(parent)
    const owned = new Set([grit, shared.shadows.value, map])
    scene.traverse((obj) => {
      if (obj.isInstancedMesh) owned.add(obj)
      if (obj.geometry && !obj.isSprite) owned.add(obj.geometry)
      if (obj.material) owned.add(obj.material)
    })
    owned.forEach((item) => item.dispose())
    scene.clear()
  }
  update(0, {})
  return { scene, camera, update, dispose }
}
