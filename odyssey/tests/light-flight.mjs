import './scene.mjs'
import assert from 'node:assert/strict'
const { Vector3 } = await import('three')
const { fusionCenter } = await import('../light-flight.js')
const { createDescent } = await import('../descent.js')
const { byId } = await import('../universe.js')
const { profiles } = await import('../strata.js')
const focus = new Vector3().copy(fusionCenter)
const el = (id) => document.getElementById(id)
const phases = ['掠过日冕', '穿过色球层', '切入光球', '穿过对流区', '穿过辐射区', '环绕聚变区']
for (const [dt, aspect] of [
  [1 / 60, 16 / 9],
  [0.05, 390 / 844],
  [0.08, 1],
  [0.22, 2.1],
]) {
  const samples = new Set([2]),
    passes = new Set([1])
  let saves = 0
  const game = createDescent(byId.sun, profiles.sun, samples, () => saves++, new Set(), passes, new Set(), {
    has: () => false,
    count: () => 0,
  })
  const camera = game.camera,
    pos = camera.position
  const glow = game.scene.getObjectByName('energy-source')
  let yaw = 0,
    pitch = 0
  const step = (input = {}) => {
    const s = game.update(dt, { aspect, yaw, pitch, forward: 0, vertical: 0, ...input })
    yaw = s.yaw
    pitch = s.pitch
    assert.ok(Number.isFinite(pitch + yaw + s.speed) && !s.surfaceReached)
    return s
  }
  try {
    let closest = Infinity,
      peak = 0,
      seen = 0
    for (const duration of [23.5, 26]) {
      const layers = new Set()
      game.toggleChase()
      for (let t = dt; t < duration + dt; t += dt) {
        const { speed } = step()
        peak = Math.max(speed, peak)
        assert.ok(speed < 90, 'jump at ' + t + ' speed ' + speed)
        closest = Math.min(closest, pos.distanceTo(focus))
        if (t < duration - 0.001) {
          layers.add(game.index)
          assert.equal(game.interact(), 'capture')
          if (duration === 23.5 && t < 18.4) {
            game.hud()
            assert.equal(el('mode').textContent, phases[game.index])
          }
          if (duration === 26 && t > 2.2 && t < 22.6) {
            assert.ok(glow.visible)
            const p = glow.position.clone().project(camera)
            assert.ok(
              Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1,
              'offscreen ' + t + ' ' + p.toArray(),
            )
            seen++
          }
        }
      }
      assert.equal(layers.size, 6)
      step()
      assert.equal(step().speed, 0)
      game.hud()
      assert.ok(!glow.visible && el('slowStorm').hidden && !el('chase').hidden)
      if (duration === 23.5) {
        assert.equal(game.km, 695700)
        assert.equal(el('chaseText').textContent, '追光升空')
        assert.equal(el('stormAction').textContent, '返回日冕')
        assert.ok(closest < 5)
      } else {
        assert.equal(game.index, 0)
        assert.equal(el('stormAction').textContent, '穿越日珥')
      }
    }
    game.toggleChase()
    game.slowStorm()
    for (let t = 0; t < 6; t += dt) step()
    game.hud()
    assert.match(el('mode').textContent, /日冕.*⅙/)
    step({ forward: 1 })
    game.hud()
    assert.ok(el('slowStorm').hidden && !el('chase').hidden)
    assert.equal(saves, 0)
    assert.deepEqual([...samples], [2])
    assert.deepEqual([...passes], [1])
    console.log(
      'PASS solar flight',
      dt,
      aspect,
      'nearest',
      closest.toFixed(2),
      'peak',
      peak.toFixed(2),
      'in frame',
      seen,
    )
  } finally {
    game.dispose()
    assert.equal(game.scene.children.length, 0)
  }
}
