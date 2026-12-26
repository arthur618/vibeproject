import { messinaRun } from './titania-flight.js'
import { approachGeyser } from './triton-flight.js'
import { riftAxis } from './europa-geology.js'
// Flight plans in local metres [east, north, clearance]. Fly the same terrain
// and inertial model as the pilot. Never teleport to the route or move the camera alone.
export const tours = {
  titania: {
    title: '断层巡航',
    path: [
      [0, 0, 17],
      [0, 80, 8],
      [-25, 170, 13],
      [26, 270, 16],
      [12, 360, 107],
    ],
  },
  triton: {
    title: '逐泉飞行',
    path: [
      [0, 0, 17],
      [0, 55, 10],
    ],
  },
  mercury: {
    title: '极坑探冰',
    focus: [28, 305],
    path: [
      [0, 0, 17],
      [0, 58, 11],
      [-3, 115, 10],
      [-10, 165, 13],
      [4, 207, 26],
      [17, 248, 33],
      [26, 272, 16],
      [28, 290, 8],
    ],
  },
  pluto: {
    title: '追影巡游',
    focus: [87, 255],
    path: [
      [0, 0, 17],
      [0, 56, 8],
      [6, 118, 7],
      [24, 168, 9],
      [24, 220, 10],
      [0, 270, 16],
      [-20, 330, 30],
      [-16, 390, 46],
      [10, 455, 87],
      [85, 460, 145],
      [130, 366, 180],
      [140, 250, 189],
      [118, 129, 180],
      [80, 60, 95],
    ],
  },
  venus: {
    title: '环测穹丘',
    focus: [45, 276],
    path: [
      [0, 0, 17],
      [0, 60, 12],
      [-30, 147, 15],
      [-60, 204, 16],
      [-55, 277, 29],
      [0, 352, 120],
      [90, 352, 205],
      [155, 275, 212],
      [160, 188, 216],
      [110, 118, 200],
      [16, 90, 167],
      [0, 145, 103],
      [30, 240, 37],
    ],
  },
  titan: {
    title: '穿越雨幕',
    focus: [-28, 250],
    path: [
      [0, 0, 17],
      [0, 55, 7],
      [-3, 94, 4],
      [-18, 136, 4],
      [-31, 188, 4],
      [-28, 249, 4],
      [-25, 300, 5],
      [-5, 346, 16],
      [32, 360, 55],
      [84, 335, 100],
      [112, 270, 133],
      [105, 200, 137],
      [75, 133, 125],
    ],
  },
  enceladus: {
    title: '冰羽穿行',
    focus: [16, 238],
    path: [
      [0, 0, 17],
      [0, 49, 13],
      [-8, 95, 10],
      [-8, 133, 12],
      [5, 178, 18],
      [16, 222, 37],
      [16, 257, 42],
      [1, 306, 51],
      [-16, 356, 62],
      [-17, 397, 69],
      [1, 464, 87],
      [60, 494, 102],
      [116, 460, 115],
      [154, 402, 118],
      [166, 327, 103],
      [162, 230, 81],
      [138, 145, 89],
      [99, 68, 98],
      [70, 11, 93],
    ],
  },
  io: {
    title: '火山巡游',
    focus: [26, 257],
    path: [
      [0, 0, 17],
      [0, 56, 10],
      [-11, 98, 8],
      [-9, 128, 8],
      [1, 169, 8],
      [16, 213, 42],
      [26, 257, 48],
      [47, 304, 48],
      [100, 351, 72],
      [153, 400, 76],
      [208, 404, 99],
      [242, 348, 114],
      [224, 249, 108],
      [168, 168, 94],
      [72, 96, 78],
      [-12, 78, 84],
      [-68, 103, 115],
    ],
  },
  earth: {
    title: '极光巡游',
    focus: [20, 285],
    path: [
      [0, 0, 17],
      [0, 60, 8],
      [-16, 98, 7],
      [-42, 145, 9],
      [-28, 200, 11],
      [0, 245, 7],
      [30, 295, 8],
      [42, 340, 12],
      [30, 390, 9],
      [0, 440, 27],
      [-35, 500, 150],
    ],
  },
  moon: {
    title: '追踪月陨',
    focus: [28, 272],
    path: [
      [0, 0, 17],
      [1, 102, 12],
      [2, 167, 14],
      [-12, 211, 22],
      [-20, 266, 14],
      [-13, 308, 16],
      [25, 343, 19],
      [90, 373, 14],
      [132, 409, 25],
      [177, 461, 132],
    ],
  },
  mars: {
    title: '追风穿峡',
    focus: [46, 342],
    path: [
      [0, 0, 17],
      [-7, 81, 7],
      [-23, 99, 21],
      [-46, 152, 20],
      [-28, 212, 19],
      [8, 255, 22],
      [40, 310, 19],
      [46, 353, 22],
      [26, 402, 42],
      [-30, 474, 154],
    ],
  },
  europa: {
    title: '双脊穿行',
    focus: [riftAxis(345), 345],
    path: [
      [0, 0, 17],
      [-31, 62, 7],
      [-3, 89, 22],
      ...[136, 195, 250, 304, 365, 426, 472, 530].map((north, i) => [
        riftAxis(north),
        north,
        [16, 12, 17, 12, 24, 15, 37, 152][i],
      ]),
    ],
  },
}

