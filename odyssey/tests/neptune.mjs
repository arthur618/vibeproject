import './scene.mjs'
import assert from 'node:assert/strict'
const { createDescent } = await import('../descent.js')
const { byId } = await import('../universe.js')
const { profiles } = await import('../strata.js')
const { bandAt, diamondCourse } = await import('../diamond-flight.js')
const el = (id) => document.getElementById(id)

for (const dt of [1 / 60, 0.05, 0.08, 0.22]) {
  const storms = new Set(['jupiter']),
    cores = new Set(),
    gems = new Set(),
    samples = new Set([2])
  let writes = 0
  const game = createDescent(
    byId.neptune,
    profiles.neptune,
    samples,
    () => writes++,
    storms,
    new Set(),
    cores,
    null,
    gems,
  )
  let yaw = 0,
    pitch = -0.36
  const pos = game.camera.position
  function step(input = {}) {
    const result = game.update(dt, {
      yaw,
      pitch,
      aspect: dt === 0.08 ? 0.46 : 1.8,
      forward: 0,
      vertical: 0,
      ...input,
    })
    yaw = result.yaw
    pitch = result.pitch
    game.hud()
    assert.ok(Number.isFinite(yaw + pitch + result.speed) && !result.surfaceReached)
  }
  function run(outbound) {
    game.toggleChase()
    const windows = [0, 0, 0]
    const prev = pos.clone()
    for (let t = 0; t < 43; t += dt) {
      step()
      assert.ok(prev.distanceTo(pos) / dt < 110)
      assert.ok((pos.y - prev.y) * (outbound ? 1 : -1) >= -1e-5)
      prev.copy(pos)
      if (el('slowStorm').hidden) break
      assert.equal(el('stormAction').textContent, '手动接管')
      const i = bandAt(-pos.y / 1250)
      if (i === -1) continue
      windows[i] += dt
      if (!gems.has(i) && (outbound || i !== 1)) {
        assert.match(el('verb').textContent, /^捕获/)
        assert.equal(el('action').disabled, false)
        game.interact()
        assert.ok(gems.has(i))
      }
    }
    assert.ok(windows.every((t) => t >= (outbound ? 2.2 : 3.2)))
    assert.ok(el('slowStorm').hidden)
    console.log(
      dt,
      outbound ? 'up' : 'down',
      windows.map((v) => v.toFixed(2)),
    )
  }
  try {
    run(false)
    assert.equal(game.km, 24622)
    assert.deepEqual([...storms], ['jupiter', 'neptune'])
    assert.deepEqual([...cores], ['neptune'])
    assert.deepEqual([...gems], [0, 2])
    run(true)
    assert.ok(pos.length() < 1e-6)
    assert.deepEqual([...gems], [0, 2, 1])
    assert.equal(writes, 5)
    game.toggleChase()
    assert.equal(game.interact(), 'journal')
    game.slowStorm()
    for (let t = 0; t < 6; t += dt) step()
    assert.match(el('mode').textContent, /俯瞰暗斑.*⅙/)
    step({ turning: true })
    assert.ok(el('slowStorm').hidden)
    game.interact()
    for (let t = 0; t < 2; t += dt) step()
    assert.deepEqual([...samples], [2, 0])
    assert.equal(writes, 6)
  } finally {
    game.dispose()
  }
}
for (const depth of [0.09, 0.44, 0.6, 0.84, 0.99]) {
  const fly = diamondCourse(178, -312, depth)
  let p = fly(0, 17, -0.3)
  assert.equal(p.x, 178)
  assert.equal(p.depth, depth)
  while (!p.arrived) {
    const q = fly(0.05, p.yaw, p.pitch)
    assert.ok(Math.abs(q.yaw - p.yaw) < 0.1 && Math.abs(q.depth - p.depth) < 0.006)
    p = q
  }
  assert.equal(p.depth, depth >= 0.84 ? 0 : 1)
}
