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
const { tours, startTour } = await import('../surface-tour.js')
const { Raycaster, Texture } = await import('three')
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
// A still image can miss a split-second collision. Test every segment
// of the camera path through the solid arch, including at the dt ceiling.
for (const id of ['mars', 'europa']) {
  for (const dt of [1 / 30, 0.08]) {
    const site = createSurface({ id }, new Set(), sky)
    const rocks = site.scene.getObjectByName('outcrops')
    const ray = new Raycaster()
    const guide = startTour(id)
    let yaw = 0,
      pitch = 0
    let state = site.update(0, { hover: true, approach: 1 })
    state = site.update(0, { hover: true })
    for (let n = 0; n < 180 && state.z > -88; n++) {
      const old = site.camera.position.clone()
      const controls = guide(dt, state, yaw, pitch)
      yaw = controls.yaw
      pitch = controls.pitch
      state = site.update(dt, {
        hover: true,
        forward: controls.forward,
        yaw,
        pitch,
        setAltitude: controls.clearance,
      })
      ray.ray.origin.copy(old)
      ray.ray.direction.subVectors(site.camera.position, old).normalize()
      ray.far = old.distanceTo(site.camera.position)
      assert.equal(ray.intersectObject(rocks, false).length, 0, id + ' crossed arch mesh')
    }
    assert.ok(state.z <= -88, id + ' failed to clear gate')
    site.dispose()
    console.log('PASS arch', id, dt)
  }
}
for (const id of ids) {
  const found = new Set()
  const site = createSurface({ id }, found, sky)
  try {
    const count = id === 'earth' ? 4 : 3
    const cycle = Array.from({ length: count + 1 }, () => site.update(1 / 30, { weatherCycle: true }).weather)
    assert.equal(new Set(cycle).size, count, id)
    assert.equal(cycle[0], cycle[count], id)
    if (id === 'earth') {
      assert.deepEqual(cycle, ['极昼晴空', '阵雪', '暴风雪', '极光夜', '极昼晴空'])
      for (let i = 0; i < 340; i++) {
        const state = site.update(0.08, { touring: true })
        assert.equal(state.weather, '极光夜')
      }
      assert.equal(site.update(0.04, { touring: true, weatherCycle: true }).weather, '极昼晴空')
      assert.equal(site.update(0.04, { touring: true }).weather, '极昼晴空')
      for (let i = 0; i < 301; i++) site.update(0.08, {})
      assert.equal(site.update(0, {}).weather, '阵雪')
    }
    // Hold ground position through a vertical climb. A lock follows the
    // same beacon even after crossing into another beacon's search area.
    const low = site.update(0, { hover: true, approach: 1 })
    assert.equal(low.index, 0)
    for (let step = 0; step < 64; step++) {
      const high = site.update(0.08, { hover: true, setAltitude: 260 })
      assert.equal(high.index, low.index, id + ' vertical target')
      assert.equal(high.horizontal, 21)
    }
    const pin = site.update(0, { hover: true, pin: 1 })
    assert.equal(pin.index, 1)
    assert.ok(pin.pinned)
    for (let n = 0; n < 90; n++) assert.equal(site.update(0.08, {}).index, 1)
    const unlock = site.update(0, { pin: -1 })
    assert.equal(unlock.index, 0)
    assert.ok(!unlock.pinned)
    let yaw = 0
    for (let i = 0; i < 3; i++) {
      let signal = site.update(0, { yaw })
      for (let n = 0; n < 400 && signal.distance >= 4.9; n++) {
        yaw += signal.bearing
        for (let f = 0; f < 2; f++)
          signal = site.update(1 / 30, { forward: 1, yaw, boost: true, jump: n % 52 === 0 })
      }
      assert.ok(signal.distance < 4.9, id + ' relic ' + i)
      site.update(0, { pin: signal.index })
      found.add(signal.index)
      assert.ok(!site.update(0, {}).pinned)
    }
    assert.equal(site.update(0, {}).index, -1, id)
    if (tours[id]) {
      // Start away from camp with an arbitrary heading and all relics gone.
      let state = site.update(0, { hover: true, yaw })
      let pitch = 0
      const guide = startTour(id)
      const dt = 0.05
      let finished = false
      let minAltitude = Infinity
      let lastProgress = -1
      for (let step = 0; step < 850; step++) {
        const control = guide(dt, state, yaw, pitch)
        assert.ok(control.progress >= lastProgress)
        lastProgress = control.progress
        yaw = control.yaw
        pitch = control.pitch
        state = site.update(dt, {
          yaw,
          pitch,
          hover: true,
          forward: control.forward,
          setAltitude: control.clearance,
          touring: true,
        })
        // A water launch begins at zero. Check the low pass once the
        // controller starts moving along the route, after the vertical lift.
        if (id === 'earth') {
          assert.ok(state.altitude >= 0)
          if (control.forward > 0) assert.ok(state.altitude > 5, 'fjord clearance ' + state.altitude)
        }
        minAltitude = Math.min(minAltitude, state.altitude)
        if (control.done) {
          if (id === 'earth') {
            assert.equal(state.weather, '极光夜')
          }
          assert.equal(control.progress, 100)
          const [x, north, h] = tours[id].path.at(-1)
          assert.ok(Math.hypot(x - state.x, north + state.z) < 6 && Math.abs(h - state.altitude) < 3)
          console.log('TOUR', id, step * dt, 's, minimum clearance', minAltitude.toFixed(1))
          finished = true
          break
        }
      }
      assert.ok(finished, id + ' tour never completed')
    }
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
    console.log('PASS', id, found.size, 'relics', cycle.slice(0, count).join(' / '))
  } finally {
    site.dispose()
    assert.equal(site.scene.children.length, 0, id + ' scene cleanup')
  }
}
// Enter the inlet at skimming height and leave the ship over water.
// Drift, bob and wake must end when the pilot lifts off.
{
  const coast = createSurface({ id: 'earth' }, new Set(), sky)
  const step = (count, input) => {
    let state
    for (let i = 0; i < count; i++) state = coast.update(0.08, input)
    return state
  }
  try {
    const hover = { hover: true, setAltitude: 3 }
    step(15, { ...hover, forward: 1 })
    step(20, hover)
    const afloat = step(24, {})
    assert.ok(afloat.floating && afloat.altitude === 0)
    const eye = coast.camera.position.y
    const cruising = step(10, { forward: 1 })
    assert.ok(cruising.floating && cruising.speed > 3 && cruising.speed < 4)
    assert.ok(Math.abs(eye - coast.camera.position.y) > 0.001)
    assert.ok(coast.camera.position.y + 1.2 > 1)
    const water = coast.scene.children.find((m) => m.material?.defines?.FJORD)
    const { waves, time } = water.material.uniforms
    assert.ok(waves.value.some((w) => w.w > 0 && time.value - w.z < 0.45))
    const lifted = step(36, hover)
    assert.ok(!lifted.floating && Math.abs(lifted.altitude - 3) < 0.1)
    assert.ok(waves.value.every((w) => time.value - w.z > 2.1))
    console.log('PASS Earth float, wake, speed and liftoff')
  } finally {
    coast.dispose()
  }
}
// These two headings hit the old camp spires. A fast frame must not
// step through a ridge even when the next sampled position clears it.
for (const yaw of [-0.65, 0.65]) {
  for (const boost of [false, true]) {
    const inlet = createSurface({ id: 'earth' }, new Set(), sky)
    try {
      const ray = new Raycaster()
      const rocks = inlet.scene.getObjectByName('outcrops')
      inlet.update(0, { hover: true, approach: 1 })
      inlet.update(0, { hover: true, yaw })
      const eye = inlet.camera.position
      for (let i = 0; i < (boost ? 19 : 39); i++) {
        ray.ray.origin.copy(eye)
        inlet.update(0.08, { hover: true, yaw, forward: 1, setAltitude: 3, boost })
        ray.ray.direction.subVectors(eye, ray.ray.origin).normalize()
        ray.far = eye.distanceTo(ray.ray.origin)
        assert.equal(ray.intersectObject(rocks, false).length, 0, 'headland crossing ' + yaw)
      }
    } finally {
      inlet.dispose()
    }
  }
}
console.log('PASS Earth headlands, manual and boosted')
sky.dispose()
