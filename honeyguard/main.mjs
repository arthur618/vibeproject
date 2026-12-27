import {
  Game,
  mission,
  TOWERS,
  SPELLS,
  ENEMIES,
  stats,
  upgradeCost,
  refund,
  PRIORITIES,
} from './engine.mjs'
import { MAPS } from './maps.mjs'
import { Painter } from './paint.mjs'
import { atlas } from './atlas.mjs'
import { HEROES, heroDialog, changeHero, bestiary } from './roster.mjs'
import { audio } from './audio.mjs'

const $ = (id) => document.getElementById(id)
const asset = (id) => (id === 'bee' || id in ENEMIES || id in HEROES ? 'actors/' : '') + id
const img = (file, cls = '') => '<img class="' + cls + '" alt="" src="assets/' + asset(file) + '.webp">'
const cost = (value) => '<span class="cost">' + img('coin') + value + '</span>'
const btn = (label, act, cls = '') =>
  '<button class="btn ' + cls + '" data-act="' + act + '">' + label + '</button>'
const stars = (n) =>
  '<div class="stars">' + [1, 2, 3].map((i) => img('star', i > n ? 'off' : '')).join('') + '</div>'
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
const towerIds = Object.keys(TOWERS)
const spells = Object.keys(SPELLS)
const field = $('field'),
  panel = $('panel'),
  shade = $('shade'),
  modal = $('modal')
const ui = { slot: null, over: null, tower: null, spell: null, preview: null, point: null, hint: false }
const profile = { stars: [], records: [], effects: true, music: false, hero: 'ranger', stage: 0 }
try {
  Object.assign(profile, JSON.parse(localStorage.getItem('honeyguard:1')))
} catch {}
// Expand existing three-level saves without clearing stars or endless scores.
for (const key of ['stars', 'records'])
  profile[key] = MAPS.map((_, i) => Math.max(0, Number(profile[key]?.[i]) || 0))
if (!Object.hasOwn(HEROES, profile.hero)) profile.hero = 'ranger'
if (!Number.isInteger(profile.stage) || !MAPS[profile.stage]) profile.stage = 0
const address = new URL(location.href)
const requestedLevel = Number(address.searchParams.get('level'))
if (Number.isInteger(requestedLevel) && MAPS[requestedLevel - 1]) profile.stage = requestedLevel - 1
let chapter = 0,
  inspecting = profile.hero
function save() {
  try {
    localStorage.setItem('honeyguard:1', JSON.stringify(profile))
  } catch {}
}
audio.effects = profile.effects
audio.music = profile.music
let game,
  view,
  speed = 1,
  showHint = false,
  dialog = '',
  noticeTimer,
  lastDisplay = '',
  previousDialog = ''
const active = () => game.state === 'playing'
const ready = () => game.state === 'ready'
const waveIndex = () => (ready() ? game.wave : game.wave - 1)
const starsWon = () => (game.lives >= 20 ? 3 : game.lives > 10 ? 2 : 1)
const portrait = matchMedia('(max-aspect-ratio: 1/1)')
function resize() {
  const width = portrait.matches
    ? Math.min(innerWidth, innerHeight * 0.88)
    : Math.min(innerWidth, innerHeight * 2.24)
  document.documentElement.style.fontSize = width / 1672 + 'px'
  $('hoverTip').hidden = true
  if (game) renderPanel()
}
addEventListener('resize', resize)
resize()

