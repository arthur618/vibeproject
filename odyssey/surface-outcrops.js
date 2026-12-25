import { floatingBlocks } from './pluto-geology.js'
import * as THREE from 'three'
import { noise, hash } from './surface-terrain.js'

// A landing area's silhouette comes from its dominant erosion pattern.
// Layouts are authored in metres, with the first relic at (0, -21).
const profiles = {
  mercury: ['scarp', 12, 16, 4],
  venus: ['basalt', 0, 0, 0],
  earth: ['ridge', 32, 21, 4],
  moon: ['breccia', 7, 11, 2],
  mars: ['mesa', 20, 10, 5],
  phobos: ['rim', 18, 8, 6],
  ceres: ['salt', 14, 5, 8],
  io: ['vent', 15, 14, 5],
  europa: ['shard', 16, 3, 5],
  titan: ['stack', 12, 5, 6],
  enceladus: ['shard', 17, 5, 22],
  titania: ['scarp', 26, 12, 5],
  triton: ['shard', 14, 9, 4],
  pluto: ['floe', 0, 0, 0],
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
    // Keep the camp headlands rooted in the seabed even when their
    // inland side sits on a steep fjord wall.
    const base = id === 'earth' || id === 'titan' ? Math.min(2, height(x, z)) : height(x, z)
    const obstacle = { x, z, r: r * 0.96, h }
    if (id === 'earth') {
      // Bound the actual footprint, including the flared underwater skirt.
      // A handful of supporting lines avoids tracing the mesh every frame.
      obstacle.hull = Array.from({ length: 16 }, (_, i) => ({
        nx: Math.cos((tau * i) / 16),
        nz: Math.sin((tau * i) / 16),
        limit: 0,
      }))
      obstacle.tip = x + lean
      obstacle.slope = h / (r * 1.36)
      obstacle.peak = base + h
      obstacle.top = -Infinity
      obstacle.front = -Infinity
    }
    const sharp = type === 'salt' || type === 'shard'
    const steps = sharp ? 6 : 34
    sweep(steps, sharp ? 7 : 24, (t, c, s) => {
      const u = t * 1.34 - 0.34
      const fracture = noise(4 * c + seed + u, 5 * s + u * 9)
      let w = 0.97 - 0.17 * u
      if (id === 'mars') {
        // A broader, fluted base breaks into stepped fins at the crown.
        w = 1.02 - 0.46 * u + 0.05 * Math.floor(u * 6) + 0.045 * Math.sin(28 * u)
        w += 0.12 * Math.sin(c * 9 + s * 6 + seed + u * 1.8)
      } else if (type === 'scarp' || type === 'mesa')
        w += Math.sin(u * 48) * 0.055 + Math.cos(u * 23) * 0.065 + 0.12 * Math.floor(u * 4)
      if (type === 'stack') w += 0.096 * Math.sin(19 * u) + 0.077 * Math.cos(7 * u) - 0.22 * u
      if (type === 'vent' || type === 'ridge' || type === 'rim') w *= 1.08 - 0.87 * u
      // The landing site is flanked by low, tilted blocks split along
      // a common fracture plane. Bury their skirts in the local slope.
      if (type === 'breccia') {
        const bevel = Math.max(0, u - 0.76)
        w = (0.96 - 0.31 * u - bevel * 1.6) * (1.14 - 0.26 * Math.abs(c * c - s * s))
      }
      if (sharp) w = 1 - 0.44 * u
      w *= r * (0.71 + 0.49 * noise(c * 2 + seed, s * 2) + fracture * 0.24)
      if (t === 1) w = 0
      const y = base + h * (u + (fracture - 0.5) * (sharp ? 0.04 : 0.13)) + r * 0.08 * c
      const footing = id === 'earth' ? Math.max(0, 1 - 4 * t) * Math.max(0, 12 + base - 0.34 * h) : 0
      const px = x + w * c + u * lean
      const pz = z + w * s * (type === 'scarp' ? 0.46 : 0.87)
      if (type === 'breccia') {
        const face = y + w * (0.21 * c - 0.13 * s)
        return [px, u < 0 ? Math.min(face, height(px, pz) + h * u) : face, pz]
      }
      // Fit a cone enclosing every vertex of the leaning rock once.
      // Convexity ensures that its triangles also lie inside the cone.
      if (id === 'earth') {
        for (const edge of obstacle.hull)
          edge.limit = Math.max(edge.limit, (px - x) * edge.nx + (pz - z) * edge.nz + 0.36)
        const radius = Math.hypot(px - obstacle.tip, pz - z)
        obstacle.peak = Math.max(obstacle.peak, y - footing + radius * obstacle.slope)
        obstacle.top = Math.max(obstacle.top, y - footing)
        // A supporting plane along the south face keeps the flatter
        // foreshore around the eastern relic outside the envelope.
        obstacle.front = Math.max(obstacle.front, y - footing + 1.3 * pz)
      }
      // Extend only the submerged skirt. Keep the dry collision envelope unchanged.
      const root = id === 'earth' ? Math.max(0, 1 - t * 9) * 32 : 0
      return [px, y - footing - root, pz]
    })
    obstacles.push(obstacle)
  }
  function arch(x, z, r, h, yaw) {
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw)
    const base = height(x, z)
    passage = { x, z, r, cy, sy }
    const thickness = id === 'mars' ? 0.64 : 1
    sweep(70, 22, (t, c, s) => {
      const theta = Math.PI * (t * 1.25 - 0.125)
      const w =
        r *
        thickness *
        (0.21 + 0.14 * Math.abs(2 * t - 1) + 0.056 * Math.sin(22 * t) + 0.126 * noise(t * 21 + c, s * 4))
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
  if (id === 'pluto') floatingBlocks(sweep, height, obstacles)
  if (id === 'venus') {
    // Oblique fault blocks. The skirt is buried and the cap leans with
    // the joint, leaving deep notches between slabs, never floating ledges.
    const blocks = [
      // east, south, half-length, half-width, rise, strike
      [-35, -32, 23, 11, 23, 0.72],
      [-26, -35, 13, 7, 11, 0.49],
      [-51, -61, 25, 14, 32, -0.33],
      [-41, -71, 19, 9, 19, -0.42],
      [-61, -91, 16, 12, 12, -0.1],
      [39, -49, 19, 13, 30, -0.36],
      [41, -36, 20, 7, 16, -0.42],
      [24, -39, 14, 6, 9, -0.2],
      [32, -69, 16, 9, 21, -0.69],
      [23, -85, 13, 8, 13, -0.76],
      [14, -112, 11, 7, 7, -0.43],
    ]
    for (const [x, z, a, b, h, yaw] of blocks) {
      const cy = Math.cos(yaw),
        sy = Math.sin(yaw)
      const hull = Array.from({ length: 12 }, (_, i) => ({
        nx: Math.cos((tau * i) / 12),
        nz: Math.sin((tau * i) / 12),
        limit: 0,
      }))
      const block = { x, z, r: b, h, hull, top: -Infinity, basalt: true }
      const base = height(x, z)
      const tilt = 0.18 + hash(x, z) * 0.32
      const profile = [-0.44, 0.13, 0.39, 0.49, 0.52, 0.77, 0.91, 0.98, 1]
      sweep(profile.length - 1, 18, (t, c, s) => {
        const u = profile[Math.round(t * (profile.length - 1))]
        const corner = 1 + 0.19 * (1 - Math.abs(c * c - s * s))
        const fault = noise(6 * c + x, 4 * s + u)
        const edge = noise(8 * c + x, 7 * s + u * 9)
        const notch = u === 0.49 ? 0.09 : 0
        const w = t === 1 ? 0 : corner * (1.01 - 0.24 * Math.max(u, 0) + 0.21 * fault + 0.12 * edge - notch)
        const along = a * (w * c + tilt * Math.max(0, u))
        const across = b * w * s
        const px = x + cy * along - sy * across
        const pz = z + sy * along + cy * across
        const crown = t === 1 ? 0 : 0.13 * (edge - 0.5) + 0.14 * (fault - 0.5) + 0.16 * c * w
        const y = u < 0 ? Math.min(base + u * h, height(px, pz) - 4) : base + h * (u + crown)
        for (const e of hull)
          e.limit = Math.max(e.limit, (px - x) * e.nx + (pz - z) * e.nz + 0.3)
        block.top = Math.max(block.top, y)
        return [px, y, pz]
      })
      obstacles.push(block)
    }
  }
  if (id === 'titan') arch(26, -47, 13.5, 12, -0.36)
  if (id === 'mars') arch(-5, -57, 18, 28, 0.16)
  if (id === 'europa') arch(-22, -43, 11, 12, 0.29)
  if (id === 'titania') arch(9, -72, 26, 21, -0.62)
  if (id === 'phobos') arch(31, -60, 18, 13, -0.15)
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1
    let x = side * (19 + R + hash(i, 34) * 22),
      z = -36 - hash(i, 15) * 47
    if (id === 'enceladus') {
      // Grow narrow fins on the two banks, away from the survey corridor.
      z = -52 - i * 19 - 12 * hash(i, 135)
      x = 16.5 * Math.cos((z + 238) * 0.0218) + side * (25 + 15 * hash(i, 29))
    }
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

// Sample the inlet spires alongside the regular ground and look-ahead
// heights. Keep a short margin for a skimmer crossing between frames.
export function earthHeadlands(cliffs, x, z, floor) {
  for (const rock of cliffs) {
    if (rock.basalt || rock.floe) {
      // A short ramp around the same footprint used by walking collision.
      let outside = 0
      for (const e of rock.hull)
        outside = Math.max(outside, e.nx * (x - rock.x) + e.nz * (z - rock.z) - e.limit)
      floor = Math.max(floor, rock.top - 4 * outside)
      continue
    }
    const front = rock.front - 1.3 * z
    if (floor >= rock.top || floor >= front) continue
    const dx = x - rock.tip,
      dz = z - rock.z
    const d = Math.sqrt(dx * dx + dz * dz)
    const cone = rock.peak - rock.slope * Math.max(0, d - 1.5)
    floor = Math.max(floor, Math.min(cone, front, rock.top))
  }
  return floor
}

// Guide the unboosted skimmer through a gate when its projected track
// goes between the pillars. Boost keeps the pilot’s selected altitude.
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

// Resolve on the nearest edge, leaving tangential movement free.
export function skirtCliff(player, rock) {
  let distance = Infinity,
    edge
  const x = player.x - rock.x,
    z = player.z - rock.z
  for (const e of rock.hull) {
    const overlap = e.limit - x * e.nx - z * e.nz
    if (overlap <= 0) return
    if (overlap < distance) {
      distance = overlap
      edge = e
    }
  }
  player.x += edge.nx * distance
  player.z += edge.nz * distance
}
