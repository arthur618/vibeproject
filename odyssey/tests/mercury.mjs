import './scene.mjs'
import assert from 'node:assert/strict'
const { Texture } = await import('three')
const { createSurface } = await import('../surface.js')
const { startTour } = await import('../surface-tour.js')
const { locateIce } = await import('../mercury-ice.js')

for (const dt of [1 / 60, 0.05, 0.08]) {
  const log = new Set()
  const site = createSurface(
    { id: 'mercury' },
    new Set([0, 1, 2]),
    new Texture(),
    null,
    new Set(),
    new Set(),
    log,
  )
  let yaw = 0,
    pitch = 0
  let state = site.update(0, { hover: true, approach: 1 })
  state = site.update(0, { hover: true })
  assert.ok(!site.frost.drill(state.coldTrap, site.camera.position))
  let min = Infinity
  function fly(guide) {
    for (let t = 0; t < 45; t += dt) {
      const cmd = guide(dt, state, yaw, pitch)
      yaw = cmd.yaw
      pitch = cmd.pitch
      state = site.update(dt, {
        hover: true,
        yaw,
        pitch,
        touring: true,
        setAltitude: cmd.clearance,
        forward: cmd.forward,
      })
      min = Math.min(min, state.altitude)
      if (cmd.done) return t
    }
    assert.fail('Failed to reach ice')
  }
  const arrival = fly(startTour('mercury'))
  for (const id of [0, 2, 1]) {
    if (id !== 0) {
      site.frost.select(id)
      fly(locateIce(id))
    }
    const ice = state.coldTrap
    assert.equal(ice.id, id)
    assert.ok(ice.ready && ice.horizontal <= 24 && Math.abs(ice.delta) < 19)
    assert.ok(site.frost.drill(ice, site.camera.position))
    assert.ok(!site.frost.drill(ice, site.camera.position))
    let ticks = 0
    do {
      assert.ok(!log.has(id))
      state = site.update(dt, { hover: true, yaw, pitch })
      assert.ok(++ticks * dt < 4.3)
    } while (state.coldTrap.drilling)
    assert.ok(ticks * dt >= 4.2 - 1e-6)
    assert.equal(state.coldTrap.finished, id)
    assert.ok(!site.frost.drill(ice, site.camera.position))
    assert.equal(site.update(0, { hover: true }).coldTrap.finished, -1)
  }
  assert.ok(min > 3)
  assert.equal(state.coldTrap.id, -1)
  assert.deepEqual([...log], [0, 2, 1])
  site.dispose()
  console.log('PASS Mercury', dt, 'arrival', arrival.toFixed(2), 'minimum', min.toFixed(2), [...log])
}
