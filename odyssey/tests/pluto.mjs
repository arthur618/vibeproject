import './scene.mjs'
import assert from 'node:assert/strict'
const { Texture, Raycaster, Vector3 } = await import('three')
const { createSurface } = await import('../surface.js')
const { startTour } = await import('../surface-tour.js')
const { charon } = await import('../pluto-sky.js')

for (const [dt, aspect] of [
  [0.08, 390 / 844],
  [1 / 30, 16 / 9],
  [1 / 60, 2.1],
]) {
  const site = createSurface({ id: 'pluto' }, new Set([0]), new Texture())
  const fly = startTour('pluto')
  const ray = new Raycaster()
  const cliffs = site.scene.getObjectByName('outcrops')
  let yaw = 0,
    pitch = 0,
    duration = 0,
    closest = Infinity,
    high = 0,
    done = false
  try {
    let state = site.update(0, { hover: true, aspect, approach: 1 })
    state = site.update(0, { hover: true, aspect })
    const counts = [0, 0, 0]
    let dark = 0
    for (; duration < 38; duration += dt) {
      const guide = fly(dt, state, yaw, pitch)
      yaw = guide.yaw
      pitch = guide.pitch
      ray.ray.origin.copy(site.camera.position)
      state = site.update(dt, {
        hover: true,
        aspect,
        yaw,
        pitch,
        forward: guide.forward,
        setAltitude: guide.clearance,
        pan: guide.pan,
        tracking: guide.tracking,
        observe: guide.observe,
        touring: true,
      })
      const point = site.camera.position
      ray.ray.direction.subVectors(point, ray.ray.origin).normalize()
      ray.far = point.distanceTo(ray.ray.origin)
      assert.equal(ray.intersectObject(cliffs, false).length, 0, 'hit ice at ' + duration)
      const { stage, shade, framed } = state.observation
      if (stage >= 0) {
        assert.ok(framed, 'Charon outside view ' + duration)
        if (duration > 0.8 && aspect < 0.56) {
          const pos = charon.clone().multiplyScalar(400).add(point).project(site.camera)
          assert.ok(Math.abs(pos.x) < 0.05 && Math.abs(pos.y) < 0.3, 'portrait ' + pos.toArray())
        }
        counts[stage] += dt
        if (shade > 0.98) dark += dt
      }
      closest = Math.min(closest, state.altitude)
      high = Math.max(high, state.altitude)
      if (guide.done) {
        done = true
        break
      }
    }
    assert.ok(done && high > 160 && closest > 2)
    assert.ok(counts.every((v) => Math.abs(v - 4) < dt + 0.001))
    assert.ok(dark > 3.3 && dark < 4)
    assert.equal(state.observation.stage, -1)
    const cycle = () => site.update(0.04, { hover: true, aspect, weatherCycle: true }).weather
    assert.equal(cycle(), '蓝霾')
    assert.equal(cycle(), '星夜')
    const replay = site.update(dt, { hover: true, observe: true, aspect })
    assert.equal(replay.weather, '晨光')
    assert.equal(replay.observation.stage, 0)
    const moon = new Vector3().copy(charon).multiplyScalar(355).add(site.camera.position)
    const sun = cliffs.material.uniforms.sun.value
    const start = sun.x
    for (let t = 0; t < 12.1; t += dt) state = site.update(dt, { hover: true, aspect, yaw: Math.PI })
    assert.ok(start > 0 && sun.x < 0)
    assert.equal(state.observation.framed, false)
    assert.equal(state.observation.stage, -1)
    assert.ok(moon.project(site.camera).z > 1)
    console.log(
      'PASS Pluto',
      dt,
      'duration',
      duration.toFixed(2),
      'min/max',
      closest.toFixed(2),
      high.toFixed(2),
      'dark',
      dark.toFixed(2),
    )
  } finally {
    site.dispose()
  }
}

// Starting an observation late in a blue-haze interval must not fade
// the Sun into the night preset halfway through the event.
const { weatherCycle } = await import('../surface-weather.js')
const { Color } = await import('three')
const climate = weatherCycle('pluto', null, { haze: { value: new Color() } }, { uniforms: {} })
assert.equal(climate(0.01, true, false), '蓝霾')
climate(23.8, false, false)
assert.equal(climate(0.05, false, false, true), '蓝霾')
assert.equal(climate(12, false, false), '蓝霾')
assert.equal(climate(13, false, false), '星夜')
console.log('PASS stationary eclipse keeps daylight, resumes automatic weather')
