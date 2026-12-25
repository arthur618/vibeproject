// Local flight coordinates are in scene metres. Layer depths in the
// instrument panel are separately converted to the planetary model.
export const stormNotes = {
  jupiter: ['大红斑', '木星大红斑是一场长寿的反气旋。浅色云带与红褐色涡旋以不同速度运动。'],
  saturn: ['六边形急流', '土星北极的高速气流呈六边形，内部还存在独立的极地气旋。'],
  uranus: ['极地云带', '天王星的季节变化十分缓慢。极区亮度和云层会随季节改变。'],
  neptune: ['暗斑风暴', '海王星的暗涡可以形成和消散，附近常可见明亮的伴生云。'],
}
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const angle = (d) => Math.atan2(Math.sin(d), Math.cos(d))

// The same fixed ellipse drives the rendered vortex, the wind field,
// observation volume and guidance. A passing pilot can also log it by hand.
export function stormPosition(site, x, z, depth, yaw) {
  const dx = site.x - x,
    dz = site.z - z
  const radius = Math.hypot(dx / site.rx, dz / site.rz)
  const vertical = (site.depth - depth) * 1250
  const range = Math.hypot(dx, dz, vertical)
  const bearing = angle(Math.atan2(dx, -dz) - yaw)
  const inside = radius < 0.3 && Math.abs(vertical) < 23
  const wall =
    smooth(0.24, 0.6, radius) * (1 - smooth(0.84, 1.36, radius)) * (1 - smooth(22, 120, Math.abs(vertical)))
  return { dx, dz, radius, vertical, range, bearing, inside, wall }
}

// Approach above the bands before descending through the eyewall. Guide
// velocity in the horizontal plane independently of the look direction,
// so the pilot can look back while climbing away from the vortex.
export function stormCourse(site, pose, yaw, pitch, depth, returning, dt) {
  const dx = pose.dx - (returning ? site.x : 0),
    dz = pose.dz - (returning ? site.z : 0)
  const d = Math.hypot(dx, dz)
  const course = returning ? angle(-yaw) : pose.bearing
  const turn = clamp(course * 2.1, -1.14, 1.14)
  const dest = returning ? 0 : site.depth * (1 - smooth(0.42, 2.45, pose.radius))
  const speed = Math.min(33 + d * 0.018, d * 1.15) * (returning ? 1 : smooth(-0.5, 0.9, Math.cos(course)))
  const steep = depth > 0.18
  const aim = returning ? -0.36 : steep ? 0.22 : -0.06 - 0.35 * smooth(0.28, 1.82, pose.radius)
  return {
    yaw: yaw + turn * dt,
    pitch: pitch + (aim - pitch) * (1 - Math.exp(-2.8 * dt)),
    vx: (dx * speed) / Math.max(1, d),
    vz: (dz * speed) / Math.max(1, d),
    sink: clamp((dest - depth) * 2.4, steep ? -0.124 : -0.039, 0.03),
    bank: turn * 0.22,
    arrived: d < 6 && Math.abs(depth - dest) < 0.0025,
  }
}
