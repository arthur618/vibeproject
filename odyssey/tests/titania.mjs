import './scene.mjs'
import assert from 'node:assert/strict'
const { Texture } = await import('three')
const { createSurface } = await import('../surface.js')
const { startTour } = await import('../surface-tour.js')
const { messinaX } = await import('../titania-terrain.js')
const site = createSurface({ id: 'titania' }, new Set(), new Texture())
let yaw = 0,
  pitch = 0,
  state = site.update(0, { hover: true, approach: 1 })
state = site.update(0, { hover: true })
assert.equal(site.soundFault(), undefined)

for (const dt of [0.05, 0.08, 1 / 60]) {
  const guide = startTour('titania')
  const records = [],
    spans = [0, 0, 0],
    times = []
  let progress = 0,
    minimum = Infinity,
    maxOffset = 0,
    t = 0
  for (; t < 55; t += dt) {
    const cmd = guide(dt, state, yaw, pitch)
    assert.ok(cmd.progress >= progress)
    progress = cmd.progress
    yaw = cmd.yaw
    pitch = cmd.pitch
    state = site.update(dt, {
      yaw,
      pitch,
      hover: true,
      touring: true,
      forward: cmd.forward,
      setAltitude: cmd.clearance,
    })
    if (!cmd.returning) {
      minimum = Math.min(minimum, state.altitude)
      maxOffset = Math.max(maxOffset, Math.abs(messinaX(state.z) - state.x))
      const f = state.fault
      if (f.range <= 39) spans[f.id] += dt
      if (f.ready && !times[f.id]) {
        times[f.id] = t
        assert.equal(site.soundFault().active, true)
        assert.equal(site.soundFault(), undefined)
      }
      if (f.finished >= 0) {
        records.push(f.finished)
        assert.ok(t - times[f.finished] > 0.91)
      }
      assert.equal(f.missed, false)
    }
    if (cmd.done) break
  }
  console.log(
    'PASS',
    dt,
    'seconds',
    t.toFixed(2),
    'clearance',
    minimum.toFixed(2),
    'track error',
    maxOffset.toFixed(2),
    'windows',
    spans.map((v) => v.toFixed(2)),
  )
  assert.equal(progress, 100)
  assert.deepEqual(records, [0, 1, 2])
  assert.ok(spans.every((v) => v > 4))
  assert.ok(minimum > 4)
  assert.ok(maxOffset < 7)
  assert.ok(Math.hypot(state.x - 12, state.z + 360) < 5)
  assert.ok(Math.abs(state.altitude - 107) < 3)
}
site.dispose()
assert.equal(site.scene.children.length, 0)

// Climb under the bridge, then restart the survey. A route that waits
// to clear the roof before moving horizontally would deadlock here.
const flight = createSurface({ id: 'titania' }, new Set(), new Texture())
state = flight.update(0, { hover: true, approach: 1 })
const move = (input) => (state = flight.update(0.05, { hover: true, ...input }))
for (let i = 0; i < 26; i++) move({ forward: 1 })
for (let i = 0; i < 60; i++) move({ vertical: 1 })
assert.ok(state.underBridge && state.altitude < 55)
const restart = startTour('titania')
yaw = 0
pitch = 0
for (let i = 0; i < 360; i++) {
  const cmd = restart(0.05, state, yaw, pitch)
  yaw = cmd.yaw
  pitch = cmd.pitch
  move({ yaw, pitch, forward: cmd.forward, setAltitude: cmd.clearance })
  if (!cmd.returning && state.fault.ready) break
}
assert.ok(state.fault.ready)
assert.equal(flight.soundFault().active, true)
let missed = false
for (let i = 0; i < 80; i++) {
  move({ yaw: Math.PI, forward: 1, boost: true })
  assert.equal(state.fault.finished, -1)
  missed ||= state.fault.missed
}
assert.ok(missed)
flight.dispose()
console.log('PASS bridge restart and lost return at boost speed')
