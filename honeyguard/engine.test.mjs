import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, TOWERS, SPELLS, stats, upgradeCost, refund } from './engine.mjs'
import { MAPS } from './maps.mjs'

function playWave(game, step = () => {}) {
  assert.ok(game.start())
  assert.equal(game.start(), false)
  for (let t = 0; t < 90 * 60 && game.state === 'playing'; t++) {
    game.update(1 / 60)
    if (game.state === 'playing') step(game)
  }
  assert.notEqual(game.state, 'playing', 'wave timed out')
}

test('invalid and unaffordable actions do not change the economy', () => {
  const game = new Game(MAPS[0])
  const initial = game.gold
  assert.ok(!game.build(-1, 'arrow'))
  assert.ok(!game.build(0, 'unknown'))
  assert.ok(!game.upgrade(0))
  assert.ok(!game.sell(0))
  assert.ok(game.build(0, 'arrow'))
  assert.ok(!game.build(0, 'frost'))
  assert.equal(game.gold, initial - TOWERS.arrow.cost)
  const tower = game.towers[0]
  for (const priority of ['strong', 'fast', 'first']) {
    assert.ok(game.cyclePriority(0))
    assert.equal(tower.priority, priority)
  }
  const next = upgradeCost(tower)
  const range = stats(tower).range
  assert.ok(game.upgrade(0))
  assert.ok(stats(tower).range > range)
  assert.ok(!game.upgrade(0))
  assert.equal(game.gold, initial - TOWERS.arrow.cost - next)
  assert.equal(refund(tower), Math.floor((initial - game.gold) * .75))
  assert.ok(game.sell(0))
  assert.equal(game.gold, initial - TOWERS.arrow.cost - next + refund(tower))
  assert.equal(game.towers[0], null)
})

test('spells respect cooldowns and ice amplifies fire damage', () => {
  const hits = []
  const game = new Game(MAPS[0], 0, e => {
    if (e.kind === 'hit') hits.push(e.damage)
  })
  assert.ok(!game.cast('ice', 0, 0))
  game.start()
  const enemy = game.enemies[0]
  assert.ok(game.cast('ice', enemy.x, enemy.y))
  assert.ok(!game.cast('ice', enemy.x, enemy.y))
  for (let i = 0; i < 60; i++) game.update(1 / 60)
  assert.equal(enemy.distance, 0)
  assert.ok(game.cast('fire', enemy.x, enemy.y))
  assert.equal(hits[1], SPELLS.fire.damage * 1.5)
  while (game.state === 'playing') game.update(1 / 60)
  assert.equal(game.cooldowns.fire, 0)
  assert.ok(game.cooldowns.ice > 0)
  const time = game.cooldowns.ice
  game.update(10)
  assert.equal(game.cooldowns.ice, time)
})

test('the killing explosion does not also hit newly split slimes', () => {
  const game = new Game(MAPS[2], 2)
  game.start()
  const first = game.enemies[0]
  assert.equal(first.type, 'slime')
  assert.ok(game.cast('fire', first.x, first.y))
  assert.equal(game.kills, 1)
  assert.equal(game.enemies.length, 2)
  assert.ok(game.enemies.every(e => e.mini && e.hp === e.maxHp))
  assert.notEqual(game.enemies[0].distance, game.enemies[1].distance)
})

test('blessings speed up tower attacks and spells independently', () => {
  const game = new Game({ path: [[0, 0], [2000, 0]], slots: [[0, 120]] })
  assert.equal(game.haste, 1)
  assert.equal(game.recharge, 1)
  game.haste = 1.08
  game.recharge = 1.15
  game.build(0, 'arrow')
  game.start()
  game.update(1 / 60)
  const tower = game.towers[0]
  assert.equal(tower.shots, 1)
  assert.ok(game.cast('ice', 0, 0))
  for (let i = 0; i < 26; i++) game.update(1 / 60)
  assert.equal(tower.shots, 1)
  game.update(1 / 60)
  assert.equal(tower.shots, 2)
  const remaining = SPELLS.ice.cooldown - 27 / 60 * game.recharge
  assert.ok(Math.abs(remaining - game.cooldowns.ice) < 1e-8)
})

