import { mercuryHighlands } from './mercury-geology.js'
import { lunarBasin } from './lunar-geology.js'
import { kraken } from './kraken.js'
import { tigerStripes } from './tiger-stripes.js'
import { patera } from './io-caldera.js'
import { marsChasm } from './mars-geology.js'
import { europaRifts } from './europa-geology.js'
import { polarCap } from './triton-geology.js'
import { sputnik } from './pluto-geology.js'
import { venusPlains } from './venus-geology.js'
import * as THREE from 'three'
const { lerp: mix, smoothstep: smooth } = THREE.MathUtils

export function hash(i, j) {
  let v = Math.imul(i, 1597334677) ^ Math.imul(j, 3812015801)
  v = Math.imul(v ^ (v >>> 16), 2246822507)
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296
}

export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z)
  x -= i
  z -= j
  x *= x * (3 - 2 * x)
  z *= z * (3 - 2 * z)
  return mix(mix(hash(i, j), hash(i + 1, j), x), mix(hash(i, j + 1), hash(i + 1, j + 1), x), z)
}

// The glacier has carved two troughs around a central horn. Leave the
// original camp, its promontory and the three relics on the old foothills.
function fjord(x, north, n) {
  const center = -42 * Math.sin((north - 50) / 62) * smooth(north, 50, 130)
  const branch = Math.sin(((north - 73) * Math.PI) / 235)
  const channel = Math.min(
    Math.abs(x - center),
    Math.abs(x - center - 161 * branch) + 9 + Math.max(0, -branch * 100),
  )
  const warp = n(32),
    rock = n(11),
    grit = n(4)
  const margin = channel + warp * 19 + rock * 8 + grit * 3 + Math.cos(north / 38) * 9 - 33
  const wall = smooth(margin, 1, 32)
  const shoulder = smooth(margin, 15, 75)
  const ridge = 1 - Math.abs(2 * n(88))
  const buttress = 1 - Math.abs(2 * n(24))
  const crest = Math.max(
    0,
    118 - Math.abs(x - 60 + 0.27 * (north - 177)) * 1.35 - Math.abs(north - 177) * 0.85,
    140 - Math.abs(x + 112 - 0.4 * (north - 242)) - Math.abs(north - 242) * 1.1,
    155 - Math.abs(x - 108 - 0.56 * (north - 421)) * 1.1 - Math.abs(north - 421),
  )
  // Steep lower cliffs mellow into serrated ridgelines. The extended
  // ridges outside the valley follow the same rock grain in both passes.
  const highlands = Math.max(crest, 23 + 72 * ridge * ridge + 51 * n(173))
  const face = 19 + 21 * n(57) + 12 * buttress + 7 * rock
  let h = -8 + smooth(margin, -14, 7) * 14 + wall * face
  h += shoulder * (highlands - 18 + 22 * buttress + 14 * warp)
  h += (0.5 + wall) * (rock * 6 + grit * 3)
  // Tidewater terminus with a scalloped front. Ribs and cross-cutting
  // cracks continue up the glacier into the saddle behind it.
  const front = north - 497 + 20 * warp + 8 * rock + 5 * grit
  if (front > 0) {
    const split = Math.abs(Math.sin(x * 0.35 + north * 0.11 + rock * 1.5 + warp * 2))
    const ice = 19 + 23 * smooth(front, 4, 101) + 13 * warp + 4 * split + grit * 3 + rock * 6
    h += Math.max(0, ice - h) * smooth(front, 0, 9)
  }
  // Lower the outer cirque at the mouth to frame the northern sky.
  return h - Math.max(0, h - 5) * (1 - smooth(north, 130, 335)) * 0.43
}

