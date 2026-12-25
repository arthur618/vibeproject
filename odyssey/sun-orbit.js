// Star-fixed spherical coordinates. Longitudes run from +Z towards +X.
// Distances are in solar radii. The camera follows the actual spacecraft
// position, including during a pause, a handover, and entry into the Sun.
import * as T from 'three'
const { clamp, smoothstep, lerp } = T.MathUtils
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const longitude = (v) => Math.atan2(v.x, v.z)
const latitude = (v) => Math.asin(clamp(v.y / v.length(), -1, 1))
const tau = 2 * Math.PI

// Interpolate the route with slope-limited Hermite curves. In particular,
// a fast approach and a shallow skim must not dip through the photosphere.
function interpolate(path, i, t, k) {
  const a = path[i],
    b = path[i + 1]
  const duration = b[0] - a[0]
  const u = clamp((t - a[0]) / duration, 0, 1)
  function tangent(j) {
    if (j === 0 || j === path.length - 1) return 0
    const x = path[j - 1],
      y = path[j],
      z = path[j + 1]
    const p = (y[k] - x[k]) / (y[0] - x[0]),
      q = (z[k] - y[k]) / (z[0] - y[0])
    return p * q > 0 ? (2 * p * q) / (p + q) : 0
  }
  return (
    lerp(a[k], b[k], u * u * (3 - 2 * u)) +
    duration * u * (1 - u) * ((1 - u) * tangent(i) - u * tangent(i + 1))
  )
}

export function sunOrbit(offset, spin, yaw, pitch, roll, regions, aspect) {
  const [bridge, , flare] = regions
  const winding = longitude(offset),
    start = wrap(winding - spin)
  const lead = wrap(yaw + winding)
  const phi = longitude(flare),
    lat = latitude(flare)
  const arch = longitude(bridge),
    north = latitude(bridge)
  // When restarting on the far side, advance to the next revolution.
  const turn = start > Math.PI * 0.91 ? tau : 0
  const end = aspect < 0.85 ? 4.55 : 2.92
  // Time, longitude, radius, latitude, bearing from nadir, camera roll.
  const path = [
    [0, start - turn, offset.length(), latitude(offset), lead, roll],
    [3.6, 0.14, 1.78, 0.085, 0.71, -0.79],
    [6.4, phi - 0.45, 1.36, lat - 0.018, 1.02, -1.41],
    [9.5, phi, 1.197, lat, 1.128, -1.52],
    [12, arch - 0.35, 1.136, north, 1.251, -1.54],
    [14, arch, 1.116, north, 1.274, -1.51],
    [16.5, arch + 0.54, 1.13, 0.12, 1.12, -1.33],
    [21, 3.72, 1.36, -0.13, 0.91, -0.99],
    [26, 5.09, 1.83, -0.31, 0.64, -0.61],
    [30, 5.89, end - 0.22, -0.16, 0.41, -0.21],
    [33, tau, end, -0.085, Math.min(0.2, aspect * 0.12), 0],
  ]
  const pos = new T.Vector3()
  let t = 0,
    index = 0
  const course = {
    paused: false,
    update(dt, rotation, boost) {
      if (!course.paused) t = Math.min(33, t + dt * (boost ? 2.4 : 1))
      while (index < path.length - 2 && t > path[index + 1][0]) index++
      const value = (k) => interpolate(path, index, t, k)
      const lon = value(1) + rotation + turn
      const r = value(2),
        inclination = value(3),
        bearing = value(4)
      pos.setFromSphericalCoords(r, Math.PI / 2 - inclination, lon)
      const facing = bearing - lon
      const aim = Math.asin(-Math.sin(inclination) * Math.cos(bearing))
      return {
        pos,
        yaw: facing,
        pitch: lerp(pitch, aim, smoothstep(t, 0, 2.8)),
        roll: value(5),
        phase:
          t < 3.6
            ? '接近光球'
            : t < 8.5
              ? '日冕喷发'
              : t < 11
                ? '穿越喷流'
                : t < 15
                  ? '穿越日珥'
                  : t < 23
                    ? '背面环航'
                    : '回望日面',
        progress: t / 33,
        time: t,
        done: t >= 33,
      }
    },
  }
  return course
}
