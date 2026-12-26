import { MathUtils } from 'three'
import { messinaX } from './titania-terrain.js'
const { clamp, smoothstep } = MathUtils

export const faults = [
  {
    name: '冰桥断面',
    z: -80,
    color: 0xffba58,
    note: '谷壁上平行的台阶是断层错动的线索。橙色回波勾出断崖两侧的高差。',
  },
  {
    name: '错动冰脊',
    z: -170,
    color: 0x43ffdf,
    note: '冰壳拉伸开裂，两侧岩块相对滑动。青色回波标出峡谷转弯处的倾斜冰层。',
  },
  {
    name: '陨坑环壁',
    z: -270,
    color: 0xdf94ff,
    note: '撞击会压碎表层并抛出碎屑。紫色回波沿环形坑缘扩散，勾出中央凹地。',
  },
].map((a) => ({ ...a, x: messinaX(a.z) }))

// Follow the actual valley floor. The controller issues the same thrust
// and height requests as a hand-flown pass. Rejoin over the rim from afar.
export function messinaRun() {
  let underBridge = false,
    returning,
    aligned = false,
    progress = 0
  return function guide(dt, state, yaw, pitch) {
    const { x, z, heading, altitude } = state
    const distance = Math.hypot(x, z)
    if (returning === undefined) {
      returning = distance > 4
      // Do not request a climb through the bridge on a mid-pass restart.
      underBridge = state.underBridge && altitude < 66
    }
    if (returning && distance < 4) returning = false
    const north = -z
    const aimZ = Math.max(-360, z - 13)
    const dx = returning ? -x : messinaX(aimZ) - x,
      dz = returning ? -z : aimZ - z
    const end = !returning && Math.hypot(12 - x, -360 - z) < 4
    const target = end ? Math.PI : Math.atan2(dx, -dz)
    const angle = Math.atan2(Math.sin(target - heading), Math.cos(target - heading))
    if (!returning && Math.abs(angle) < 0.1 && altitude < 21) aligned = true
    const turn = clamp(angle * 2.95, -1.55, 1.55)
    const up = smoothstep(north, 291, 352)
    const clearance = returning
      ? underBridge
        ? 10
        : 93
      : 12 -
        4 * smoothstep(north, 8, 47) +
        5 * smoothstep(north, 122, 160) +
        3 * smoothstep(north, 208, 248) +
        91 * up
    const aim = returning
      ? -0.31
      : end
        ? -0.49
        : 0.012 + 0.145 * Math.sin(north * 0.035) - 0.18 * smoothstep(north, 196, 247) + 0.09 * up
    const waiting = returning ? !underBridge && altitude < 75 : !aligned
    const speed = returning
      ? Math.min(0.94, distance / 18)
      : (0.29 + 0.34 * up) * Math.min(1, Math.hypot(12 - x, -360 - z) / 17)
    const done = end && Math.abs(angle) < 0.03 && Math.abs(altitude - clearance) < 2
    progress = done
      ? 100
      : Math.max(
          progress,
          returning ? 0 : clamp(north * 0.26 + (end ? 6 * (1 - Math.abs(angle) / Math.PI) : 0), 0, 99),
        )
    return {
      yaw: yaw + turn * dt,
      pitch: pitch + (aim - pitch) * (1 - Math.exp(-dt * 2.8)),
      turn: turn / 1.55,
      forward: waiting || end ? 0 : speed * Math.max(0, Math.cos(angle)) ** 2,
      clearance,
      progress,
      returning,
      done,
    }
  }
}
