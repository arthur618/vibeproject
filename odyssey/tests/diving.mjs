import './scene.mjs'
import assert from 'node:assert/strict'

const { createSurface } = await import('../surface.js')
const { startSalvage, caches } = await import('../ice-dive.js')
const { Raycaster, Texture } = await import('three')

function inlet(dt, land = [], sea = []) {
  const recovered = new Set(sea)
  const surface = createSurface({ id: 'earth' }, new Set(land), new Texture(), null, recovered)
  let state = surface.update(0, {}),
    yaw = 0,
    pitch = 0
  const ray = new Raycaster(),
    rocks = surface.scene.getObjectByName('outcrops')
  function step(input = {}, seconds = dt) {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      const before = state
      const eye = surface.camera.position
      ray.ray.origin.copy(eye)
      state = surface.update(dt, input)
      if (!state.underwater) continue
      assert(state.bottomDepth - state.diveDepth >= 1.11, 'floor clearance')
      if (before.underwater)
        assert(Math.abs(state.diveDepth - before.diveDepth) <= 8 * dt + 0.001, 'depth jump')
      if (input.boost) {
        ray.ray.direction.subVectors(eye, ray.ray.origin).normalize()
        ray.far = eye.distanceTo(ray.ray.origin)
        assert.equal(ray.intersectObject(rocks, false).length, 0, 'crossed the inlet wall')
      }
    }
    return state
  }
  function guide(index) {
    const steer = startSalvage(recovered, state)
    for (let t = 0; t < 50; t += dt) {
      const c = steer(dt, state, yaw, pitch)
      yaw = c.yaw
      pitch = c.pitch
      step(c)
      assert(!c.blocked)
      if (c.arrived) {
        assert(state.underwater)
        assert.equal(state.index, index)
        assert(state.distance < 5)
        assert(Math.abs(state.diveDepth - caches[index].depth) < 0.4)
        recovered.add(index)
        return step({}, 0.5)
      }
    }
    assert.fail('salvage timeout')
  }
  return { step, guide, dispose: surface.dispose }
}

for (const dt of [1 / 60, 0.08]) {
  const s = inlet(dt, dt === 0.08 ? [0, 1] : [])
  s.guide(0)
  s.guide(1)
  assert.equal(s.guide(2).index, -1)
  assert(s.step({ hover: true }, 0.5).underwater)
  const up = s.step({ hover: true }, 3)
  assert(!up.underwater && up.altitude > 15)
  s.dispose()
  console.log('PASS guided salvage and staged takeoff', dt)
}
const resumed = inlet(0.05, [0, 1, 2], [0, 1])
assert.equal(resumed.guide(2).index, -1)
resumed.dispose()
console.log('PASS resume from camp with only the third cache left')

for (const yaw of [-Math.PI / 2, Math.PI / 2, Math.PI, 0]) {
  const { step, dispose } = inlet(0.08)
  step({ hover: true, forward: 1, setAltitude: 3 }, 1.2)
  assert(step({}, 2.1).canDive)
  step({ vertical: -1 })
  assert(step({}, 1).underwater)
  step({ vertical: 1 })
  assert(!step({}, 1).underwater)
  const d = step({ vertical: -1 }, 1.5).diveDepth
  assert(d > 4 && Math.abs(step({}, 1).diveDepth - d) < 0.01)
  step({ vertical: -1 }, 5)
  for (let t = 0; t < 17; t += 0.08) {
    if (!step({ yaw, forward: 1, vertical: -1, boost: true }).underwater) break
  }
  dispose()
  console.log('PASS Q/E, depth hold, boosted seabed traverse', yaw)
}
