import './scene.mjs'
import assert from 'node:assert/strict'
const { createDescent } = await import('../descent.js')
const { profiles } = await import('../strata.js')
const { byId } = await import('../universe.js')
const { crossing, solarGates } = await import('../solar-route.js')

const [first] = solarGates
assert.ok(crossing(first, 0, -165, 0.13, 0, -180, 0.14))
assert.ok(crossing(first, 0, -185, 0.14, 0, -170, 0.13))
assert.ok(!crossing(first, 0, -170, 0.13, 0, -160, 0.12))
assert.ok(!crossing(first, 70, -150, 0.13, 70, -200, 0.13))
assert.ok(!crossing(first, 0, -150, 0.4, 0, -200, 0.4))
function fly(dt, mode) {
  let saves = 0,
    yaw = 0,
    pitch = 0
  const passes = new Set(),
    samples = new Set([2]),
    storms = new Set(['jupiter'])
  const dive = createDescent(byId.sun, profiles.sun, samples, () => saves++, storms, passes)
  const pos = dive.camera.position
  const tick = (input = {}) => {
    const result = dive.update(dt, { yaw, pitch, aspect: 16 / 9, forward: 0, vertical: 0, ...input })
    yaw = result.yaw
    pitch = result.pitch
    assert.ok(Number.isFinite(pos.length() + yaw + pitch + result.speed) && !result.surfaceReached)
    return result
  }
  try {
    if (mode === 'direct' || mode === 'boost' || mode === 'level') {
      for (let t = 0; pos.z > -190 && t < 10; t += dt) {
        const prev = pos.clone()
        const { speed } = tick({ forward: 1, boost: mode === 'boost', level: mode === 'level' })
        if (t > 1) assert.ok(Math.abs(prev.distanceTo(pos) / dt - speed) < 1e-6)
      }
      assert.ok(pos.z <= -190)
      assert.deepEqual([...passes], mode === 'level' ? [] : [0])
      if (mode === 'level') assert.equal(pos.y, 105)
      else {
        // At the heading shown to the player, a level flight still passes
        // through the second arch after a short reaction delay.
        yaw = -Math.PI / 12
        for (let t = 0; t < 13 && !passes.has(1); t += dt) {
          tick({ forward: 1, level: true, boost: mode === 'boost' })
        }
        assert.deepEqual([...passes], [0, 1])
        for (let t = 0; t < 23 && dive.index < 5; t += dt) tick({ forward: 1 })
        assert.equal(dive.index, 5)
      }
    } else {
      if (mode === 'deep') {
        yaw = 1.7
        pitch = -0.6
        for (let t = 0; t < 10; t += dt) tick({ vertical: 1, forward: 1, boost: true })
        assert.equal(dive.index, 5)
      }
      dive.toggleStorm()
      tick()
      tick({ turning: true })
      assert.equal(tick().speed, 0)
      for (let n = 0; n < 2; n++) {
        dive.toggleStorm()
        let arrived = false
        for (let t = 0; t < 45; t += dt) {
          if (tick().speed < 0.001 && pos.z < -650) {
            arrived = true
            break
          }
        }
        assert.ok(arrived, mode + ' ' + dt)
        assert.ok(pos.y > 95 && Math.cos(yaw) < -0.91)
        assert.deepEqual([...passes], [0, 1])
      }
    }
    assert.equal(saves, passes.size)
    assert.deepEqual([...samples], [2])
    assert.deepEqual([...storms], ['jupiter'])
  } finally {
    dive.dispose()
    assert.equal(dive.scene.children.length, 0)
  }
}
for (const mode of ['direct', 'boost', 'level', 'auto', 'deep']) {
  for (const dt of [1 / 60, 1 / 30, 0.08, 0.16, 0.22]) fly(dt, mode)
  console.log('PASS', mode)
}
