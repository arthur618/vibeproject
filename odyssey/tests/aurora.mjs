import './scene.mjs'
import assert from 'node:assert/strict'
const { createDescent } = await import('../descent.js')
const { stormSites } = await import('../abyss.js')
const { byId } = await import('../universe.js')
const { profiles } = await import('../strata.js')
const { auroraZone, auroraCourse } = await import('../aurora-flight.js')
const site = stormSites.uranus
const el = (id) => document.getElementById(id)
for (const dt of [1 / 60, 0.05, 0.08, 0.22]) {
  const log = new Set(),
    sightings = new Set(['jupiter']),
    samples = new Set([3])
  let saves = 0,
    pitch = -0.14,
    yaw = 0
  const dive = createDescent(
    byId.uranus,
    profiles.uranus,
    samples,
    () => saves++,
    sightings,
    undefined,
    undefined,
    null,
    undefined,
    undefined,
    log,
  )
  const fly = (input = {}) => {
    const state = dive.update(dt, { aspect: 1.7, forward: 0, vertical: 0, pitch, yaw, ...input })
    yaw = state.yaw
    pitch = state.pitch
    assert.ok(Number.isFinite(yaw + pitch + state.speed) && !state.surfaceReached)
    return state
  }
  try {
    dive.toggleChase()
    dive.interact()
    assert.equal(log.size, 0)
    const spans = [0, 0, 0]
    let maxSpeed = 0
    const traces = dive.scene.children.find((m) => m.isGroup && m.children.length === 4)
    let lastZone = -1,
      passes = 0
    for (let t = 0; t < 37; t += dt) {
      const state = fly()
      maxSpeed = Math.max(maxSpeed, state.speed)
      const { x, y, z } = dive.camera.position
      const zone = auroraZone(x, y + 1250 * site.depth, z - site.z)
      if (zone < 0) continue
      spans[zone] += dt
      if (lastZone !== zone) {
        lastZone = zone
        passes++
        dive.interact()
        dive.interact()
        assert.ok(log.has(zone))
        dive.hud()
        assert.equal(el('action').disabled, true)
        assert.equal(traces.children.at(-1).material.uniforms.age.value, 0)
      }
    }
    assert.ok(spans.every((v) => v > 4))
    assert.equal(passes, 3)
    assert.ok(maxSpeed < 90)
    assert.equal(saves, 4)
    assert.deepEqual([...log], [0, 1, 2])
    assert.deepEqual([...samples], [3])
    assert.deepEqual([...sightings], ['jupiter', 'uranus'])
    dive.hud()
    assert.equal(el('stormAction').textContent, '飞入极地云带')
    assert.equal(el('action').disabled, false)
    assert.equal(el('slowStorm').hidden, true)
    dive.toggleChase()
    dive.slowStorm()
    for (let i = 0; i < 3 / dt; i++) fly()
    dive.hud()
    assert.match(el('mode').textContent, /⅙ 速/)
    fly({ turning: true })
    dive.hud()
    assert.equal(el('chase').hidden, false)
    dive.toggleChase()
    for (let i = 0; i < 30 / dt; i++) {
      fly()
      dive.hud()
      if (!el('action').disabled && el('name').textContent === '翡翠帘') break
    }
    fly({ turning: true })
    dive.hud()
    assert.equal(el('slowText').textContent, '激发光幕')
    dive.slowStorm()
    dive.hud()
    assert.equal(el('slowStorm').disabled, true)
    assert.equal(saves, 4)
    console.log(
      'PASS',
      dt,
      spans.map((v) => v.toFixed(2)),
      maxSpeed.toFixed(2),
    )
  } finally {
    dive.dispose()
    assert.equal(el('slowStorm').hidden, true)
    assert.equal(el('action').disabled, false)
  }
}
const deep = auroraCourse(site, 0, -465, 1)
let frame
do {
  frame = deep(0.05, 1, 0.1)
  assert.ok(frame.depth >= 0 && frame.depth <= 1)
} while (!frame.arrived)
assert.equal(frame.depth, 0)
