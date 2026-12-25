// Flight plans in local metres [east, north, clearance]. Fly the same terrain
// and inertial model as the pilot. Never teleport to the route or move the camera alone.
export const tours = {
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
    title: '环形山巡游',
    focus: [28, 272],
    path: [
      [0, 0, 62],
      [7, 146, 73],
      [-16, 214, 40],
      [-23, 274, 26],
      [12, 334, 36],
      [77, 365, 68],
      [133, 397, 147],
    ],
  },
  mars: {
    title: '峡谷巡游',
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
    title: '冰裂谷巡游',
    focus: [-37, 258],
    path: [
      [0, 0, 17],
      [-31, 62, 7],
      [-3, 89, 22],
      [-24, 155, 18],
      [-39, 212, 15],
      [-36, 269, 16],
      [-26, 334, 26],
      [-32, 409, 132],
    ],
  },
}

export function startTour(id) {
  const plan = tours[id]
  let step = 0,
    progress = 0,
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
    const aim =
      id === 'enceladus'
        ? vista
          ? 0.051
          : step === 0
            ? -0.16
            : step <= 3
              ? 0.085
              : step <= 6
                ? 0.04
                : step <= 9
                  ? -0.018
                  : -0.13
        : id === 'io'
          ? vista
            ? -0.27
            : step === 0
              ? -0.18
              : step <= 4
                ? 0.085
                : step <= 6
                  ? 0.04
                  : step <= 9
                    ? -0.05
                    : -0.17
          : id === 'earth'
            ? vista
              ? 0.285
              : step === 0
                ? -0.08
                : 0.057
            : vista
              ? -0.37
              : step === 0
                ? -0.15
                : -0.065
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
    return {
      yaw: yaw + turn * dt * 1.45,
      pitch: pitch + (aim - pitch) * (1 - Math.exp(-dt * 2.6)),
      turn,
      forward: vista || wait ? 0 : Math.max(0, Math.cos(angle)) ** 3 * Math.min(0.86, distance(dest) / 24),
      clearance,
      done,
      progress,
    }
  }
}
