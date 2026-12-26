import './scene.mjs'
import assert from 'node:assert/strict'
const { Raycaster, Texture, Vector3 } = await import('three')
const { createSurface } = await import('../surface.js')
const { bridgeClearance } = await import('../titania-terrain.js')

const site = createSurface({ id: 'titania' }, new Set(), new Texture())
const rocks = site.scene.getObjectByName('outcrops')
const ray = new Raycaster(new Vector3(), new Vector3(0, 1, 0))

// Probe between mesh vertices, away from the two stone abutments.
let samples = 0
for (let x = -16; x < 16; x += 3.19) {
  for (let z = -74; z < -40; z += 2.09) {
    ray.ray.origin.set(x, 0, z)
    const hits = ray.intersectObject(rocks)
    if (!hits.length) continue
    const roof = hits.at(-1).point.y
    const deck = bridgeClearance(x, z, 0, 110, 0, true)
    assert.ok(Math.abs(deck - roof) < 0.0001, 'boots must meet the visible deck')
    assert.ok(bridgeClearance(x, z, 120, 0) + 1.92 < hits[0].point.y, 'headroom below arch')
    assert.ok(bridgeClearance(x, z, 0, 110) > roof, 'clearance above arch')
    samples++
  }
}
assert.ok(samples > 60)

site.update(0, { hover: true, approach: 1 })
let state = site.update(0, { hover: true })
const camera = site.camera.position
const dt = 0.05
function fly(steps, controls) {
  for (let i = 0; i < steps; i++) {
    ray.ray.origin.copy(camera)
    state = site.update(dt, { hover: true, ...controls })
    ray.far = ray.ray.origin.distanceTo(camera)
    if (ray.far < 0.0001 || Math.abs(camera.z + 57) > 18) continue
    ray.ray.direction.subVectors(camera, ray.ray.origin).normalize()
    assert.equal(ray.intersectObject(rocks).length, 0, 'camera crossed the arch')
  }
}

// Hold thrust against both surfaces, then land on the bridge and relaunch.
fly(26, { forward: 1 })
fly(90, { vertical: 1 })
assert.ok(state.underBridge && camera.y > 45 && camera.y < 55)
fly(12, { vertical: -1 })
assert.ok(camera.y < 45, 'descending should respond after a sustained climb')
fly(26, { forward: 1 })
fly(80, { setAltitude: 105 })
fly(26, { forward: -1 })
fly(90, { vertical: -1 })
assert.ok(!state.underBridge && camera.y > 68 && camera.y < 76)
fly(80, { hover: false })
const deck = bridgeClearance(state.x, state.z, 0, 115, 0, true)
assert.ok(Math.abs(camera.y - deck - 1.85) < 0.05)
fly(20, { hover: true })
assert.ok(camera.y > deck + 3)
site.dispose()
console.log('PASS Titania bridge,', samples, 'cross-sections, tunnel, upper deck and relaunch')
