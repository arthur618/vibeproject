import { MathUtils } from 'three'

const { lerp, smoothstep, clamp } = MathUtils

// Discharge sites in metres relative to the vortex. The times denote
// maximum light. Free flight visits the same sites in a repeating cycle.
export const cells = [
  [5.45, 19, 10, 27],
  [9.6, 34, 5, -18],
  [13.55, -10, -8, -31],
  [17.8, -35, -4, 18],
  [22.4, 38, 9, 9],
  [26.05, -14, 4, -31],
]

export function lightningCourse(site, x, z, depth) {
  // Time, east, up, south, unwrapped heading, pitch, bank. Approach from
  // the current position, then follow the descending spiral inside the rim.
  const top = site.depth * 1250
  const keys = [
    [0, x - site.x, top - depth * 1250, z - site.z, 0, 0, 0],
    [3.2, -34, 78, 129, 0.19, -0.49, -0.13],
    [5.45, -36, 42, 79, 0.73, -0.38, 0.17],
    [7.45, -24, 17, 40, 0.54, -0.2, 0.12],
    [9.6, 0, 0, 0, 1.01, 0.09, 0.21],
    [11.5, 18, -8, -7, 0.18, 0.06, -0.22],
    [13.55, 28, -19, -12, -1.03, 0.23, -0.26],
    [15.6, 10, -27, -23, -1.94, 0.32, -0.23],
    [17.8, -16, -17, -23, -2.72, 0.21, -0.22],
    [20, -30, -1, -6, -3.59, 0.18, -0.15],
    [22.4, -26, 17, 19, -4.89, -0.07, -0.27],
    [24.3, -9, 11, 17, -5.9, 0.1, -0.19],
    [26.5, 0, 0, 0, -6.66, 0.23, 0],
  ]
  let time = 0,
    index = 0
  return (dt, yaw, pitch, aspect = 1) => {
    if (time === 0) {
      keys[0][4] = Math.atan2(Math.sin(yaw), Math.cos(yaw))
      keys[0][5] = pitch
    }
    time = Math.min(26.5, time + dt)
    while (index < keys.length - 2 && time > keys[index + 1][0]) index++
    const a = keys[index],
      b = keys[index + 1]
    const d = b[0] - a[0],
      u = (time - a[0]) / d
    function slope(i, k) {
      if (i === 0 || i === keys.length - 1) return 0
      const left = keys[i - 1],
        right = keys[i + 1]
      return (right[k] - left[k]) / (right[0] - left[0])
    }
    function at(k) {
      return (
        lerp(a[k], b[k], smoothstep(u, 0, 1)) +
        d * u * (1 - u) * ((1 - u) * slope(index, k) - u * slope(index + 1, k))
      )
    }
    return {
      x: site.x + at(1),
      z: site.z + at(3),
      depth: clamp((top - at(2)) / 1250, 0, 1),
      // Offset the discharge from the tail of the ship. On a narrow
      // display centre the channel so the branches stay in frame.
      yaw: at(4) - 0.145 * smoothstep(aspect, 0.63, 1.42) * smoothstep(time, 1, 5),
      pitch: at(5),
      bank: at(6),
      time,
      phase:
        time < 4
          ? '俯瞰大红斑'
          : time < 8
            ? '切入云墙'
            : time < 12
              ? '追逐闪电'
              : time < 17
                ? '螺旋下潜'
                : time < 22
                  ? '沿壁爬升'
                  : '回望风眼',
      arrived: time >= 26.5,
    }
  }
}
