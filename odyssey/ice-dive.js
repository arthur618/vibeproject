import * as T from 'three'

// Local metres below the surface. The entrance leads from camp into the
// glacial trough, then follows its bend instead of cutting across the cape.
export const caches = [
  { name: '潮汐罗盘', x: 0, z: -61, depth: 9, color: 0xffb651 },
  { name: '极夜星盘', x: -9, z: -89, depth: 12, color: 0x90fff5 },
  { name: '冰川之心', x: -33, z: -127, depth: 12, color: 0xff8cdb },
]

// Track the eye separately from the walking collision plane. Use the
// same triangle split as the metre-grid mesh, so the floor is continuous.
export function diveControl(sea, sample) {
  let offset = 0,
    rising = false
  function bottom(x, z) {
    const i = Math.floor(x),
      j = Math.floor(z)
    const u = x - i,
      v = z - j,
      a = sample(i + 1, j),
      b = sample(i, j + 1)
    return (
      sea -
      (u + v <= 1
        ? (1 - u - v) * sample(i, j) + u * a + v * b
        : (u + v - 1) * sample(i + 1, j + 1) + (1 - v) * a + (1 - u) * b)
    )
  }
  // On a steep bank, spend part of each stroke climbing instead of
  // snapping straight up by several metres in a single simulation step.
  function followSlope(dt, player, x, z, current) {
    const limit = current + 1.12 - 8 * dt
    if (limit <= 0 || bottom(player.x, player.z) >= limit) return
    const dx = player.x - x,
      dz = player.z - z
    let low = 0,
      high = 1
    for (let i = 0; i < 8; i++) {
      const mid = (low + high) * 0.5
      if (bottom(x + dx * mid, z + dz * mid) >= limit) low = mid
      else high = mid
    }
    player.x = x + dx * low
    player.z = z + dz * low
  }
  function update(dt, eye, floating, vertical, boost, goal) {
    const depth = bottom(eye.x, eye.z)
    const maxDepth = Math.max(0, depth - 1.12)
    const available = floating && maxDepth > 1.1
    const rate = dt * (boost ? 7.6 : 4.3)
    if (!floating) offset = 0
    else if (!available) offset = Math.max(0, Math.min(offset - rate, maxDepth + 1.18))
    else if (vertical) {
      rising = vertical > 0
      offset -= vertical * rate
    } else if (Number.isFinite(goal)) {
      const target = goal > 0 ? goal + 1.18 : 0
      offset += T.MathUtils.clamp(target - offset, -rate, rate)
    } else if (offset > 0 && offset < 2.28) {
      offset += rising ? -rate : Math.min(rate, 2.28 - offset)
    }
    offset = T.MathUtils.clamp(offset, 0, Math.max(0, maxDepth + 1.18))
    if (offset > 0) eye.y = T.MathUtils.lerp(eye.y, sea + 1.18, Math.min(1, offset / 1.18)) - offset
    return { canDive: available, diveDepth: Math.max(0, sea - eye.y), bottomDepth: Math.max(0, depth) }
  }
  return { followSlope, update }
}

// Steer using the same controls as a swimmer. Stop within reach of a
// find and leave the actual recovery to the player.
export function startSalvage(found, state) {
  const index = caches.findIndex((_, i) => !found.has(i))
  const target = caches[index < 0 ? 0 : index]
  const path = [{ x: 0, z: -36, depth: 3 }, ...caches.slice(0, Math.max(0, index)), target]
  const from = path.findIndex((p) => p.z < state.z - 5)
  let leg = from === -1 ? path.length - 1 : from
  let stalled = 0,
    elapsed = 0
  return (dt, s, yaw, pitch) => {
    elapsed += dt
    const range = (p) => Math.hypot(p.x - s.x, p.z - s.z)
    if (leg < path.length - 1 && range(path[leg]) < 4.5) leg++
    const p = path[leg],
      d = range(p)
    const final = leg === path.length - 1
    const error = Math.atan2(p.x - s.x, s.z - p.z) - s.heading
    const turn = Math.atan2(Math.sin(error), Math.cos(error))
    const forward = T.MathUtils.clamp((d - (final ? 3.2 : 0)) * 0.38, 0, 1) * Math.max(0, Math.cos(turn)) ** 4
    const angle = s.underwater ? Math.atan2(s.diveDepth - p.depth, Math.max(4, d)) : -0.07
    const arrived = final && d < 3.75 && Math.abs(s.diveDepth - target.depth) < 0.38 && Math.abs(turn) < 0.08
    stalled = (forward > 0.6 && s.speed < 0.3) || (d < 3.75 && !s.canDive) ? stalled + dt : 0
    return {
      yaw: yaw + T.MathUtils.clamp(turn * 3, -1.6, 1.6) * dt,
      pitch: T.MathUtils.damp(pitch, angle, 3, dt),
      diveTarget: p.depth,
      forward,
      arrived,
      blocked: stalled > 2 || elapsed > 55,
    }
  }
}

