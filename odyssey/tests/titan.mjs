import './scene.mjs'
import assert from 'node:assert/strict'
const { Texture, Raycaster } = await import('three')
const { createSurface } = await import('../surface.js')
const { startTour } = await import('../surface-tour.js')
const sky = new Texture()
for (const dt of [0.08, 1 / 30, 1 / 60]) {
  const site = createSurface({ id: 'titan' }, new Set(), sky)
  try {
    const rock = site.scene.getObjectByName('outcrops')
    const ray = new Raycaster()
    const guide = startTour('titan')
    let yaw = 0,
      pitch = 0,
      wet = 0,
      lowest = Infinity,
      reached = false
    let s = site.update(0, { hover: true, approach: 1 })
    s = site.update(0, { hover: true })
    assert.equal(s.localRain, 0)
    for (let t = 0; t < 37; t += dt) {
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
      assert.equal(ray.intersectObject(rock, false).length, 0, 'cliff collision at ' + t)
      if (s.z < -80 && s.z > -300 && t < 11) assert.ok(s.overSea, 'grounded at ' + t + ', ' + s.x + ' ' + s.z)
      if (s.localRain > 0.5) wet += dt
      lowest = Math.min(lowest, s.altitude)
      if (c.done) {
        console.log('Titan', dt, t.toFixed(2), lowest.toFixed(2), wet.toFixed(2))
        reached = true
        break
      }
    }
    assert.ok(reached && lowest > 3 && wet > 1.5)
    assert.equal(s.localRain, 0)
    assert.equal(s.weather, '薄霾')
    assert.ok(s.altitude > 120)
  } finally {
    site.dispose()
    assert.equal(site.scene.children.length, 0)
  }
}
// A running landing must put the ship on the sea. Check acceleration,
// momentum, local rain, and leaving the water without an instant teleport.
const site = createSurface({ id: 'titan' }, new Set(), sky)
function run(frames, input) {
  let s
  for (let i = 0; i < frames; ++i) s = site.update(0.05, input)
  return s
}
try {
  run(1, { hover: true, approach: 1 })
  assert.ok(run(48, { hover: true, forward: 1 }).overSea)
  assert.ok(run(44, {}).skimming)
  const fast = run(35, { boost: true, forward: 1 })
  assert.ok(fast.skimming && fast.speed > 36)
  const coast = run(1, {})
  assert.ok(coast.z < fast.z && coast.speed < fast.speed && coast.speed > 20)
  for (const weather of ['甲烷阵雨', '甲烷风暴']) {
    run(1, { weatherCycle: true })
    const rain = run(32, {})
    assert.equal(rain.weather, weather)
    assert.ok(rain.localRain > 0.36)
  }
  const lift = run(42, { hover: true, setAltitude: 110 })
  assert.ok(!lift.skimming && lift.altitude > 90 && lift.localRain === 0)
  console.log('PASS water landing, coasting, rain & liftoff')
} finally {
  site.dispose()
}
