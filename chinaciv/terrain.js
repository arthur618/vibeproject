import { hash01 } from './hex.js'
export const palette = [
  '#b5bb80',
  '#71a167',
  '#407f62',
  '#518b61',
  '#b2b371',
  '#acba70',
  '#9bb65e',
  '#d6c56f',
  '#75af93',
  '#b89e6c',
  '#d9af71',
  '#faf4dd',
]
export const climate = [
  '未分类',
  '落叶林',
  '常绿林',
  '混交林',
  '灌丛',
  '草原',
  '农林',
  '耕地',
  '湿地',
  '城镇',
  '荒漠',
  '冰雪',
]
export function polygon(ctx, points, fill) {
  ctx.beginPath()
  ctx.moveTo(points[0], points[1])
  for (let k = 2; k < points.length; k += 2) ctx.lineTo(points[k], points[k + 1])
  if (fill) {
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
  } else ctx.stroke()
}
function peak(c, x, y, h, w, snow, green, r) {
  const a = x + w * (r() - 0.5) * 0.54
  polygon(c, [x - w - 5, y, a, y - h + 2, x + w + 7, y + 3, x + w / 4, y + 4], '#30373143')
  polygon(c, [x - w, y, a, y - h, x + w, y, x + 2, y - 3], snow ? '#ccc9ae' : green ? '#99b376' : '#c0aa7f')
  polygon(
    c,
    [a, y - h, a - 2, y - h * 0.59, x + 3, y - h * 0.39, x - 3, y - 2, x + w * 0.5, y + 1, x + w, y],
    snow ? '#758e96' : green ? '#305d4c' : '#83674c',
  )
  polygon(
    c,
    [
      a,
      y - h,
      x - w * 0.5,
      y - h * 0.5,
      x - w * 0.35,
      y - h * 0.46,
      x - w * 0.68,
      y - 1,
      x - w * 0.1,
      y - h * 0.32,
    ],
    snow ? '#e7e9db' : green ? '#b6c67f' : '#e0c58f',
  )
  if (snow) {
    polygon(
      c,
      [
        a,
        y - h,
        (a + x - w) / 2,
        y - h * 0.5,
        a - 3,
        y - h * 0.6,
        a - 1,
        y - h * 0.36,
        a + 3,
        y - h * 0.64,
        (a + x + w) / 2,
        y - h * 0.5,
      ],
      '#fffdf1',
    )
    polygon(c, [a, y - h, a + 2, y - h * 0.68, (a + x + w) / 2, y - h * 0.5], '#bdcfd1')
  }
}
function decorate(c, i, w) {
  let seed = hash01(i) * 2147483646 + 1
  let r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const type = w.cover[i],
    a = w.elev[i],
    rise = w.elev_max[i] - a
  const m = a > 3100 && rise < 420 && type !== 11 ? 1 : w.relief[i]
  const snow = w.elev_max[i] > 5400 || type === 11 || (a > 3700 && rise > 850)
  const offset = 9 * r() - 4
  c.translate(offset, 8 * r() - 4)
  if (m >= 2 || snow) {
    if (r() > 0.27) peak(c, 4, 6, 12 + 8 * r(), 14, snow, a < 2300 && type < 10, r)
    peak(c, -6, 13, (m === 3 || snow ? 21 : 13) + 16 * r(), 12 + 9 * r(), snow, a < 2300 && type < 10, r)
    if (m === 3 && r() > 0.5) peak(c, 10, 12, 10 + 9 * r(), 11, snow && r() > 0.45, false, r)
  } else if (type === 7 || type === 6) {
    c.rotate(r() > 0.5 ? 0.38 : -0.42)
    for (let j = -12; j < 15; j += 7) {
      c.fillStyle = ['#f7df83', '#cdad52', '#abc567', '#9da341'][Math.floor(r() * 4)]
      c.fillRect(j, -12, 6, 25)
      c.fillStyle = '#947d4a55'
      c.fillRect(j + 3, -11, 0.7, 23)
    }
  } else if (type === 10 || type === 4 || a > 3300) {
    for (let j = 0; j < 2; j++) {
      const t = 9 * r() + j * 8 - 6
      polygon(c, [-20, t, 1, t - 6, 18, t + 1, 0, t - 1], a > 3300 ? '#e7d5a5' : '#ffe1a3')
      polygon(c, [-20, t, 1, t - 6, -3, t - 1], a > 3300 ? '#a48970' : '#bb834b')
    }
  } else if (type === 9) {
    for (let j = 0; j < 7; j++) {
      const x = r() * 25 - 14,
        y = j * 3 - 9,
        h = r() * 9 + 2
      c.fillStyle = '#877158'
      c.fillRect(x, y - h, 6, h)
      c.fillStyle = '#e8ddac'
      c.fillRect(x, y - h, 4, h)
      c.fillStyle = '#bb6645'
      c.fillRect(x, y - h - 2, 6, 2)
    }
  } else if (m === 1 || type === 5) {
    for (let j = 0; j < 2; j++) {
      let x = r() * 12 - 5,
        y = j * 12 - 5
      c.beginPath()
      c.moveTo(x - 15, y)
      c.quadraticCurveTo(x + 1, y - 14, x + 15, y)
      c.fillStyle = '#66824488'
      c.fill()
      c.beginPath()
      c.moveTo(x - 15, y)
      c.quadraticCurveTo(x - 2, y - 14, x + 5, y - 5)
      c.fillStyle = '#e3df9388'
      c.fill()
    }
  }
  if ((type > 0 && type <= 3) || type === 6) {
    for (let j = 0; j < 7; j++) {
      const x = r() * 28 - 14,
        y = j * 4 - 10,
        h = r() * 7 + 7
      polygon(c, [x - 4, y, x, y - h, x + 5, y], type === 1 ? '#38683e' : '#1c5540')
      polygon(c, [x - 4, y, x, y - h, x, y - 2], type === 1 ? '#c5cf65' : '#82ac5e')
    }
  }
}
// Render in map space once, independently of the zoom-dependent labels.
export function paintTerrain(w, g, quality = 0.64, image = null) {
  const el = document.createElement('canvas')
  el.width = image ? 1 : (w.width + 120) * quality
  el.height = image ? 1 : (w.height + 120) * quality
  const c = el.getContext('2d')
  c.scale(quality, quality)
  c.translate(60, 60)
  const hex = new Path2D()
  g.corners.forEach(([x, y]) => hex.lineTo(x, y))
  hex.closePath()
  const land = new Path2D(),
    borders = [new Path2D(), new Path2D(), new Path2D()]
  for (let i = 0; i < g.size; i++) {
    const x = g.cx(i),
      y = g.cy(i),
      owner = w.owner[i],
      sea = w.water[i]
    if (owner < 0) continue
    if (!image) {
      c.save()
      c.translate(x, y)
      let col = w.elev[i] > 3400 && w.cover[i] !== 11 ? '#b09d82' : palette[w.cover[i]]
      if (w.relief[i] >= 2 && w.elev[i] > 2500) {
        const v = w.elev[i],
          rise = w.elev_max[i] - v
        col =
          rise > 730 ? '#8d8876' : v > 4850 ? '#b6af99' : v > 4200 ? '#a5ab86' : v > 3700 ? '#b8b37e' : '#a99a73'
      }
      if (sea === 3) col = '#62a8af'
      c.fillStyle = col
      c.strokeStyle = col
      c.lineWidth = 2
      c.stroke(hex)
      c.fill(hex)
      let shade =
        (w.elev[i - 1] - w.elev[i + 1] + w.elev[i - 128] - w.elev[i + 128]) / 4400 + (hash01(i, 20) - 0.5) * 0.18
      c.fillStyle = shade < 0 ? '#ffecad' : '#132f35'
      c.globalAlpha = Math.min(0.34, Math.abs(shade) || 0)
      c.fill(hex)
      c.restore()
    }
    land.addPath(hex, new DOMMatrix().translate(x, y))
    for (let k = 0; k < 6; k++) {
      const other = w.owner[g.neighbour(i, k)] ?? -1
      if (other === owner || (other >= 0 && other < owner)) continue
      const b = borders[other < 0 ? (w.boundary.undefined.includes(i) ? 2 : 0) : 1],
        a = g.corners[k],
        d = g.corners[(k + 1) % 6]
      b.moveTo(x + a[0], y + a[1])
      b.lineTo(x + d[0], y + d[1])
    }
  }
  if (image) return { el: image, land, borders }
  c.save()
  for (let i = 0; i < g.size; i++)
    if (w.owner[i] >= 0 && !w.water[i]) {
      c.save()
      c.translate(g.cx(i), g.cy(i))
      decorate(c, i, w)
      c.restore()
    }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  for (const river of w.rivers) {
    c.strokeStyle = '#e8ebbeaa'
    c.lineWidth = Math.max(4, 15 - river.rank * 1.5)
    polygon(c, river.pts)
    c.strokeStyle = '#458f9c'
    c.lineWidth = Math.max(3, 13 - river.rank * 1.5)
    polygon(c, river.pts)
  }
  c.restore()
  // Clip once after all the hill and river strokes. A compound clip on every tree is very costly.
  c.globalCompositeOperation = 'destination-in'
  c.fillStyle = '#fff'
  c.fill(land)
  c.globalCompositeOperation = 'source-over'
  return { el, land, borders }
}
export function inset(canvas, w) {
  const a = w.inset,
    [x, y, x2, y2] = a.box,
    scale = canvas.width / (x2 - x),
    c = canvas.getContext('2d')
  c.scale(scale, scale)
  c.translate(-x, -y)
  c.fillStyle = '#a5ccca'
  c.fillRect(x, y, x2 - x, y2 - y)
  for (const p of a.land) polygon(c, p.pts, p.kind === 'china' ? '#8fa76b' : '#ddd3b6')
  c.strokeStyle = '#a05036'
  c.lineWidth = 7
  for (const p of a.dashes) polygon(c, p)
  c.fillStyle = '#213c37'
  c.font = 'bold 50px serif'
  c.fillText(a.title, x + 30, y2 - 92)
  for (const p of [...a.islands, ...a.labels]) {
    c.beginPath()
    c.arc(p.x, p.y, 7, 0, 7)
    c.fill()
    c.font = '42px sans-serif'
    const rev = ['xisha', 'zhongsha', '460300'].includes(p.id)
    c.textAlign = rev ? 'right' : 'left'
    c.fillText(p.name, p.x + (rev ? -9 : 9), p.y + ({ xisha: -16, zhongsha: 17, 460300: 66 }[p.id] || 12))
  }
}
