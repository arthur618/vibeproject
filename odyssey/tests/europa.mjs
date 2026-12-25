import './scene.mjs'
import assert from 'node:assert/strict'
const { createOcean, vents } = await import('../europa-ocean.js')
for (const dt of [1 / 60, 0.05, 0.08]) {
  const log = new Set()
  const sea = createOcean(log)
  let yaw = 0,
    pitch = -0.15,
    state = sea.update(0, { yaw, pitch, aspect: 1 }),
    t = 0
  assert.equal(sea.sample(), undefined)
  const step = (extra) => {
    state = sea.update(dt, { yaw, pitch, aspect: 1.8, ...extra })
    t += dt
    assert.ok(state.altitude >= 2.99 && Number.isFinite(state.speed))
  }
  for (let i = 0; i < 3; i++) {
    const guide = sea.course()
    for (let s = 0; s < 25; s += dt) {
      const input = guide(dt, state, yaw, pitch)
      yaw = input.yaw
      pitch = input.pitch
      step(input)
      if (input.done) break
    }
    console.log(
      dt,
      i,
      t.toFixed(2),
      state.distance.toFixed(1),
      sea.camera.position.toArray().map((n) => n.toFixed(2)),
    )
    assert.ok(state.distance < 17 && t < 35)
    assert.equal(sea.sample(), vents[i])
    step({ weatherCycle: true })
  }
  assert.equal(log.size, 3)
  assert.equal(state.weather, '热成像')
  for (let j = 0; j < 2000; j++) {
    yaw += dt * 0.29
    step({ vertical: j % 130 < 65 ? 1 : -1, forward: 1, boost: true })
  }
  sea.dispose()
}
