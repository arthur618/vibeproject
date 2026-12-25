import * as T from 'three'

export const regions = [
  { name: 'A 环', note: '外侧主环中的冰粒沿各自的轨道运行。小卫星潘在其中清出了恩克缝。' },
  { name: '卡西尼缝', note: '土卫一的轨道共振塑造了 B 环的外缘。缝隙里仍有薄环和尘埃。' },
  { name: 'B 环', note: '这里聚集了主环中最密集的冰粒。环粒彼此遮挡，透过的阳光明显变少。' },
]
const { smoothstep, damp, clamp, lerp } = T.MathUtils
const inward = new T.Vector3(-0.48, 0, -0.87726849).normalize()
const along = new T.Vector3(-inward.z, 0, inward.x)
const origin = new T.Vector3(0, 30, 0)

// The orbital mesh and the local bands use the same Cassini Division
// edges. Intersect the whole step, including boosted and reverse travel.
export function planeCrossing(from, to, saturn) {
  const normal = new T.Vector3(0, 1, 0).applyQuaternion(saturn.mesh.quaternion)
  const a = from.clone().sub(saturn.pos).dot(normal)
  const b = to.clone().sub(saturn.pos).dot(normal)
  if (a === b || a * b > 0) return null
  const r =
    from
      .clone()
      .lerp(to, a / (a - b))
      .distanceTo(saturn.pos) / saturn.r
  if (r < 1.525 || r > 2.266) return null
  const u =
    r >= 2.013
      ? lerp(280, -150, (r - 2.013) / 0.253)
      : r >= 1.94
        ? lerp(410, 280, (r - 1.94) / 0.073)
        : lerp(1100, 410, (r - 1.525) / 0.415)
  return new T.Vector3(0, a >= 0 ? 12 : -12, u / inward.z)
}
const profile = [
  // distance, height, yaw, pitch, bank
  [0, 30, 0, -0.23, -0.09],
  [155, 2, -0.06, -0.076, 0.045],
  [238, -5, 0.088, 0.019, 0.105],
  [310, -14, 0.11, 0.087, 0.02],
  [405, -4, -0.17, 0.07, -0.12],
  [490, 2, -0.09, 0.048, -0.065],
  [580, 6, 0.06, -0.055, 0.082],
  [635, 0, 0.035, 0.05, 0.051],
  [730, 23, -0.13, 0.055, -0.12],
  [820, 80, -0.33, -0.033, 0],
]
function pose(z) {
  let i = 1
  while (i < profile.length - 1 && z > profile[i][0]) i++
  const a = profile[i - 1],
    b = profile[i],
    t = smoothstep(z, a[0], b[0])
  return a.map((v, k) => lerp(v, b[k], t))
}
function wrap(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

export function ringCourse(entry, found, record, avoid) {
  const p = entry?.clone() ?? origin.clone(),
    before = p.clone(),
    velocity = new T.Vector3(),
    delta = new T.Vector3()
  let yaw = 0,
    pitch = entry ? -0.08 * Math.sign(p.y) : -0.23,
    roll = 0
  let guided = !entry,
    joining = false,
    height = null,
    boost = 0,
    progress = 0,
    exposure = 0,
    lastZone = -1
  let targetSun = null,
    eclipse = 0,
    detector = false,
    side = 1,
    blocked = 0
  const t = {
    position: p,
    cancel,
    toggle,
    update,
    light() {
      targetSun = targetSun === null ? Number(eclipse < 0.5) : 1 - targetSun
    },
    level() {
      cancel()
      height = Math.abs(p.y) > 20 ? 0 : 95
    },
    scan() {
      detector = !detector
      exposure = 0
      return detector
    },
  }
  function cancel() {
    if (guided && targetSun === null) targetSun = Number(eclipse > 0.5)
    guided = joining = false
    height = null
  }
  function toggle() {
    if (guided) {
      cancel()
      return
    }
    guided = true
    // Resume close to the route. From distant free flight or after the
    // final panorama, fly back to the start along a higher approach.
    const z = -p.z
    progress = z >= 0 && z < 808 && Math.abs(p.x) < 90 ? z : 0
    joining = true
    side = p.y < 0 ? -1 : 1
    blocked = 0
    height = null
    targetSun = null
  }
  function update(dt, input) {
    dt = clamp(dt, 0, 0.08)
    const { forward = 0, vertical = 0, right = 0, turning = false, brake = false } = input
    if (forward || vertical || right || turning || brake || input.boost) cancel()
    before.copy(p)
    let end = false,
      edge = false,
      hit = false
    if (guided && !joining) {
      // Linger over the division to show the receding walls of ice.
      const slow = smoothstep(progress, 300, 345) * (1 - smoothstep(progress, 440, 480))
      const speed = (38 - slow * 17) * (1 - 0.6 * smoothstep(progress, 735, 820))
      progress = Math.min(820, progress + speed * dt)
      const [, h, a, b, r] = pose(progress)
      p.set(0, h, -progress)
      yaw = a
      pitch = b
      roll = r
      if (progress >= 820) {
        end = true
        guided = false
        velocity.setScalar(0)
      }
    } else {
      if (joining) {
        const [, h, a, b] = pose(progress)
        const far = Math.hypot(p.x, p.z + progress) > 3
        const travelY = side * 51
        const cross = far && side * p.y < 50
        delta.set(cross ? p.x : 0, far ? travelY : h, cross ? p.z : -progress).sub(p)
        // If a slab lies exactly overhead, nudge tangentially until
        // sphere separation can carry us around its edge.
        if (cross && blocked > 0.24) delta.x += Math.sign(-p.x) * Math.abs(delta.y)
        yaw += wrap(a - yaw) * (1 - Math.exp(-dt * 3))
        pitch = damp(pitch, b, 3, dt)
        delta.clampLength(0, dt * 72)
        if (!far && Math.abs(p.y - h) < 0.2 && Math.abs(wrap(a - yaw)) < 0.03 && Math.abs(pitch - b) < 0.03)
          joining = false
        velocity.setScalar(0)
      } else {
        yaw = (input.yaw ?? yaw) + right * dt * 1.31
        pitch = input.pitch ?? pitch
        boost = damp(boost, input.boost ? 1 : 0, 6, dt)
        const speed = forward * (38 + 52 * boost)
        const rise = height === null ? vertical * (24 + 26 * boost) : clamp((height - p.y) * 4, -48, 48)
        const grip = 1 - Math.exp(-dt * (brake ? 15 : 6))
        velocity.x = lerp(velocity.x, brake ? 0 : speed * Math.sin(yaw), grip)
        velocity.z = lerp(velocity.z, brake ? 0 : -speed * Math.cos(yaw), grip)
        velocity.y = lerp(velocity.y, brake ? 0 : rise, grip)
        delta.copy(velocity).multiplyScalar(dt)
      }
      roll = damp(roll, right * 0.25, 4, dt)
      const n = Math.max(1, Math.ceil(delta.length() / 0.72))
      for (let i = 0; i < n; i++) {
        p.addScaledVector(delta, 1 / n)
        if (avoid(p)) hit = true
      }
      if (joining) blocked = hit ? blocked + dt : 0
      const u = p.dot(inward),
        v = p.dot(along)
      const du = clamp(u, -215, 1200) - u,
        dv = clamp(v, -850, 850) - v
      edge = !!(du || dv || Math.abs(p.y) > 230)
      p.addScaledVector(inward, du).addScaledVector(along, dv)
      p.y = clamp(p.y, -230, 230)
    }
    const u = p.dot(inward)
    const zone = u < 280 ? 0 : u < 410 ? 1 : 2
    if (zone !== lastZone || Math.abs(p.y) > 18) exposure = 0
    lastZone = zone
    if (detector && !found.has(zone) && Math.abs(p.y) <= 18) {
      exposure += dt
      if (exposure >= 0.48) {
        found.add(zone)
        record(zone)
        if (found.size === regions.length) detector = false
      }
    }
    const dusk = targetSun ?? smoothstep(progress, 428, 751)
    eclipse = clamp(eclipse + clamp(dusk - eclipse, -dt * 0.45, dt * 0.45), 0, 1)
    return {
      yaw,
      pitch,
      roll,
      zone,
      u,
      eclipse,
      detector,
      guided,
      joining,
      progress,
      hit,
      edge,
      end,
      speed: dt ? p.distanceTo(before) / dt : 0,
      altitude: p.y,
      focus: height,
    }
  }
  return t
}
