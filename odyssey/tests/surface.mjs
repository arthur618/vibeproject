// Exercise the same geometry and movement code as the game, without a GPU.
// Node >=22.15 resolves the browser import map with a synchronous hook.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three')
      return { url: new URL('../three.module.js', import.meta.url).href, shortCircuit: true }
    return next(specifier, context)
  },
})
const { createSurface } = await import('../surface.js')
const { Texture } = await import('three')
const sky = new Texture()
const ids = [
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'phobos',
  'ceres',
  'io',
  'europa',
  'titan',
  'enceladus',
  'titania',
  'triton',
  'pluto',
]
for (const id of ids) {
  const found = new Set()
  const site = createSurface({ id }, found, sky)
  try {
    const cycle = Array.from({ length: 4 }, () => site.update(1 / 30, { weatherCycle: true }).weather)
    assert.equal(new Set(cycle).size, 3, id)
    assert.equal(cycle[0], cycle[3], id)
    let yaw = 0
    for (let i = 0; i < 3; i++) {
      let signal = site.update(0, { yaw })
      for (let n = 0; n < 400 && signal.distance >= 4.9; n++) {
        yaw += signal.bearing
        for (let f = 0; f < 2; f++)
          signal = site.update(1 / 30, { forward: 1, yaw, boost: true, jump: n % 52 === 0 })
      }
      assert.ok(signal.distance < 4.9, id + ' relic ' + i)
      found.add(signal.index)
    }
    assert.equal(site.update(0, {}).index, -1, id)
    if (id === 'mars' || id === 'titan') {
      let status
      for (let step = 0; step < 100; step++) {
        status = site.update(0.08, { hover: true, boost: true, forward: 1 })
        assert.ok(Number.isFinite(status.altitude) && status.altitude >= 0, id + ' terrain clearance')
      }
      assert.ok(status.z < -650, id + ' world traversal')
      for (let step = 0; step < 48; step++) status = site.update(0.08, {})
      assert.equal(status.altitude, 0, id + ' landing')
    }
    // Finish the last jump and coast to rest before comparing fixed poses.
    for (let n = 0; n < 64; n++) site.update(0.08, {})
    // The flight path must not displace the pilot or the collectibles.
    for (const hover of [false, true]) {
      let previous = Infinity
      const track = []
      const start = site.update(0, { hover, approach: 1 })
      for (let i = 20; i >= 0; i--) {
        const state = site.update(0, { hover, approach: i / 20 })
        assert.ok(state.altitude <= previous + 1e-5, id + ' glide should descend')
        assert.equal(state.x, start.x)
        assert.equal(state.z, start.z)
        previous = state.altitude
        track[i] = site.camera.position.clone()
      }
      assert.ok(Math.abs(previous - (hover ? 17 : 0)) < 1, id + ' arrival height')
      for (let i = 0; i <= 20; i++) {
        site.update(0, { hover, approach: i / 20 })
        assert.ok(site.camera.position.distanceTo(track[i]) < 1e-5, id + ' retrace')
      }
    }
    const fly = (steps, input = {}) => {
      let current
      for (let i = 0; i < steps; i++) current = site.update(0.05, { hover: true, ...input })
      return current
    }
    const closeTo = (value, expected) =>
      assert.ok(Math.abs(value - expected) < 0.1, id + ' altitude ' + value + ' vs ' + expected)
    closeTo(fly(24, { boost: true }).altitude, 17)
    const up = fly(18, { vertical: 1 })
    assert.ok(up.climbRate > 1 && up.speed > 1 && up.altitude > 26, id + ' climb')
    closeTo(fly(36, { boost: true }).altitude, up.clearance)
    closeTo(fly(130, { setAltitude: 240 }).altitude, 240)
    closeTo(fly(36, { vertical: 1 }).altitude, 260)
    const summit = site.update(0, { hover: true, approach: 1 })
    assert.ok(summit.altitude > 260 && summit.altitude < 310, id + ' high departure')
    const descent = fly(14, { vertical: -1, setAltitude: 240 })
    assert.ok(descent.climbRate < -1 && descent.altitude < 240, id + ' pilot override')
    closeTo(fly(210, { vertical: -1, boost: true }).altitude, 3)
    closeTo(fly(110, { setAltitude: 240 }).altitude, 240)
    const first = site.update(0.05, {})
    assert.ok(first.descendingToLand && first.altitude > 235, id + ' soft landing')
    const cancel = fly(8)
    assert.ok(cancel.altitude > 230 && !cancel.descendingToLand, id + ' abort landing')
    closeTo(fly(110, { hover: false }).altitude, 0)
    closeTo(fly(35).altitude, 17)
    console.log('PASS', id, found.size, 'relics', cycle.slice(0, 3).join(' / '))
  } finally {
    site.dispose()
    assert.equal(site.scene.children.length, 0, id + ' scene cleanup')
  }
}
sky.dispose()
