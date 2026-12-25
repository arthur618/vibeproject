import * as THREE from 'three'
import { noise, hash } from './surface-terrain.js'

// A landing area's silhouette comes from its dominant erosion pattern.
// Layouts are authored in metres, with the first relic at (0, -21).
const profiles = {
  mercury: ['scarp', 12, 16, 4],
  venus: ['mesa', 26, 22, 4],
  earth: ['ridge', 32, 21, 4],
  moon: ['rim', 10, 12, 2],
  mars: ['mesa', 20, 10, 5],
  phobos: ['rim', 18, 8, 6],
  ceres: ['salt', 14, 5, 8],
  io: ['vent', 15, 14, 5],
  europa: ['shard', 16, 3, 5],
  titan: ['stack', 12, 5, 6],
  enceladus: ['shard', 24, 6, 8],
  titania: ['scarp', 26, 12, 5],
  triton: ['shard', 14, 9, 4],
  pluto: ['ridge', 19, 19, 3],
}

export function outcrops(scene, id, height, mat, obstacles) {
  const [shape, H, R, count] = profiles[id] || profiles.moon
  const points = [],
    faces = []
  const tau = Math.PI * 2
  let passage = null
  // Sweep a deformed cross section along a bent spine, with a shared
  // seam for the same faceted fracture line down each monolith.
  function sweep(rows, cols, at) {
    const start = points.length / 3
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = (i * tau) / cols
        points.push(...at(j / rows, Math.cos(a), Math.sin(a)))
        if (j) {
          const k = start + j * cols + i,
            m = start + j * cols + ((i + 1) % cols)
          faces.push(k - cols, k, m - cols, k, m, m - cols)
        }
      }
  }
  function spire(x, z, r, h, lean, seed, type = shape) {
    const base = height(x, z)
    const sharp = type === 'salt' || type === 'shard'
    const steps = sharp ? 6 : 34
    sweep(steps, sharp ? 7 : 24, (t, c, s) => {
      const u = t * 1.34 - 0.34
      const fracture = noise(4 * c + seed + u, 5 * s + u * 9)
      let w = 0.97 - 0.17 * u
      if (type === 'scarp' || type === 'mesa')
        w += Math.sin(u * 48) * 0.055 + Math.cos(u * 23) * 0.065 + 0.12 * Math.floor(u * 4)
      if (type === 'stack') w += 0.21 * Math.sin(19 * u) + 0.12 * Math.cos(7 * u)
      if (type === 'vent' || type === 'ridge' || type === 'rim') w *= 1.08 - 0.87 * u
      if (sharp) w = 1 - 0.44 * u
      w *= r * (0.71 + 0.49 * noise(c * 2 + seed, s * 2) + fracture * 0.24)
      if (t === 1) w = 0
      return [
        x + w * c + u * lean,
        base + h * (u + (fracture - 0.5) * (sharp ? 0.04 : 0.13)) + r * 0.08 * c,
        z + w * s * (type === 'scarp' ? 0.46 : 0.87),
      ]
    })
    obstacles.push({ x, z, r: r * 0.96, h })
  }
  function arch(x, z, r, h, yaw) {
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw)
    const base = height(x, z)
    passage = { x, z, r, cy, sy }
    sweep(70, 22, (t, c, s) => {
      const theta = Math.PI * (t * 1.25 - 0.125)
      const w =
        r * (0.21 + 0.14 * Math.abs(2 * t - 1) + 0.056 * Math.sin(22 * t) + 0.126 * noise(t * 21 + c, s * 4))
      const localX = (r + w * c) * Math.cos(theta)
      return [
        x + cy * localX - sy * w * s,
        base + (h + w * c) * Math.sin(theta) + 1.6 * Math.sin(19 * t),
        z + sy * localX + cy * w * s,
      ]
    })
    for (const sign of [-1, 1]) {
      const a = x + sign * r * cy,
        b = z + sign * r * sy
      spire(a, b, r * 0.36, h * 0.63, sign * 0.82, sign)
      spire(a + sign * r * 0.33, b - 2, r * 0.26, h * 0.82, sign * 2, 2)
    }
  }
  if (id === 'titan') arch(26, -47, 13.5, 12, -0.36)
  if (id === 'mars') arch(-5, -57, 18, 10, 0.16)
  if (id === 'europa') arch(-22, -43, 11, 12, 0.29)
  if (id === 'titania') arch(9, -72, 26, 21, -0.62)
  if (id === 'phobos') arch(31, -60, 18, 13, -0.15)
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1
    let x = side * (19 + R + hash(i, 34) * 22),
      z = -36 - hash(i, 15) * 47
    if (id === 'mars') x += side * 15
    if (id === 'titan' && side === 1) z -= 41
    if (id === 'io' && side === -1) z = -72 - i * 8
    const r = R * (0.54 + hash(i, 3) * 0.71),
      h = H * (0.51 + hash(92, i) * 0.6)
    for (let k = 0; k < 4; k++) {
      const scale = k === 0 ? 1 : 0.34 + 0.31 * hash(i * 43, k)
      const a = k * 2.39 + i
      const d = k === 0 ? 0 : r * (0.6 + hash(i, k) * 0.79)
      spire(
        x + d * Math.cos(a),
        z + d * Math.sin(a),
        r * scale,
        h * scale,
        (hash(i, k) - 0.54) * h * 0.48,
        i + k,
      )
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  mat.side = THREE.DoubleSide
  const rock = new THREE.Mesh(geo, mat)
  rock.name = 'outcrops'
  scene.add(rock)
  return passage
}

// Guide the unboosted skimmer through a gate when its projected track
// goes between the pillars. Boost always chooses the overflight.
export function approach(passage, player, velocity) {
  if (!passage) return 0
  const { x, z, r, cy, sy } = passage
  const dx = x - player.x,
    dz = z - player.z
  const distance = Math.hypot(dx, dz)
  if (distance >= 39) return 0
  const along = dx * cy + dz * sy
  const speed = Math.hypot(velocity.x, velocity.z)
  const miss = speed > 2 ? Math.abs(dx * velocity.z - dz * velocity.x) / speed : Math.abs(along)
  const angle = speed > 2 ? Math.abs(velocity.x * cy + velocity.z * sy) / speed : 0
  const smooth = THREE.MathUtils.smoothstep
  return (1 - smooth(distance, 7, 39)) * (1 - smooth(miss / r, 0.32, 0.58)) * (1 - smooth(angle, 0.79, 0.94))
}
