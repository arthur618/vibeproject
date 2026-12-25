// Exercise the flight computer at browser and software-renderer step sizes.
// Rendering and the real journal are covered separately in descent.cjs.
import { registerHooks } from 'node:module'
import assert from 'node:assert/strict'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three')
      return { url: new URL('../three.module.js', import.meta.url).href, shortCircuit: true }
    return next(specifier, context)
  },
})
const element = () => ({
  addEventListener() {},
  getContext: () => ({}),
  style: { setProperty() {} },
  classList: { toggle() {}, remove() {}, add() {} },
  replaceChildren() {},
  append() {},
  setAttribute() {},
  firstElementChild: {},
})
const elements = {}
globalThis.document = {
  querySelectorAll: () => [],
  getElementById: (id) => (elements[id] ??= element()),
  createElement: element,
  createElementNS: element,
}
const { createDescent } = await import('../descent.js')
const { stormSites } = await import('../abyss.js')
const { stormPosition } = await import('../storms.js')
const { profiles } = await import('../strata.js')
const { byId } = await import('../universe.js')

function fly(id, dt, mode) {
  let saves = 0,
    yaw = 0,
    pitch = -0.36,
    returning = false,
    complete = false
  const sightings = new Set(),
    samples = new Set([2])
  const dive = createDescent(byId[id], profiles[id], samples, () => saves++, sightings)
  const guided = mode === 'auto'
  try {
    if (guided) dive.toggleStorm()
    for (let t = 0; t < 25; t += dt) {
      const status = dive.update(dt, {
        pitch,
        yaw,
        aspect: 16 / 9,
        forward: guided ? 0 : 1,
        boost: mode === 'boost',
        level: false,
        vertical: 0,
      })
      yaw = status.yaw
      pitch = status.pitch
      const { x, y, z } = dive.camera.position
      const pose = stormPosition(stormSites[id], x, z, -y / 1250, yaw)
      assert.ok(Number.isFinite(pose.range) && !status.surfaceReached)
      if (!guided) {
        if (dive.index >= 1) {
          complete = true
          break
        }
      } else if (!returning && pose.inside && status.speed < 0.01) {
        assert.ok(sightings.has(id))
        returning = true
        dive.toggleStorm()
      } else if (returning && status.speed < 0.01 && Math.abs(y) < 0.1) {
        assert.ok(Math.hypot(x, z) < 7)
        complete = true
        break
      }
    }
    assert.ok(complete, id + ' ' + mode + ' dt=' + dt)
    assert.deepEqual([...sightings], [id])
    assert.deepEqual([...samples], [2])
    assert.equal(saves, 1)
  } finally {
    dive.dispose()
    assert.equal(dive.scene.children.length, 0)
  }
}
for (const id of Object.keys(stormSites)) {
  for (const mode of ['direct', 'boost', 'auto'])
    for (const dt of [1 / 60, 1 / 30, 0.08, 0.16, 0.22]) fly(id, dt, mode)
  console.log('PASS', id, 'direct, boost, navigation, return and observation')
}
