import './scene.mjs'
import assert from 'node:assert/strict'
const { iceCrossing, cores } = await import('../ice-crossing.js')
const { SHAFT_LENGTH, shaftCenter } = await import('../europa-shaft.js')
for (const dt of [1 / 60, 0.05, 0.15]) {
  for (const returning of [false, true]) {
    const log = new Set()
    const f = iceCrossing(log, returning)
    const step = (extra = {}) => f.update(dt, { aspect: 1.7, ...extra })
    assert.equal(f.sample(), undefined)
    for (let t = 0; t < 32 && !f.done; t += dt) {
      step()
      assert.ok(f.camera.position.distanceTo(shaftCenter(f.depth)) <= 5.61)
      assert.ok(Number.isFinite(f.camera.quaternion.x))
      if (!f.ready) continue
      const c = cores[f.index]
      assert.ok(Math.abs(c.depth - f.depth) <= 32)
      assert.equal(f.sample(), c)
      assert.equal(f.sample(), undefined)
    }
    assert.equal(f.done, true)
    assert.equal(f.depth, returning ? 0 : SHAFT_LENGTH)
    assert.deepEqual([...log], returning ? [2, 1, 0] : [0, 1, 2])
    f.dispose()
  }
  const log = new Set()
  const f = iceCrossing(log)
  const step = (extra = {}) => f.update(dt, { aspect: 0.47, ...extra })
  for (let t = 0; t < 10 && f.depth < 94; t += dt) step()
  assert.equal(f.index, 1)
  f.paused = true
  const depth = f.depth
  for (let t = 0; t < 1.2; t += dt) step({ right: -1, vertical: -1 })
  assert.equal(f.depth, depth)
  assert.equal(f.guide, false)
  assert.ok(f.offset.length() <= 5.61)
  f.reverse()
  assert.equal(f.index, 0)
  assert.equal(f.ready, false)
  f.guide = true
  for (let t = 0; t < 12 && !f.done; t += dt) {
    step()
    if (f.ready) f.sample()
  }
  assert.deepEqual([...log], [0])
  assert.equal(f.done, true)
  f.dispose()
}
console.log('PASS guided down/up, manual override, hold, reversal and missed ice recovery at 3 timesteps')
const focus = iceCrossing(new Set())
for (const i of [2, 0, 1]) {
  focus.locate(i)
  for (let t = 0; t < 10 && !focus.paused; t += 0.05) focus.update(0.05, { boost: true, aspect: 1 })
  assert.equal(focus.paused, true)
  for (let n = 0; n < 20; n++) focus.update(0.05, { aspect: 1 })
  assert.equal(focus.sample(), cores[i])
}
focus.dispose()
console.log('PASS direct journal stops under boost, both directions')
