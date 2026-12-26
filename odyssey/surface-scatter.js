import * as THREE from 'three'
import { deposits } from './mercury-ice.js'
import { ventDistanceSq } from './triton-geology.js'
import { regolith } from './lunar-geology.js'
import { inscribeIce } from './europa-geology.js'
import { floes } from './earth-floes.js'
import { hash, noise } from './surface-terrain.js'
const smooth = THREE.MathUtils.smoothstep
// Static shadows share one map. Project each rock opposite the sun and add
// a compact contact shadow at the base. No per-frame shadow pass is needed.
export function scatter(scene, mat, height, shared, sites, ice, earth, texture) {
  if (height.europa) inscribeIce(shared.grit.value)
  if (earth) floes(scene, height, shared)
  const basalt = height.venus,
    floe = height.pluto,
    slab = basalt || floe || height.europa || height.triton || height.titania
  const size = height.mare ? 1536 : 768,
    density = size / 264,
    shade = new Uint8Array(size * size).fill(255)
  const sun = shared.sun.value
  let lastSunX = sun.x,
    length = Math.hypot(sun.x, sun.z),
    dx = -sun.x / length,
    dz = -sun.z / length

  function mark(x, z, w, h) {
    const reach = ((h * length) / Math.max(height.mercury ? 0.085 : 0, sun.y)) * 0.78
    const extent = Math.ceil((w + reach) * density + 1)
    const a = (x - center.x + 132) * density,
      b = (z - center.y + 132) * density
    const left = Math.max(0, Math.floor(a + (Math.min(0, dx * reach) - w) * density) - 1)
    for (let j = Math.max(0, Math.floor(b - w * density) - 1); j <= Math.min(size - 1, b + extent); j++) {
      for (let i = left; i <= Math.min(size - 1, a + extent); i++) {
        const u = (i + 0.5 - a) / density,
          v = (j + 0.5 - b) / density
        const axial = (u * dx + v * dz - reach * 0.5) / (w + reach * 0.5)
        const radial = (v * dx - u * dz) / w
        const f = axial ** 2 + radial ** 2
        if (f < 1.4) shade[i + j * size] = Math.min(shade[i + j * size], 27 + 228 * smooth(f, 0.62, 1.4))
      }
    }
  }
  const obj = new THREE.Object3D(),
    tint = new THREE.Color()
  const families = []
  const tiles = new Map()
  const center = new THREE.Vector2()
  shared.shadowCenter = { value: center }
  shared.shadows.value = texture(shade, size, THREE.RedFormat)
  if (height.mare || height.mercury) {
    shared.lunarDust = { value: regolith(texture, sun) }
  }
  for (let family = 0; family < (earth ? 5 : 4); family++) {
    const shards = ice && family < 2,
      grass = family === 4
    const geometry = slab
      ? new THREE.CylinderGeometry(0.84, 1, 2, 7 - family, 1).toNonIndexed()
      : grass
        ? blades()
        : shards
          ? new THREE.CylinderGeometry(0.4, 1, 2, 5, 1).toNonIndexed()
          : new THREE.IcosahedronGeometry(1, family === 0 ? 1 : 0)
    const p = geometry.attributes.position
    if (!grass)
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i)
        const scale = 0.69 + 0.53 * noise(8 * x + 3 * y, 6 * z + family)
        if (slab) p.setXYZ(i, x * scale + y * 0.11, y + 0.23 * x, z * scale)
        else p.setXYZ(i, x * scale, (y + 0.09 * x) * scale, z * scale)
      }
    if (!grass) geometry.computeVertexNormals()
    families.push({
      family,
      shards,
      grass,
      geometry,
      material: grass ? meadow(shared) : mat,
      radius: [3, 2, 1, 1, 1][family],
      count: height.mare ? [4, 35, 174, 558][family] : [5, 36, 145, 258, 660][family],
    })
  }
  // World-seeded chunks only allocate on entry. Each family has its own
  // streaming radius so pebbles don't cost draw calls on distant ridges.
  function build(i, j, type) {
    const { family, geometry, material, count, grass, shards } = type
    let seed = Math.floor(hash(i + family * 114, j - 437 + shared.low.value.getHex()) * 4294967296)
    const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    const rocks = []
    let used = 0
    for (let k = 0; k < count; k++) {
      const x = (i + rng() - 0.5) * 32,
        z = (j + rng() - 0.5) * 32
      if (basalt && noise(x / 7, z / 7) < 0.35 + family * 0.086) continue
      if (height.triton) {
        // The wind has stripped loose fragments from the active vents,
        // leaving low, aligned flakes in small drifts between them.
        if (ventDistanceSq(x, z) < 18 ** 2 || noise(x / 13, (z + 0.27 * x) / 4) < 0.56 + family * 0.03)
          continue
      }
      if (height.europa && noise(x / 6, z / 8) < 0.28 + family * 0.05) continue
      if (height.mercury) {
        if (noise(x / 7, z / 9) < 0.33 + family * 0.045) continue
        // Leave the exposed deposits and the corer clear of large boulders.
        if (family < 2 && deposits.some((d) => (x - d.x) ** 2 + (z - d.z) ** 2 < 100)) continue
      }
      let y =
        height.mare || height.europa || height.mercury || height.triton || height.titania ? 0 : height(x, z)
      if (floe && (y > 4 || noise(x / 6, z / 6) < 0.52 + family * 0.036 + y * 0.09)) continue
      if (slab || height.mare || height.mercury) {
        // Seat low fragments on the actual near-grid triangles. Avoid
        // perching them along the steep edges of lava domes or ice blocks.
        if (slab && y > 15) continue
        const u = Math.floor(x),
          v = Math.floor(z)
        const upper = x - u + z - v > 1
        const base = upper ? height(u + 1, v + 1) : height(u, v)
        const a = height(u + 1, v) - base,
          b = height(u, v + 1) - base
        if (Math.abs(a) + Math.abs(b) > (height.mare ? 0.86 : 0.53)) continue
        y = base + (upper ? a * (1 - z + v) + b * (1 - x + u) : a * (x - u) + b * (z - v))
      }
      if (y < shared.seaLevel.value - 0.32) continue
      if (grass && (y < -0.75 || y > 8 || noise(x * 0.29, z * 0.29) < 0.37)) continue
      // Keep the steep rock faces clear of loose pebbles.
      if (
        height.canyon &&
        (y > 11 || Math.abs(height(x + 1, z) - y) > 0.55 || Math.abs(height(x, z + 1) - y) > 0.55)
      )
        continue
      if (
        earth &&
        y > 2 &&
        (y > 16 || Math.abs(height(x + 1, z) - y) > 0.8 || Math.abs(height(x, z + 1) - y) > 0.8)
      )
        continue
      const w =
        family === 0
          ? 0.54 + rng() ** 3 * 2.68
          : family === 1
            ? 0.17 + rng() * 0.48
            : family === 2
              ? 0.06 + rng() * 0.185
              : grass
                ? 0.4 + rng() * 0.69
                : 0.024 + rng() * 0.096
      if (
        !grass &&
        w > 0.21 &&
        ((Math.abs(x) < w + 2.8 && z < 3 && z > -27) ||
          sites.some((s) => (x - s.x) ** 2 + (z - s.z) ** 2 < (w + 3.4) ** 2))
      )
        continue
      const h = slab
        ? w * (0.18 + rng() * 0.19)
        : w * (0.41 + rng() * 0.74) * (shards ? 2.1 : height.mare ? 0.81 : 1)
      obj.position.set(x, y - w * (grass ? 0.03 : 0.11), z)
      obj.scale.set(w, h, w * (height.triton ? 0.27 + rng() * 0.38 : 0.58 + rng() * 0.74))
      if (height.triton)
        obj.rotation.set((rng() - 0.5) * 0.38, 0.27 + (rng() - 0.5) * 0.38, (rng() - 0.5) * 0.16)
      else if (basalt) obj.rotation.set((rng() - 0.5) * 0.19, 0.45 + rng() * 0.9, (rng() - 0.5) * 0.27)
      else obj.rotation.set((rng() - 0.5) * 0.62, rng() * Math.PI * 2, (rng() - 0.5) * 0.56)
      obj.updateMatrix()
      mesh.setMatrixAt(used, obj.matrix)
      mesh.setColorAt(used, tint.setScalar(0.49 + rng() * 0.74))
      used++
      if (!grass && w > (height.mare ? 0.056 : 0.118)) {
        const r = height.mare ? Math.max(0.108, w * 0.97) : w * 0.93
        rocks.push({ x, z, r, h })
      }
    }
    mesh.count = used
    mesh.visible = used > 0
    scene.add(mesh)
    return { mesh, rocks }
  }
  let prevX, prevZ
  return (x, z, obstacles, cliffs) => {
    const cx = Math.round(x / 32),
      cz = Math.round(z / 32)
    // On Pluto and Mercury the solar azimuth changes during flight.
    // Reuse the same meshes and mask, refreshing roughly once per degree.
    const moved = (floe || height.mercury) && Math.abs(lastSunX - sun.x) > 0.016
    if (cx === prevX && cz === prevZ && !moved) return
    if (floe || height.mercury) {
      lastSunX = sun.x
      length = Math.hypot(sun.x, sun.z)
      dx = -sun.x / length
      dz = -sun.z / length
    }
    prevX = cx
    prevZ = cz
    const active = new Set()
    center.set(cx * 32, cz * 32)
    shade.fill(255)
    obstacles.length = 0
    for (const o of cliffs) {
      obstacles.push(o)
      mark(o.x, o.z, o.r, Math.min(o.h, 12))
    }
    for (const type of families) {
      const r = type.radius
      for (let i = cx - r; i <= cx + r; i++)
        for (let j = cz - r; j <= cz + r; j++) {
          const key = [type.family, i, j].join(':')
          active.add(key)
          if (!tiles.has(key)) tiles.set(key, build(i, j, type))
          const { rocks } = tiles.get(key)
          for (const o of rocks) {
            mark(o.x, o.z, o.r, o.h)
            if (o.h > 0.93) obstacles.push(o)
          }
        }
    }
    for (const [key, { mesh }] of tiles) {
      if (active.has(key)) continue
      scene.remove(mesh)
      mesh.dispose()
      tiles.delete(key)
    }
    shared.shadows.value.needsUpdate = true
  }
}

