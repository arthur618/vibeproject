import * as T from 'three'

const { smoothstep } = T.MathUtils
const tileSize = 48
function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

// Radial position increases towards Saturn. Keep the broad gap empty
// except for a handful of fragments and two narrow strands of debris.
function density(x, z) {
  const u = -0.48 * x - 0.87726849 * z
  if (u < -150 || u > 1100) return 0.09
  if (u > 280 && u < 410) return Math.abs(u - 331) < 2 || Math.abs(u - 385) < 1 ? 0.23 : 0.008
  if (Math.abs(u - 136) < 5 || Math.abs(u - 597) < 9) return 0.03
  const stripe = Math.sin(u * 0.18) + Math.sin(u * 0.51 + 0.4) * 0.45
  return (u < 280 ? 0.57 : 0.88) * (0.76 + 0.36 * stripe)
}

// A volume texture keeps cracks registered on both sides of a broken
// edge as the fragment tumbles. R stores the distance between the two
// nearest Voronoi sites, G their depth, BA the inclusions and grit.
function crystalVolume() {
  const n = 48,
    cells = 8,
    rng = random(773)
  const sites = Float32Array.from({ length: cells ** 3 * 3 }, rng)
  const data = new Uint8Array(n ** 3 * 4)
  let k = 0
  for (let z = 0; z < n; z++) {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const u = x / 6,
          v = y / 6,
          w = z / 6
        let a = 5,
          b = 5,
          id = 0
        for (let l = Math.floor(w) - 1; l <= Math.floor(w) + 1; l++) {
          for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
            for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
              const h = 3 * ((i & 7) + 8 * (j & 7) + 64 * (l & 7))
              const d = (i - u + sites[h]) ** 2 + (j - v + sites[h + 1]) ** 2 + (l - w + sites[h + 2]) ** 2
              if (d < a) {
                b = a
                a = d
                id = h
              } else if (d < b) b = d
            }
          }
        }
        data[k++] = Math.min(255, (b - a) * 295)
        data[k++] = Math.min(255, a * 260)
        data[k++] = sites[id] * 255
        data[k++] = rng() * 255
      }
    }
  }
  const map = new T.Data3DTexture(data, n, n, n)
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping
  map.minFilter = T.LinearMipMapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

// Several intersecting fracture planes chip away at a ridged core.
// Reuse the same planes at lower levels of detail. The unit bounding
// sphere includes every orientation of the fragment for avoidance.
function fragment(kind, detail) {
  const base = new T.IcosahedronGeometry(1, detail)
  const rng = random(kind * 673431 + 21093)
  const planes = Array.from({ length: 11 }, () =>
    new T.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize().multiplyScalar(1.12 + rng() * 0.8),
  )
  const v = new T.Vector3()
  // Weld seam vertices before averaging normals across each ridge.
  const vertices = [],
    indices = [],
    keys = new Map()
  const source = base.attributes.position
  for (let i = 0; i < source.count; i++) {
    v.fromBufferAttribute(source, i)
    const key = [v.x, v.y, v.z].map((a) => Math.round(a * 1e5)).join(',')
    if (!keys.has(key)) {
      keys.set(key, vertices.length / 3)
      vertices.push(v.x, v.y, v.z)
    }
    indices.push(keys.get(key))
  }
  const p = new T.Float32BufferAttribute(vertices, 3)
  let extent = 0
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const { x, y, z } = v
    let q = 1
    for (const plane of planes) q = Math.max(q, v.dot(plane))
    const ridge = Math.sin(x * 9 + y * 7 + kind) * Math.cos(z * 8 + x * 5) * 0.083
    const chip = Math.sin(x * 21 + z * 17) * Math.sin(y * 18 + z * 15) * 0.055
    v.multiplyScalar((1 + ridge + chip) / q)
    extent = Math.max(extent, v.length())
    p.setXYZ(i, v.x, v.y, v.z)
  }

  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', p)
  geo.setIndex(indices)
  geo.scale(1 / extent, 1 / extent, 1 / extent)
  geo.computeVertexNormals()
  for (const attr of ['rock', 'spin']) {
    geo.setAttribute(
      attr,
      new T.InstancedBufferAttribute(new Float32Array(4096 * 4), 4).setUsage(T.DynamicDrawUsage),
    )
  }
  return geo
}

