import './scene.mjs'
import assert from 'node:assert/strict'
const { Texture } = await import('three')
const { createSurface } = await import('../surface.js')
const { approachGeyser, rideGeyser, geysers } = await import('../triton-flight.js')
const site = createSurface({ id: 'triton' }, new Set(), new Texture())
let yaw = 0,
  pitch = 0,
  state = site.update(0, { hover: true, approach: 1 })
state = site.update(0, { hover: true })
assert.ok(!state.fountain.ready)
for (const dt of [1 / 60, 0.05, 0.08]) {
  const recorded = []
  for (const id of [0, 1, 2]) {
    let peak = 0,
      minimum = Infinity
    for (const ride of [false, true]) {
      const guide = (ride ? rideGeyser : approachGeyser)(id)
      let t = 0,
        progress = 0
      for (; t < 38; t += dt) {
        const cmd = guide(dt, state, yaw, pitch)
        assert.ok(cmd.progress >= progress)
        progress = cmd.progress
        yaw = cmd.yaw
        pitch = cmd.pitch
        if (cmd.record !== undefined) {
          assert.equal(cmd.record, id)
          assert.ok(ride && state.altitude > geysers[id].height * 0.9)
          recorded.push(cmd.record)
        }
        state = site.update(dt, {
          hover: true,
          yaw,
          pitch,
          forward: cmd.forward,
          right: cmd.right,
          setAltitude: cmd.clearance,
          touring: true,
        })
        minimum = Math.min(minimum, state.altitude)
        peak = Math.max(peak, state.altitude)
        if (cmd.done) break
      }
      assert.ok(t < 38)
      assert.ok(state.fountain.ready)
      assert.equal(state.fountain.id, id)
      assert.ok(Math.abs(state.altitude - 10) < 1.5)
      assert.ok(Math.abs(state.fountain.distance - 21) < 3.1)
      assert.equal(progress, 100)
      if (ride)
        console.log(
          'PASS flight',
          dt,
          id,
          'seconds',
          t.toFixed(2),
          'peak',
          peak.toFixed(2),
          'min',
          minimum.toFixed(2),
        )
    }
    assert.ok(peak >= geysers[id].height + 9)
    assert.ok(minimum > 4)
  }
  assert.deepEqual(recorded, [0, 1, 2])
}
// Launch conditions set the climb ceiling, including when the automatic
// weather cycle changes during the flight.
for (const [weather, limit] of [
  ['氮冰喷流', 148.76],
  ['冰尘', 98.36],
]) {
  const guide = rideGeyser(2, weather)
  let peak = 0,
    count = 0
  for (let i = 0; i < 300; i++) {
    const cmd = guide(0.05, state, yaw, pitch)
    yaw = cmd.yaw
    pitch = cmd.pitch
    if (cmd.record === 2) count++
    state = site.update(0.05, {
      hover: true,
      yaw,
      pitch,
      forward: cmd.forward,
      right: cmd.right,
      setAltitude: cmd.clearance,
    })
    peak = Math.max(peak, state.altitude)
    if (cmd.done) break
  }
  console.log('PASS launch', weather, peak.toFixed(2))
  assert.equal(count, 1)
  assert.ok(Math.abs(peak - limit) < 3)
  assert.ok(state.fountain.ready)
}
site.dispose()
assert.equal(site.scene.children.length, 0)
