import { campaigns, codes } from './campaign.mjs'
export { mission } from './campaign.mjs'

// All distances use map coordinates. The UI advances this model in fixed steps.
export const TOWERS = {
  arrow: {
    name: '嫩芽弩塔', cost: 80, desc: '射程远，快速狙击单个敌人', ultimate: '每三箭触发一次双倍伤害',
    levels: [
      { cost: 80, damage: 18, range: 272, interval: .48 },
      { cost: 100, damage: 34, range: 297, interval: .44 },
      { cost: 155, damage: 49, range: 325, interval: .38 }
    ]
  },
  cannon: {
    name: '爆栗炮塔', cost: 120, desc: '炮弹爆炸，重创成群敌人', ultimate: '爆炸点燃敌人，每秒再造成 40 点伤害',
    levels: [
      { cost: 120, damage: 54, range: 237, interval: 1.54, radius: 100 },
      { cost: 140, damage: 99, range: 252, interval: 1.48, radius: 111 },
      { cost: 185, damage: 155, range: 273, interval: 1.34, radius: 125 }
    ]
  },
  frost: {
    name: '霜晶冰塔', cost: 100, desc: '范围减速，让友军多打几轮', ultimate: '每三击冰冻一次，敌人受伤增加 50%',
    levels: [
      { cost: 100, damage: 14, range: 226, interval: .95, radius: 81, slow: .36 },
      { cost: 105, damage: 26, range: 242, interval: .9, radius: 94, slow: .43 },
      { cost: 155, damage: 43, range: 262, interval: .84, radius: 105, slow: .5 }
    ]
  },
  spark: {
    name: '雷光电塔', cost: 150, desc: '连锁闪电，无视甲壳防御', ultimate: '闪电弹射至多 5 个目标，首击伤害翻倍',
    levels: [
      { cost: 150, damage: 26, range: 249, interval: .94, chain: 3 },
      { cost: 155, damage: 45, range: 267, interval: .9, chain: 4 },
      { cost: 210, damage: 66, range: 286, interval: .84, chain: 5 }
    ]
  }
}

export const PRIORITIES = { first: '最前', strong: '最强', fast: '最快' }
export const ENEMIES = {
  shroom: { name: '红伞菇', desc: '常常成群出没，怕范围攻击', hp: 78, speed: 105, reward: 8, leak: 1 },
  bat:    { name: '夜翼蝠', desc: '移速极快，可以用冰塔减速', hp: 66, speed: 185, reward: 8, leak: 1 },
  snail:  { name: '铁甲蜗牛', desc: '甲壳抵挡 60% 的弩箭和炮弹伤害', hp: 194, speed: 74, reward: 14, leak: 2 },
  slime:  { name: '青团怪', desc: '倒下后分裂成两只小青团', hp: 126, speed: 94, reward: 6, leak: 2 },
  mage:   { name: '森灵巫师', desc: '定期治疗附近的其他敌人', hp: 156, speed: 99, reward: 15, leak: 2 },
  beetle: { name: '盾甲虫', desc: '四层护盾能抵挡弩箭、炮弹和冰弹，闪电与法术可穿盾', hp: 136, speed: 89, reward: 14, leak: 2 },
  fox:    { name: '影忍狐', desc: '每三秒向前冲刺，减速或冰冻可阻止冲刺', hp: 105, speed: 121, reward: 11, leak: 1 },
  moth:   { name: '荧光蛾', desc: '附近同伴提速 25%，冰冻可打断加速', hp: 92, speed: 112, reward: 12, leak: 1 },
  king:   { name: '巨菇王', desc: '首领，能抵抗减速和冰冻', hp: 1630, speed: 65, reward: 75, leak: 10, boss: true },
  dragon: { name: '赤焰龙', desc: '首领，每五秒喷火，附近的塔攻速降低 35%', hp: 1580, speed: 68, reward: 85, leak: 12, boss: true }
}

export const SPELLS = {
  fire: { name: '流星火雨', desc: '轰击范围内的敌人，冰冻时伤害增加 50%', radius: 165, cooldown: 23, damage: 270 },
  ice:  { name: '极寒风暴', desc: '冰冻敌人 3 秒，期间受到伤害增加 50%', radius: 193, cooldown: 30, damage: 40 }
}

export function stats(tower) {
  return TOWERS[tower.type].levels[tower.level - 1]
}

export function upgradeCost(tower) {
  return TOWERS[tower.type].levels[tower.level]?.cost ?? null
}

