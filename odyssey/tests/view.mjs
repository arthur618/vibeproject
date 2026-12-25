// Exercise the same camera offsets as real pointer input, independently of GPU speed.
import './scene.mjs'
import assert from 'node:assert/strict'
const { createPilotView } = await import('../pilot-view.js')
const { createDescent } = await import('../descent.js')
const { profiles } = await import('../strata.js')
const { byId } = await import('../universe.js')
const { PerspectiveCamera } = await import('three')
globalThis.innerHeight = 720
globalThis.window = { addEventListener() {} }
document.body = document.createElement('body')
document.getElementById('viewMode').dataset = {}
const canvas = { setPointerCapture() {}, addEventListener() {} }
let steering = 0
const view = createPilotView(
  canvas,
  42,
  assert.fail,
  () => true,
  () => steering++,
)
assert.equal(view.mode, 0)
const point = (x, y, id = 1, button = 2) => ({
  pointerId: id,
  button,
  pointerType: id === 1 ? 'mouse' : 'touch',
  clientX: x,
  clientY: y,
})
const settle = () => {
  for (let i = 0; i < 55; i++) view.update(0.05, true)
}
canvas.onpointerdown(point(120, 70))
canvas.onpointermove(point(320, 10))
view.nextZoom()
view.nextZoom()
settle()
const offset = new PerspectiveCamera()
view.apply(offset)
assert.equal(steering, 0)
assert.equal(offset.zoom, 4)
assert.ok(offset.rotation.y < -0.6)
for (const id of ['sun', 'jupiter', 'mars']) {
  const create = () =>
    createDescent(byId[id], profiles[id], new Set(), () => {}, new Set(), new Set(), new Set())
  const a = create(),
    b = create()
  const input = { yaw: 0.4, pitch: -0.15, forward: 1, vertical: 0, aspect: 1.7 }
  for (let i = 0; i < 22; i++) {
    const status = a.update(0.06, input)
    assert.deepEqual(b.update(0.06, { ...input, view: view.apply }), status)
    assert.deepEqual(a.camera.position, b.camera.position)
    assert.equal(b.camera.zoom, 4)
    assert.ok(a.camera.quaternion.clone().multiply(offset.quaternion).angleTo(b.camera.quaternion) < 1e-6)
    assert.equal(a.km, b.km)
    input.yaw = status.yaw
    input.pitch = status.pitch
  }
  a.dispose()
  b.dispose()
}
canvas.onpointerup(point(320, 10))
settle()
const center = new PerspectiveCamera()
view.apply(center)
assert.equal(center.rotation.y, 0)
assert.equal(center.zoom, 4)
view.reset()
canvas.onpointerdown(point(100, 100, 2, 0))
canvas.onpointerdown(point(200, 100, 3, 0))
// The browser delivers one event per finger. Translating the pair right
// briefly crosses the 1x limit, but the final distance is unchanged.
canvas.onpointermove(point(140, 100, 2, 0))
canvas.onpointermove(point(240, 100, 3, 0))
settle()
const translated = new PerspectiveCamera()
view.apply(translated)
assert.equal(translated.zoom, 1)
assert.ok(translated.rotation.y < 0)
canvas.onpointermove(point(100, 100, 2, 0))
canvas.onpointermove(point(300, 100, 3, 0))
canvas.onpointerup(point(300, 100, 3, 0))
canvas.onpointermove(point(126, 100, 2, 0))
canvas.onpointerup(point(126, 100, 2, 0))
settle()
view.apply(center)
assert.equal(center.zoom, 2)
assert.equal(steering, 0)
canvas.onpointerdown(point(126, 100, 2, 0))
canvas.onpointermove(point(146, 100, 2, 0))
assert.equal(steering, 1)
view.reset()
view.apply(center)
assert.equal(center.zoom, 1)
console.log(
  'PASS free look, 4× projection and identical flight across three interiors, touch release and steering',
)
