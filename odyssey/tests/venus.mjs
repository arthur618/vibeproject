import './scene.mjs'
import assert from 'node:assert/strict'
const { Raycaster, Texture, Vector3 } = await import('three')
const { createSurface } = await import('../surface.js')
const { startTour } = await import('../surface-tour.js')
const { radarFix, radarSurvey } = await import('../venus-radar.js')

const trial = radarSurvey([0, 0, 7, '1', null, -1])
assert.deepEqual(trial.coverage, [1, 0, 0, 0])
for (const [x, z, altitude] of [
  [30, -240, 200],
  [400, -240, 160],
  [135, -240, 8],
]) {
  assert.ok(radarFix({ x, z, altitude }).hint)
  trial.sample({ x, z, altitude }, 2)
}
assert.equal(trial.count(), 1)

for (const dt of [0.08, 1 / 30, 1 / 60]) {
  const site = createSurface({ id: 'venus' }, new Set(dt === 0.08 ? [0] : []), new Texture())
  const survey = radarSurvey([])
  const guide = startTour('venus')
  const ray = new Raycaster()
  const cliffs = site.scene.getObjectByName('outcrops')
  const look = new Vector3()
  const center = new Vector3(30, 23, -240)
  let pitch = 0,
    yaw = 0,
    high = 0,
    sighted = 0,
    flashes = 0,
    finished = false
  const sectors = []
  try {
    site.update(0, { hover: true, approach: 1 })
    let state = site.update(0, { hover: true })
    for (let t = 0; t < 38; t += dt) {
      const c = guide(dt, state, yaw, pitch)
      pitch = c.pitch
      yaw = c.yaw
      ray.ray.origin.copy(site.camera.position)
      state = site.update(dt, {
        hover: true,
        forward: c.forward,
        setAltitude: c.clearance,
        yaw,
        pitch,
        pan: c.pan,
        touring: true,
        radar: t > 0.4,
        coverage: survey.coverage,
      })
      assert.equal(state.weather, '高空闪电')
      if (t > 1) assert.equal(state.radar, 1)
      const name = survey.sample(state, dt)
      if (name) sectors.push(name)
      const p = site.camera.position
      ray.ray.direction.subVectors(p, ray.ray.origin).normalize()
      ray.far = p.distanceTo(ray.ray.origin)
      assert.equal(ray.intersectObject(cliffs, false).length, 0)
      if (cliffs.material.uniforms.weather.value.z > 0.3 && t < 0.4) flashes++
      if (state.altitude > 180) {
        high += dt
        look.copy(center).project(site.camera)
        if (Math.abs(look.x) < 1 && Math.abs(look.y) < 1 && look.z < 1) sighted += dt
      }
      if (c.done) {
        assert.ok(radarFix(state).range <= 5)
        assert.ok(Math.abs(state.altitude - 37) < 2)
        console.log(
          'Venus',
          dt,
          t.toFixed(2),
          's',
          sectors,
          'time above 180m',
          high.toFixed(2),
          'in view',
          sighted.toFixed(2),
          's',
        )
        finished = true
        break
      }
    }
    assert.ok(finished && high > 6 && sighted > high * 0.76)
    assert.ok(flashes > 0)
    assert.deepEqual(sectors, ['南坡', '西坡', '北坡', '东坡'])
    assert.equal(survey.count(), 4)
    for (let t = 0; t < 1; t += dt) assert.ok(site.update(dt, { hover: true }).radar >= 0)
    assert.equal(site.update(0, { hover: true }).radar, 0)
  } finally {
    site.dispose()
    assert.equal(site.scene.children.length, 0)
  }
}
