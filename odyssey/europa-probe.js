import * as T from 'three'

// A pressure sphere, syntactic foam floats, twin shrouded thrusters and
// skids. This scene uses the existing follow camera and free-look controls.
export function surveyProbe() {
  const scene = new T.Scene(),
    hull = new T.Group(),
    rotors = []
  scene.add(hull, new T.HemisphereLight(0xb3edff, 0x255371, 1.8))
  const flood = new T.DirectionalLight(0xfff0d9, 2.5)
  flood.position.set(-4, 6, 3)
  scene.add(flood)
  const dark = 0x192c3f,
    steel = 0x7896ad,
    enamel = 0xffad1e,
    white = 0xd2efff
  const shell = new T.SphereGeometry(1, 26, 16),
    box = new T.BoxGeometry(),
    ring = new T.TorusGeometry(0.81, 0.15, 10, 32)
  const paint = new Map()
  function part(g, c, x, y, z, sx = 1, sy = 1, sz = 1, group = hull) {
    if (!paint.has(c))
      paint.set(
        c,
        c === 0x53ffff
          ? new T.MeshBasicMaterial({ color: c })
          : new T.MeshPhongMaterial({ color: c, shininess: 48, specular: 0x486a89 }),
      )
    const m = new T.Mesh(g, paint.get(c))
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    group.add(m)
    return m
  }
  part(shell, dark, 0, 0, -0.31, 1.57, 1.39, 2.1)
  part(shell, enamel, 0, 0.41, -0.54, 1.61, 1.16, 2.24)
  part(box, steel, 0, -0.14, 0, 5.4, 0.24, 1.89)
  part(box, white, 0, 0.02, 0, 5.2, 0.33, 1.08)
  part(shell, dark, 0, 0.22, 1.44, 0.89, 0.85, 0.49)
  part(ring, steel, 0, 0.24, 1.74, 0.81, 0.81, 0.9)
  part(ring, 0x53ffff, 0, 0.24, 1.85, 0.47, 0.47, 0.22)
  part(shell, dark, 0, 0.24, 1.89, 0.32, 0.32, 0.11)
  part(box, dark, 0, 1.58, -0.23, 0.46, 0.51, 0.69)
  part(shell, 0x53ffff, 0, 1.85, -0.23, 0.15, 0.14, 0.15)
  for (const side of [-1, 1]) {
    const x = side * 2.24
    part(shell, white, x, 0.03, -0.04, 1, 1, 1.71)
    part(shell, enamel, x, 0.03, 0.32, 1.04, 1.03, 1.51)
    part(shell, dark, x, 0, 1.26, 0.96, 0.97, 0.75)
    part(ring, steel, x, 0, 1.86, 0.94, 0.94, 1)
    part(ring, 0x53ffff, x, 0, 1.96, 0.85, 0.85, 0.14)
    const fan = new T.Group()
    fan.position.set(x, 0, 2)
    hull.add(fan)
    rotors.push(fan)
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4
      part(shell, steel, 0.4 * Math.cos(a), 0.4 * Math.sin(a), 0.02, 0.24, 0.096, 0.058, fan).rotation.z =
        a + 0.35
    }
    part(shell, white, x, 0, 2.06, 0.18, 0.18, 0.12)
    part(box, dark, side * 1.17, -0.96, 0, 0.16, 1.55, 1.56)
    part(box, steel, side * 1.17, -1.74, 0, 0.27, 0.21, 3.39)
    part(box, 0x53ffff, side * 1.17, -1.74, 1.71, 0.2, 0.12, 0.06)
    part(shell, steel, side * 0.95, 1.13, 0, 0.24, 0.24, 1.38)
  }
  return {
    scene,
    update(dt, speed, bank, aspect, time) {
      const distance = Math.max(33, 18 / aspect)
      hull.position.set(0, -0.207 * distance + Math.sin(time * 1.74) * 0.12, -distance)
      hull.rotation.set(0.26, -bank * 0.37, -bank * 0.73)
      rotors.forEach((m, i) => (m.rotation.z += (i ? 1 : -1) * (3 + speed * 0.63) * dt))
    },
    dispose() {
      for (const g of [shell, box, ring, ...paint.values()]) g.dispose()
      scene.clear()
    },
  }
}
