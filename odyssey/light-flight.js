import { MathUtils, Vector3 } from 'three'
import { solarAltitude, solarDepthSpan } from './solar-route.js'

export const solarLayers = [0, 0.15, 0.25, 0.4, 0.62, 0.84]
export const fusionCenter = { x: 0, y: -229, z: -360, radius: 37 }
const { clamp, smoothstep, lerp } = MathUtils
const pi = Math.PI
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))

// Cubic interpolation in local solar coordinates. Stop at both ends, use
// the same elapsed time for the pilot, the release and the luminous trace.
function spline(frames, time, k) {
  let i = 0
  while (i < frames.length - 2 && frames[i + 1][0] < time) i++
  const a = frames[i],
    b = frames[i + 1],
    d = b[0] - a[0]
  const u = clamp((time - a[0]) / d, 0, 1)
  const slope = (n) =>
    n === 0 || n === frames.length - 1
      ? 0
      : (frames[n + 1][k] - frames[n - 1][k]) / (frames[n + 1][0] - frames[n - 1][0])
  return lerp(a[k], b[k], smoothstep(u, 0, 1)) + u * (1 - u) * d * ((1 - u) * slope(i) - u * slope(i + 1))
}

// time, east, south, display depth, heading, pitch, roll
const ascent = [
  [0, 0, -435, 1, -pi, -0.04, 0],
  [2, 0, -432, 1, -pi, -0.04, 0],
  [4, 6, -391, 0.955, -pi - 0.07, 0.16, -0.1],
  [6.6, 10, -346, 0.836, -pi + 0.05, 0.26, 0.18],
  [9, -8, -300, 0.75, -pi + 0.21, 0.31, 0.05],
  [11.8, -19, -249, 0.65, -pi - 0.06, 0.48, -0.16],
  [14.5, -5, -201, 0.544, -pi - 0.23, 0.51, -0.12],
  [16.8, 13, -168, 0.435, -pi + 0.03, 0.62, 0.12],
  [19, 6, -128, 0.334, -pi + 0.19, 0.66, 0.08],
  [21, -4, -98, 0.225, -pi + 0.13, 0.64, -0.08],
  [22.8, -12, -67, 0.124, -pi - 0.06, 0.66, -0.16],
  [24.4, -5, -39, 0.07, -4.87, 0.14, -0.22],
  [26, 0, -27, 0.053, -2 * pi, -0.16, 0],
]

// A visual marker for transferred energy, not the trajectory of one
// photon. Short free paths in the radiative region, then a rising plume.
const path = [
  [0, 0, -229, -360],
  [2, 0, -229, -360],
  [4, 9, -203, -330],
  [6.6, 7, -153, -291],
  [9, -18, -122, -244],
  [11.8, -16, -80, -199],
  [14.5, 8, -42, -155],
  [16.8, 14, 2, -120],
  [19, -1, 43, -78],
  [21, -12, 87, -46],
  [22.8, -10, 176, 12],
  [24, 0, 264, 90],
]
export function energyPoint(t, out = new Vector3()) {
  const swirl = smoothstep(t, 11.4, 13.5) * (1 - smoothstep(t, 17, 19))
  const diffusion = smoothstep(t, 3.5, 5) * (1 - smoothstep(t, 11.3, 12.6))
  // Linear legs bend sharply at scattering sites.
  const bounce = (s) => {
    const a = Math.floor(s),
      u = s - a
    return lerp(Math.sin(a * 17.8 + 2), Math.sin((a + 1) * 17.8 + 2), u)
  }
  return out.set(
    spline(path, t, 1) + 6 * diffusion * bounce(t * 2.8) + 6 * swirl * Math.cos(t * 1.84),
    spline(path, t, 2) + 8 * diffusion * bounce(t * 2.8 + 17) + 7 * swirl * Math.sin(t * 1.84),
    spline(path, t, 3) + 6 * diffusion * bounce(t * 2.8 + 7),
  )
}

