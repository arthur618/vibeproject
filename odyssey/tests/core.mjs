// Check the same autopilot the player uses at both fast and slow frame rates.
import './scene.mjs'
import assert from 'node:assert/strict'
const { Vector3 } = await import('three')
const { coreSite, coreNotes } = await import('../core-flight.js')
const { createDescent } = await import('../descent.js')
const { profiles } = await import('../strata.js')
const { byId } = await import('../universe.js')

for (const id of Object.keys(coreNotes)) {
  const site = coreSite(id)
  const center = new Vector3(site.x, site.y, site.z)
  for (const dt of [1 / 60, 0.08, 0.22]) {
    const sampled = new Set([2]),
      storms = new Set([id]),
      cores = new Set()
    let writes = 0
    const dive = createDescent(byId[id], profiles[id], sampled, () => writes++, storms, new Set(), cores)
    let yaw = 0,
      pitch = -0.36
    const position = dive.camera.position
    const step = (extra = {}) => {
      const status = dive.update(dt, { yaw, pitch, aspect: 1.65, forward: 0, vertical: 0, ...extra })
      assert.ok(Number.isFinite(status.speed) && !status.surfaceReached)
      yaw = status.yaw
      pitch = status.pitch
      return status
    }
    try {
      dive.toggleCore()
      let closest = Infinity
      for (let t = 0; t < 26; t += dt) {
        const status = step({ aspect: t < 10 ? 1.65 : 0.55 })
        assert.ok(status.speed < 300, 'No sudden jump on orientation change')
        closest = Math.min(closest, position.distanceTo(center))
      }
      assert.ok(closest < 0.15 * site.radius)
      assert.ok(position.distanceTo(center) > 3 * site.radius)
      const facing = dive.camera.getWorldDirection(new Vector3())
      assert.ok(facing.dot(center.clone().sub(position).normalize()) > 0.995)
      assert.deepEqual([...cores], [id])
      assert.deepEqual([...sampled], [2])
      assert.equal(writes, 1)
      dive.toggleStorm()
      for (let i = 0; i < 5; i++) step()
      step({ turning: true })
      const anchor = position.clone()
      for (let i = 0; i < 10; i++) step()
      assert.ok(position.distanceTo(anchor) < 0.01)
      dive.toggleCore(true)
      for (let t = 0; t < 6; t += dt) step()
      assert.ok(position.distanceTo(center) < 0.001)
      assert.equal(writes, 1)
      dive.interact()
      for (let t = 0; t < 2; t += dt) step()
      assert.deepEqual([...sampled], [2, 4])
      assert.equal(writes, 2)
      for (let t = 0; t < 2; t += dt) step({ level: true, forward: 1 })
      assert.ok(position.distanceTo(center) > 40)
      assert.equal(position.y, site.y)
    } finally {
      dive.dispose()
      assert.equal(dive.scene.children.length, 0)
    }
  }
  console.log('PASS', id, 'orbit, transit, look back, takeover, centre, sample, free flight')
}
