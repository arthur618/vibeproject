import { stats, SPELLS } from './engine.mjs'

const canvas = document.querySelector('#world')
const c = canvas.getContext('2d')
const sprites = {}
for (const id of 'pad arrow spark cannon frost star coin shroom bat slime snail mage king bee heart'.split(
  ' ',
)) {
  const im = (sprites[id] = new Image())
  im.src = 'assets/' + id + '.webp'
}
const TAU = Math.PI * 2
const palette = {
  arrow: '#ffe459',
  spark: '#ce84ff',
  cannon: '#ff8d19',
  frost: '#47eaff',
  fire: '#ff7027',
  ice: '#65eaff',
}
const widths = { shroom: 72, bat: 90, snail: 88, slime: 80, mage: 82, king: 147 }
const random = Math.random
const ambient = Array.from({ length: 54 }, () => [random() * 1672, random() * 941, random() * TAU])
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const circle = (x, y, r, color) => {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = color
  c.fill()
}
function sprite(id, x, y, w, anchor = 0.5, angle = 0, flip = false) {
  const im = sprites[id]
  if (!im.naturalWidth) return
  const h = (w * im.naturalHeight) / im.naturalWidth
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  if (flip) c.scale(-1, 1)
  c.drawImage(im, -w / 2, -h * anchor, w, h)
  c.restore()
}
function stroke(points, color, width) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.strokeStyle = color
  c.lineWidth = width
  c.lineJoin = c.lineCap = 'round'
  c.stroke()
}
function ellipse(x, y, w, h, color) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, TAU)
  c.fillStyle = color
  c.fill()
}
function shadow(x, y, width) {
  ellipse(x + 3, y + 5, width * 0.49, width * 0.17, '#28200d3d')
  ellipse(x, y + 3, width * 0.41, width * 0.12, '#2f1e1354')
}
function flare(x, y, r, color) {
  const grad = c.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, color)
  grad.addColorStop(1, color.slice(0, 7) + '00')
  circle(x, y, r, grad)
}
function text(s, x, y, size, color) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.font = '900 ' + size + 'px Arial,sans-serif'
  c.lineWidth = 6
  c.strokeStyle = '#482008'
  c.strokeText(s, x, y)
  c.fillStyle = color
  c.fillText(s, x, y)
}
function range(x, y, r, color) {
  circle(x, y, r, color + '36')
  c.strokeStyle = color
  c.lineWidth = 4
  c.stroke()
  c.setLineDash([12, 12])
  c.lineWidth = 2
  c.strokeStyle = '#fffbdcbf'
  c.stroke()
  c.setLineDash([])
}
function plus(x, y, active) {
  const size = active ? 18 : 14
  for (const [w, col] of [
    [17, '#6e390c'],
    [11, active ? '#ffdf3b' : '#fff7cb'],
  ]) {
    stroke(
      [
        [x - size, y],
        [x + size, y],
      ],
      col,
      w,
    )
    stroke(
      [
        [x, y - size],
        [x, y + size],
      ],
      col,
      w,
    )
  }
}
function spark(x, y, r, color) {
  c.beginPath()
  for (let a = 0; a < 8; a++) {
    const l = a % 2 ? r * 0.28 : r
    c.lineTo(x + Math.cos((a * TAU) / 8) * l, y + Math.sin((a * TAU) / 8) * l)
  }
  c.fillStyle = color
  c.fill()
}