export function landform(seed, ice, desert, seaLevel, id) {
  const feature = id === 'moon' ? lunarBasin : id === 'mars' ? marsChasm : null
  function height(x, z, coarse = false) {
    const n = (s) => noise(x / s + seed, z / s - seed) - 0.5
    if (id === 'mercury') return mercuryHighlands(x, z, n, coarse)
    if (id === 'triton') return polarCap(x, z, n, coarse)
    if (id === 'pluto') return sputnik(x, z, n, coarse)
    if (id === 'venus') return venusPlains(x, z, n, coarse)
    const r = Math.sqrt(x * x + z * z)
    if (id === 'europa' && r >= 109) return europaRifts(x, z, n, coarse)
    if (id === 'titan' && (r >= 107 || -z >= 78)) return kraken(x, -z, n)
    if (id === 'enceladus' && (r >= 108 || -z >= 76)) return tigerStripes(x, z, n)
    if (id === 'io' && (r >= 108 || -z >= 82)) return patera(x, z, n)
    if (id === 'earth' && (r >= 107 || -z >= 73)) return fjord(x, -z, n)
    // The 10 m horizon samples omit grain and small ripples.
    if (coarse && id === 'moon') return smooth(r, 18, 64) * lunarBasin(x, z, n, true)
    if (coarse && feature) return smooth(r, 69, 98) * feature(x, z, n)
    let h = n(30) * 7 + n(11) * 2 + n(4) * 0.54 + n(1.5) * 0.19
    if (desert) h += Math.sin(x * 0.55 + z * 0.22 + n(9) * 1.8) * 0.18
    if (ice) h += Math.abs(n(14)) * 2.7
    if (id === 'europa') {
      // The old landing strip, specimen sites and gate retain their footing.
      const apron = smooth(Math.abs(x) + Math.max(0, z, -z - 23), 2, 17)
      const weight = smooth(r, 74, 109)
      return mix(h * (0.2 + apron * 0.8), weight ? europaRifts(x, z, n, coarse) : 0, weight)
    }
    if (feature) {
      const apron = smooth(Math.abs(x) + Math.max(0, z, -z - 23), 2, 17)
      // Leave the camp and arch footings intact as the new relief opens up.
      const weight = id === 'moon' ? smooth(r, 18, 64) : smooth(r, 69, 98)
      return h * (0.2 + apron * 0.8 - weight * 0.43) + weight * feature(x, z, n)
    }
    if (!ice && !desert && id !== 'earth') {
      const i = Math.round(x / 60),
        j = Math.round(z / 60)
      const u = x - 60 * i + 16 * (hash(i, j) - 0.5),
        v = z - 60 * j + 16 * (hash(i + 91, j) - 0.5)
      const radius = 8 + hash(j, i) * 10
      const d = (u * u + v * v) / (radius * radius)
      if (d < 1.5) h += radius * (0.11 * Math.exp(-((d - 0.84) ** 2) * 12) - 0.22 * Math.max(0, 1 - d))
    }
    h *= 0.2 + 0.8 * smooth(Math.abs(x) + Math.max(0, z, -z - 23), 2, 17)
    if (seaLevel > -999 && r < 125) {
      const bay = smooth(-x + 0.72 * -z + n(14) * 3, 3, 10)
      const coast = n(6) * 2.3 + n(3) * 0.73 + Math.sin(z * 0.52) * 1.3
      const bank = id === 'io' ? 1.6 * Math.cos(z * 0.28) : id === 'earth' ? 3.4 * Math.sin(z * 0.32) : 1.05
      const cape =
        1 -
        smooth(
          Math.abs(x) + Math.max(0, -z - 22) * 0.6 + Math.min(Math.abs(x) * 0.35, 1) * (coast + bank),
          1.96,
          6.4,
        )
      h += 0.8 - 5.9 * bay * (1 - cape) * (1 - smooth(r, 78, 125))
    }
    if (seaLevel > -999) h -= smooth(r, 90, 163) * (id === 'earth' ? 10 : 16)
    if (id === 'io') {
      const weight = Math.max(smooth(r, 77, 108), smooth(-z, 35, 82))
      return weight ? mix(h, patera(x, z, n), weight) : h
    }
    if (id === 'earth') {
      const weight = Math.max(smooth(r, 74, 107), smooth(-z, 34, 73))
      return weight ? mix(h, fjord(x, -z, n), weight) : h
    }
    if (id === 'titan') {
      const weight = Math.max(smooth(r, 76, 107), smooth(-z, 48, 78))
      return weight ? mix(h, kraken(x, -z, n), weight) : h
    }
    if (id === 'titania') {
      const cut = Math.abs(x * 0.89 + n(63) * 36 + Math.sin(z * 0.021) * 21)
      h += smooth(cut, 31, 46) * (19 + n(16) * 7 + Math.cos(z * 0.23) * 1.6)
    }
    if (id === 'enceladus') {
      const weight = Math.max(smooth(r, 74, 108), smooth(-z, 30, 76))
      return weight ? mix(h, tigerStripes(x, z, n), weight) : h
    }
    const ridge = 1 - 2 * Math.abs(n(74))
    h += smooth(r, 72, 173) * (ridge * ridge * 31 + 15 * n(23) + 7 * n(10) + 3 * n(4))
    return h + smooth(r, 180, 400) * (45 * (1 - 2 * Math.abs(n(146))) ** 2 + 33 * n(219))
  }
  if (id === 'europa' || id === 'mercury' || id === 'triton') {
    // Resolve arbitrary ground contacts on the same diagonal as topology().
    // Integer mesh vertices and the rolling 10 m survey take the fast path.
    function contact(x, z, coarse) {
      const u = Math.floor(x),
        v = Math.floor(z)
      if (coarse || (x === u && z === v)) return height(x, z, coarse)
      const a = x - u,
        b = z - v
      const east = height(u + 1, v),
        south = height(u, v + 1)
      return a + b <= 1
        ? (1 - a - b) * height(u, v) + a * east + b * south
        : (a + b - 1) * height(u + 1, v + 1) + (1 - b) * east + (1 - a) * south
    }
    contact[id] = true
    return contact
  }
  if (id === 'moon') height.mare = true
  if (id === 'mars') height.canyon = true
  if (id === 'venus') height.venus = true
  if (id === 'pluto') height.pluto = true
  if (id !== 'earth') return height
  // Preserve beaches, shallows, the three camp sites and the waterline.
  // Glacial erosion cuts deeper troughs into the submerged valley.
  function bathymetry(x, z, coarse) {
    const base = height(x, z, coarse)
    const depth = seaLevel - base
    if (depth <= 1.1) return base
    const flutes = noise(x / 13 + seed, z / 38)
    const rib = Math.abs(noise(x / 5, z / 22) - 0.5)
    return Math.max(-38, base - smooth(depth, 1.1, 6.6) * (8.5 + flutes * 7 - rib * 4))
  }
  bathymetry.fjord = true
  return bathymetry
}