function notice(message, time = 1950) {
  clearTimeout(noticeTimer)
  $('notice').textContent = message
  $('notice').hidden = false
  noticeTimer = setTimeout(() => ($('notice').hidden = true), time)
}
function hasBoss() {
  return game.waves[waveIndex()].find((t) => ENEMIES[t].boss)
}
function showHero() {
  $('hero').innerHTML = img(game.hero) + '<span>' + HEROES[game.hero].name + '</span>'
  $('hero').title = '蜂巢守卫 · ' + HEROES[game.hero].perk
}
function reset(stage) {
  game = new Game(MAPS[stage], stage)
  profile.stage = stage
  if (address.searchParams.has('level')) {
    address.searchParams.set('level', String(stage + 1))
    history.replaceState(null, '', address)
  }
  chapter = game.map.chapter
  changeHero(game, profile.hero)
  showHero()
  save()
  field.classList.toggle('mirrored', !!game.map.mirror)
  field.classList.toggle(
    'low-road',
    game.map.path.some(([, y]) => y >= 700),
  )
  if (stage === 0) game.build(2, 'arrow')
  view = new Painter(game)
  game.emit = onEvent
  speed = 1
  lastDisplay = ''
  showHint = stage === 0 && !profile.stars[0]
  $('notice').hidden = true
  $('stage').querySelector('span').textContent =
    stage + 1 + '/' + MAPS.length + ' · ' + mission(stage).title
  $('stage').title = '选择关卡 · ' + game.map.name
  document.body.style.setProperty('--back', 'url(' + game.map.image + ')')
  $('spots').innerHTML = game.map.slots
    .map(
      ([x, y], i) =>
        '<button class="spot" data-i="' +
        i +
        '" style="left:' +
        x / 16.72 +
        '%;top:' +
        y / 9.41 +
        '%"></button>',
    )
    .join('')
  closeDialog()
  deselect()
  sync()
  if (stage >= 3) notice(mission(stage).desc, 3050)
}
function onEvent(e) {
  view.event(e)
  switch (e.kind) {
    case 'shot':
      audio.play(e.type === 'arrow' || e.type === 'cannon' ? e.type : 'magic')
      break
    case 'spell':
    case 'build':
    case 'leak':
    case 'wave':
      audio.play(e.kind)
      break
    case 'upgrade':
      audio.play('build')
      break
    case 'sell':
    case 'death':
      audio.play('coin')
      break
    case 'clear':
      if (ready()) {
        deselect()
        if (game.endless) {
          profile.records[game.stage] = Math.max(
            profile.records[game.stage],
            e.wave - game.campaignLength,
          )
          save()
        }
        if (e.wave === 3 || e.wave === 6) {
          openDialog('blessing')
        } else notice('第 ' + e.wave + ' 波守住了！  +' + e.reward + ' 金币', 2450)
      }
      break
    case 'won':
    case 'lost':
      if (e.kind === 'won') {
        profile.stars[game.stage] = Math.max(starsWon(), profile.stars[game.stage])
        save()
      }
      deselect()
      audio.play(e.kind === 'won' ? 'win' : 'lose')
      openDialog('result')
      break
  }
}
function sync() {
  const leaders = game.enemies.filter((e) => ENEMIES[e.type].boss)
  const boss = leaders[0]
  const banner = $('boss')
  if ($('stage').hidden !== !!boss) {
    banner.hidden = !boss
    $('stage').hidden = !!boss
  }
  if (boss) {
    if (banner.dataset.actor !== boss.type || banner.dataset.count !== String(leaders.length)) {
      banner.dataset.count = String(leaders.length)
      banner.dataset.actor = boss.type
      banner.querySelector('img').src = 'assets/' + asset(boss.type) + '.webp'
      banner.querySelector('strong').textContent =
        ENEMIES[boss.type].name + (leaders.length > 1 ? ' +1' : '')
    }
    const fraction = boss.hp / boss.maxHp
    const percent = Math.ceil(fraction * 100) + '%'
    if (banner.querySelector('span').textContent !== percent) {
      banner.querySelector('span').textContent = percent
      banner.querySelector('i').style.width = percent
    }
  }
  const key = [
    game.gold,
    game.lives,
    game.state,
    game.wave,
    game.spawned,
    game.enemies.length,
    speed,
  ].join(',')
  if (key !== lastDisplay) {
    lastDisplay = key
    $('life').textContent = game.lives
    $('life').classList.toggle('shielded', game.lives > 20)
    $('gold').textContent = game.gold
    $('resources').classList.toggle('compact', game.gold >= 1000 || waveIndex() >= 9)
    $('speed').textContent = speed + '×'
    $('wave').textContent = waveIndex() + 1 + '/' + (game.endless ? '∞' : game.campaignLength)
    $('launch').hidden = !ready()
    $('progress').hidden = !active()
    $('launch').querySelector('span').textContent =
      game.wave === 0 ? '开始战斗' : hasBoss() ? '迎战首领' : '下一波'
    const group = game.waves[waveIndex()]
    $('launch').title =
      '即将出战 · ' +
      [...new Set(group)]
        .map((t) => ENEMIES[t].name + ' ×' + group.filter((v) => v === t).length)
        .join('，')
    if (active()) {
      const remaining = group.length - game.spawned + game.enemies.length
      $('progress').innerHTML =
        '<span>' +
        img(hasBoss() || group[0]) +
        '剩余 ' +
        remaining +
        ' 只</span><meter max="' +
        group.length +
        '" value="' +
        (group.length - remaining) +
        '"></meter>'
    }
    $('mobileInfo').innerHTML = '<b>第 ' + (waveIndex() + 1) + ' 波</b>' + wavePreview(group)
    for (const b of document.querySelectorAll('[data-tower]'))
      b.classList.toggle('poor', game.gold < TOWERS[b.dataset.tower].cost)
    for (const b of $('spots').children) {
      const i = +b.dataset.i,
        t = game.towers[i]
      b.setAttribute('aria-label', t ? TOWERS[t.type].name + ' ' + t.level + '级' : '建塔位 ' + (i + 1))
      b.classList.toggle('full', !!t)
    }
  }
  for (const id of spells) {
    const b = $(id),
      time = game.cooldowns[id]
    const n = time > 0 ? String(Math.ceil(time / game.recharge)) : ''
    const timeTag = b.querySelector('i')
    if (timeTag.textContent !== n) timeTag.textContent = n
    b.classList.toggle('wait', time > 0)
    if (time > 0) timeTag.style.setProperty('--time', (time / SPELLS[id].cooldown) * 100 + '%')
  }
}
function wavePreview(group) {
  return (
    '<div class="preview">' +
    [...new Set(group)]
      .map(
        (type) =>
          '<div>' +
          img(type) +
          ENEMIES[type].name +
          ' ×' +
          group.filter((t) => t === type).length +
          '</div>',
      )
      .join('') +
    '</div>'
  )
}
function deselect() {
  Object.assign(ui, { slot: null, over: null, tower: null, spell: null, point: null, preview: null })
  renderPanel()
}
function renderPanel() {
  for (const card of $('deck').children) card.classList.toggle('chosen', card.dataset.tower === ui.tower)
  for (const id of spells) $(id).classList.toggle('chosen', ui.spell === id)
  $('hoverTip').hidden = true
  panel.hidden = ui.slot == null
  ui.hint = showHint && ui.slot == null && !ui.tower && !ui.spell
  $('tip').hidden = !ui.hint
  if (ui.hint) $('tip').innerHTML = img('bee') + '点击树桩上的 ＋ 建塔'
  if (panel.hidden) return
  const i = ui.slot,
    t = game.towers[i]
  const [x, y] = game.map.slots[i],
    h = (field.offsetHeight * 1672) / field.offsetWidth
  if (!t) {
    panel.className = 'radial'
    panel.style.left =
      clamp(x, portrait.matches ? 262 : 140, portrait.matches ? 1410 : 1532) / 16.72 + '%'
    panel.style.top =
      (clamp((y / 941) * h, portrait.matches ? 270 : 242, h - (portrait.matches ? 270 : 337)) / h) *
        100 +
      '%'
    panel.innerHTML = towerIds
      .map((id, n) => {
        const angle = Math.PI * (n * 0.5 + 1.25)
        const dx = (portrait.matches ? 210 : 120) * Math.cos(angle),
          dy = (portrait.matches ? 204 : 100) * Math.sin(angle)
        return (
          '<button title="' +
          TOWERS[id].name +
          '" data-tower="' +
          id +
          '" class="' +
          (TOWERS[id].cost > game.gold ? 'poor' : '') +
          '" style="left:' +
          dx +
          'rem;top:' +
          dy +
          'rem">' +
          img(id) +
          cost(TOWERS[id].cost) +
          '</button>'
        )
      })
      .join('')
  } else {
    const { damage, range, interval } = stats(t),
      spec = TOWERS[t.type],
      price = upgradeCost(t)
    const next = spec.levels[t.level]
    panel.className = 'towerInfo'
    panel.style.left =
      (portrait.matches ? 50 : clamp(x + (x > 836 ? -335 : 335), 260, 1412) / 16.72) + '%'
    panel.style.top =
      (portrait.matches ? (y < 480 ? 78 : 22) : (clamp((y / 941) * h, 234, h - 310) / h) * 100) + '%'
    panel.innerHTML =
      '<button class="round close" data-op="close" aria-label="关闭">×</button>' +
      '<h3>' +
      spec.name +
      ' · ' +
      t.level +
      ' 级</h3><p>伤害 ' +
      damage +
      (next ? ' → ' + next.damage : '') +
      '　射程 ' +
      range +
      '　' +
      Number((interval / game.haste).toFixed(2)) +
      ' 秒</p>' +
      '<p>' +
      (t.level > 1 ? '满级 · ' + spec.ultimate : spec.desc) +
      '</p><div class="row">' +
      '<button class="btn" data-op="target">优先' +
      PRIORITIES[t.priority] +
      ' ↻</button>' +
      (price ? '<button class="btn green" data-op="upgrade">升级 ' + cost(price) + '</button>' : '') +
      '<button class="btn red" data-op="sell">卖出 ' +
      cost(refund(t)) +
      '</button></div>'
  }
}
function chooseTower(id) {
  if (ui.slot != null && !game.towers[ui.slot]) return build(ui.slot, id)
  const was = ui.tower
  deselect()
  if (was === id) {
    $('notice').hidden = true
    return
  }
  const t = TOWERS[id]
  if (t.cost > game.gold) return notice('还差 ' + (t.cost - game.gold) + ' 金币')
  ui.tower = id
  renderPanel()
  notice(t.name + ' · ' + t.desc + '，点树桩建造')
}
function build(i, type) {
  if (game.build(i, type)) {
    showHint = false
    $('notice').hidden = true
    deselect()
    sync()
  } else notice('还差 ' + (TOWERS[type].cost - game.gold) + ' 金币')
}
function chooseSpell(id) {
  const was = ui.spell
  deselect()
  if (was === id) {
    $('notice').hidden = true
    return
  }
  const spec = SPELLS[id]
  if (!active()) return notice(spec.name + ' · 战斗开始后可用')
  if (game.cooldowns[id] > 0)
    return notice('冷却中 · 还需 ' + Math.ceil(game.cooldowns[id] / game.recharge) + ' 秒')
  ui.spell = id
  renderPanel()
  notice(spec.name + ' · 点击战场选择落点')
}
function coords(ev) {
  const r = field.getBoundingClientRect()
  return { x: ((ev.clientX - r.left) / r.width) * 1672, y: ((ev.clientY - r.top) / r.height) * 941 }
}
field.addEventListener('pointerdown', (e) => {
  if (ui.spell) ui.point = coords(e)
})
field.addEventListener('pointermove', (e) => {
  ui.point = coords(e)
  const b = e.target.closest('.spot')
  ui.over = b ? +b.dataset.i : null
})
field.onpointerleave = () => {
  ui.point = null
  ui.over = null
}
field.addEventListener('click', (e) => {
  if (ui.spell) {
    const { x, y } = coords(e)
    $('notice').hidden = true
    game.cast(ui.spell, x, y)
    deselect()
    return
  }
  const button = e.target.closest('button')
  if (!button) {
    if (!panel.contains(e.target)) {
      deselect()
      $('notice').hidden = true
    }
    return
  }
  const { i, tower, op } = button.dataset
  if (i != null) {
    const index = +i
    if (ui.tower && !game.towers[index]) return build(index, ui.tower)
    const was = ui.slot
    deselect()
    if (index !== was) ui.slot = index
    renderPanel()
  } else if (tower) chooseTower(tower)
  else if (op === 'target') {
    game.cyclePriority(ui.slot)
    renderPanel()
  } else if (op === 'upgrade') {
    if (game.upgrade(ui.slot)) deselect()
    else notice('升级还差 ' + (upgradeCost(game.towers[ui.slot]) - game.gold) + ' 金币')
  } else if (op === 'sell') {
    game.sell(ui.slot)
    deselect()
  } else if (op === 'close') deselect()
  sync()
})
$('deck').innerHTML = towerIds
  .map(
    (id) =>
      '<button class="card" data-tower="' +
      id +
      '">' +
      img(id, 'tower') +
      '<b>' +
      TOWERS[id].name +
      '</b>' +
      cost(TOWERS[id].cost) +
      '</button>',
  )
  .join('')