export function refund(tower) {
  const levels = TOWERS[tower.type].levels
  return Math.floor(levels.slice(0, tower.level).reduce((total, s) => total + s.cost, 0) * .75)
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const alive = enemy => enemy.hp > 0
const tick = (time, dt) => time - dt < 1e-9 ? 0 : time - dt
const decode = line => [...line.replaceAll(' ', '')].map(id => codes[id])

// Remix the last four waves without changing the campaign definitions.
// Keep each wave bounded, even for exceptionally long runs.
function endlessWave(stage, round) {
  const pool = campaigns[stage].slice(-4).map(line => line.replace(/[kd]/g, '').split(' '))
  const groups = []
  const count = round < 5 ? 3 : round < 10 ? 4 : 5
  for (let i = 0; i < count; i++) {
    const row = pool[(round + i) % pool.length]
    groups.push(row[(round + i) % row.length])
  }
  if (round % 3 === 0) {
    const boss = stage >= 26 && round % 6 === 0 ? 'd' : 'k'
    groups[1] = boss + groups[1]
  }
  return groups.join(' ')
}

// Long bends let the same tower cover several stretches of road. Match the
// pace and reinforcement strength to the terrain before scaling each battle.
const pace = [
  // Speed, initial HP, extra HP per wave (multipliers of the species base).
  [1.06, 1.25, .45], // Sakura
  [1.04, 1.20, .40], // Coast
  [1.11, 1.26, .49], // Snow
  [1.05, 1.21, .47], // Bamboo
  [1.26, 1.34, .64], // Sky
  [1.26, 1.32, .60], // Desert
  [1.10, 1.26, .54], // Coral
  [1.05, 1.22, .44], // Candy
  [1.05, 1.24, .52], // Gears
  [1.12, 1.28, .54]  // Volcano
]

function chapterRules(stage) {
  if (stage < 3) return {
    gold: [300, 325, 350][stage],
    speed: 1 + .035 * stage,
    interval: .9 - stage * .045
  }
  const chapter = Math.floor((stage - 3) / 5)
  const level = (stage - 3) % 5
  const [speed, baseHp, growth] = pace[chapter]
  return {
    gold: 330 + 10 * chapter + 5 * level,
    speed: speed + .006 * level,
    interval: .89 - .008 * chapter,
    baseHp: baseHp + .018 * level,
    growth: growth + .012 * level
  }
}

// Moon has less usable road than the valley. Ease into its early waves, then
// ramp up once the player can afford frost and a source of armour bypass.
function healthScale(stage, wave, type, rules) {
  const last = campaigns[stage].length
  const extra = wave - last
  if (extra > 0) return healthScale(stage, last, type, rules) + .52 * extra + .055 * extra * extra
  if (stage >= 3) {
    const scale = rules.baseHp + rules.growth * (wave - 1)
    if (!ENEMIES[type].boss) return scale
    const twins = campaigns[stage][wave - 1].match(/[kd]/g)?.length === 2
    return scale * (wave < last ? .65 : twins ? .64 : .85)
  }
  if (type === 'king') return [3, 4.8, 5.5][stage]
  if (stage === 0) return 1 + (wave - 1) * .4
  if (stage === 1) return 1.3 + (wave - 1) * .48
  return 1.25 + (wave - 1) * .33 + Math.max(0, wave - 5) * .23
}

export class Game {
  constructor(map, stage = 0, emit = () => {}) {
    this.map = map
    this.stage = stage
    this._rules = chapterRules(stage)
    this.emit = emit
    this.state = 'ready'
    this.lives = 20
    this.gold = this._rules.gold
    this.kills = 0
    this.wave = 0
    this.spawned = 0
    this.waves = campaigns[stage].map(decode)
    this.campaignLength = this.waves.length
    this.endless = false
    this.haste = 1
    this.recharge = 1
    this.enemies = []
    this.towers = map.slots.map(() => null)
    this.cooldowns = { fire: 0, ice: 0 }
    this._flights = []
    this._nextId = 1
    this.length = 0
    this._segments = []
    for (let i = 1; i < map.path.length; i++) {
      const [x, y] = map.path[i - 1]
      const [x2, y2] = map.path[i]
      const length = Math.hypot(x2 - x, y2 - y)
      if (!length) continue
      this._segments.push({ x, y, dx: (x2 - x) / length, dy: (y2 - y) / length,
        start: this.length, end: this.length + length })
      this.length += length
    }
  }

  point(distance) {
    const d = Math.min(this.length, Math.max(0, distance))
    const edge = this._segments.find(s => s.end >= d)
    return { x: edge.x + edge.dx * (d - edge.start), y: edge.y + edge.dy * (d - edge.start) }
  }

  _active() {
    return this.state === 'ready' || this.state === 'playing'
  }

  build(index, type) {
    if (!this._active() || !Number.isInteger(index) || this.towers[index] !== null ||
        !Object.hasOwn(TOWERS, type) || this.gold < TOWERS[type].cost) return false
    const [x, y] = this.map.slots[index]
    const tower = { x, y, index, type, level: 1, priority: 'first', shots: 0, delay: 0, scorch: 0 }
    this.towers[index] = tower
    this.gold -= TOWERS[type].cost
    this.emit({ kind: 'build', index, tower, x, y })
    return true
  }

  upgrade(index) {
    const tower = this.towers[index]
    if (!this._active() || !Number.isInteger(index) || !tower) return false
    const price = upgradeCost(tower)
    if (price == null || price > this.gold) return false
    this.gold -= price
    tower.level++
    this.emit({ kind: 'upgrade', index, tower, x: tower.x, y: tower.y })
    return true
  }

  sell(index) {
    const tower = this.towers[index]
    if (!this._active() || !Number.isInteger(index) || !tower) return false
    this.gold += refund(tower)
    this.towers[index] = null
    this.emit({ kind: 'sell', index, tower, x: tower.x, y: tower.y })
    return true
  }

  cyclePriority(index) {
    const tower = this.towers[index]
    if (!this._active() || !Number.isInteger(index) || !tower) return false
    const priorities = Object.keys(PRIORITIES)
    tower.priority = priorities[(priorities.indexOf(tower.priority) + 1) % priorities.length]
    return true
  }

  continueEndless() {
    if (this.state !== 'won' || this.endless) return false
    this.endless = true
    this._queueEndlessWave()
    this.state = 'ready'
    return true
  }

  _queueEndlessWave() {
    this._nextLine = endlessWave(this.stage, this.wave - this.campaignLength + 1)
    this.waves.push(decode(this._nextLine))
  }

  start() {
    if (this.state !== 'ready') return false
    this.state = 'playing'
    this.wave++
    this.spawned = 0
    this._delays = []
    let pause = 0
    const interval = Math.max(.49, this._rules.interval - this.wave * .04)
    const line = this.endless ? this._nextLine : campaigns[this.stage][this.wave - 1]
    for (const code of line) {
      if (code === ' ') pause = 1.18
      else {
        this._delays.push(interval + pause)
        pause = 0
      }
    }
    this._spawnDelay = 0
    this.emit({ kind: 'wave', wave: this.wave })
    this._advanceSpawns(0)
    return true
  }

  _advanceSpawns(dt) {
    this._spawnDelay -= dt
    const pack = this.waves[this.wave - 1]
    while (this._spawnDelay <= 0 && this.spawned < pack.length) {
      this._spawn(pack[this.spawned++])
      this._spawnDelay += this._delays[this.spawned] ?? Infinity
    }
  }

  _spawn(type, distance = 0, mini = false) {
    const base = ENEMIES[type]
    const factor = healthScale(this.stage, this.wave, type, this._rules)
    const maxHp = Math.round(base.hp * factor * (mini ? .32 : 1))
    const enemy = {
      id: this._nextId++, type, mini, distance, ...this.point(distance), maxHp, hp: maxHp,
      speed: base.speed * (mini ? 1.53 : 1) * this._rules.speed,
      boss: !!base.boss, shield: type === 'beetle' ? 4 : 0, boost: 0,
      skillDelay: type === 'fox' ? 3 : type === 'dragon' ? 5 : 0,
      reward: mini ? 3 : base.reward, leak: mini ? 1 : base.leak,
      freeze: 0, slow: 0, burn: 0, slowRate: 0, burnDelay: 0, healDelay: 2, incoming: 0
    }
    this.enemies.push(enemy)
    this.emit({ kind: 'spawn', enemy, x: enemy.x, y: enemy.y })
  }

  _damage(enemy, amount, type) {
    if (!alive(enemy)) return
    if (enemy.shield && ['arrow', 'cannon', 'frost'].includes(type)) {
      enemy.shield--
      this.emit({ kind: 'block', enemy, x: enemy.x, y: enemy.y })
      return
    }
    if (enemy.type === 'snail' && (type === 'arrow' || type === 'cannon')) amount *= .4
    const damage = Math.round(amount * (enemy.freeze > 0 ? 1.5 : 1))
    enemy.hp = Math.max(0, enemy.hp - damage)
    const { x, y, reward } = enemy
    this.emit({ kind: 'hit', type, x, y, enemy, damage })
    if (alive(enemy)) return
    this.kills++
    this.gold += reward
    this.emit({ kind: 'death', type: enemy.type, x, y, enemy, reward })
    if (enemy.type === 'slime' && !enemy.mini) {
      this._spawn('slime', Math.max(33, enemy.distance), true)
      this._spawn('slime', Math.max(0, enemy.distance - 33), true)
    }
  }

  cast(type, x, y) {
    if (this.state !== 'playing' || !Object.hasOwn(SPELLS, type) || this.cooldowns[type] > 0 ||
        !Number.isFinite(x) || !Number.isFinite(y)) return false
    const { radius, cooldown, damage } = SPELLS[type]
    this.cooldowns[type] = cooldown
    this.emit({ kind: 'spell', type, x, y, radius })
    for (const enemy of this._within({ x, y }, radius)) {
      this._damage(enemy, damage, type)
      if (type === 'ice') enemy.freeze = enemy.boss ? 1.5 : 3
    }
    this.enemies = this.enemies.filter(alive)
    this._checkClear()
    return true
  }

  // Snapshot the victim list: newly split slimes don't inherit the killing hit.
  _within(center, radius) {
    return this.enemies.filter(e => alive(e) && dist(center, e) <= radius)
  }

  _skill(enemy, dt) {
    enemy.skillDelay = tick(enemy.skillDelay, dt)
    if (enemy.skillDelay > 0) return
    const { x, y } = enemy
    if (enemy.type === 'fox') {
      enemy.skillDelay = 3
      if (enemy.slow > 0) return
      enemy.distance = Math.min(this.length, enemy.distance + 95)
      const end = this.point(enemy.distance)
      this.emit({ kind: 'dash', enemy, x, y, tx: end.x, ty: end.y })
    } else if (enemy.type === 'moth') {
      enemy.skillDelay = .5
      for (const ally of this._within(enemy, 150)) {
        if (ally !== enemy) ally.boost = .5
      }
    } else if (enemy.type === 'dragon') {
      enemy.skillDelay = 5
      const radius = 230
      const targets = []
      for (const tower of this.towers) {
        if (!tower || dist(tower, enemy) > radius) continue
        tower.scorch = 2.5
        targets.push({ x: tower.x, y: tower.y, index: tower.index })
      }
      this.emit({ kind: 'flame', enemy, x, y, radius, targets })
    }
  }

  _move(enemy, dt) {
    if (enemy.burn > 0) {
      enemy.burnDelay -= dt
      if (enemy.burnDelay <= 0) {
        enemy.burnDelay += .5
        this._damage(enemy, 20, 'burn')
        if (!alive(enemy)) return
      }
      enemy.burn = tick(enemy.burn, dt)
    }
    if (enemy.freeze <= 0) {
      if (enemy.type === 'fox' || enemy.type === 'moth' || enemy.type === 'dragon') this._skill(enemy, dt)
      const speed = enemy.speed * (enemy.slow > 0 ? 1 - enemy.slowRate : 1) * (enemy.boost > 0 ? 1.25 : 1)
      enemy.distance += speed * dt
      Object.assign(enemy, this.point(enemy.distance))
      if (enemy.distance >= this.length) {
        enemy.hp = 0
        this.lives = Math.max(0, this.lives - enemy.leak)
        this.emit({ kind: 'leak', enemy, x: enemy.x, y: enemy.y, damage: enemy.leak })
        if (!this.lives) {
          this.state = 'lost'
          this.emit({ kind: 'lost', wave: this.wave })
        }
        return
      }
      if (enemy.type === 'mage') this._heal(enemy, dt)
    }
    enemy.freeze = tick(enemy.freeze, dt)
    enemy.slow = tick(enemy.slow, dt)
    enemy.boost = tick(enemy.boost, dt)
  }

  _heal(mage, dt) {
    mage.healDelay = tick(mage.healDelay, dt)
    if (mage.healDelay > 0) return
    mage.healDelay = 3.2
    for (const enemy of this._within(mage, 172)) {
      if (enemy === mage || enemy.hp >= enemy.maxHp) continue
      const amount = Math.min(enemy.maxHp - enemy.hp, Math.round(enemy.maxHp * .12), 100)
      enemy.hp += amount
      this.emit({ kind: 'heal', enemy, x: enemy.x, y: enemy.y, amount })
    }
  }

  _select(tower, range) {
    const key = { first: 'distance', fast: 'speed', strong: 'hp' }[tower.priority]
    let best = null
    for (const e of this.enemies) {
      // Skip targets already covered by lethal projectiles in flight.
      if (e.hp <= e.incoming || dist(tower, e) > range) continue
      if (!best || e[key] > best[key] || (e[key] === best[key] && e.distance > best.distance)) best = e
    }
    return best
  }

  _chain(first, count) {
    const victims = [first]
    while (victims.length < count) {
      let closest = null
      let best = 162
      for (const e of this.enemies) {
        if (!alive(e) || victims.includes(e)) continue
        const d = dist(e, victims.at(-1))
        if (d < best) {
          best = d
          closest = e
        }
      }
      if (!closest) break
      victims.push(closest)
    }
    return victims
  }

  _attack(tower, dt) {
    tower.delay = tick(tower.delay, dt * this.haste * (tower.scorch > 0 ? .65 : 1))
    tower.scorch = tick(tower.scorch, dt)
    if (tower.delay > 0) return
    const s = stats(tower)
    const target = this._select(tower, s.range)
    if (!target) return
    const { type, x, y } = tower
    tower.shots++
    tower.delay = s.interval
    const power = tower.level === 3 && (type === 'spark' || type === 'cannon' || tower.shots % 3 === 0)
    const victims = type === 'spark' ? this._chain(target, s.chain) : [target]
    const duration = type === 'spark' ? 0 : Math.max(.09, dist(tower, target) / (type === 'cannon' ? 740 : 1250))
    const targets = victims.map(({ id, x, y }) => ({ id, x, y }))
    this.emit({ kind: 'shot', tower, type, x, y, tx: target.x, ty: target.y, target, targets, duration, power })
    if (type === 'spark') {
      victims.forEach((e, i) => this._damage(e, s.damage * (power && i === 0 ? 2 : 1), type))
    } else {
      const damage = s.damage * (power && type === 'arrow' ? 2 : 1)
      const reserved = target.shield ? 0 : target.type === 'snail' && type !== 'frost' ? Math.round(.4 * damage) : damage
      target.incoming += reserved
      this._flights.push({ type, target, s, time: duration, damage, reserved, power })
    }
  }

  _impact({ type, target, s, damage, reserved, power }) {
    const { x, y } = target
    const radius = s.radius ?? 0
    target.incoming -= reserved
    this.emit({ kind: 'impact', type, x, y, radius, power })
    for (const e of radius ? this._within(target, radius) : [target]) {
      const blocked = e.shield > 0
      this._damage(e, damage, type)
      if (!alive(e)) continue
      if (type === 'frost') {
        const resist = e.boss ? .5 : 1
        const rate = s.slow * resist
        if (e.slow === 0 || rate >= e.slowRate) {
          e.slow = 1.6
          e.slowRate = rate
        }
        if (power) e.freeze = Math.max(e.freeze, .85 * resist)
      }
      if (type === 'cannon' && power && !blocked) {
        if (e.burn <= 0) e.burnDelay = .5
        e.burn = 2.01
      }
    }
  }

  _checkClear() {
    if (this.enemies.length || this.spawned < this.waves[this.wave - 1].length) return
    this._flights = []
    for (const tower of this.towers) if (tower) tower.delay = tower.scorch = 0
    const reward = 45 + this.wave * 5
    this.gold += reward
    if (this.endless) this._queueEndlessWave()
    this.state = this.wave === this.waves.length ? 'won' : 'ready'
    this.emit({ kind: 'clear', wave: this.wave, reward })
    if (this.state === 'won') this.emit({ kind: 'won', wave: this.wave })
  }

  update(dt) {
    if (this.state !== 'playing' || !Number.isFinite(dt) || dt <= 0) return
    this._advanceSpawns(dt)
    for (const key of Object.keys(SPELLS)) this.cooldowns[key] = tick(this.cooldowns[key], dt * this.recharge)
    for (const e of this.enemies) {
      if (alive(e)) this._move(e, dt)
      if (this.state === 'lost') {
        this.enemies = this.enemies.filter(alive)
        return
      }
    }
    this._flights = this._flights.filter(shot => {
      shot.time -= dt
      if (shot.time > 0) return true
      this._impact(shot)
      return false
    })
    for (const tower of this.towers) if (tower) this._attack(tower, dt)
    this.enemies = this.enemies.filter(alive)
    this._checkClear()
  }
}
