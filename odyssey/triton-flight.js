import { nitrogenVents } from './triton-geology.js'
import { MathUtils } from 'three'

const { clamp, smoothstep } = MathUtils
export const geysers = [
  { name: '晨光泉', height: 58, bend: 41, note: '氮气携带冰粒和暗色尘埃，冲出极冠。' },
  { name: '横风泉', height: 83, bend: 93, note: '高空横风将喷流吹向一侧，拖出长长的尘带。' },
  { name: '长夜泉', height: 112, bend: 63, note: '细小的暗色颗粒逐渐落回冰面，留下扇形风痕。' },
]

// Fly to a spot just upwind of the vent. The ship uses its normal lift,
// banking, acceleration and clearance control for both legs of the trip.
export function approachGeyser(id) {
  const [x, z] = nitrogenVents[id]
  let progress = 0,
    initial
  const guide = (dt, state, yaw, pitch) => {
    const dx = x - state.x,
      dz = z + 21 - state.z
    const distance = Math.hypot(dx, dz)
    guide.range = Math.hypot(dx, dz - 21)
    initial ??= Math.max(1, distance)
    const aim = distance < 3 ? 0 : Math.atan2(dx, -dz)
    const angle = wrap(aim - state.heading)
    const turn = clamp(angle * 2.7, -1, 1)
    const done = distance < 3 && Math.abs(angle) < 0.045 && Math.abs(state.altitude - 10) < 1.25
    // Brake on approach and straighten out towards the rising column.
    const speed =
      distance < 3 ? 0 : Math.cos(angle) ** 2 * Number(Math.abs(angle) < 1.52) * clamp(distance / 24, 0, 0.57)
    progress = done ? 100 : Math.max(progress, clamp(98 * (1 - distance / initial), 0, 98))
    return {
      yaw: yaw + turn * dt * 1.46,
      pitch: follow(pitch, -0.085 + 0.18 * smoothstep(distance, 2, 20), dt),
      turn,
      forward: speed,
      clearance: 10 + smoothstep(distance, 23, 107) * 14,
      progress,
      done,
    }
  }
  guide.vent = id
  return guide
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const follow = (a, b, dt) => a + (b - a) * (1 - Math.exp(-3 * dt))

// Enter from any direction. The rise starts only after the hull reaches
// the jet. At the top, drift downwind and bank back towards the source.
export function rideGeyser(id, weather) {
  const [x, z] = nitrogenVents[id]
  // Sample the launch conditions once. A change in the weather aloft
  // should not instantly move the flight ceiling during a climb.
  const boost = weather === '氮冰喷流' ? 1.23 : weather === '冰尘' ? 0.78 : 1
  const peak = geysers[id].height * boost + 11
  const drift = geysers[id].bend * 0.42 * boost
  let time = 0,
    inside = false,
    recorded = false
  const guide = (dt, state, yaw, pitch) => {
    if (state.fountain.id === id && state.fountain.distance < 3 && state.altitude < 14) inside = true
    if (inside) time += dt
    const ascent = smoothstep(time, 0, 3.24)
    const returnLeg = smoothstep(time, 5.6, 8.89)
    const wind = smoothstep(time, 1.18, 5.3) * (1 - returnLeg)
    const dx = x + wind * drift - state.x
    const dz = z - 0.27 * wind * drift + 21 * returnLeg - state.z
    const distance = Math.hypot(dx, dz)
    const tilt = smoothstep(time, 3.4, 5.41) * (1 - smoothstep(time, 6.5, 8.62))
    const look = inside ? -1.76 * tilt : distance < 5 ? 0 : Math.atan2(dx, -dz)
    const angle = wrap(look - state.heading)
    const turn = clamp(angle * 2.6, -1, 1)
    const heading = state.heading + turn * dt * 1.8
    const sin = Math.sin(heading),
      cos = Math.cos(heading)
    const gain = Math.min(1 / 15, 0.68 / Math.max(0.01, distance))
    const aim = 0.11 + 0.29 * smoothstep(time, 0.2, 1.2) - 0.31 * smoothstep(time, 1.5, 3.6) - 1.06 * tilt
    const done = time > 9 && distance < 2.8 && Math.abs(angle) < 0.055 && Math.abs(state.altitude - 10) < 1.3
    const log = !recorded && inside && time >= 2.8 && state.altitude >= peak * 0.91
    if (log) recorded = true
    guide.stage = time < 0.05 ? '切入喷流' : time < 3.3 ? '乘流升空' : time < 5.6 ? '横风漂移' : '回落冰原'
    return {
      yaw: yaw + turn * dt * 1.8,
      pitch: follow(pitch, aim, dt),
      turn,
      forward: gain * (dx * sin - dz * cos),
      right: gain * (dx * cos + dz * sin),
      clearance: 10 + (peak - 10) * ascent * (1 - returnLeg),
      progress: done ? 100 : Math.min(99, (100 * time) / 9),
      done,
      record: log ? id : undefined,
    }
  }
  guide.vent = id
  guide.stage = '切入喷流'
  return guide
}