$('skills').innerHTML = spells
  .map(
    (id) =>
      '<button class="spell" id="' +
      id +
      '">' +
      img(id) +
      '<i></i><b>' +
      SPELLS[id].name +
      '</b></button>',
  )
  .join('')
$('deck').onclick = (e) => {
  const b = e.target.closest('button')
  if (b) chooseTower(b.dataset.tower)
}
for (const id of spells) $(id).onclick = () => chooseSpell(id)
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse' || dialog) return
  const b = e.target.closest('button[data-tower],.spell')
  if (!b) return
  const id = b.dataset.tower || b.id,
    def = TOWERS[id] || SPELLS[id]
  ui.preview = b.dataset.tower
  if (!panel.contains(b)) {
    const box = b.getBoundingClientRect(),
      root = $('game').getBoundingClientRect()
    const tip = $('hoverTip')
    tip.hidden = false
    tip.innerHTML =
      '<b>' + def.name + '</b><br>' + def.desc + (SPELLS[id] ? '<br>冷却 ' + def.cooldown + ' 秒' : '')
    const left = clamp(
      box.left + box.width / 2 - root.left,
      tip.offsetWidth / 2 + 6,
      root.width - tip.offsetWidth / 2 - 6,
    )
    tip.style.left = left + 'px'
    tip.style.top = box.top - root.top - box.height * 0.17 + 'px'
  }
})
document.addEventListener('pointerout', (e) => {
  if (e.target.closest('button[data-tower],.spell')) {
    ui.preview = null
    $('hoverTip').hidden = true
  }
})
function bossWarning() {
  const bosses = game.waves[waveIndex()].filter((id) => ENEMIES[id].boss)
  if (!bosses.length) return ' · 敌人来袭！'
  if (bosses.length > 1) return ' · 双首领来袭！'
  return ' · ' + ENEMIES[bosses[0]].name + '来袭！'
}
function launch() {
  if (!ready()) return
  if (!game.towers.some(Boolean) && game.gold >= TOWERS.arrow.cost)
    return notice('先点树桩建造一座防御塔吧')
  showHint = false
  deselect()
  game.start()
  notice('第 ' + game.wave + ' 波' + bossWarning(), 1300)
  sync()
}
$('launch').onclick = launch
$('speed').onclick = () => {
  speed = (speed % 3) + 1
  sync()
}
$('pause').onclick = () => openDialog('pause')
$('boss').onclick = () => openDialog('read-' + $('boss').dataset.actor)
$('stage').onclick = () => {
  chapter = game.map.chapter
  openDialog('stages')
}
$('hero').onclick = () => {
  inspecting = game.hero
  openDialog('heroes')
}
$('audio').onclick = () => openDialog('sound')
$('guide').onclick = () => openDialog('guide')
$('progress').onclick = $('resources').onclick = () => openDialog('wave')
function closeDialog() {
  dialog = ''
  shade.hidden = true
  field.inert = false
  document.querySelector('header').inert = false
  document.querySelector('footer').inert = false
  audio.duck(false)
  $('audio').classList.toggle('muted', !audio.effects && !audio.music)
}
function guideContent(tab) {
  const items = tab === 'towers' ? TOWERS : tab === 'monsters' ? ENEMIES : SPELLS
  const tabs = [
    ['guide', '玩法'],
    ['towers', '防御塔'],
    ['monsters', '怪物'],
  ]
  let body =
    '<div class="tabs">' +
    tabs.map(([id, label]) => btn(label, id, tab === id ? 'active' : '')).join('') +
    '</div><div class="entries">'
  if (tab === 'guide')
    body +=
      '<div class="instructions">① 点击树桩的 ＋ 建塔，或从下方选塔再点树桩。弯道内侧能照看两段路。<br>② 点击已建的塔可升级、换目标或卖出。击败敌人和守住每波都能获得金币。<br>③ 选中技能再点击战场施放。先冰冻再放火雨，伤害增加 50%。<br>④ 首波前点头像选守卫。守完全部波次即可通关，剩余 11～19 点生命得两星，20 点及以上得三星。</div>'
  for (const [id, s] of Object.entries(items)) {
    const info =
      tab === 'monsters'
        ? '扣除 ' + s.leak + ' 生命'
        : tab === 'towers'
          ? s.cost + ' 金币'
          : '冷却 ' + s.cooldown + ' 秒'
    const isEnemy = tab === 'monsters'
    body +=
      (isEnemy ? '<button class="entry" data-act="read-' + id + '">' : '<div class="entry">') +
      img(id) +
      '<div><b>' +
      s.name +
      '</b>　' +
      info +
      '<br>' +
      s.desc +
      (s.ultimate ? '<br>满级 · ' + s.ultimate : '') +
      (isEnemy ? '</div></button>' : '</div></div>')
  }
  return body + '</div>'
}
function openDialog(id) {
  previousDialog = dialog
  modal.dataset.page = id
  dialog = id
  $('hoverTip').hidden = true
  $('notice').hidden = true
  shade.hidden = false
  field.inert = true
  document.querySelector('header').inert = true
  document.querySelector('footer').inert = true
  audio.duck(id !== 'sound')
  const title = (s) => '<h2>' + s + '</h2>'
  const close = '<button data-act="back" class="round close" aria-label="关闭">×</button>'
  const row = (s) => '<div class="row">' + s + '</div>'
  const action = (s, a) => '<button data-act="' + a + '" class="action">' + s + '</button>'
  const cleared = game.state === 'won'
  let body = ''
  if (id.startsWith('read-')) {
    body = bestiary(id.slice(5), ENEMIES)
  } else if (id === 'heroes') {
    body = heroDialog(game.hero, inspecting, game.wave > 0)
  } else if (id === 'blessing') {
    const choices = [
      ['gear', '精密齿轮', '所有塔攻速 +8%'],
      ['honey', '魔力花蜜', '技能恢复速度 +20%'],
      game.lives >= 20
        ? ['coin', '丰收金币', '立刻获得 100 金币']
        : ['heart', '蜂蜜软糖', '恢复 4 点生命，获得 35 金币'],
    ]
    body =
      title('蜂后赐福') +
      '<p>成功守住第 ' +
      game.wave +
      ' 波，选择一项本局奖励</p><div class="row blessings">' +
      choices
        .map(
          ([icon, name, desc]) =>
            '<button data-act="gift' +
            icon +
            '">' +
            img(icon) +
            '<b>' +
            name +
            '</b><small>' +
            desc +
            '</small></button>',
        )
        .join('') +
      '</div>'
  } else if (id === 'pause') {
    body =
      img(game.hero, 'mascot') +
      title('游戏暂停') +
      '<p>' +
      mission(game.stage).title +
      '　·　第 ' +
      (waveIndex() + 1) +
      ' 波　·　击败 ' +
      game.kills +
      ' 只</p>' +
      '<p class="bonuses">' +
      HEROES[game.hero].name +
      ' · 攻速 +' +
      Math.round((game.haste - 1) * 100) +
      '%　·　技能恢复 +' +
      Math.round((game.recharge - 1) * 100) +
      '%</p>' +
      row(btn('重开本关', 'retry') + btn('选择关卡', 'stages') + btn('声音设置', 'sound')) +
      action('继续游戏', 'resume')
  } else if (id === 'stages') {
    body = atlas(chapter, profile, game.stage)
  } else if (id === 'retry' || id.startsWith('level')) {
    body =
      title(id === 'retry' ? '重新开始本关？' : '前往' + mission(Number(id.slice(5))).title + '？') +
      '<p>本局的布阵与战斗进度会重置</p>' +
      row(btn('取消', 'back') + btn('确认', 'go' + (id === 'retry' ? game.stage : id.slice(5)), 'green'))
  } else if (id === 'sound') {
    body =
      title('声音设置') +
      row(
        btn('音效　' + (audio.effects ? '开' : '关'), 'effects', audio.effects ? 'green' : '') +
          btn('音乐　' + (audio.music ? '开' : '关'), 'music', audio.music ? 'green' : ''),
      ) +
      action('完成', 'back')
  } else if (id === 'wave') {
    body =
      title('第 ' + (waveIndex() + 1) + ' 波 · 敌情') +
      wavePreview(game.waves[waveIndex()]) +
      row(btn('怪物图鉴', 'monsters') + btn('返回战场', 'resume', 'green'))
  } else if (id === 'result') {
    body =
      img(cleared ? game.hero : hasBoss() || 'king', 'mascot') +
      title(cleared ? '蜂巢守住了！' : game.endless ? '无尽挑战结束' : '蜂巢失守') +
      (cleared ? '<div class="result">' + stars(starsWon()) + '</div>' : '') +
      '<p>' +
      mission(game.stage).title +
      ' · 第 ' +
      game.wave +
      ' 波 · 击败 ' +
      game.kills +
      ' 只 · 剩余生命 ' +
      game.lives +
      '</p>' +
      (game.endless
        ? '<p>额外守住 ' +
          (game.wave - game.campaignLength - 1) +
          ' 波 · 最佳纪录 ' +
          profile.records[game.stage] +
          ' 波</p>'
        : !cleared
          ? '<p>试试在弯道布置冰塔和电塔，拖住成群的敌人。</p>'
          : '') +
      row(
        btn('选择关卡', 'stages') +
          btn('再来一局', 'go' + game.stage) +
          (cleared ? btn('挑战无尽', 'endless', 'green') : ''),
      ) +
      (cleared && game.stage < MAPS.length - 1 ? action('下一关', 'go' + (game.stage + 1)) : '')
  } else {
    body = title('蜂巢保卫战') + guideContent(id)
  }
  modal.innerHTML = (id === 'result' || id === 'blessing' ? '' : close) + body
}
function back() {
  if (dialog === 'result' || dialog === 'blessing') return
  if (game.state === 'won' || game.state === 'lost') return openDialog('result')
  if (dialog.startsWith('read-')) return openDialog('monsters')
  if (dialog === 'sound' && previousDialog === 'pause') return openDialog('pause')
  if (dialog.startsWith('level')) return openDialog('stages')
  if (dialog === 'retry') return openDialog('pause')
  closeDialog()
}
modal.onclick = (e) => {
  const a = e.target.closest('button')?.dataset.act
  if (!a) return
  if (a.startsWith('chapter')) {
    chapter = Number(a.slice(7))
    return openDialog('stages')
  }
  if (a.startsWith('inspect-')) {
    inspecting = a.slice(8)
    return openDialog('heroes')
  }
  if (a === 'recruit') {
    if (!changeHero(game, inspecting)) {
      modal.querySelector('.bio p').textContent =
        '栗炮的 45 枚金币已用于布阵。请先卖塔收回金币，或重开本关再换人。'
      return
    }
    profile.hero = game.hero
    save()
    showHero()
    closeDialog()
    sync()
    notice(HEROES[game.hero].name + '出战 · ' + HEROES[game.hero].perk)
    return
  }
  if (a === 'back') return back()
  if (a === 'endless' && game.continueEndless()) {
    closeDialog()
    sync()
    notice('无尽挑战 · 每 3 波出现首领', 2600)
    return
  }
  if (dialog === 'blessing' && a.startsWith('gift')) {
    if (a === 'giftgear') game.haste += 0.08
    if (a === 'gifthoney') game.recharge += 0.2
    if (a === 'giftcoin') game.gold += 100
    if (a === 'giftheart') {
      game.lives = Math.min(20, game.lives + 4)
      game.gold += 35
    }
    audio.play('build')
    closeDialog()
    sync()
    notice('已选择 · ' + e.target.closest('button').querySelector('b').textContent)
    return
  }
  if (a === 'resume') return closeDialog()
  if (a === 'effects' || a === 'music') {
    profile[a] = audio[a] = !audio[a]
    save()
    audio.activate()
    const prev = previousDialog
    openDialog('sound')
    previousDialog = prev
    return
  }
  if (a.startsWith('go')) return reset(Number(a.slice(2)))
  if (a.startsWith('level')) {
    if (a === 'level' + game.stage && (ready() || active())) return closeDialog()
    const fresh =
      game.wave === 0 &&
      game.towers.every((t, i) =>
        game.stage === 0 && i === 2 ? t?.type === 'arrow' && t.level === 1 : !t,
      )
    if (fresh || (!ready() && !active())) return reset(Number(a.slice(5)))
  }
  if (a === 'stages') chapter = game.map.chapter
  openDialog(a)
}
shade.onclick = (e) => {
  if (e.target === shade) back()
}
document.addEventListener('pointerdown', () => audio.activate(), { capture: true })
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button')) audio.play('click')
  },
  true,
)
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
  audio.activate()
  if (e.code === 'Space') e.preventDefault()
  if (dialog.startsWith('read-') && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    modal.querySelectorAll('.bestiary .btn')[e.key === 'ArrowLeft' ? 0 : 2].click()
    return
  }
  if (dialog) {
    if (e.key === 'Escape' || e.code === 'Space') back()
    return
  }
  if (e.key === 'Escape') {
    if (ui.slot != null || ui.tower || ui.spell) {
      deselect()
      $('notice').hidden = true
    } else openDialog('pause')
  } else if (e.code === 'Space') active() ? openDialog('pause') : launch()
  else if (e.code === 'KeyF') $('speed').click()
  else if ('1234'.includes(e.key)) chooseTower(towerIds[+e.key - 1])
  else if (e.code === 'KeyQ' || e.code === 'KeyW') chooseSpell(e.code === 'KeyQ' ? 'fire' : 'ice')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active() && !dialog) openDialog('pause')
  audio.activate()
})
let last = performance.now(),
  carry = 0
function frame(now) {
  const delta = clamp((now - last) / 1000, 0, 0.095)
  last = now
  if (!dialog && !document.hidden) {
    const dt = delta * (active() ? speed : 1)
    carry += dt
    while (carry >= 1 / 60) {
      game.update(1 / 60)
      carry -= 1 / 60
    }
    sync()
    view.frame(dt, ui)
  }
  requestAnimationFrame(frame)
}
reset(profile.stage)
requestAnimationFrame(frame)
