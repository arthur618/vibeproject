// Commanders confer a single passive bonus. Swapping before the first wave
// removes the old bonus before applying the new one, including available gold.
export const HEROES = {
  ranger: {
    name: '青羽',
    title: '巡林射手',
    color: '#60b739',
    perk: '全塔攻速 +6%',
    haste: 0.06,
    story: '青羽能在风中听出蘑菇的脚步声。他用叶笛指挥齐射，让每座塔都快上半拍。',
  },
  bomber: {
    name: '栗炮',
    title: '爆破工匠',
    color: '#e26022',
    perk: '开局金币 +45',
    gold: 45,
    story: '栗炮用空弹壳换来了一袋金币。多造一座炮塔，还是抢先升到二级？他把决定权交给你。',
  },
  winter: {
    name: '霜铃',
    title: '冰晶女王',
    color: '#24afdf',
    perk: '技能恢复速度 +16%',
    recharge: 0.16,
    story: '霜铃为蜂巢带来了雪岭的水晶。冰冻和火雨都能更早再次施放，用连招截住冲刺的影忍狐。',
  },
  storm: {
    name: '星弧',
    title: '雷霆术士',
    color: '#a573ff',
    perk: '额外 3 点护盾',
    life: 3,
    story: '星弧在蜂巢上方织了一张雷网。漏掉的敌人先消耗护盾，护盾耗尽时仍有机会拿到三星。',
  },
}
export function changeHero(game, id) {
  const next = HEROES[id],
    prev = HEROES[game.hero] || {}
  if (!next || game.wave > 0) return false
  const gold = game.gold - (prev.gold || 0) + (next.gold || 0)
  if (gold < 0) return false
  game.gold = gold
  game.lives = 20 + (next.life || 0)
  game.haste = 1 + (next.haste || 0)
  game.recharge = 1 + (next.recharge || 0)
  game.hero = id
  return true
}

export function heroDialog(current, selected, locked) {
  const hero = HEROES[selected]
  const message = locked ? '本局已出战，下一关可换人' : selected === current ? '已出战' : '选择出战'
  return `<div class="roster" style="--tint:${hero.color}">
    <div class="portrait"><img alt="${hero.name}" src="assets/actors/${selected}.webp"></div>
    <div class="bio"><div class="party">${Object.entries(HEROES)
      .map(
        ([key, h]) =>
          `<button class="${key === selected ? 'viewing' : ''}" data-act="inspect-${key}" aria-label="${h.name}"><img alt="" src="assets/actors/${key}.webp">${key === current ? '<i>✓</i>' : ''}</button>`,
      )
      .join('')}</div>
      <h2>${hero.name} <small>· ${hero.title}</small></h2><strong>${hero.perk}</strong><p>${hero.story}</p>
      ${locked ? `<p class="locked">${message}</p>` : `<button class="action" data-act="recruit">${message}</button>`}
    </div></div>`
}

// In the field guide, give each opponent a readable silhouette and a counter.
const NOTES = {
  shroom: ['#fc6551', '把炮塔放在第一处转弯，爆炸可以同时打中队伍的前后排。'],
  bat: ['#a45bdf', '给靠近出口的弩塔选择「优先最快」，专门截击飞过前线的夜翼蝠。'],
  snail: ['#cb9e75', '让电塔瞄准最强的敌人。闪电穿透甲壳，还会弹向附近的目标。'],
  slime: ['#80d644', '别等它靠近蜂巢再动手。把一座弩塔留在后方，追击分裂的小青团。'],
  mage: ['#38c89c', '先冻住巫师，再放火雨。被冻结的巫师暂时无法治疗同伴。'],
  beetle: ['#448ff5', '让前排弩塔打掉护盾，或用电塔和法术绕过护盾直接攻击。'],
  fox: ['#ff8944', '在直道的入口布置冰塔。每次冲刺前，只要还在减速，忍狐就会错过这次冲刺。'],
  moth: ['#e38ce0', '荧光蛾身旁的青绿色闪光就是加速范围。用冰冻中断它的支援。'],
  king: [
    '#ffbe4b',
    '巨菇王步伐沉重。将弯道上的弩塔升满并改为「优先最强」，让每三箭的重击都落在它身上。',
  ],
  dragon: ['#ff5529', '受龙息影响的塔会发红。沿路分散建塔，避免所有主力同时被压制。'],
}
export function bestiary(id, enemies) {
  const keys = Object.keys(enemies),
    i = keys.indexOf(id),
    e = enemies[id]
  const [color, hint] = NOTES[id]
  return `<div class="roster bestiary" style="--tint:${color}">
   <div class="portrait"><img src="assets/actors/${id}.webp" alt="${e.name}"></div>
   <div class="bio">
     <small>怪物图鉴　${i + 1} / ${keys.length}</small>
     <h2>${e.name} ${e.boss ? '<small>· 首领</small>' : ''}</h2>
     <strong>漏过损失 ${e.leak} 生命　击败 +${e.reward} 金币</strong>
     <p>${e.desc}</p><p class="strategy">${hint}</p>
     <div class="row">
       <button class="btn" data-act="read-${keys.at(i - 1)}">上一个</button>
       <button class="btn green" data-act="monsters">图鉴</button>
       <button class="btn" data-act="read-${keys[(i + 1) % keys.length]}">下一个</button>
     </div>
   </div></div>`
}
