import './scene.mjs'
import assert from 'node:assert/strict'
const { Scene, Vector3, Group, PerspectiveCamera } = await import('three')
const { planeCrossing, ringCourse } = await import('../ring-course.js')
const { createRingIce } = await import('../ring-ice.js')
const scene = new Scene()
const ice = createRingIce(scene, new Vector3(0.78, 0.49, 0.39).normalize())
const camera = new PerspectiveCamera(63, 1.76, 0.08, 4100)
const saturn = { pos: new Vector3(0, 0, 0), r: 100, mesh: new Group() }
saturn.mesh.rotation.set(0.31, 0, 0.31, 'ZXY')
const point = (x, y) => new Vector3(x, y, 0).applyQuaternion(saturn.mesh.quaternion)
for (const [r, zone] of [
  [158, 2],
  [197, 1],
  [212, 0],
  [240, null],
  [140, null],
]) {
  for (const dy of [-20, 20]) {
    const start = planeCrossing(point(r, dy), point(r, -dy), saturn)
    if (zone === null) {
      assert.equal(start, null)
      continue
    }
    assert.equal(Math.sign(start.y), Math.sign(dy))
    const t = ringCourse(start, new Set(), () => {}, ice.avoid)
    assert.equal(t.update(0.08, {}).zone, zone)
  }
}
console.log('PASS tilted orbital plane, entry from either face and missed crossings')
for (const dt of [1 / 60, 1 / 30, 0.08]) {
  const found = new Set(),
    records = []
  const course = ringCourse(null, found, (i) => records.push(i), ice.avoid)
  course.scan()
  let low = Infinity,
    t = 0,
    a
  for (; t < 32; t += dt) {
    a = course.update(dt, {})
    low = Math.min(low, a.altitude)
    assert(!ice.avoid(course.position.clone()))
    assert(a.speed <= 65)
    if (a.end) break
  }
  assert(a.end && a.eclipse === 1 && a.altitude === 80)
  assert(low < -13)
  assert.deepEqual(records, [0, 1, 2])
  assert(!a.detector)
  console.log('PASS', dt, 'tour', t.toFixed(2), 's, minimum height', low.toFixed(1), 'm')
  course.light()
  for (let j = 0; j < 3; j += dt) a = course.update(dt, {})
  assert.equal(a.eclipse, 0)
  course.toggle()
  for (let j = 0; j < 18; j += dt) a = course.update(dt, {})
  assert(a.guided && !a.joining && a.progress > 100)
  a = course.update(dt, { forward: 1 })
  assert(!a.guided)
}
const probe = ringCourse(null, new Set(), () => assert.fail('premature observation'), ice.avoid)
probe.cancel()
probe.scan()
for (let i = 0; i < 20; i++) probe.update(0.08, {})
probe.scan()
probe.level()
for (let i = 0; i < 80; i++) probe.update(0.08, {})
assert(Math.abs(probe.position.y) < 0.1)
probe.level()
for (let i = 0; i < 80; i++) probe.update(0.08, {})
assert(Math.abs(probe.position.y - 95) < 0.1)
console.log('PASS observation height, on/off and level controls')
let hits = 0
for (let i = 0; i < 24; i++) {
  const heading = (i * Math.PI) / 12
  const s = ringCourse(new Vector3(0, 0, -164), new Set(), () => {}, ice.avoid)
  let a
  for (let k = 0; k < 64; k++) {
    a = s.update(0.08, { forward: 1, boost: true, yaw: heading })
    if (a.hit) hits++
    assert(!ice.avoid(s.position.clone()), 'camera inside ice')
    if (k % 12 === 0) {
      camera.position.copy(s.position)
      camera.rotation.set(0, -heading, 0, 'YXZ')
      ice.update(k * 0.08, camera, i % 2 ? 'low' : 'high', 1, true)
      scene.traverse((obj) => {
        if (obj.geometry?.isInstancedBufferGeometry)
          assert(obj.geometry.instanceCount <= obj.geometry.attributes.rock.count)
      })
    }
  }
  s.toggle()
  for (let k = 0; k < 360; k++) {
    a = s.update(0.08, {})
    if (!a.joining) break
  }
  assert(!a.joining, 'failed to rejoin at heading ' + heading)
}
assert(hits > 0)
console.log('PASS 24 boosted departures and rejoins, collision frames', hits)
ice.dispose()
assert(!scene.children.length)
