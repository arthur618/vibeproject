import { MathUtils } from 'three'

const { smoothstep, lerp, clamp } = MathUtils

// Display depths. These three collection bands and colours are fictional.
export const showers = [
  { center: 0.51, name: '冰蓝晶', color: '#83faff', note: '高压下含碳分子可能分解，碳从流体中分离。' },
  { center: 0.645, name: '紫曜晶', color: '#e8affa', note: '实验中，受冲击的含碳材料能形成纳米金刚石。' },
  {
    center: 0.78,
    name: '琥珀晶',
    color: '#ffcc72',
    note: '晶粒可能继续下沉。海王星内部是否有钻石雨仍未确定。',
  },
]
export const halfWidth = 0.05
export const bandAt = (depth) => showers.findIndex((b) => Math.abs(b.center - depth) <= halfWidth)
export const rising = (depth) => depth >= 0.84

// Time, x, display depth, z, heading, pitch and bank. Fly past the
// companion cloud, turn into the eye and overtake three sinking streams.
const path = [
  [0, 0, 0, 0, 0, -0.36, 0],
  [3, -55, 0.014, -119, 0.45, -0.6, -0.18],
  [6, 38, 0.043, -211, 0.51, -0.2, 0.19],
  [9, 0, 0.085, -235, -0.76, -0.38, 0.11],
  [11, -6, 0.123, -249, -0.21, -1.05, -0.13],
  [14, 0, 0.23, -283, 0.36, -0.64, -0.11],
  [17, 14, 0.39, -318, -0.11, -0.94, 0.1],
  [21, -8, 0.51, -353, -0.62, -0.69, 0.13],
  [26, -18, 0.645, -389, 0.57, -0.85, -0.17],
  [31, 19, 0.78, -411, 0.12, -0.59, 0.08],
  [34, 14, 0.86, -428, -0.32, -1.28, 0.16],
  [37, 4, 0.955, -456, -0.37, -1.25, 0.03],
  [39, 0, 1, -465, 0, -0.12, 0],
]
export function diamondCourse(x, z, depth) {
  const outbound = rising(depth)
  const index = path.findLastIndex((k) => k[2] <= depth)
  const from = path[index],
    to = path[index + 1]
  const start = to ? lerp(from[0], to[0], (depth - from[2]) / (to[2] - from[2])) : from[0]
  const rate = outbound ? -1.45 : 1
  const duration = (outbound ? -start : path.at(-1)[0] - start) / rate
  let time = 0,
    heading,
    elevation
  function fly(dt, yaw, pitch) {
    elevation ??= pitch
    time = Math.min(duration, time + dt)
    const t = clamp(start + rate * time, 0, path.at(-1)[0])
    const i = Math.min(
      path.length - 2,
      path.findLastIndex((k) => k[0] <= t),
    )
    const a = path[Math.max(0, i - 1)],
      b = path[i],
      c = path[i + 1],
      d = path[Math.min(path.length - 1, i + 2)]
    const h = c[0] - b[0],
      u = (t - b[0]) / h
    const join = smoothstep(time, 0, 3)
    function at(j) {
      const m = i === 0 ? 0 : (c[j] - a[j]) / (c[0] - a[0])
      const n = d === c ? 0 : (d[j] - b[j]) / (d[0] - b[0])
      return lerp(b[j], c[j], u * u * (3 - 2 * u)) + h * u * (1 - u) * ((1 - u) * m - u * n)
    }
    heading ??= yaw + Math.round((at(4) - yaw) / (2 * Math.PI)) * 2 * Math.PI
    const y = lerp(depth, at(2), join)
    const band = bandAt(y)
    const phase =
      band >= 0
        ? showers[band].name + '雨'
        : outbound
          ? '上浮至云顶'
          : t < 4
            ? '俯瞰暗斑'
            : t < 7
              ? '掠过伴生云'
              : t < 11
                ? '穿越涡心'
                : t < 16
                  ? '深云雷暴'
                  : y < 0.83
                    ? '追入钻石雨'
                    : '潜入星心'
    return {
      time,
      phase,
      depth: y,
      x: lerp(x, at(1), join),
      z: lerp(z, at(3), join),
      yaw: lerp(heading, at(4), join),
      pitch: lerp(elevation, outbound ? lerp(-0.36, -0.64 * at(5), smoothstep(t, 0, 4)) : at(5), join),
      bank: join * at(6) * Math.sign(rate),
      arrived: time === duration,
    }
  }
  return Object.assign(fly, { duration, outbound })
}
