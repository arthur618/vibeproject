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

export function landform(seed, ice, desert, seaLevel, id) {
  return function height(x, z) {
    const n = (s) => noise(x / s + seed, z / s - seed) - 0.5
    const r = Math.sqrt(x * x + z * z)
    let h = n(30) * 7 + n(11) * 2 + n(4) * 0.54 + n(1.5) * 0.19
    if (desert) h += Math.sin(x * 0.55 + z * 0.22 + n(9) * 1.8) * 0.18
    if (ice) h += Math.abs(n(14)) * 2.7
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
    if (id === 'mars' || id === 'titania') {
      const cut = Math.abs(x * 0.89 + n(63) * 36 + Math.sin(z * 0.021) * 21)
      h += smooth(cut, 31, 46) * (19 + n(16) * 7 + Math.cos(z * 0.23) * 1.6)
    }
    if (id === 'europa' || id === 'enceladus') {
      const crack = Math.abs(Math.sin(x * 0.069 + z * 0.047 + n(47) * 1.4))
      h += smooth(r, 18, 32) * (1 - smooth(crack, 0.04, 0.33)) * (4 + 5 * n(11))
    }
    if (id === 'pluto') h += Math.abs(n(47)) ** 0.5 * 4 * smooth(r, 18, 42)
    if (id === 'triton') h += Math.sin(z * 0.16 + n(41) * 7) * 1.2 * smooth(r, 17, 57)
    const ridge = 1 - 2 * Math.abs(n(74))
    h += smooth(r, 72, 173) * (ridge * ridge * 31 + 15 * n(23) + 7 * n(10) + 3 * n(4))
    return h + smooth(r, 180, 400) * (45 * (1 - 2 * Math.abs(n(146))) ** 2 + 33 * n(219))
  }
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
  farGrid = topology(19)
function tile(x, z, step, height, mat) {
  const count = step < 4 ? cells : 16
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
      pos[3 * k + 1] = height(u, v)
      pos[3 * k + 2] = v
    }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setIndex(new THREE.BufferAttribute(step < 4 ? closeGrid : farGrid, 1))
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

export function landscape(scene, height, mat) {
  const tiles = new Map()
  let oldX, oldZ
  return (x, z) => {
    const snapX = Math.round(x / 12),
      snapZ = Math.round(z / 12)
    if (oldX === snapX && oldZ === snapZ) return
    oldX = snapX
    oldZ = snapZ
    const px = snapX * 12,
      pz = snapZ * 12,
      active = new Set()
    function visit(i, j, step) {
      const size = cells * step
      if (step > 1 && Math.max(Math.abs(px / size - i - 0.5), Math.abs(pz / size - j - 0.5)) < 1.16) {
        visit(2 * i, 2 * j, step / 2)
        visit(2 * i + 1, 2 * j, step / 2)
        visit(2 * i, 2 * j + 1, step / 2)
        visit(2 * i + 1, 2 * j + 1, step / 2)
        return
      }
      const key = step + ':' + i + ':' + j
      active.add(key)
      if (tiles.has(key)) return
      const mesh = tile(i * size, j * size, step, height, mat)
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
