import { MathUtils } from 'three'

const { clamp, damp, smoothstep } = MathUtils
// Artwork, autopilot and manual observations use the same local flight map.
export const solarGates = [
  { name: '焰桥', x: 0, z: -170, alt: 60 },
  { name: '双弧', x: -82, z: -465, alt: 64 },
]
export const solarDepthSpan = 334
const entryAltitude = 105
export const solarAltitude = (depth) => entryAltitude - solarDepthSpan * depth

// Intersect the segment, so a long frame or a fast reverse pass still counts.
export function crossing(gate, x, z, depth, nextX, nextZ, nextDepth) {
  if (z === nextZ) return false
  const t = (gate.z - z) / (nextZ - z)
  if (t <= 0 || t > 1) return false
  const side = (MathUtils.lerp(x, nextX, t) - gate.x) / 52
  const height = (solarAltitude(MathUtils.lerp(depth, nextDepth, t)) - gate.alt) / 39
  return side * side + height * height < 1
}

export function solarCourse(x, z, depth) {
  const [first, last] = solarGates
  let returning = Math.hypot(x, z) > 48 || depth > 0.16
  return (dt, x, z, depth, yaw, pitch) => {
    const distance = Math.hypot(x, z)
    if (returning && distance < 4 && depth < 0.025) returning = false
    const near = z > first.z
    const lookBack = z <= last.z
    const gate = near ? first : last
    const dx = gate.x - x,
      dz = gate.z - z
    const range = Math.hypot(dx, dz)
    // Fly through the centre of each arch without braking underneath it.
    // On exit keep the original velocity while turning back toward the Sun.
    const tx = returning ? -x : lookBack ? last.x - 52 - x : dx
    const tz = returning ? -z : lookBack ? last.z - 196 - z : dz
    const leg = Math.hypot(tx, tz)
    const speed = returning ? Math.min(leg * 2, 62 + leg * 0.075) : lookBack ? Math.min(leg * 1.8, 46) : 46
    const course = returning
      ? distance < 24
        ? 0
        : Math.atan2(-x, z)
      : lookBack
        ? Math.atan2(last.x - x, z - last.z)
        : Math.atan2(dx, -dz)
    const turn = Math.atan2(Math.sin(course - yaw), Math.cos(course - yaw))
    const angle = clamp(turn * 3.4, -1.32, 1.32)
    const aim = returning
      ? 0
      : lookBack
        ? 0.115 + 0.2 * (1 - smoothstep(range, 15, 138))
        : MathUtils.lerp(0.38, near ? 0.065 : 0.165, smoothstep(range, 14, 130))
    const target = returning
      ? 0
      : lookBack
        ? 0.121 - 0.11 * smoothstep(range, 5, 155)
        : ((entryAltitude - gate.alt) / solarDepthSpan) * (near ? 1 - smoothstep(range, 30, 195) : 1)
    const arrived =
      !returning && lookBack && leg < 1 && Math.abs(turn) < 0.025 && Math.abs(depth - target) < 0.003
    return {
      yaw: yaw + angle * dt,
      pitch: damp(pitch, aim, 4, dt),
      vx: (tx * speed) / Math.max(0.1, leg),
      vz: (tz * speed) / Math.max(0.1, leg),
      sink: clamp((target - depth) * 2.8, -0.125, 0.065),
      bank: -angle * 0.21,
      arrived,
      returning,
      lookBack: !returning && lookBack,
    }
  }
}