// A rolling 64 KiB height map carries the real terrain into the high-flight
// horizon shader. Crossing 40 m ordinarily replaces just four edge columns.
export function survey(height) {
  const horizon = rollingMap(height, 10, height.fjord || height.pluto ? 1 : 2)
  if (!height.fjord && !height.mercury) return horizon
  // A metre-scale survey resolves small coves on Earth and the ridges
  // casting long shadows on Mercury. The latter span -40 to +87.5 m.
  const coast = rollingMap(height, 1, height.mercury ? 2 : 4)
  horizon.map.userData.coast = coast.map
  horizon.map.addEventListener('dispose', () => coast.map.dispose())
  return {
    map: horizon.map,
    sample: coast.sample,
    refresh(x, z) {
      horizon.refresh(x, z)
      coast.refresh(x, z)
    },
  }
}

function rollingMap(height, stride, scale) {
  const data = new Uint8Array(256 * 256)
  // The 1 m coastal survey already evaluates each local mesh vertex.
  // Preserve full precision for mesh construction, including steep slopes.
  const local = stride === 1 ? new Float32Array(data.length) : null
  const map = new THREE.DataTexture(data, 256, 256, THREE.RedFormat)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipMapLinearFilter
  map.generateMipmaps = true
  let left = Infinity,
    top = Infinity
  function refresh(x, z) {
    const u = Math.round(x / (4 * stride)) * 4 - 128,
      v = Math.round(z / (4 * stride)) * 4 - 128
    if (u === left && v === top) return
    for (let j = v; j < v + 256; j++) {
      const overlap = j >= top && j < top + 256
      for (let i = u; i < u + 256; i++) {
        if (overlap && i >= left && i < left + 256) {
          i = left + 255
          continue
        }
        const index = (j & 255) * 256 + (i & 255)
        const h = height(i * stride, j * stride, stride > 1)
        data[index] = Math.min(255, Math.round((h + 40) * scale))
        if (local) local[index] = h
      }
    }
    left = u
    top = v
    map.needsUpdate = true
  }
  function sample(x, z) {
    if (x < left || x >= left + 256 || z < top || z >= top + 256) return height(x, z)
    return local[(z & 255) * 256 + (x & 255)]
  }
  return { map, refresh, sample: local ? sample : height }
}

// Each tile owns its geometry. Quadtree leaves remain anchored in world space,
// including their one-vertex border for matching normals across equal levels.
// The duplicate outer edge drops below coarser neighbors to close LOD cracks.
const cells = 24
// Immutable index arrays are shared, but each mesh keeps its own GPU
// BufferAttribute so releasing one chunk cannot invalidate another.
function topology(width) {
  const idx = new Uint16Array((width - 1) ** 2 * 6)
  let p = 0
  for (let j = 1; j < width; j++)
    for (let i = 1; i < width; i++) {
      const k = j * width + i
      idx[p++] = k - width - 1
      idx[p++] = k - 1
      idx[p++] = k - width
      idx[p++] = k - width
      idx[p++] = k - 1
      idx[p++] = k
    }
  return idx
}
const closeGrid = topology(27),
  farGrid = topology(19),
  basinGrid = topology(35),
  fjordGrid = topology(51)