export class Painter {
  constructor(game) {
    this.game = game
    this.time = 0
    this.fx = []
    this.motion = new WeakMap()
  }
  add(effect, life) {
    this.fx.push({ ...effect, life, age: 0 })
  }
  burst(x, y, color, n, spread) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU,
        v = spread * (0.25 + random())
      this.add(
        {
          kind: 'particle',
          x,
          y,
          color,
          dx: v * Math.cos(a),
          dy: v * Math.sin(a),
          size: random() * 8 + 4,
        },
        0.2 + random() * 0.42,
      )
    }
  }
  event(e) {
    const { x, y, type, tower, kind, enemy } = e
    switch (kind) {
      case 'build':
      case 'upgrade':
        this.motion.set(tower, { built: this.time })
        this.burst(x, y - 65, '#fff490', 22, 110)
        break
      case 'sell':
        this.burst(x, y, '#ffe482', 16, 80)
        break
      case 'shot':
        this.motion.set(tower, { fired: this.time, flip: e.tx > x })
        this.add(e, e.duration || 0.23)
        break
      case 'impact':
        if (e.radius) this.add(e, 0.36)
        this.burst(x, y - 29, palette[type], e.radius ? 12 : 4, e.radius || 38)
        break
      case 'spell':
        this.add(e, 0.65)
        this.burst(x, y, palette[type], 40, e.radius)
        break
      case 'hit':
        this.motion.set(enemy, { hit: this.time })
        if (e.damage >= 150)
          this.add({ kind: 'label', x: x - 18, y: y - 68, s: e.damage, color: '#ffe5a4' }, 0.48)
        break
      case 'death':
        this.burst(x, y - 25, '#fff9c5', 8, 63)
        this.add(
          { kind: 'label', x, y: y - 55, icon: 'coin', s: '+' + e.reward, color: '#ffe052' },
          0.78,
        )
        break
      case 'leak':
        this.add({ kind: 'label', x, y: y - 45, icon: 'heart', s: '−' + e.damage, color: '#ff8573' }, 1)
        this.add(e, 0.45)
        break
      case 'heal':
        this.add({ kind: 'label', x, y: y - 60, color: '#a1ff58', s: '+' + e.amount }, 0.65)
        break
    }
  }
  drawTower(t) {
    const { x, y, type, level } = t,
      motion = this.motion.get(t) || {}
    const recoil = Math.max(0, 1 - (this.time - (motion.fired ?? -1)) / 0.16)
    const raised = Math.max(0, 1 - (this.time - (motion.built ?? -1)) / 0.24)
    const w = 116 + level * 9
    shadow(x, y + 12, w)
    if (level === 3) {
      flare(x, y - 50, 111, palette[type] + 'cc')
      for (let i = 0; i < 5; i++) {
        const a = (TAU * i) / 5 + this.time
        spark(x + 73 * Math.sin(a), y - 52 + 47 * Math.cos(a * 2), 8, '#fffbb8')
      }
    }
    sprite(
      type,
      x,
      y + 24 + 7 * recoil - 20 * raised,
      w * (1 - 0.4 * raised),
      1,
      0,
      motion.flip && (type === 'arrow' || type === 'cannon'),
    )
    for (let i = 0; i < level; i++) sprite('star', x + (i - (level - 1) / 2) * 25, y + 20, 31)
  }
  drawEnemy(e, waiting = false) {
    const { x, y, type, mini, freeze, slow, burn } = e
    const w = widths[type] * (mini ? 0.62 : 1)
    const cycle = freeze ? 0 : Math.sin(this.time * (type === 'bat' ? 13 : 10) + e.id)
    const lift = type === 'bat' ? 25 : 0
    shadow(x, y, w * 0.92)
    const hit = Math.max(0, 1 - (this.time - (this.motion.get(e)?.hit ?? -1)) / 0.12)
    const base = y - lift + 4 - Math.abs(cycle) * 7 - hit * 10
    if (burn) flare(x, y - 23, w, '#ff6a0af0')
    if (slow) ellipse(x, y, w * 0.57, w * 0.19, '#67edffb0')
    sprite(type, x, base, w, 1, cycle * (lowMotion ? 0 : 0.062), this.game.point(e.distance + 10).x < x)
    if (freeze) {
      circle(x, base - w * 0.4, w * 0.58, '#85f1ff87')
      c.strokeStyle = '#dafcff'
      c.lineWidth = 4
      c.stroke()
      spark(x - w * 0.38, base - w * 0.77, 13, 'white')
    }
    if (hit) flare(x, base - w * 0.44, w * 0.69, '#fff7c7cb')
    if (waiting) return
    const width = w * (type === 'king' ? 1.13 : 0.75),
      left = x - width / 2
    const barY = y - w * (type === 'mage' ? 1.16 : type === 'bat' ? 0.7 : 0.95) - lift - 16
    c.fillStyle = '#371c0d'
    c.beginPath()
    c.roundRect(left - 3, barY - 3, width + 6, 13, 5)
    c.fill()
    c.fillStyle = freeze ? '#61e6ff' : e.hp / e.maxHp > 0.35 ? '#93ec35' : '#ff6045'
    c.fillRect(left, barY, (width * e.hp) / e.maxHp, 7)
  }
  drawEffect(e) {
    const { x, y, type, radius: r, kind } = e,
      t = e.age / e.life
    const col = palette[type]
    c.save()
    c.globalAlpha = Math.min(1, (1 - t) * 2.8)
    if (kind === 'particle') {
      spark(x + e.dx * t, y + e.dy * t + 24 * t * t, e.size * (1 - t), e.color)
    } else if (kind === 'label') {
      if (e.icon) sprite(e.icon, x - 24, y - 70 * t, 28)
      text(e.s, x + (e.icon ? 15 : 0), y - 70 * t, 26, e.color)
    } else if (kind === 'leak') {
      flare(x, y, 270, '#ff3822ed')
    } else if (kind === 'shot') {
      const a = y - 83
      if (type === 'spark') {
        let px = x,
          py = a
        const pts = [[px, py]]
        for (const p of e.targets) {
          for (let i = 1; i <= 8; i++)
            pts.push([
              px + ((p.x - px) * i) / 8 + random() * 18 - 9,
              py + ((p.y - 30 - py) * i) / 8 + random() * 18 - 9,
            ])
          px = p.x
          py = p.y - 30
        }
        stroke(pts, '#9514ff77', 18)
        stroke(pts, col, 10)
        stroke(pts, '#fff5ff', 4)
      } else {
        const dx = e.target.x - x,
          dy = e.target.y - a - 30,
          arc = type === 'cannon' ? 85 : 0
        const pos = (p) => [x + dx * p, a + dy * p - arc * 4 * p * (1 - p)]
        const [bx, by] = pos(t)
        stroke([pos(Math.max(0, t - 0.22)), [bx, by]], col + 'c4', type === 'arrow' ? 4 : 11)
        c.translate(bx, by)
        c.rotate(Math.atan2(dy, dx))
        if (type === 'arrow') {
          stroke(
            [
              [-26, 0],
              [3, 0],
            ],
            '#5d300d',
            7,
          )
          stroke(
            [
              [-26, 0],
              [3, 0],
            ],
            '#fff295',
            4,
          )
          stroke(
            [
              [-5, -6],
              [5, 0],
              [-5, 6],
            ],
            '#fff9d9',
            5,
          )
        } else if (type === 'cannon') {
          circle(0, 0, 14, '#351a0b')
          circle(-2, -2, 10, '#413443')
          circle(-5, -6, 4, '#ffe581')
        } else {
          circle(0, 0, 11, col)
          spark(0, 0, 14, 'white')
        }
      }
    } else if (kind === 'impact' || kind === 'spell') {
      const s = Math.sqrt(t)
      circle(x, y, r * s, col + '4a')
      c.lineWidth = 7 * (1 - t)
      c.strokeStyle = col
      c.stroke()
      flare(x, y, r * s, '#fff9c997')
      if (kind === 'spell')
        for (let i = 0; i < 16; i++) {
          const px = x + (Math.sin(i * 14) * r * ((i % 4) + 1)) / 4,
            py = y + (Math.cos(i * 14) * r * ((i % 4) + 1)) / 4
          if (type === 'ice') spark(px, py, 12 + 16 * s, '#edffff')
          else {
            const dy = Math.max(0, 1 - 3 * t + i * 0.07) * 230
            stroke(
              [
                [px + dy * 0.6, py - dy],
                [px, py],
              ],
              '#ff7c28cc',
              23,
            )
            circle(px, py, 13, '#ffe352')
            circle(px, py, 7, '#fffade')
          }
        }
    }
    c.restore()
  }
  frame(dt, ui) {
    const game = this.game,
      t = (this.time += dt)
    c.clearRect(0, 0, 1672, 941)
    if (!lowMotion) {
      for (const [x, y, a] of ambient) {
        const light = (1 + Math.sin(t * 1.7 + a)) * 0.5,
          bx = x + 15 * Math.sin(t + a),
          by = y - 21 * Math.cos(t * 0.8 + a)
        c.globalAlpha = light * 0.83
        flare(bx, by, 11, game.stage === 2 ? '#74f8ffb3' : '#fff952bf')
        circle(bx, by, 2.8, '#ffffd7')
      }
      c.globalAlpha = 1
    }
    if (game.state === 'ready') {
      for (let i = 0; i < 3; i++) {
        const d = 86 + i * 35 + (lowMotion ? 0 : 8 * Math.sin(t * 4)),
          p = game.point(d),
          q = game.point(d + 14)
        c.save()
        c.translate(p.x, p.y)
        c.rotate(Math.atan2(q.y - p.y, q.x - p.x))
        c.globalAlpha = 0.82 + 0.18 * Math.sin(5 * t - i)
        stroke(
          [
            [-7, -14],
            [7, 0],
            [-7, 14],
          ],
          '#a95314',
          12,
        )
        stroke(
          [
            [-7, -14],
            [7, 0],
            [-7, 14],
          ],
          '#fff2a3',
          7,
        )
        c.restore()
      }
      const position = game.point(12)
      this.drawEnemy({ ...position, id: 0, distance: 12, type: game.waves[game.wave][0] }, true)
    }
    const { slot, spell, point, over, tower, preview } = ui
    const id = slot ?? over
    if (spell && point) {
      range(point.x, point.y, SPELLS[spell].radius, palette[spell])
      circle(point.x, point.y, 7, '#ffffc6')
    } else if (id != null) {
      const info = game.towers[id] || ((preview || tower) && { type: preview || tower, level: 1 })
      if (info) range(...game.map.slots[id], stats(info).range, '#e5ff97')
    }
    game.map.slots.forEach(([x, y], i) => {
      if (game.towers[i]) return
      const selected = i === id && !spell
      const w = selected ? 137 : 124
      if (selected || tower) {
        flare(x, y, 100, '#fffa76ff')
        ellipse(x, y + 3, w * 0.55, w * 0.33, '#fff295')
      }
      shadow(x, y + 17, w)
      sprite('pad', x, y, w)
      plus(x, y - 9, selected || tower)
    })
    for (const unit of [...game.towers.filter(Boolean), ...game.enemies].sort((a, b) => a.y - b.y)) {
      if (unit.level) this.drawTower(unit)
      else this.drawEnemy(unit)
    }
    if (!ui.hint || matchMedia('(max-aspect-ratio:1/1)').matches) {
      const [x, y] = game.stage === 1 ? [1556, 485] : game.map.path.at(-1)
      sprite(
        'bee',
        x - 170 + Math.sin(t * 1.3) * 19,
        y - 126 + Math.cos(t * 2.8) * 9,
        78,
        0.5,
        Math.sin(t * 2) * 0.12,
        true,
      )
    }
    this.fx = this.fx.filter((e) => (e.age += dt) < e.life)
    for (const e of this.fx) this.drawEffect(e)
  }
}
