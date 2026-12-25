import './scene.mjs'
import assert from 'node:assert/strict'
const { Vector3, Texture } = await import('three')
const { orbitalSun } = await import('../solar-disk.js')
const { sunOrbit } = await import('../sun-orbit.js')
const { ejecta } = await import('../solar-ejection.js')
const sun = orbitalSun('', { value: 0 }, new Texture())
const disk = sun.children[0]
const { regions, euv } = sun.userData
const burst = ejecta(disk, regions[2], euv)
const plume = disk.children.at(-1)
const yAxis = new Vector3(0, 1, 0)
assert.ok(new Vector3(0, 0, 1).applyQuaternion(plume.quaternion).distanceTo(regions[2]) < 1e-6)
assert.ok(burst(0.05, 0.9, true) > 0.8 && plume.visible)
burst(0.05, 1, false)
assert.ok(!plume.visible)
burst(0.05, 9.6, true)
assert.ok(!plume.visible)

for (const [dt, spin, aspect, boost] of [
  [0.08, 0.3, 1.78, false],
  [1 / 30, 7, 0.46, false],
  [1 / 60, 3.9, 2.2, true],
  [0.05, 1.75, 1.6, false],
]) {
  const eye = aspect < 1 ? new Vector3(0, -0.24, 4.7) : new Vector3(-0.6, -0.24, 2.8)
  const route = sunOrbit(eye, spin, 0, 0, 0, regions, aspect)
  const last = eye.clone()
  let flare = Infinity,
    bridge = Infinity,
    low = Infinity,
    far = false,
    done = false
  let angle = spin
  const phases = new Set()
  for (let i = 0; i <= Math.ceil(34 / dt); i++) {
    angle += dt * 0.012
    const leg = route.update(dt, angle, boost)
    const { pos, yaw, pitch, roll, time, phase } = leg
    assert.ok(Number.isFinite(yaw + pitch + roll))
    assert.ok(last.distanceTo(pos) < dt * (boost ? 9 : 3.5), 'jump at ' + time)
    low = Math.min(low, pos.length())
    const local = last.copy(pos).clone().applyAxisAngle(yAxis, -angle)
    flare = Math.min(flare, local.distanceTo(regions[2].clone().multiplyScalar(1.197)))
    bridge = Math.min(bridge, local.distanceTo(regions[0].clone().multiplyScalar(1.116)))
    if (local.z < -1) far = true
    phases.add(phase)
    if (i === 45) {
      route.paused = true
      const hold = route.update(0.08, angle, true)
      assert.equal(hold.pos.distanceTo(last), 0)
      assert.equal(hold.time, time)
      route.paused = false
    }
    if (leg.done) {
      assert.ok(pos.length() > 2.8 && pos.length() < 5)
      assert.equal(roll, 0)
      console.log(
        'PASS orbit',
        dt,
        boost ? 'boost' : 'normal',
        ((i + 1) * dt).toFixed(2),
        low.toFixed(3),
        flare.toFixed(4),
        bridge.toFixed(4),
      )
      done = true
      break
    }
  }
  assert.ok(done && far && low >= 1.115 && low < 1.12 && phases.size === 6)
  assert.ok(flare < 0.016 && bridge < 0.016)
}
// Restart from manual flight, including high latitudes and an arbitrary
// rotation history. The first and last positions remain outside the star.
for (const a of [-3.1, -0.42, 0, 1.85, 3.1]) {
  const eye = new Vector3().setFromSphericalCoords(1.016, 0.2, a)
  const route = sunOrbit(eye, 0, 0.53, -0.8, 0.6, regions, 1)
  assert.ok(route.update(0, 0).pos.distanceTo(eye) < 1e-6)
  for (let i = 0; i < 420; i++) assert.ok(route.update(0.08, i * 0.00096).pos.length() > 1.015)
}