function iceMaterial(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float time;
      attribute vec4 rock,spin;
      varying vec3 wp,local,radial,ridge;
      varying vec2 tone;
      mat2 turn(float a){
        float s=sin(a), c=cos(a);
        return mat2(c,s,-s,c);
      }
      void main(){
        vec3 scale=vec3(1.,.47+.53*spin.x,.40+.60*spin.y);
        vec3 p=position*scale;
        ridge=normal/scale;
        local=p+spin.xyz*2.;
        tone=spin.zw;
        float t=time*(.15+.52*spin.y)/sqrt(rock.w+.3);
        mat2 a=turn(spin.x*34.+t), b=turn(spin.y*16.-t*.51), c=turn(spin.w*52.+.38*sin(t*1.9));
        p.xz=a*p.xz;
        p.xy=b*p.xy;
        p.yz=c*p.yz;
        ridge.xz=a*ridge.xz;
        ridge.xy=b*ridge.xy;
        ridge.yz=c*ridge.yz;
        radial=p;
        wp=rock.xyz+p*rock.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `
      uniform highp sampler3D crystal;
      uniform vec3 sun;
      uniform float daylight,scanRadius;
      varying vec3 wp,local,radial,ridge;
      varying vec2 tone;
      void main(){
        vec3 view=normalize(cameraPosition-wp);
        vec3 axis=normalize(radial);
        vec3 face=normalize(cross(dFdx(wp),dFdy(wp)));
        vec3 p=local*.33;
        vec4 base=texture(crystal,p);
        vec4 grain=texture(crystal,p.yzx*4.1+.035*base.agb);
        vec4 snow=texture(crystal,p.zxy*17.);
        vec3 n=normalize(mix(normalize(ridge),face,.19)+.38*(grain.rgb-.33)+.26*(snow.bga-.45));
        float fissure=1.-smoothstep(.02,.155,base.r+.10*(grain.a-.5));
        float veins=1.-smoothstep(.01,.12,grain.r);
        float frost=clamp(base.b*.84+grain.g*.5+snow.a*.47+grain.a*.37-.63,0.,1.);
        float edge=pow(1.-max(0.,dot(n,view)),3.4);
        float light=max(0.,dot(n,sun));
        float inside=max(0.,dot(axis,sun)*.5+.5);
        float shine=pow(max(0.,dot(reflect(-sun,n),view)),36.);
        float glow=pow(max(0.,dot(-sun,view)),3.);
        float ambient=.19+.81*inside;
        vec3 ice=mix(vec3(.032,.215,.41),vec3(.985,.99,1.),frost);
        ice=mix(ice,vec3(.92,.82,.7),.54*tone.x*tone.x);
        ice*=.33+.59*tone.y+.26*grain.a;
        ice*=.65+.35*smoothstep(-8.,8.,wp.y);
        ice*=1.-fissure*.56-.32*veins;
        vec3 fill=mix(vec3(.009,.035,.095),vec3(.046,.101,.18),daylight);
        vec3 color=ice*fill*ambient;
        color+=ice*vec3(1.51,1.09,.72)*daylight*light;
        color+=vec3(.11,.53,.93)*(.03+.20*edge+.13*fissure+.035*veins)*inside*(1.23-frost);
        color+=vec3(.27,.63,.95)*edge*(.064+.29*glow+.12*inside);
        color+=vec3(1.,.91,.75)*daylight*(2.35*shine+.41*edge*light);
        if(scanRadius>0.){
          float wave=scanRadius-length(cameraPosition-wp);
          float reflection=.59*exp(-abs(wave)*1.1)+.21*exp(-abs(wave)*.19);
          reflection*=smoothstep(10.,14.,scanRadius)*(1.-smoothstep(104.,110.,scanRadius));
          color+=vec3(.017,.89,1.)*reflection*(.45+edge+.61*frost+.52*fissure);
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// Nested fields of dust extend to the distant ring plane. Wrap in
// world space beyond the visible radius so nearby specks retain parallax.
function spray(shared, range, count, minSize, maxSize) {
  const rng = random(count)
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = rng()
    seeds[i * 3 + 1] = (rng() + rng() + rng() - 1.5) * (rng() < 0.86 ? 8 : 18)
    seeds[i * 3 + 2] = rng()
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(seeds, 3))
  const material = new T.ShaderMaterial({
    uniforms: { ...shared, range: { value: range }, sizes: { value: new T.Vector2(minSize, maxSize) } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float range,time,daylight;
      uniform vec2 sizes;
      uniform vec3 sun;
      varying vec4 color;
      void main(){
        float seed=fract(dot(position,vec3(7.3,37.,9.1)));
        vec3 p=position;
        vec2 drift=vec2(-.87726849,.48)*time*(.24+seed*.43);
        p.xz=mod(position.xz*range*2.+drift-cameraPosition.xz+range,2.*range)-range+cameraPosition.xz;
        p.y+=.33*sin(seed*23.+time*.38);
        float u=dot(p.xz,vec2(-.48,-.87726849));
        float stripe=sin(u*.18)+.45*sin(u*.51+.4)+.3*sin(u*1.39);
        float density=(u<280.?.69:.96)*(.78+stripe*.38);
        if(u< -150.||u>1100.) density=.075;
        if(u>280.&&u<410.) density=(abs(u-331.)<2.||abs(u-385.)<1.)?.38:.025;
        if(abs(u-136.)<5.||abs(u-597.)<9.) density=.04;
        if(range<80.) density=max(density,.19);
        vec3 v=cameraPosition-p;
        float d=max(length(v),.01);
        float fade=(1.-smoothstep(range*.72,range,d))*smoothstep(.25+range*.15,.6+range*.34,d);
        if(range<80.) fade=(1.-smoothstep(range*.65,range,d))*smoothstep(.56,2.,d);
        float size=mix(sizes.x,sizes.y,seed*seed*seed);
        float facing=dot(v/d,sun);
        float glint=pow(max(0.,sin(time*(.7+seed)+position.z*113.)),28.);
        float shade=.38+.32*seed+.24*facing+.15*clamp(p.y*.1,-1.,1.);
        vec3 light=mix(vec3(.14,.29,.49),vec3(.96,.82,.68),daylight);
        color=vec4(light*(shade+.75*glint)+vec3(.09,.16,.25),clamp(density,0.,1.)*fade*(.36+.64*seed));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(size/d,1.25,13.);
      }`,
    fragmentShader: `
      varying vec4 color;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(color.rgb,color.a*(1.-smoothstep(.19,.5,r)));
      }`,
  })
  return new T.Points(geo, material)
}

