import './scene.mjs'
import assert from 'node:assert/strict'
const T = await import('three')
const { createSurface } = await import('../surface.js')
const { startTour, tours } = await import('../surface-tour.js')
const { strikes } = await import('../lunar-impact.js')

// Reuse the same site for repeat runs. On the return leg the ship must
// not trigger the three impacts in reverse or grant samples at high altitude.
const site = createSurface({ id: 'moon' }, new Set([0]), new T.Texture())
let state = site.update(0, { hover: true, approach: 1 }),
  yaw = 0,
  pitch = 0
state = site.update(0, { hover: true })
assert.equal(state.weather, '斜阳')
assert.equal(state.heading, 0)
assert.ok(!state.impact.ready)
for (const dt of [0.05, 0.08, 1 / 30]) {
  const guide = startTour('moon')
  const windows = [0, 0, 0],
    order = new Set()
  let min = Infinity,
    elapsed = 0
  for (; elapsed < 56; elapsed += dt) {
    const control = guide(dt, state, yaw, pitch)
    yaw = control.yaw
    pitch = control.pitch
    state = site.update(dt, {
      hover: true,
      yaw,
      pitch,
      touring: true,
      returning: control.returning,
      setAltitude: control.clearance,
      forward: control.forward,
    })
    min = Math.min(min, state.altitude)
    const hit = state.impact
    assert.ok(state.altitude > 3)
    if (control.returning) assert.equal(hit.ready, false)
    if (hit.ready) {
      assert.ok(hit.range < 57 && hit.elapsed >= 0.3 && hit.elapsed < 7.2)
      assert.equal(hit.id, hit.active)
      windows[hit.id] += dt
      order.add(hit.id)
    }
    if (control.done) break
  }
  const [x, north, h] = tours.moon.path.at(-1)
  assert.ok(Math.hypot(state.x - x, state.z + north) < 6 && Math.abs(h - state.altitude) < 3)
  assert.deepEqual(
    [...order],
    strikes.map((_, id) => id),
  )
  assert.ok(windows.every((s) => s > 3))
  console.log(
    'PASS moon',
    dt,
    'seconds',
    elapsed.toFixed(2),
    'min',
    min.toFixed(2),
    'windows',
    windows.map((x) => x.toFixed(2)),
  )
  state = site.update(dt, { hover: true, yaw, pitch })
}
for (const weather of ['地照', '日冕辉光', '斜阳'])
  assert.equal(site.update(0.05, { weatherCycle: true }).weather, weather)
site.dispose()
assert.equal(site.scene.children.length, 0)
