import * as T from 'three'
const { smoothstep, lerp, clamp } = T.MathUtils
const tau = 2 * Math.PI
const tilt = -0.409
const axis = new T.Vector3(0, 0, 1)
const up = new T.Vector3(0, 1, 0).applyAxisAngle(axis, tilt)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Longitude relative to the unspun equator, latitude, distance from
// centre, heading north of east, aim as a fraction of the limb angle.
const track = [
  [0, -2.29, 0.08, 2.94, Math.PI / 2, 0],
  [3.9, -2.4, 0.1, 1.48, 0.41, 0.64],
  [6.2, -2.32, 0.13, 1.125, 0.19, 0.84],
  [9.2, -1.78, 0.23, 1.106, 0.14, 0.8],
  [12.1, -1.06, 0.33, 1.214, 0.14, 0.71],
  [14.6, -0.62, 0.46, 1.206, 0.53, 0.71],
  [17.6, -0.21, 0.83, 1.093, 0.94, 0.85],
  [20.4, 0.41, 1.112, 1.086, 0.12, 0.88],
  [22.2, 0.94, 1.09, 1.097, -0.116, 0.85],
  [24.8, 1.51, 0.76, 1.106, -0.25, 0.842],
  [27, 1.89, 0.43, 1.126, -0.405, 0.872],
  [29.5, 2.32, 0.14, 1.18, -0.28, 0.86],
  [32, 2.82, -0.16, 1.37, 0.06, 0.75],
  [35, 3.5, -0.15, 2.19, 0.85, 0.23],
  [38, tau - 2.29, 0.08, 2.94, Math.PI / 2, 0],
]
export const earthStops = [
  ['云海', 5.9],
  ['灯火', 13.7],
  ['极光', 19.8],
  ['日出', 24],
  ['蓝星', 36.6],
]
const vector = (lon, lat) =>
  new T.Vector3(Math.cos(lon) * Math.cos(lat), Math.sin(lat), -Math.sin(lon) * Math.cos(lat)).applyAxisAngle(
    axis,
    tilt,
  )
export const earthHome = () => vector(track[0][1], track[0][2]).multiplyScalar(track[0][3])
const easing = (u) => u * u * (3 - 2 * u)
// Limit tangents to the local slopes. A spline overshoot on the polar
// turn would put the camera inside the atmosphere.
function sample(i, k, t) {
  const a = track[i],
    b = track[i + 1],
    duration = b[0] - a[0]
  const u = clamp((t - a[0]) / duration, 0, 1)
  const slope = (j) => (track[j + 1][k] - track[j][k]) / (track[j + 1][0] - track[j][0])
  function tangent(j) {
    if (j === 0 || j === track.length - 1) return 0
    const l = slope(j - 1),
      r = slope(j)
    return l * r > 0 ? (2 * l * r) / (l + r) : 0
  }
  return lerp(a[k], b[k], easing(u)) + duration * u * (1 - u) * ((1 - u) * tangent(i) - u * tangent(i + 1))
}
export function earthOrbit(offset, yaw, pitch, roll) {
  const initial = new T.Quaternion().setFromEuler(new T.Euler(pitch, -yaw, roll, 'YXZ'))
  const unit = offset.clone().normalize()
  const rotation = new T.Quaternion(),
    look = new T.Matrix4(),
    euler = new T.Euler(0, 0, 0, 'YXZ')
  const pos = new T.Vector3(),
    east = new T.Vector3(),
    forward = new T.Vector3(),
    north = new T.Vector3()
  const origin = new T.Vector3()
  const spin = new T.Quaternion(),
    entry = new T.Quaternion().setFromUnitVectors(earthHome().normalize(), unit)
  // Freeze the entry corrections. Choosing a fresh shortest path on
  // every frame flips the camera if it passes the antipode while joining.
  const start = new T.Quaternion().setFromRotationMatrix(look.lookAt(earthHome(), origin, up))
  const correction = start.premultiply(entry).invert().multiply(initial)
  const duration = track.at(-1)[0]
  let time = 0,
    seek = null
  const course = {
    paused: false,
    earth: true,
    get destination() {
      return seek?.id ?? -1
    },
    visit(id) {
      if (!earthStops[id]) return
      const end = earthStops[id][1]
      seek = { id, end, start: time, dt: 0, span: Math.max(0.45, Math.abs(end - time) / 3.8) }
      course.paused = false
    },
    hold() {
      seek = null
      course.paused = !course.paused
    },
    update(dt, unused, boost) {
      if (seek) {
        seek.dt += dt * (boost ? 2 : 1)
        const u = Math.min(1, seek.dt / seek.span)
        time = lerp(seek.start, seek.end, easing(u))
        if (u >= 1) {
          seek = null
          course.paused = true
        }
      } else if (!course.paused) time = Math.min(duration, time + dt * (boost ? 2.4 : 1))
      let i = 0
      while (i < track.length - 2 && time > track[i + 1][0]) i++
      const at = (k) => sample(i, k, time)
      const vertical = vector(at(1), at(2)),
        r = at(3),
        heading = at(4)
      const bearing = Math.asin(1 / r) * at(5)
      east.crossVectors(up, vertical).normalize()
      north.crossVectors(vertical, east)
      forward.copy(east).multiplyScalar(Math.cos(heading)).addScaledVector(north, Math.sin(heading))
      // Maintain a level local horizon even over the polar cap.
      const dir = forward
        .clone()
        .multiplyScalar(Math.sin(bearing))
        .addScaledVector(vertical, -Math.cos(bearing))
      rotation.setFromRotationMatrix(look.lookAt(origin, dir, forward))
      const join = smoothstep(time, 0, 4.8)
      spin.copy(identity)
      spin.slerp(entry, 1 - join)
      pos
        .copy(vertical)
        .applyQuaternion(spin)
        .multiplyScalar(lerp(offset.length(), r, join))
      rotation.premultiply(spin).multiply(spin.copy(identity).slerp(correction, 1 - join))
      euler.setFromQuaternion(rotation, 'YXZ')
      const phase =
        time < 4
          ? '靠近蓝星'
          : time < 8.2
            ? '云顶掠行'
            : time < 11
              ? '暮色过境'
              : time < 16
                ? '夜半球灯火'
                : time < 23
                  ? '极光带'
                  : time < 27
                    ? '轨道日出'
                    : time < 33
                      ? '向阳面'
                      : '回望地球'
      return {
        pos,
        yaw: wrap(-euler.y),
        pitch: euler.x,
        roll: euler.z * (1 - smoothstep(time, 35, 38)),
        time,
        progress: time / duration,
        phase,
        done: time >= duration,
      }
    },
  }
  return course
}
const identity = new T.Quaternion()