function fineRelief(height) {
  return (
    height.mercury ||
    height.europa ||
    height.mare ||
    height.fjord ||
    height.canyon ||
    height.venus ||
    height.pluto ||
    height.triton
  )
}
function tile(x, z, step, height, mat, chart) {
  const sample = chart?.sample ?? height
  // Keep valleys and crater rings sampled across the 240 m flight view.
  let grid = step < 4 ? closeGrid : farGrid
  if (chart && step === 4) grid = closeGrid
  if (chart && step === 8) grid = basinGrid
  if (fineRelief(height)) {
    if (step === 8) grid = fjordGrid
    if (step === 16) grid = basinGrid
  }
  const count = grid === fjordGrid ? 48 : grid === basinGrid ? 32 : grid === closeGrid ? cells : 16
  const width = count + 3
  const stride = (cells * step) / count
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array(width * width * 3)
  const normals = new Float32Array(width * width * 3)
  for (let j = 0; j < width; j++)
    for (let i = 0; i < width; i++) {
      const k = j * width + i
      const u = x + stride * (i - 1),
        v = z + stride * (j - 1)
      pos[3 * k] = u
      pos[3 * k + 1] = sample(u, v)
      pos[3 * k + 2] = v
    }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setIndex(new THREE.BufferAttribute(grid, 1))
  // A centred height gradient uses the border samples once on each side.
  for (let j = 1; j < width - 1; j++)
    for (let i = 1; i < width - 1; i++) {
      const k = (j * width + i) * 3
      const nx = pos[k - 2] - pos[k + 4],
        nz = pos[k + 1 - 3 * width] - pos[k + 1 + 3 * width],
        ny = stride * 2
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz)
      normals[k] = nx * inv
      normals[k + 1] = ny * inv
      normals[k + 2] = nz * inv
    }
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  for (let j = 0; j < width; j++)
    for (let i = 0; i < width; i++) {
      if (i && j && i < width - 1 && j < width - 1) continue
      const k = (j * width + i) * 3
      const base =
        (THREE.MathUtils.clamp(j, 1, count + 1) * width + THREE.MathUtils.clamp(i, 1, count + 1)) * 3
      pos[k] = pos[base]
      normals[k] = normals[base]
      normals[k + 1] = normals[base + 1]
      normals[k + 2] = normals[base + 2]
      pos[k + 1] = pos[base + 1] - stride * 2.5
      pos[k + 2] = pos[base + 2]
    }
  return new THREE.Mesh(geo, mat)
}

export function landscape(scene, height, mat, chart) {
  const tiles = new Map()
  let oldX, oldZ
  return (x, z) => {
    const snapX = Math.round(x / 12),
      snapZ = Math.round(z / 12)
    if (oldX === snapX && oldZ === snapZ) return
    chart?.refresh(x, z)
    oldX = snapX
    oldZ = snapZ
    const px = snapX * 12,
      pz = snapZ * 12,
      active = new Set()
    function visit(i, j, step) {
      const size = cells * step
      // Fine relief levels 8 and 4 use the same spacing. Split a level 8
      // tile only when at least one of its children requires level 2.
      const threshold = fineRelief(height) && step === 8 ? 0.83 : 1.16
      if (step > 1 && Math.max(Math.abs(px / size - i - 0.5), Math.abs(pz / size - j - 0.5)) < threshold) {
        visit(2 * i, 2 * j, step / 2)
        visit(2 * i + 1, 2 * j, step / 2)
        visit(2 * i, 2 * j + 1, step / 2)
        visit(2 * i + 1, 2 * j + 1, step / 2)
        return
      }
      const key = step + ':' + i + ':' + j
      active.add(key)
      if (tiles.has(key)) return
      const mesh = tile(i * size, j * size, step, height, mat, chart)
      tiles.set(key, mesh)
      scene.add(mesh)
    }
    const u = Math.round(px / (cells * 16)),
      v = Math.round(pz / (cells * 16))
    for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) visit(u + i, v + j, 16)
    for (const [key, mesh] of tiles) {
      if (active.has(key)) continue
      scene.remove(mesh)
      mesh.geometry.dispose()
      tiles.delete(key)
    }
  }
}