export function salvageSites(scene, shared, relief, map, found) {
  const sea = shared.seaLevel.value
  const ring = new T.TorusGeometry(1, 0.033, 7, 56)
  const bar = new T.BoxGeometry(1, 1, 1)
  const gem = new T.OctahedronGeometry(0.54)
  const base = new T.CylinderGeometry(0.56, 0.84, 0.55, 8)
  const stations = caches.map(({ x, z, depth, color }, index) => {
    const group = new T.Group(),
      jewel = new T.Group()
    group.position.set(x, sea - depth, z)
    scene.add(group)
    group.add(jewel)
    const paint = new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(color) }, time: shared.time },
      vertexShader: `
        varying vec3 n,p;
        void main(){
          vec4 pos=modelViewMatrix*vec4(position,1.);
          p=pos.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*pos;
        }`,
      fragmentShader: `
        varying vec3 n,p;
        uniform vec3 tint;
        uniform float time;
        void main(){
          vec3 N=normalize(n), V=normalize(-p);
          float edge=pow(1.-abs(dot(N,V)),3.);
          float face=.54+.46*dot(N,vec3(.36,.8,.48));
          vec3 c=tint*(.36+face*face*1.8+edge*.75)+.3*edge;
          c+=vec3(1.,.89,.65)*pow(max(0.,dot(reflect(-V,N),vec3(.0,.8,.6))),14.)*2.;
          c*=1.+.16*sin(time*2.4);
          gl_FragColor=vec4(mix(c,vec3(.004,.096,.14),smoothstep(8.,46.,length(p))),1.);
          #include <colorspace_fragment>
        }`,
    })
    function part(geometry, sx, sy = sx, sz = sx, root = jewel) {
      const mesh = new T.Mesh(geometry, paint)
      mesh.scale.set(sx, sy, sz)
      root.add(mesh)
      return mesh
    }
    const drop = sea - depth - relief(x, z)
    const stone = part(base, 1, 1, 1, group)
    stone.position.y = -drop + 0.24
    stone.material = new T.MeshBasicMaterial({ color: 0x183840 })
    const deck = part(ring, 0.51, 0.51, 0.7, group)
    deck.position.y = -drop + 0.55
    deck.rotation.x = Math.PI / 2
    const orbit = part(ring, 1)
    if (index === 0) {
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        const tick = part(bar, 0.035, i % 4 === 0 ? 0.24 : 0.1, 0.055)
        tick.position.set(0.84 * Math.sin(a), 0.84 * Math.cos(a), 0)
        tick.rotation.z = -a
      }
      part(gem, 0.34, 1.39, 0.6).rotation.z = -0.44
    } else if (index === 1) {
      part(ring, 0.85).rotation.y = 1.27
      part(ring, 0.72).rotation.x = 1.34
      part(gem, 0.63)
    } else {
      orbit.rotation.x = 1.08
      for (const k of [-1, 0, 1]) {
        const shard = part(gem, 0.55, k === 0 ? 1.9 : 1.1, 0.5)
        shard.position.x = k * 0.43
        shard.rotation.z = -k * 0.4
      }
    }
    const aura = new T.Sprite(
      new T.SpriteMaterial({ map, color, blending: T.AdditiveBlending, depthWrite: false }),
    )
    group.add(aura)
    return (time, eye, scan) => {
      const d = group.position.distanceTo(eye)
      group.visible = shared.submerged.value > 0.35 && !found.has(index) && d < 44
      if (!group.visible) return
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4)
      aura.scale.setScalar((scan ? 10 : 5) + pulse * 1.8)
      aura.material.opacity = (1 - T.MathUtils.smoothstep(d, 20, 44)) * (0.44 + 0.19 * pulse)
      jewel.position.y = 0.13 * Math.sin(time * 1.6)
      jewel.rotation.set(
        0.22 * Math.sin(time),
        index === 1 ? time * 0.7 : 0.53 * Math.cos(time * 0.79),
        0.2 * Math.sin(time * 0.57),
      )
    }
  })
  return (t, eye, scan) => stations.forEach((update) => update(t, eye, scan))
}
