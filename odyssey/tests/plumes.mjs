import './scene.mjs'
import assert from 'node:assert/strict'
const { Texture, Raycaster } = await import('three')
const { createSurface } = await import('../surface.js')
const { startTour } = await import('../surface-tour.js')
const { collector, plumes } = await import('../tiger-stripes.js')
const sky = new Texture()
for (const [dt, night] of [
  [0.08, false],
  [1 / 30, false],
  [1 / 60, false],
  [0.05, true],
]) {
  const site = createSurface({ id: 'enceladus' }, new Set(), sky)
  try {
    const rock = site.scene.getObjectByName('outcrops'),
      ray = new Raycaster()
    const guide = startTour('enceladus')
    const samples = new Set()
    const instrument = collector(samples)
    let yaw = 0,
      pitch = 0
    let s = site.update(0, { hover: true, approach: 1 }),
      lowest = Infinity
    const receipts = []
    let done = false
    for (let t = 0; t < 40; t += dt) {
      if (night && t === 0) {
        s = site.update(0, { hover: true, touring: true, weatherCycle: true })
        s = site.update(0, { hover: true, touring: true, weatherCycle: true })
      }
      const prev = site.camera.position.clone()
      const c = guide(dt, s, yaw, pitch)
      yaw = c.yaw
      pitch = c.pitch
      s = site.update(dt, {
        hover: true,
        yaw,
        pitch,
        forward: c.forward,
        setAltitude: c.clearance,
        touring: true,
      })
      ray.ray.origin.copy(prev)
      ray.ray.direction.subVectors(site.camera.position, prev).normalize()
      ray.far = prev.distanceTo(site.camera.position)
      assert.equal(ray.intersectObject(rock, false).length, 0, 'ice collision at ' + t)
      if (t > 0.25) lowest = Math.min(lowest, s.altitude)
      const sample = instrument.sample(s, dt)
      if (sample) receipts.push([sample.name, t.toFixed(2), s.altitude.toFixed(1)])
      if (c.done) {
        console.log(dt, t.toFixed(2), lowest.toFixed(1), receipts)
        done = true
        break
      }
    }
    assert.ok(done && lowest > 4)
    assert.deepEqual([...samples], [0, 1, 2])
    if (night) {
      assert.equal(s.weather, '静夜')
      continue
    }
    assert.equal(s.weather, '冰羽')
    assert.equal(site.update(dt, { weatherCycle: true, touring: true }).weather, '潮汐强喷')
    for (let i = 0; i < 60; i++) s = site.update(0.05, { touring: true })
    assert.ok(s.jetPower > 1.39)
    assert.equal(site.update(dt, { weatherCycle: true, touring: true }).weather, '静夜')
    for (let i = 0; i < 60; i++) s = site.update(0.05, { touring: true })
    assert.ok(s.jetPower < 0.27)
  } finally {
    site.dispose()
    assert.equal(site.scene.children.length, 0)
  }
}
const log = new Set(),
  collectorTest = collector(log)
const at = { ...plumes[0], heading: 0, altitude: 12, jetPower: 1 }
for (let i = 0; i < 40; i++) {
  collectorTest.sample({ ...at, altitude: 110 }, 0.05)
  collectorTest.sample({ ...at, x: at.x + 55 }, 0.05)
}
assert.equal(collectorTest.target(at).percent, 0)
collectorTest.sample(at, 0.05)
assert.ok(collectorTest.target(at).percent > 0 && log.size === 0)
for (let i = 0; i < 40; i++) collectorTest.sample(at, 0.05)
assert.deepEqual([...log], [0])
console.log('PASS hover, missed plumes, flux integration, no duplicates')
