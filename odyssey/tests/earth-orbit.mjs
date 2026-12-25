import './scene.mjs'
import assert from 'node:assert/strict'
const T = await import('three')
const { earthHome, earthOrbit, earthStops } = await import('../earth-orbit.js')
const { byId } = await import('../universe.js')
const home = earthHome()
const newOrbit = () => earthOrbit(home, Math.atan2(-home.x, home.z), -Math.asin(home.y / home.length()), 0)
const attitude = (leg) => new T.Quaternion().setFromEuler(new T.Euler(leg.pitch, -leg.yaw, leg.roll, 'YXZ'))

// Restarting on the far side used to reverse the camera at the antipode.
function rejoin(start) {
  const route = earthOrbit(start.pos, start.yaw, start.pitch, start.roll)
  let prev = attitude(start),
    p = start.pos.clone()
  for (let j = 0; j < 100; j++) {
    const leg = route.update(0.05, 0, false)
    const next = attitude(leg)
    assert.ok(prev.angleTo(next) < 0.2)
    assert.ok(p.distanceTo(leg.pos) < 0.3)
    assert.ok(leg.pos.length() > 1.08)
    p.copy(leg.pos)
    prev = next
  }
}

for (const [dt, boost] of [
  [1 / 60, false],
  [0.05, false],
  [0.08, true],
]) {
  const orbit = newOrbit()
  let p = home.clone(),
    q = attitude(orbit.update(0, 0, false)),
    min = Infinity
  const step = dt * (boost ? 2.4 : 1)
  for (let i = 1; i <= Math.ceil(38 / step) + 1; i++) {
    const leg = orbit.update(dt, 0, boost),
      now = attitude(leg)
    assert.ok(leg.pos.distanceTo(p) < step * 1.25)
    assert.ok(q.angleTo(now) < step * 1.1)
    min = Math.min(min, leg.pos.length())
    q = now
    p.copy(leg.pos)
    if (dt === 0.05) rejoin(leg)
    if (leg.done) break
  }
  assert.ok(min > 1.08 && min < 1.09)
  assert.ok(home.distanceTo(p) < 1e-6)
  console.log('orbit', dt, boost, 'min radius', min)
}

const orbit = newOrbit()
for (const index of [4, 0, 2, 1, 3]) {
  orbit.visit(index)
  assert.equal(orbit.destination, index)
  let leg
  for (let i = 0; i < 230 && !orbit.paused; i++) leg = orbit.update(0.05, 0, false)
  assert.ok(orbit.paused)
  assert.equal(leg.time, earthStops[index][1])
  assert.equal(orbit.destination, -1)
  const pos = leg.pos.clone()
  assert.equal(orbit.update(1, 0, true).pos.distanceTo(pos), 0)
  const sun = byId.sun.pos.clone().sub(byId.earth.pos).divideScalar(byId.earth.r)
  if (index === 0) assert.ok(pos.dot(sun) > 0)
  if (index === 1) assert.ok(pos.dot(sun) < 0)
  if (index === 3) {
    const clearance = pos.clone().negate().angleTo(sun.clone().sub(pos)) - Math.asin(1 / pos.length())
    assert.ok(clearance > 0 && clearance < 0.07)
    for (const aspect of [0.46, 1.78]) {
      const camera = new T.PerspectiveCamera(55, aspect, 0.001, 1000)
      camera.position.copy(pos)
      camera.quaternion.copy(attitude(leg))
      camera.updateMatrixWorld()
      const point = sun.clone().project(camera)
      assert.ok(Math.abs(point.x) < 0.3 && Math.abs(point.y) < 0.6 && point.z < 1)
    }
  }
  orbit.hold()
  assert.ok(orbit.update(0.05, 0, false).time > leg.time)
}
console.log('PASS rejoin, stops in both directions, hold, day/night, sunrise framing')
