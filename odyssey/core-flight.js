import { MathUtils } from 'three'

const { smoothstep, lerp, clamp } = MathUtils
export const coreNotes = {
  jupiter: ['弥散星心', '木星的引力场提示重元素可能与氢氦混合，形成辽阔的浓度过渡区。'],
  saturn: ['金氢潮汐', '土星环中的波动记录了行星振荡，支持内部存在宽广的成分梯度。'],
  uranus: ['偏轴碧流', '天王星的磁轴倾斜约 59°，产生磁场的导电流体可能分布在较浅的壳层。'],
  neptune: ['深蓝回旋', '海王星的磁轴倾斜约 47°。深部水、岩石与其他物质的比例仍不确定。'],
}

// A landmark in the same local frame as the cloud vortex. Radii are display
// scales, not estimates of the size of a compact planetary core.
export function coreSite(id) {
  return { x: 0, y: -1250, z: -465, radius: { jupiter: 105, saturn: 91, uranus: 70, neptune: 78 }[id] }
}

// Orbit with the camera pointed inwards, cross the centre along a diameter,
// then look back. Signed radius avoids a 180° camera flip at the crossing.
export function coreCourse(site, x, z, depth, direct) {
  const range = Math.hypot(x - site.x, z - site.z)
  const approach = clamp(Math.hypot(range, (1 - depth) * 1250) / 155, 2.5, 12)
  const radius = site.radius
  let t = 0,
    heading,
    elevation,
    framing,
    bearing
  return (dt, yaw, pitch, aspect) => {
    if (heading === undefined) {
      framing = 3.3 / clamp(aspect, 0.62, 1)
      heading = yaw
      elevation = pitch
      const delta = Math.atan2(site.x - x, z - site.z) - yaw
      bearing = range < 0.01 ? yaw : yaw + Math.atan2(Math.sin(delta), Math.cos(delta))
    }
    t += dt
    const u = t - approach
    const reach = smoothstep(t, 0, approach)
    const turn = direct ? 0 : smoothstep(u, -1.5, 8)
    const plunge = smoothstep(u, 7, 16)
    const back = direct ? 0 : smoothstep(u, 11.6, 14.95)
    const orbit = framing - 1.26 * Math.sin(Math.PI * turn)
    const r = direct ? range * (1 - reach) : lerp(range, radius * orbit * (1 - 2 * plunge), reach)
    const altitude = direct
      ? 0
      : radius * ((1 - smoothstep(u, 6, 11.1)) * (0.97 + 0.4 * Math.sin(turn * 6.28)) + back * 0.72)
    const h = lerp((1 - depth) * 1250, altitude, reach)
    const angle = bearing + turn * 2.74
    const aim = Math.atan2(-h, Math.max(0.35 * radius, Math.abs(r)))
    const align = smoothstep(t, 0, Math.min(2.4, approach))
    return {
      x: site.x - Math.sin(angle) * r,
      z: site.z + Math.cos(angle) * r,
      depth: 1 - h / 1250,
      yaw: lerp(heading, angle + Math.PI * back, align),
      pitch: lerp(elevation, Math.max(-1.05, aim + 0.045), align),
      bank: -0.17 * Math.sin(turn * Math.PI) - 0.22 * Math.sin(back * Math.PI),
      phase: direct
        ? '星心导航'
        : u < 0
          ? '深层进场'
          : u < 7
            ? '环绕星心'
            : u < 11.6
              ? '穿越星心'
              : back < 1
                ? '转向星心'
                : '回望星心',
      arrived: direct ? reach === 1 : u >= 16.7,
    }
  }
}