function blades() {
  const geo = new THREE.BufferGeometry(),
    pos = []
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    const c = Math.cos(a),
      s = Math.sin(a)
    const u = c * i * 0.018,
      v = s * i * 0.018
    pos.push(
      u - s * 0.021,
      -0.08,
      v + c * 0.021,
      u + s * 0.021,
      -0.08,
      v - c * 0.021,
      u + c * 0.14,
      0.29 + hash(i, 3) * 0.26,
      v + s * 0.14,
    )
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  return geo
}
function meadow(shared) {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    side: THREE.DoubleSide,
    vertexShader: `
    uniform float time;
    uniform vec3 weather,haze;
    uniform float climb;
    varying vec3 color;
    void main(){
      vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
      float wind=sin(1.8*time+wp.x*.9+wp.z*.42);
      wp.x+=max(0.,position.y)*(.34+weather.x*.27)*wind;
      color=mix(vec3(.008,.022,.014),vec3(.21,.255,.065),position.y*1.92+.17)*instanceColor*(1.-.6*weather.x);
      float d=length(cameraPosition-wp);
      float fog=1.-exp(-d*(.004*(1.-.76*climb)+.032*weather.x*weather.x));
      color*=mix(vec3(.24,.38,.73),vec3(1.),weather.y);
      color=mix(color,haze,fog*smoothstep(0.,mix(42.,11.,weather.x),d));
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
    fragmentShader: `
    varying vec3 color;
    void main(){
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
  })
}
