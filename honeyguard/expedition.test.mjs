import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { MAPS, CHAPTERS } from './maps.mjs'
import { Game, ENEMIES } from './engine.mjs'
import { changeHero, HEROES } from './roster.mjs'

test('the atlas covers each level once, with real map and actor assets', () => {
  const levels = CHAPTERS.flatMap(({ first, count }, chapter) =>
    Array.from({ length: count }, (_, i) => {
      const level = first + i,
        map = MAPS[level]
      assert.equal(map.chapter, chapter)
      assert.ok(existsSync(new URL(map.image, import.meta.url)))
      return level
    }),
  )
  assert.deepEqual(
    levels,
    MAPS.map((_, i) => i),
  )
  assert.equal(new Set(MAPS.map((m) => m.image)).size, 13)
  for (const id of ['bee', ...Object.keys(HEROES), ...Object.keys(ENEMIES)]) {
    assert.ok(existsSync(new URL('assets/actors/' + id + '.webp', import.meta.url)))
  }
})

test('the five battles on each new map use different construction sites', () => {
  for (const { first, count } of CHAPTERS.slice(1)) {
    const layouts = MAPS.slice(first, first + count).map((m) => JSON.stringify(m.slots))
    assert.equal(new Set(layouts).size, 5)
  }
})

test('hero changes never stack bonuses or refund coins already spent', () => {
  const game = new Game(MAPS[0])
  assert.ok(changeHero(game, 'storm'))
  assert.equal(game.lives, 23)
  assert.ok(changeHero(game, 'winter'))
  assert.equal(game.lives, 20)
  assert.equal(game.recharge, 1.16)
  assert.ok(changeHero(game, 'ranger'))
  assert.equal(game.recharge, 1)
  assert.equal(game.haste, 1.06)
  assert.ok(changeHero(game, 'bomber'))
  assert.ok(changeHero(game, 'bomber'))
  assert.equal(game.haste, 1)
  assert.equal(game.gold, 345)
  assert.ok(game.build(0, 'spark'))
  assert.ok(game.build(1, 'frost'))
  assert.ok(game.build(2, 'arrow'))
  assert.equal(changeHero(game, 'ranger'), false)
  assert.equal(game.gold, 15)
  assert.ok(game.sell(2))
  assert.ok(changeHero(game, 'ranger'))
  assert.equal(game.gold, 30)
  game.start()
  assert.equal(changeHero(game, 'winter'), false)
  assert.equal(game.hero, 'ranger')
})