test('an undefended hive loses and the round cannot be resumed', () => {
  const events = []
  const game = new Game(MAPS[0], 0, e => events.push(e.kind))
  for (let i = 0; i < game.waves.length && game.state === 'ready'; i++) playWave(game)
  assert.equal(game.state, 'lost')
  assert.equal(game.lives, 0)
  assert.equal(game.kills, 0)
  assert.ok(!game.start())
  assert.ok(!game.continueEndless())
  assert.ok(!game.build(0, 'arrow'))
  game.update(1 / 60)
  assert.equal(events.at(-1), 'lost')
  assert.equal(events.filter(kind => kind === 'lost').length, 1)
})

test('every slot is usable even by the shortest range basic tower', () => {
  const range = Math.min(...Object.values(TOWERS).map(t => t.levels[0].range))
  for (const map of MAPS) {
    for (const [x, y] of map.slots) {
      assert.ok(map.path.some(([u, v]) => Math.hypot(x - u, y - v) < range), map.name + ' ' + [x, y])
    }
  }
})

// This reference build uses only public player actions between waves. It
// spends spell charges on threats that make it past the first two bends.
const sites = [
  [2, 6, 1, 7, 4, 8],
  [7, 2, 9, 6, 0, 3],
  [5, 8, 2, 0, 7, 3]
]
const plan = ['arrow', 'spark', 'frost', 'cannon', 'arrow', 'frost']
function defend(g) {
  if (!g.enemies.length) return
  const lead = g.enemies.reduce((a, b) => a.distance > b.distance ? a : b)
  if (lead.distance < g.length * .72) return
  g.cast('ice', lead.x, lead.y)
  g.cast('fire', lead.x, lead.y)
}

for (const [stage, map] of MAPS.entries()) {
  test(map.name + ' supports a full-health campaign win and three endless waves without extra gold', () => {
    let cleared = 0
    let defeatedBoss = false
    let built = 0
    let wins = 0
    const game = new Game(map, stage, event => {
      if (event.kind === 'clear') cleared++
      if (event.kind === 'won') wins++
      if (event.kind === 'death' && event.type === 'king') defeatedBoss = true
    })
    const order = sites[stage]
    assert.ok(!game.continueEndless())
    for (let i = 0; i < game.waves.length; i++) {
      while (built < plan.length && game.build(order[built], plan[built])) built++
      if (built === plan.length) {
        for (let pass = 0; pass < 2; pass++) {
          for (const index of order) game.upgrade(index)
        }
      }
      assert.ok(game.gold >= 0)
      playWave(game, defend)
      assert.equal(cleared, i + 1)
    }
    assert.equal(game.state, 'won')
    assert.equal(game.lives, 20)
    assert.ok(defeatedBoss)
    assert.ok(!game.start())
    assert.ok(!game.sell(order[0]))

    const { wave, gold, kills } = game
    assert.ok(game.continueEndless())
    assert.ok(!game.continueEndless())
    assert.equal(game.endless, true)
    assert.equal(game.wave, wave)
    assert.equal(game.campaignLength, wave)
    assert.equal(game.gold, gold)
    assert.equal(game.kills, kills)
    for (let round = 1; round <= 3; round++) {
      assert.equal(game.state, 'ready')
      assert.equal(game.waves.length, game.wave + 1)
      const next = game.waves.at(-1)
      assert.ok(new Set(next).size > 1)
      assert.equal(next.includes('king'), round % 3 === 0)
      game.towers.forEach((tower, index) => {
        if (!tower) game.build(index, 'spark')
      })
      for (let i = 0; i < game.towers.length; i++) game.upgrade(i)
      playWave(game, defend)
      assert.equal(game.wave, wave + round)
      assert.equal(cleared, game.wave)
      assert.equal(wins, 1)
    }
    assert.equal(game.state, 'ready')
    assert.equal(new Game(map, stage).waves.length, wave)
  })
}