export function lightCourse(x, z, depth) {
  const outbound = depth >= solarLayers.at(-1)
  const lead = outbound ? Math.max(0, Math.hypot(x, z + 435, (1 - depth) * solarDepthSpan) / 48) : 0
  const start = Math.min(13, Math.max(0, depth * 15.4 - 1))
  const dive = [
    [0, 0, 0, 0, 0, -0.38, 0],
    [3, 10, -68, 0.238, -0.08, -0.51, -0.08],
    [6, -8, -138, 0.46, -0.23, -0.59, 0.16],
    [9, -36, -204, 0.64, 0.08, -0.47, -0.12],
    [12, -46, -270, 0.78, 0.52, -0.52, -0.14],
    [14, 0, -292, 0.89, 0, -0.43, 0.19],
    [16.3, 67, -338, 0.955, -1.24, -0.19, 0.23],
    [18.4, 25, -354, 0.986, -1.42, -0.12, 0.09],
    [19.35, 0, -360, 1, -1.95, -0.06, 0.08],
    [21, -43, -391, 1, -3.86, -0.04, 0.27],
    [23.5, 0, -435, 1, -pi, -0.04, 0],
  ]
  const frames = outbound ? ascent : dive
  const join = outbound ? 0 : start
  const dx = x - spline(frames, join, 1),
    dz = z - spline(frames, join, 2),
    dd = depth - spline(frames, join, 3)
  const easeIn = outbound ? lead : Math.max(0, Math.hypot(dx, dz) / 50 - 1)
  const duration = frames.at(-1)[0] - join + easeIn
  let t = 0,
    angle,
    tilt
  function fly(dt, yaw, pitch, aspect = 1) {
    if (angle === undefined) {
      angle = wrap(yaw - spline(frames, join, 4))
      tilt = pitch - spline(frames, join, 5)
    }
    t = Math.min(duration, t + dt)
    const time = join + Math.max(0, t - easeIn)
    const entry = 1 - smoothstep(t, 0, Math.max(0.001, easeIn + (outbound ? 0 : 3)))
    const blend = 1 - smoothstep(t, 0, Math.max(1.4, easeIn))
    const at = (k) => spline(frames, time, k)
    const east = at(1) + dx * entry,
      south = at(2) + dz * entry,
      d = clamp(at(3) + dd * entry, 0, 1)
    const layer = solarLayers.findLastIndex((v) => v <= d)
    const phase = outbound
      ? t < easeIn
        ? '对准聚变区'
        : time < 2
          ? '等待聚变'
          : time >= 23
            ? '回望日珥'
            : ['飞向日冕', '穿出色球层', '光球逸出', '热流上涌', '辐射扩散', '能量释放'][layer]
      : time < 18.4
        ? ['掠过日冕', '穿过色球层', '切入光球', '穿过对流区', '穿过辐射区', '环绕聚变区'][layer]
        : time < 20.4
          ? '穿越日心'
          : '回望日心'
    let heading = at(4) + angle * blend,
      elevation = at(5) + tilt * blend
    // Frame the continuous curve on narrow screens. Following every
    // scattering event with the camera would cause sharp head movements.
    if (outbound && time > 1 && time < 23.6) {
      const portrait =
        (1 - smoothstep(aspect, 0.52, 1)) * smoothstep(time, 1, 3) * (1 - smoothstep(time, 22.3, 23.6))
      const side = spline(path, time, 1) - east,
        front = south - spline(path, time, 3)
      const aim = Math.atan2(side, front) - 0.015
      heading += portrait * wrap(aim - heading)
      const rise = Math.atan2(spline(path, time, 2) - solarAltitude(d), Math.hypot(side, front))
      elevation = lerp(elevation, rise - 0.072 + 0.16 * (1 - smoothstep(d, 0.17, 0.34)), portrait)
    }
    return {
      x: east,
      z: south,
      depth: d,
      yaw: heading,
      pitch: elevation,
      bank: at(6),
      time: t,
      phase,
      fusionTime: outbound && t >= easeIn ? time : undefined,
      arrived: t >= duration,
    }
  }
  return Object.assign(fly, { duration, outbound })
}
