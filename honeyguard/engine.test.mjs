import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, TOWERS, SPELLS, ENEMIES, mission, stats, upgradeCost, refund } from './engine.mjs'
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

for (const [stage, map] of MAPS.slice(0, 3).entries()) {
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

test('each mission has its own title, tactical preview, full roster and finale', () => {
  assert.equal(MAPS.length, 53)
  const titles = new Set()
  const rosters = new Set()
  for (const [stage, map] of MAPS.entries()) {
    const { title, desc, waves } = mission(stage)
    const game = new Game(map, stage)
    assert.equal(title.length, 4)
    assert.ok(desc)
    assert.equal(game.waves.length, waves)
    assert.ok(game.waves.every(wave => wave.length && wave.every(id => ENEMIES[id])))
    assert.ok(game.waves.at(-1).some(id => ENEMIES[id].boss))
    titles.add(title)
    for (const wave of game.waves) {
      const roster = wave.join()
      assert.ok(!rosters.has(roster), title + ' reuses another wave')
      rosters.add(roster)
    }
  }
  assert.equal(titles.size, MAPS.length)
  assert.equal(rosters.size, 493)
})

const road = { path: [[0, 0], [2000, 0]], slots: [[140, 90]] }

function advance(game, frames) {
  for (let i = 0; i < frames; i++) game.update(1 / 60)
}

test('beetles block four bolts, while lightning and spells bypass shields', () => {
  const game = new Game(road, 8)
  game.build(0, 'arrow')
  game.start()
  const first = game.enemies[0]
  assert.equal(first.shield, 4)
  advance(game, 104)
  assert.equal(first.shield, 0)
  assert.equal(first.hp, first.maxHp)
  advance(game, 30)
  assert.ok(first.hp < first.maxHp)

  const magic = new Game(road, 8)
  magic.build(0, 'spark')
  magic.start()
  const target = magic.enemies[0]
  advance(magic, 2)
  assert.ok(target.hp < target.maxHp)
  assert.equal(target.shield, 4)
  magic.cast('fire', target.x, target.y)
  assert.equal(target.hp, 0)
})

test('a frost tower prevents the fox from dashing past the bend', () => {
  const race = frost => {
    const game = new Game(road, 22)
    if (frost) game.build(0, 'frost')
    game.start()
    const fox = game.enemies[0]
    assert.equal(fox.type, 'fox')
    advance(game, 180)
    return fox.distance - fox.speed * 3
  }
  assert.ok(Math.abs(race(false) - 95) < .001)
  assert.ok(race(true) < 0)
})

test('freezing a moth stops it refreshing the speed buff', () => {
  const game = new Game(road, 33)
  game.start()
  advance(game, 90)
  const [leader, moth] = game.enemies
  assert.equal(moth.type, 'moth')
  assert.ok(leader.boost > 0)
  game.cast('ice', moth.x, moth.y)
  advance(game, 40)
  assert.equal(leader.boost, 0)
  assert.ok(moth.freeze > 0)
})

// Prefer inner bends. A more specialised build helps against concentrated
// armour, early bosses or dense packs. Every route uses the same economy,
// attacks and targeting as a player, with only the two normal haste rewards.
function route(game) {
  const points = []
  for (let d = 0; d < game.length; d += 10) points.push(game.point(d))
  const build = {
    7: 'sfcaas', 11: 'asafca', 22: 'safcaf', 25: 'sfcaas', 30: 'sfcaas',
    31: 'sfcaas', 36: 'sacfa', 37: 'sfcaas', 38: 'sacfa', 39: 'afsaca', 40: 'sfcaas', 42: 'sfcaas',
    46: 'asafca', 47: 'fsacsa'
  }[game.stage] || 'asfcaf'
  const types = { a: 'arrow', s: 'spark', f: 'frost', c: 'cannon' }
  return game.map.slots.map(([x, y], index) => ({
    index, score: points.filter(p => (p.x - x) ** 2 + (p.y - y) ** 2 <= 260 ** 2).length
  })).sort((a, b) => b.score - a.score).slice(0, build.length)
    .map(({ index }, i) => ({ index, type: types[build[i]] }))
}

for (let stage = 3; stage < MAPS.length; stage++) {
  test(mission(stage).title + ' can be cleared without a leak', () => {
    let bossKills = 0
    let scorched = 0
    const game = new Game(MAPS[stage], stage, event => {
      if (event.kind === 'death' && event.enemy.boss) bossKills++
      if (event.kind === 'flame') {
        for (const target of event.targets) {
          assert.equal(game.towers[target.index].scorch, 2.5)
          scorched++
        }
      }
    })
    const itinerary = route(game)
    for (let i = 0; i < game.campaignLength; i++) {
      if (i === 3 || i === 6) game.haste += .08
      for (const { index, type } of itinerary) {
        if (!game.towers[index] && !game.build(index, type)) break
      }
      if (itinerary.every(({ index }) => game.towers[index])) {
        for (let pass = 0; pass < 2; pass++) {
          for (const { index } of itinerary) game.upgrade(index)
        }
      }
      playWave(game, defend)
      assert.ok(game.gold >= 0)
      assert.equal(game.lives, 20, 'wave ' + game.wave)
      assert.ok(game.towers.every(tower => !tower || tower.scorch === 0))
    }
    assert.equal(game.state, 'won')
    const roster = game.waves.flat()
    assert.equal(bossKills, roster.filter(type => ENEMIES[type].boss).length)
    if (roster.includes('dragon')) assert.ok(scorched > 0)
    assert.ok(game.continueEndless())
    assert.equal(game.waves.at(-1).some(id => ENEMIES[id].boss), false)
  })
}
