import './scene.mjs'
import assert from 'node:assert/strict'
const { Vector3 } = await import('three')
const { createDescent } = await import('../descent.js')
const { byId } = await import('../universe.js')
const { profiles } = await import('../strata.js')
const { cells } = await import('../storm-chase.js')
const { stormSites } = await import('../abyss.js')

const site = stormSites.jupiter
const center = new Vector3(site.x, -1250 * site.depth, site.z)
const el = (id) => document.getElementById(id)
for (const dt of [1 / 60, 0.05, 0.08, 0.22]) {
  const sightings = new Set(['saturn']),
    samples = new Set([2])
  let saves = 0
  const game = createDescent(byId.jupiter, profiles.jupiter, samples, () => saves++, sightings)
  const camera = game.camera,
    pos = camera.position
  let yaw = 0,
    pitch = -0.36,
    t = 0
  const fly = (params = {}) => {
    const status = game.update(dt, {
      yaw,
      pitch,
      aspect: 16 / 9,
      forward: 0,
      vertical: 0,
      level: false,
      ...params,
    })
    yaw = status.yaw
    pitch = status.pitch
    assert.ok(Number.isFinite(status.speed + pitch + yaw) && !status.surfaceReached)
    return status
  }
  try {
    game.toggleChase()
    const hits = new Set()
    const last = pos.clone()
    let low = 0,
      high = 0
    for (; t < 26.5; ) {
      fly()
      t += dt
      low = Math.min(low, pos.y)
      high = Math.max(high, pos.y)
      assert.ok(last.distanceTo(pos) / dt < 65, 'speed at ' + t)
      last.copy(pos)
      for (const [peak, x, y, z] of cells) {
        if (Math.abs(t - peak) > dt * 0.51) continue
        const source = center.clone().add(new Vector3(x, y, z))
        const bolt = game.scene.children.find((m) => m.visible && m.position.distanceTo(source) < 0.0001)
        assert.ok(bolt?.material.uniforms.power.value > 0.5, 'missing discharge ' + peak)
        const ndc = source.project(camera)
        assert.ok(Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1 && ndc.z < 1, 'outside camera ' + peak)
        hits.add(peak)
      }
    }
    assert.equal(hits.size, cells.length)
    assert.ok(low < -130 && high <= 0)
    assert.ok(pos.distanceTo(center) < 0.001)
    assert.equal(saves, 1)
    assert.deepEqual([...sightings], ['saturn', 'jupiter'])
    assert.deepEqual([...samples], [2])
    game.hud()
    assert.equal(el('stormAction').textContent, '返回云顶')
    game.toggleChase()
    game.slowStorm()
    for (let n = 0; n < 5 / dt; n++) fly()
    game.hud()
    assert.match(el('mode').textContent, /俯瞰.*⅙/)
    game.slowStorm()
    for (let n = 0; n < 4 / dt; n++) fly()
    game.hud()
    assert.equal(el('mode').textContent, '切入云墙')
    fly({ forward: 1 })
    game.hud()
    assert.ok(el('slowStorm').hidden && !el('chase').hidden)
    game.toggleChase()
    game.toggleCore()
    fly()
    game.hud()
    assert.ok(el('slowStorm').hidden && el('chase').hidden)
    console.log('PASS chase', dt, t.toFixed(2), hits.size, low.toFixed(2), saves)
  } finally {
    game.dispose()
    assert.equal(game.scene.children.length, 0)
  }
}
