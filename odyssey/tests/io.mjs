// Exercise the actual surface controller. Markers use measured terrain
// clearance rather than the requested setpoint or a tour timer.
import './scene.mjs'
import assert from 'node:assert/strict'
const { createSurface } = await import('../surface.js')
const { startTour } = await import('../surface-tour.js')
const { Texture, Raycaster } = await import('three')
const { ioSurvey, ioSites } = await import('../io-caldera.js')

const sky = new Texture()
for (const dt of [0.08, 1 / 30, 1 / 60]) {
  const site = createSurface({ id: 'io' }, new Set(), sky)
  const rock = site.scene.getObjectByName('outcrops')
  const ray = new Raycaster()
  const guide = startTour('io')
  let yaw = 0,
    pitch = 0,
    state = site.update(0, { hover: true, approach: 1 })
  const hits = new Set()
  let lowest = Infinity,
    done = false
  const measurements = []
  try {
    for (let t = 0; t < 38; t += dt) {
      const old = site.camera.position.clone()
      const ctl = guide(dt, state, yaw, pitch)
      yaw = ctl.yaw
      pitch = ctl.pitch
      state = site.update(dt, {
        yaw,
        pitch,
        hover: true,
        forward: ctl.forward,
        setAltitude: ctl.clearance,
        touring: true,
      })
      ray.ray.origin.copy(old)
      ray.ray.direction.subVectors(site.camera.position, old).normalize()
      ray.far = old.distanceTo(site.camera.position)
      assert.equal(ray.intersectObject(rock, false).length, 0, 'impact with outcrop')
      if (t > 0.3) lowest = Math.min(lowest, state.altitude)
      const entry = ioSurvey(state, hits)
      if (entry?.inside) {
        measurements.push([entry.site.name, t.toFixed(2), state.altitude.toFixed(1)])
        hits.add(entry.index)
      }
      assert.equal(state.weather, '火山喷发')
      if (ctl.done) {
        done = true
        console.log(dt, t.toFixed(2), lowest.toFixed(2), measurements)
        break
      }
    }
    assert.ok(done && lowest >= 4)
    assert.deepEqual([...hits], [0, 1, 2])
    assert.equal(ioSurvey(state, hits), undefined)
    assert.equal(site.update(dt, { weatherCycle: true, touring: true }).weather, '火山灰')
    assert.equal(site.update(dt, { weatherCycle: true }).weather, '熔岩潮')
    for (const vent of ioSites) {
      const at = { x: vent.x, z: vent.z, heading: 0 }
      for (const altitude of [vent.min - 1, vent.max + 1]) {
        assert.equal(ioSurvey({ ...at, altitude }, new Set()).inside, false)
      }
    }
  } finally {
    site.dispose()
    assert.equal(site.scene.children.length, 0)
  }
}

const field = createSurface({ id: 'io' }, new Set(), sky)
try {
  let s
  for (let i = 0; i < 160; i++) {
    s = field.update(0.05, { forward: 1, yaw: -Math.PI / 2 })
    if (s.shield > 0.85) break
  }
  assert.ok(s.shield > 0.85, 'walk from camp onto lava')
  for (let i = 0; i < 24; i++) s = field.update(0.05, {})
  const y = field.camera.position.y
  assert.equal(field.update(0.05, { jump: true }).shield, 0)
  assert.ok(field.camera.position.y > y)
  for (let i = 0; i < 100; i++) s = field.update(0.05, {})
  assert.ok(s.shield > 0.8)
  for (let i = 0; i < 30; i++) s = field.update(0.05, { hover: true })
  assert.ok(s.altitude > 15 && s.shield === 0)
  for (let i = 0; i < 45; i++) s = field.update(0.05, {})
  assert.ok(s.shield > 0.8)
  console.log('PASS thermal lift, jump, takeoff and landing')
} finally {
  field.dispose()
}