// Pitch in radians, before the surface camera's altitude-dependent tilt.
function cameraPitch(id, step, vista) {
  if (id === 'mercury')
    return vista
      ? -0.52
      : step === 0
        ? -0.17
        : step <= 3
          ? 0.045
          : step === 4
            ? -0.07
            : step === 5
              ? -0.37
              : step === 6
                ? -0.52
                : -0.36
  if (id === 'europa') return vista ? -0.4 : step === 1 ? -0.086 : step < 9 ? -0.042 : -0.31
  if (id === 'moon')
    return vista
      ? -0.245
      : step === 0
        ? -0.2
        : step === 1
          ? -0.065
          : step === 2
            ? -0.03
            : step === 3
              ? -0.29
              : step < 9
                ? -0.135
                : -0.26
  if (id === 'pluto') {
    if (vista) return 0.135
    return step === 0 ? -0.08 : step < 7 ? 0.05 : step < 9 ? 0.12 : step < 13 ? -0.38 : -0.21
  }
  if (id === 'venus') {
    if (vista) return -0.44
    if (step < 5) return step ? 0.095 : -0.1
    if (step === 5) return 0.24
    return step < 11 ? -0.48 : -0.57
  }
  if (id === 'mars') {
    if (vista) return -0.24
    if (step === 0) return -0.11
    return step === 1 ? 0.156 : step <= 7 ? 0.22 : 0.047
  }
  if (id === 'titan') {
    if (vista) return -0.335
    if (step === 0) return -0.18
    if (step <= 6) return 0.038
    return step <= 9 ? 0.09 : -0.2
  }
  if (id === 'enceladus') {
    if (vista) return 0.051
    if (step === 0) return -0.16
    if (step <= 3) return 0.085
    if (step <= 6) return 0.04
    return step <= 9 ? -0.018 : -0.13
  }
  if (id === 'io') {
    if (vista) return -0.27
    if (step === 0) return -0.18
    if (step <= 4) return 0.085
    if (step <= 6) return 0.04
    return step <= 9 ? -0.05 : -0.17
  }
  if (id === 'earth') return vista ? 0.285 : step === 0 ? -0.08 : 0.057
  return vista ? -0.37 : step === 0 ? -0.15 : -0.065
}

export function startTour(id) {
  if (id === 'titania') return messinaRun()
  if (id === 'triton') return approachGeyser(0)
  const plan = tours[id]
  let step = 0,
    progress = 0,
    observing = false,
    aligned = false
  return function guide(dt, state, yaw, pitch) {
    const { x, z, heading } = state
    const distance = ([east, north]) => Math.hypot(east - x, north + z)
    const last = plan.path.length - 1
    while (step <= last && distance(plan.path[step]) < (step === last ? 5 : step === 0 ? 4 : 16)) step++
    // Pull up at the far end and turn back towards the feature for a panorama.
    const vista = step > last
    const dest = vista ? plan.focus : plan.path[step]
    const error = Math.atan2(dest[0] - x, dest[1] + z) - heading
    const angle = Math.atan2(Math.sin(error), Math.cos(error))
    const turn = Math.max(-1, Math.min(1, angle * 2.4))
    let height = plan.path[Math.min(step, last)][2]
    // During the weak phase the usable column contracts. Follow the
    // evolving jet instead of sailing above the last two inlets.
    if (id === 'enceladus' && step >= 4 && step <= 9)
      height *= Math.min(1, 0.48 + 0.52 * (state.jetPower ?? 1))
    // On restart, climb before returning to camp. Settle into the
    // approach at camp before committing to the narrow part of the arch.
    const gate = step === 1 && (id === 'mars' || id === 'europa')
    if (gate && Math.abs(angle) < 0.095 && state.altitude < 18) aligned = true
    const wait = (gate && !aligned) || (step === 0 && state.altitude < 39)
    const aim = cameraPitch(id, step, vista)
    const clearance = step === 0 ? Math.max(60, height) : height
    const done =
      vista &&
      Math.abs(angle) < 0.025 &&
      Math.abs(state.altitude - clearance) < 2 &&
      Math.abs(aim - pitch) < 0.015
    const previous = plan.path[Math.max(0, step - 1)]
    const length = Math.max(1, Math.hypot(dest[0] - previous[0], dest[1] - previous[1]))
    const fraction = vista ? 1 - Math.abs(angle) / Math.PI : Math.max(0, 1 - distance(dest) / length)
    progress = done
      ? 100
      : Math.max(progress, Math.min(99, Math.floor((100 * (step + fraction)) / (last + 2))))
    // Pan inboard over the cloud deck, then align with the final descent.
    let pan = 0
    if (id === 'venus' && step >= 6 && step <= 11) {
      const delta = Math.atan2(30 - x, 240 + z) - heading
      pan = Math.atan2(Math.sin(delta), Math.cos(delta))
    }
    // Only begin the accelerated eclipse after returning to the northern pass.
    const observe = id === 'pluto' && step === 1 && !observing && Math.abs(angle) < 0.11
    if (observe) observing = true
    if (id === 'pluto' && step >= 1 && step <= 8) {
      const delta = 0.05 - heading - turn * dt * 1.45
      pan = Math.atan2(Math.sin(delta), Math.cos(delta))
    }
    return {
      returning: step === 0,
      observe,
      tracking: id === 'pluto' && observing && step <= 8,
      pan,
      yaw: yaw + turn * dt * 1.45,
      pitch: pitch + (aim - pitch) * (1 - Math.exp(-dt * 2.6)),
      turn,
      forward:
        vista || wait
          ? 0
          : Math.max(0, Math.cos(angle)) ** 3 *
            Math.min(
              id === 'mercury'
                ? step < 5
                  ? 0.68
                  : 0.39
                : id === 'moon'
                  ? 0.57
                  : id === 'europa'
                    ? 0.63
                    : 0.86,
              distance(dest) / 24,
            ),
      clearance,
      done,
      progress,
    }
  }
}
