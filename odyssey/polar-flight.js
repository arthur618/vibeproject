import { MathUtils } from 'three'
const { lerp, smoothstep, clamp } = MathUtils

export const zones = [
  {
    name: '六边急流',
    color: '#ffc158',
    note: '土星北极的高速气流形成近六边形的波动图案，气体沿着波形运动。',
  },
  {
    name: '内侧涡带',
    color: '#71ffea',
    note: '急流内侧散布着大小不同的涡旋。相邻气流速度不同，示踪轨迹逐渐分开。',
  },
  { name: '极地风眼', color: '#e0adff', note: '六边形中心还有独立的北极气旋。中心附近的云量比眼壁稀少。' },
]

// Coordinates in the frame of the polar cyclone. The hexagon has a
// horizontal pair of sides, with vertices 127 simulation metres apart.
export function polarZone(x, y, z) {
  const edge = Math.max(Math.abs(z), 0.8660254 * Math.abs(x) + 0.5 * Math.abs(z))
  if (Math.abs(y) > 62 || edge > 139) return -1
  if (edge >= 94) return 0
  return Math.hypot(x, z) > 40 ? 1 : 2
}

// The tracers sample this idealised field, not a measured weather product.
// Blend the tangent of the six-sided jet with a smooth cyclonic inner flow.
export function windAt(x, y, z, time, out) {
  const r = Math.hypot(x, z)
  const corner = Math.atan2(x, z)
  const side = (Math.round((corner * 3) / Math.PI) * Math.PI) / 3
  const edge = Math.max(Math.abs(z), 0.8660254 * Math.abs(x) + 0.5 * Math.abs(z))
  const jet = Math.exp(-(((edge - 110) / 18) ** 2))
  const eye = Math.exp(-(((r - 31) / 18) ** 2))
  const speed = (10 + 31 * jet + 27 * eye) * smoothstep(r, 0, 15)
  const direction = corner + jet * 0.86 * (side - corner)
  const eddy = (1 - jet) * Math.sin(0.094 * x + 0.07 * z - time * 1.3)
  return out.set(
    speed * Math.cos(direction) + eddy * 5,
    3.5 * Math.sin(0.14 * x - 0.16 * z - time + y * 0.06) + eye * 4,
    -speed * Math.sin(direction) - eddy * 7,
  )
}

export function polarCourse(site, x, z, depth, rise = 0) {
  const top = site.depth * 1250
  // Time, east, up, south, unwrapped heading, pitch and roll. Join from
  // the current flight, including a long climb when starting at the core.
  const extra = Math.min(15, Math.hypot(x - site.x, depth * 1250, z - site.z - 205) / 73)
  const path = [
    [0, x - site.x, top - 1250 * depth + rise, z - site.z, 0, 0, 0],
    [2.6, -17, 181, 173, 0.09, -0.77, -0.09],
    [5.4, -57, 58, 116, 1.05, -0.24, 0.24],
    [7.6, 5, 46, 109, 1.25, -0.17, 0.12],
    [9.5, 59, 44, 107, 0.78, -0.19, -0.31],
    [12, 100, 45, 43, 0.02, -0.23, -0.19],
    [14, 113, 47, -15, -0.74, -0.19, -0.34],
    [16.4, 70, 24, -49, -1.57, -0.08, -0.25],
    [18.6, 25, 19, -71, -2.12, 0.09, -0.17],
    [20.8, -14, 44, -57, -3.15, -0.42, -0.24],
    [23, -14, 36, -22, -3.64, -0.91, -0.16],
    [25, 2, 4, -9, -4.26, -1.02, -0.12],
    [27.4, 17, -22, 3, -5.95, -0.21, -0.3],
    [30, 3, -15, 16, -7.04, 0.69, -0.21],
    [33, -9, 4, 10, -6.68, 1.02, 0.14],
    [36, 0, 0, 0, -6.28, 0.56, 0],
  ]
  return flyPath(site, path, extra, (t) =>
    t < 0
      ? '升至北极'
      : t < 5
        ? '俯瞰六边形'
        : t < 9
          ? '贴棱疾飞'
          : t < 15
            ? '急流转弯'
            : t < 20
              ? '切入涡带'
              : t < 24
                ? '俯冲风眼'
                : t < 29
                  ? '盘旋眼底'
                  : '仰望极光',
  )
}

// Cubic interpolation in the local frame of a storm, with continuous
// velocities at waypoints and a smooth hand-off to manual flight.
export function flyPath(site, path, extra, phaseAt) {
  const top = site.depth * 1250
  for (const k of path.slice(1)) k[0] += extra
  let time = 0,
    index = 0
  const duration = path.at(-1)[0]
  function follow(dt, yaw, pitch) {
    if (time === 0) {
      path[0][4] = path[1][4] + Math.atan2(Math.sin(yaw - path[1][4]), Math.cos(yaw - path[1][4]))
      path[0][5] = pitch
    }
    time = Math.min(duration, time + dt)
    while (index < path.length - 2 && path[index + 1][0] < time) index++
    const a = path[index],
      b = path[index + 1],
      span = b[0] - a[0],
      u = (time - a[0]) / span
    function tangent(i, k) {
      if (i === 0 || i === path.length - 1) return 0
      const prev = path[i - 1],
        next = path[i + 1]
      return (next[k] - prev[k]) / (next[0] - prev[0])
    }
    const value = (k) =>
      lerp(a[k], b[k], smoothstep(u, 0, 1)) +
      span * u * (1 - u) * ((1 - u) * tangent(index, k) - u * tangent(index + 1, k))
    const t = time - extra
    return {
      time,
      polarRise: Math.max(0, value(2) - top),
      x: site.x + value(1),
      z: site.z + value(3),
      depth: clamp((top - value(2)) / 1250, 0, 1),
      yaw: value(4),
      pitch: value(5),
      bank: value(6),
      arrived: time >= duration,
      phase: phaseAt(t),
    }
  }
  follow.duration = duration
  return follow
}