// The larger slabs mark the rim and a handful of close passes along
// the descent. Their swept spheres stay outside the central passage.
const slabs = [
  [-26, 12, -39, 10],
  [22, 9, -54, 11],
  [-10.3, 8, -80, 4.7],
  [13, 9, -106, 7],
  [-17, -2, -128, 10],
  [11.3, 2, -148, 5.7],
  [-14, 5, -181, 8],
  [15, -6, -193, 9],
  [-12, -6, -224, 6],
  [16, -3, -259, 10],
  [-15, -11, -288, 9],
  [24, -4, -310, 12],
  [-24, -2, -460, 14],
  [17, 0, -492, 11],
  [-11, 1, -519, 5],
  [13, 8, -544, 7],
  [-20, 3, -571, 14],
  [16, -2, -591, 10],
  [-10.3, 0, -616, 4.6],
  [14, 4, -641, 8],
  [-16, 1, -663, 10],
  [15, 11, -694, 8],
  [-27, 8, -728, 15],
  [31, 3, -780, 14],
]

function buildTile(i, j, layer) {
  const rng = random(Math.imul(i, 843921) ^ Math.imul(j, 16497233) ^ ((layer + 1) * 96347))
  const rocks = []
  const count = [21, 74, 315][layer]
  function add(x, y, z, r) {
    rocks.push({ x, y, z, r, kind: Math.floor(rng() * 5), spin: [rng(), rng(), rng(), rng()] })
  }
  if (!layer) {
    for (const slab of slabs) {
      if (Math.floor(slab[0] / tileSize) === i && Math.floor(slab[2] / tileSize) === j) add(...slab)
    }
  }
  for (let k = 0; k < count; k++) {
    const x = (i + rng()) * tileSize
    const z = (j + rng()) * tileSize
    if (rng() > density(x, z)) continue
    const y = (rng() + rng() + rng() - 1.5) * (rng() < 0.8 ? 9 : 16)
    const r =
      layer === 0 ? 1.45 + rng() ** 2 * 3.2 : layer === 1 ? 0.45 + rng() * 0.99 : 0.07 + rng() ** 2 * 0.37
    if (layer < 2) {
      const u = -0.48 * x - 0.87726849 * z,
        v = 0.87726849 * x - 0.48 * z
      if (
        Math.abs(x) < 5.5 + r ||
        Math.abs(u + 215) < r + 1 ||
        Math.abs(u - 1200) < r + 1 ||
        Math.abs(Math.abs(v) - 850) < r + 1
      )
        continue
    }
    if (
      Math.abs(x) < 54 &&
      slabs.some(([a, b, c, size]) => (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < (r + size + 1) ** 2)
    )
      continue
    if (layer < 2 && rocks.some((p) => (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2 < (r + p.r + 1) ** 2))
      continue
    add(x, y, z, r)
  }
  return rocks
}

export function createRingIce(scene, sun) {
  const group = new T.Group()
  const uniforms = {
    sun: { value: sun },
    time: { value: 0 },
    daylight: { value: 1 },
    scanRadius: { value: -1 },
    crystal: { value: crystalVolume() },
  }
  const material = iceMaterial(uniforms)
  const batches = [0, 2, 9].map((detail) =>
    Array.from({ length: 5 }, (_, kind) => {
      const mesh = new T.Mesh(fragment(kind, detail), material)
      group.add(mesh)
      return mesh.geometry
    }),
  )
  const clouds = [
    spray(uniforms, 52, 4500, 9, 48),
    spray(uniforms, 270, 26000, 57, 267),
    spray(uniforms, 680, 59000, 220, 910),
    spray(uniforms, 1350, 75000, 900, 2140),
  ]
  group.add(...clouds)
  for (const mesh of group.children) mesh.frustumCulled = false
  scene.add(group)

  // Resolve overlaps in fixed world coordinates, independent of the order
  // tiles become visible. Larger fragments have priority, including those
  // straddling tile boundaries. A one-metre gap separates swept spheres.
  const tiles = new Map()
  function candidates(i, j, layer) {
    const key = (i * 4096 + j) * 3 + layer
    if (!tiles.has(key)) tiles.set(key, { i, j, rocks: buildTile(i, j, layer) })
    return tiles.get(key)
  }
  function tile(i, j, layer) {
    const batch = candidates(i, j, layer)
    if (layer === 2) return batch.rocks
    if (batch.visible) return batch.visible
    batch.visible = batch.rocks.filter((p) => {
      const reach = p.r + 5.7
      for (let a = Math.floor((p.x - reach) / tileSize); a <= Math.floor((p.x + reach) / tileSize); a++) {
        for (let b = Math.floor((p.z - reach) / tileSize); b <= Math.floor((p.z + reach) / tileSize); b++) {
          for (let k = 0; k <= layer; k++) {
            if (k === layer && a === i && b === j) continue
            for (const q of candidates(a, b, k).rocks) {
              if (q.r >= p.r && (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 < (p.r + q.r + 1) ** 2)
                return false
            }
          }
        }
      }
      return true
    })
    return batch.visible
  }

  function avoid(position) {
    if (Math.abs(position.x) <= 5 || Math.abs(position.y) > 31) return false
    const i = Math.floor(position.x / tileSize),
      j = Math.floor(position.z / tileSize)
    for (let a = i - 1; a <= i + 1; a++) {
      for (let b = j - 1; b <= j + 1; b++) {
        for (let layer = 0; layer < 2; layer++) {
          for (const p of tile(a, b, layer)) {
            const x = position.x - p.x,
              y = position.y - p.y,
              z = position.z - p.z
            const d2 = x * x + y * y + z * z
            const r = p.r + 0.45
            if (d2 >= r * r) continue
            if (d2 < 1e-9) position.y = p.y + r + 0.001
            else {
              const f = (r + 0.001) / Math.sqrt(d2) - 1
              position.x += x * f
              position.y += y * f
              position.z += z * f
            }
            return true
          }
        }
      }
    }
    return false
  }

  const clip = new T.Matrix4(),
    frustum = new T.Frustum(),
    sphere = new T.Sphere()
  function update(time, camera, quality, daylight = 1, scanning = false) {
    uniforms.time.value = time
    uniforms.daylight.value = daylight
    uniforms.scanRadius.value = scanning ? 10 + ((time % 3) * 100) / 3 : -1
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const eye = camera.position
    if (tiles.size > 1250) {
      for (const [key, tile] of tiles) {
        if (Math.abs(tile.i * tileSize - eye.x) > 480 || Math.abs(tile.j * tileSize - eye.z) > 480)
          tiles.delete(key)
      }
    }
    const low = quality === 'low'
    for (const c of clouds)
      c.geometry.setDrawRange(0, Math.floor(c.geometry.attributes.position.count * (low ? 0.52 : 1)))
    for (const level of batches) for (const geo of level) geo.instanceCount = 0
    for (let layer = 0; layer < 3; layer++) {
      const range = [390, 175, 72][layer] * (low ? 0.76 : 1)
      for (let i = Math.floor((eye.x - range) / tileSize); i <= Math.floor((eye.x + range) / tileSize); i++) {
        for (
          let j = Math.floor((eye.z - range) / tileSize);
          j <= Math.floor((eye.z + range) / tileSize);
          j++
        ) {
          sphere.center.set((i + 0.5) * tileSize, 0, (j + 0.5) * tileSize)
          sphere.radius = 52
          if (!frustum.intersectsSphere(sphere)) continue
          for (const p of tile(i, j, layer)) {
            sphere.center.set(p.x, p.y, p.z)
            sphere.radius = p.r
            const d = sphere.center.distanceTo(eye)
            if (d > range || !frustum.intersectsSphere(sphere)) continue
            let size = p.r * (1 - smoothstep(d, range * 0.66, range))
            if (layer === 2) size *= smoothstep(d, 0.8, 2)
            if (size < 0.0014 * d || size < 0.01) continue
            const ratio = (size / d) * (low ? 0.6 : 1)
            const geo = batches[ratio > 0.055 ? 2 : ratio > 0.017 ? 1 : 0][p.kind]
            const index = geo.instanceCount++
            geo.attributes.rock.setXYZW(index, p.x, p.y, p.z, size)
            geo.attributes.spin.array.set(p.spin, index * 4)
          }
        }
      }
    }
    for (const level of batches)
      for (const geo of level) {
        if (!geo.instanceCount) continue
        for (const attr of [geo.attributes.rock, geo.attributes.spin]) {
          attr.clearUpdateRanges()
          attr.addUpdateRange(0, geo.instanceCount * 4)
          attr.needsUpdate = true
        }
      }
  }
  function dispose() {
    scene.remove(group)
    for (const mesh of group.children) mesh.geometry.dispose()
    for (const c of clouds) c.material.dispose()
    material.dispose()
    uniforms.crystal.value.dispose()
    tiles.clear()
  }
  return { update, avoid, dispose }
}
