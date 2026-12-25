import './scene.mjs'
import assert from 'node:assert/strict'
const { createSurface } = await import('../surface.js')
const { startTour } = await import('../surface-tour.js')
const { targetWind } = await import('../mars-dust.js')
const { Texture, Raycaster } = await import('three')
const sky = new Texture()
for (const dt of [0.08, 1 / 30, 1 / 60]) {
  const log = new Set()
  const site = createSurface({ id: 'mars' }, new Set(), sky, null, new Set(), log)
  try {
    const rocks = site.scene.getObjectByName('outcrops')
    const ray = new Raycaster()
    const guide = startTour('mars')
    let yaw = 0,
      pitch = 0
    let s = site.update(0, { hover: true, approach: 1 })
    s = site.update(0, { hover: true })
    const windows = [0, 0, 0],
      peaks = [0, 0, 0],
      intervals = []
    let time = 0,
      done = false,
      hits = 0
    for (; time < 30; time += dt) {
      const c = guide(dt, s, yaw, pitch)
      const old = site.camera.position.clone()
      yaw = c.yaw
      pitch = c.pitch
      s = site.update(dt, {
        hover: true,
        touring: true,
        forward: c.forward,
        setAltitude: c.clearance,
        yaw,
        pitch,
      })
      const p = site.camera.position
      ray.ray.origin.copy(old)
      ray.ray.direction.subVectors(p, old).normalize()
      ray.far = p.distanceTo(old)
      if (ray.intersectObject(rocks, false).length) hits++
      s.dust.forEach((cell, i) => {
        peaks[i] = Math.max(peaks[i], cell.strength)
        if (cell.ready) windows[i] += dt
      })
      const v = targetWind(s, log)
      if (v?.ready && windows[v.id] > 0.38) {
        log.add(v.id)
        intervals.push(+time.toFixed(2))
      }
      assert.ok(Number.isFinite(p.y + s.gust) && s.altitude > 0)
      if (c.done) {
        done = true
        break
      }
    }
    console.log(
      'Mars',
      dt,
      time.toFixed(2),
      'launch',
      intervals,
      'windows',
      windows.map((v) => v.toFixed(2)),
      'gusts',
      peaks.map((v) => v.toFixed(2)),
      'hits',
      hits,
    )
    assert.ok(done && s.altitude >= 150)
    assert.deepEqual([...log], [0, 1, 2])
    assert.ok(windows.every((v) => v > 1.75))
    assert.ok(peaks.every((v) => v > 0.6))
    assert.equal(hits, 0)
    assert.equal(targetWind(s, log), null)
  } finally {
    site.dispose()
    assert.equal(site.scene.children.length, 0)
  }
}

// Flying straight ahead uses a different altitude profile from the tour.
// Check every segment of the path, including the top speed near the arch.
for (const boost of [false, true]) {
  const site = createSurface({ id: 'mars' }, new Set(), sky)
  try {
    const rocks = site.scene.getObjectByName('outcrops')
    const ray = new Raycaster()
    const dt = boost ? 0.08 : 0.05
    site.update(0, { hover: true, approach: 1 })
    let state = site.update(0, { hover: true })
    for (let i = 0; state.z > -97 && i < 250; i++) {
      const p = site.camera.position
      ray.ray.origin.copy(p)
      state = site.update(dt, { hover: true, forward: 1, boost })
      ray.ray.direction.subVectors(p, ray.ray.origin).normalize()
      ray.far = ray.ray.origin.distanceTo(p)
      assert.equal(ray.intersectObject(rocks, false).length, 0, 'straight flight hit the arch')
    }
    assert.ok(state.z <= -97)
    console.log('PASS straight flight through arch, boost', boost)
  } finally {
    site.dispose()
  }
}
