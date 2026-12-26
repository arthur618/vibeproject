import { settlement } from './settlements.js'
import { makeGrid } from './hex.js'
import { paintTerrain, polygon, inset, climate } from './terrain.js'
import { $, esc, fmt } from './ui.js'

export function project(lon, lat) {
  const r = Math.PI / 180,
    n = (Math.sin(25 * r) + Math.sin(47 * r)) / 2,
    b = Math.cos(25 * r) ** 2 + 2 * n * Math.sin(25 * r)
  const rho = (6371.0088 * Math.sqrt(b - 2 * n * Math.sin(lat * r))) / n,
    theta = n * r * (lon - 105)
  return [2819 + rho * Math.sin(theta), 6139 - (6371.0088 * Math.sqrt(b)) / n + rho * Math.cos(theta)]
}
const serif = '"Noto Serif CJK SC","Songti SC","SimSun",serif'
const major =
  '北京 上海 广州 武汉 成都 西安 重庆 乌鲁木齐 哈尔滨 西宁 拉萨 昆明 兰州 呼和浩特 沈阳 济南 福州 台北 海口 杭州 郑州 南宁 深圳 长沙 南京 贵阳 长春 太原 银川 南昌 合肥 石家庄 天津 香港 澳门'.split(
    ' ',
  )
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export function atlas(canvas, d, S, select, save) {
  const w = d.world,
    g = makeGrid(w.grid),
    ctx = canvas.getContext('2d', { alpha: false })
  let width = 0,
    height = 0,
    base,
    s,
    dx,
    dy,
    dpr,
    frame,
    animation = 0,
    hits = [],
    hover = -1
  const texture = paintTerrain(w, g, matchMedia('(max-width:860px)').matches ? 0.38 : 0.57, d.image)
  const mini = document.createElement('canvas')
  mini.width = 400
  mini.height = 466
  mini.id = 'inset'
  $('#stage').append(mini)
  inset(mini, w)
  const cities = d.cities.slice().sort((a, b) => priority(a) - priority(b))
  function priority(a) {
    let pos = major.indexOf(a.name)
    return pos < 0 ? 1000 - (a.population || a.pop_census_2020 || 0) / 1e5 : pos
  }
  const xy = (x, y) => [dx + x * s, dy + y * s]
  const sea = new Path2D(),
    lakes = new Path2D(),
    hex = new Path2D()
  g.corners.forEach((p) => hex.lineTo(...p))
  hex.closePath()
  for (let i = 0; i < g.size; i++)
    if (w.water[i]) {
      const p = w.water[i] === 3 ? lakes : sea,
        x = g.cx(i),
        y = g.cy(i)
      p.addPath(hex, new DOMMatrix().translate(x, y).scale(1.05))
    }
  const coast = new Path2D()
  for (let i = 0; i < g.size; i++)
    if (w.water[i] === 1 || w.water[i] === 2)
      for (let k = 0; k < 6; k++) {
        const j = g.neighbour(i, k)
        if (j >= 0 && !w.water[j]) {
          const a = g.corners[k],
            b = g.corners[(k + 1) % 6]
          coast.moveTo(g.cx(i) + a[0], g.cy(i) + a[1])
          coast.lineTo(g.cx(i) + b[0], g.cy(i) + b[1])
        }
      }
  // The static paper, coastline and terrain are baked once. Pan/zoom scales this buffer;
  // variable-width borders, labels and route sketches remain vector graphics.
  const ground = texture.el,
    overlay = document.createElement('canvas')
  let overlayKey = null
  function rebuild(key) {
    overlayKey = key
    const res = mobileSize() ? 0.31 : 0.44
    overlay.width = (w.width + 120) * res
    overlay.height = (w.height + 120) * res
    const layer = overlay.getContext('2d')
    layer.setTransform(res, 0, 0, res, 60 * res, 60 * res)
    if (key === 'past') {
      layer.fillStyle = '#f6d89572'
      layer.fill(texture.land)
      return
    }
    layer.globalAlpha = 0.95
    layer.lineWidth = 2
    for (let i = 0; i < g.size; i++)
      if (w.owner[i] >= 0) {
        layer.setTransform(res, 0, 0, res, (g.cx(i) + 60) * res, (g.cy(i) + 60) * res)
        layer.fillStyle = layer.strokeStyle = S.color(i)
        layer.fill(hex)
        layer.stroke(hex)
      }
  }
  function mobileSize() {
    return matchMedia('(max-width:860px)').matches
  }
  function prepare() {
    const sheet = document.createElement('canvas')
    sheet.width = ground.width
    sheet.height = ground.height
    const ctx = sheet.getContext('2d')
    const s = ground.width / (w.width + 120)
    ctx.setTransform(s, 0, 0, s, 60 * s, 60 * s)
    ctx.fillStyle = '#e5ddc6'
    ctx.fillRect(-60, -60, w.width + 120, w.height + 120)
    const bg = ctx.createLinearGradient(3280, 1980, 5550, 4330)
    bg.addColorStop(0, '#bbd6cd')
    bg.addColorStop(1, '#79b1b6')
    ctx.fillStyle = bg
    ctx.fill(sea)
    ctx.fill(lakes)
    // Feather outside the sampled rectangle so the ocean does not end at a straight edge.
    const fade = (x, y, x2, y2, a, b, tw, th) => {
      const f = ctx.createLinearGradient(x, y, x2, y2)
      f.addColorStop(0, '#e5ddc600')
      f.addColorStop(1, '#e5ddc6')
      ctx.fillStyle = f
      ctx.fillRect(a, b, tw, th)
    }
    ctx.save()
    for (let j = 4; j > 0; j--) {
      ctx.strokeStyle = '#edf2d62b'
      ctx.lineWidth = (j * 10) / s
      ctx.stroke(coast)
    }
    ctx.lineWidth = 0.8 / s
    ctx.strokeStyle = '#31585629'
    for (let j = 1; j <= 4; j++) {
      ctx.translate(0, 4 / s)
      ctx.stroke(coast)
    }
    ctx.restore()
    fade(5240, 0, 5470, 0, 5240, -500, 1200, 5600)
    fade(0, 4260, 0, 4455, -100, 4260, 6200, 900)
    fade(0, 150, 0, 0, -100, -500, 6200, 650)
    fade(170, 0, 0, 0, -500, -500, 670, 5600)
    ctx.lineWidth = 0.85 / s
    ctx.strokeStyle = '#83694018'
    const rg = { r0: 0, r1: g.rows - 1, c0: 0, c1: g.cols - 1 }
    for (let row = rg.r0; row <= rg.r1; row++)
      for (let col = rg.c0; col <= rg.c1; col++) {
        const i = row * g.cols + col
        if (w.owner[i] >= 0 || w.water[i]) continue
        if (w.relief[i] > 1) {
          let x = g.cx(i),
            y = g.cy(i)
          ctx.fillStyle = '#92754c16'
          polygon(ctx, [x - 18, y + 9, x - 4, y - 11, x + 2, y, x + 8, y - 6, x + 18, y + 9], ctx.fillStyle)
        }
      }
    ctx.save()
    ctx.shadowColor = '#493c2f7a'
    ctx.shadowOffsetY = 5
    ctx.shadowBlur = 13
    ctx.fillStyle = '#b4a16c'
    ctx.fill(texture.land)
    ctx.restore()
    ctx.drawImage(texture.el, -60, -60, w.width + 120, w.height + 120)
    const target = ground.getContext('2d')
    target.setTransform(1, 0, 0, 1, 0, 0)
    target.drawImage(sheet, 0, 0)
    sheet.width = sheet.height = 1
  }
  if (!d.image) prepare()
  if (new URLSearchParams(location.search).get('build') === 'paper')
    window.exportTerrain = () => ground.toDataURL('image/webp', 0.91)
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = width * dpr
    canvas.height = height * dpr
    base = Math.min((width - (width < 640 ? 22 : 96)) / 5230, (height - 54) / 4050)
    draw()
  }
  function view() {
    s = base * S.z
    dx = width / 2 - S.x * s + (width > 640 ? 16 / Math.pow(S.z, 3) : 0)
    dy = height / 2 - S.y * s
  }
  function paint() {
    frame = 0
    if (!width) return
    view()
    hits = []
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#e5ddc6'
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.translate(dx, dy)
    ctx.scale(s, s)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.imageSmoothingQuality = 'low'
    ctx.drawImage(ground, -60, -60, w.width + 120, w.height + 120)
    if (S.era || S.color) {
      const key = S.era ? 'past' : S.color
      if (overlayKey !== key) rebuild(key)
      ctx.drawImage(overlay, -60, -60, w.width + 120, w.height + 120)
    } else overlayKey = null
    if (S.grid && S.z > 1.25) {
      ctx.strokeStyle = '#4035123b'
      ctx.lineWidth = 0.7 / s
      ctx.stroke(texture.land)
    }
    const boundary = (path, col, px) => {
      ctx.lineWidth = px / s
      ctx.strokeStyle = col
      ctx.stroke(path)
    }
    if (S.border && !S.era) {
      boundary(texture.borders[1], '#59442b94', 1.85)
      boundary(texture.borders[1], '#ffe9a3da', 0.86)
    }
    boundary(texture.borders[0], '#68452f', 2.15)
    boundary(texture.borders[0], '#fff1b6', 1)
    ctx.setLineDash([4 / s, 3 / s])
    boundary(texture.borders[2], '#573e2c', 1.5)
    ctx.setLineDash([])
    ctx.strokeStyle = '#984732'
    ctx.lineWidth = 1.5 / s
    for (const p of w.dash_line) polygon(ctx, p)
    if (!S.era) {
      for (const key of ['roads', 'rail'])
        if (S[key]) {
          const paths = [new Path2D(), new Path2D()]
          for (const [a, b, t] of d.infrastructure[key]) {
            paths[t].moveTo(g.cx(a), g.cy(a))
            paths[t].lineTo(g.cx(b), g.cy(b))
          }
          if (key === 'roads') boundary(paths[0], '#b9632dee', 1.5)
          else {
            boundary(paths[1], '#253331ba', 1.4)
            boundary(paths[0], '#fff2d4', 3)
            boundary(paths[0], '#aa2c23', 1.7)
          }
        }
      if (S.focus && d.places.has(S.focus)) {
        const obj = d.places.get(S.focus)
        const highlight = new Path2D()
        for (let i = 0; i < g.size; i++)
          if (obj.fips ? w.states[w.owner[i]]?.fips === obj.fips : d.cellCity[i] === obj.id) {
            highlight.addPath(hex, new DOMMatrix().translate(g.cx(i), g.cy(i)))
          }
        ctx.fillStyle = '#ffdc7655'
        ctx.fill(highlight)
        boundary(highlight, '#fff4c977', 1)
      }
    }
    if (hover >= 0 && !S.era) {
      ctx.save()
      ctx.translate(g.cx(hover), g.cy(hover))
      ctx.fillStyle = '#fff9ad61'
      ctx.fill(hex)
      boundary(hex, '#fff4c4', 1)
      ctx.restore()
    }
    ctx.restore()
    const small = width < 600
    const taken = []
    for (const el of [mini, $('#tools'), $('#compass'), $('#zoom'), $('#legend')])
      if (!el.hidden)
        taken.push([
          el.offsetLeft - 2,
          el.offsetTop - 2,
          el.offsetLeft + el.offsetWidth + 2,
          el.offsetTop + el.offsetHeight + 2,
        ])
    function space(x, y, ww, hh, force = false) {
      if (x + ww < 0 || x > width || y + hh < 0 || y > height) return false
      if (
        !force &&
        (x < 3 ||
          x + ww > width - 3 ||
          y < 3 ||
          y + hh > height - 3 ||
          taken.some((r) => x < r[2] && x + ww > r[0] && y < r[3] && y + hh > r[1]))
      )
        return false
      taken.push([x - 2, y - 2, x + ww + 2, y + hh + 2])
      return true
    }
    const ring = (x, y, r, fill, stroke, line = 1) => {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 7)
      ctx.fillStyle = fill
      ctx.fill()
      if (stroke) {
        ctx.strokeStyle = stroke
        ctx.lineWidth = line
        ctx.stroke()
      }
    }
    const label = (x, y, text, size, col, halo, align = 'left') => {
      ctx.font = 'bold ' + size + 'px ' + serif
      ctx.textAlign = align
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 3
      ctx.lineJoin = 'round'
      ctx.strokeStyle = halo
      ctx.strokeText(text, x, y)
      ctx.fillStyle = col
      ctx.fillText(text, x, y)
    }
    const flag = (x, y, text, kind, id, selected = false) => {
      const marker = id.startsWith('city:') && S.markerColor?.(id.slice(5))
      const cap = kind === 'cap',
        point = kind === 'item',
        size = small ? 11 : cap ? 14 : 12
      const ww = text.length * size + (cap ? 26 : 17),
        hh = cap ? 25 : 20
      if (x < -ww || y < -hh || x > width + ww || y > height + hh) return
      const city = id.startsWith('city:') ? d.places.get(id.slice(5)) : null
      const pop = city?.population || city?.pop_census_2020 || 0
      const build = city && !S.color && !S.sites && S.z >= 2.25
      const tier = pop >= 10000000 ? 3 : pop >= 5000000 ? 2 : 1
      const k = Math.min(1.5, 0.48 + S.z * 0.095)
      const lift = build ? Math.round((17 + tier * 7) * k) : 0
      const l = x - ww / 2,
        t = y - hh - 7 - lift
      if (!space(l, t, ww, hh + 9 + lift, selected)) {
        if (!taken.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3])) {
          ring(
            x,
            y,
            marker ? 5 : point ? 3.4 : 2.8,
            marker || (point ? '#ffd18b' : '#fff2c7'),
            marker ? '#ffebba' : '#533125',
            1,
          )
          hits.push({ x: x - 5, y: y - 5, w: 10, h: 10, id, text })
        }
        return
      }
      if (build) settlement(ctx, x, y, tier, k)
      else
        ring(
          x,
          y,
          selected || marker ? 6 : 4,
          marker || (cap ? '#e7ab50' : '#ffefbb'),
          marker ? '#fff4dc' : '#4c3324',
          1.3,
        )
      const fill = selected || kind === 'imperial' ? '#9b3627' : point ? '#664528' : cap ? '#183f39' : '#fdf1ce'
      polygon(ctx, [x - 5, y - 9 - lift, x + 5, y - 9 - lift, x, y - 2 - lift], fill)
      ctx.beginPath()
      ctx.roundRect(l, t, ww, hh, cap ? 5 : 3)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = cap || point ? '#f2c37b' : '#875e38'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.font = 'bold ' + size + 'px ' + serif
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = cap || point || selected || kind === 'imperial' ? '#fff1cf' : '#302d20'
      if (cap) {
        ctx.fillStyle = '#f3bf6d'
        ctx.fillText('◆', l + 10, t + hh / 2)
        ctx.fillStyle = '#fff2cd'
      }
      ctx.fillText(text, x + (cap ? 6 : 0), t + hh / 2)
      hits.push({ x: l, y: t, w: ww, h: hh + 12 + lift, id, text })
    }
    for (const p of [...w.islands, ...w.labels]) {
      const [x, y] = xy(p.x, p.y)
      ring(x, y, 1.6, '#554c32')
      if (S.z > 1.15 || p.id !== 'chiwei' || !small) {
        const yy = y + (p.id === 'chiwei' || p.id === '460300' ? -13 : 3)
        label(
          x + 2,
          yy,
          p.name,
          small ? 8 : 10,
          '#274c48',
          '#e5e5cc',
          small && p.id === 'dongsha' ? 'right' : 'left',
        )
        space(x, yy - 5, 40, 11, true)
      }
    }
    if (S.era) S.paintEra?.({ ctx, xy, flag, ring, label, space, hits, s })
    else {
      const focus = d.places.get(S.focus)
      if (focus?.id && S.activeSite == null && !S.county)
        flag(...xy(focus.x, focus.y), focus.name, 'cap', 'city:' + focus.id, true)
      if (S.activeSite != null) {
        const p = d.sites[S.activeSite]
        if (p) flag(...xy(p.x, p.y), p.name, 'item', 'site:' + S.activeSite, true)
      }
      if (S.county && d.cellIndex.get(S.county)?.length) {
        const a = d.cellIndex.get(S.county),
          i = a[Math.floor(a.length / 2)]
        flag(...xy(g.cx(i), g.cy(i)), d.county.get(S.county).name, 'cap', 'county:' + S.county, true)
      }
      if (S.sites) {
        for (const p of d.sites)
          if (p.group === S.sites && p.index !== S.activeSite)
            flag(...xy(p.x, p.y), p.short || p.name, 'item', 'site:' + p.index)
      }
      if (S.names === 'province') {
        for (const p of d.states) {
          const [x, y] = xy(p.label.x, p.label.y),
            sz = clamp(p.label.size * s, 11, 19),
            ww = sz * p.name.length
          if (space(x - ww / 2, y - 10, ww, 20)) {
            label(x, y, p.name, sz, '#3f321c', '#fff5d1', 'center')
            hits.push({ x: x - ww / 2, y: y - 10, w: ww, h: 20, id: 'city:' + p.fips, text: p.name })
          }
        }
      } else if (S.names === 'city') {
        for (const p of S.markers || cities) {
          if (p.id === S.focus) continue
          const n = major.indexOf(p.name),
            [x, y] = xy(p.x, p.y)
          if (x < 0 || x > width || y < 0 || y > height) continue
          if (!S.markers && n < 0 && S.z < (S.color ? 1.65 : 1.38)) continue
          if (!S.markers && n >= 0 && S.z < 1.15 && n > (small ? 10 : 18)) continue
          const isMain = (n >= 0 && n < (small ? 4 : 7) && !S.sites) || (S.z > 2.3 && p.province_capital)
          flag(x, y, p.name, isMain ? 'cap' : 'city', 'city:' + p.id)
        }
      }
      if (S.z > 6.3 && S.names !== 'off') {
        const seen = new Set()
        for (let i = 0; i < g.size; i++) {
          const county = w.counties[w.county[i]]
          if (!county || seen.has(county.geoid)) continue
          const [x, y] = xy(g.cx(i), g.cy(i)),
            ww = county.name.length * 11
          if (space(x - ww / 2, y - 6, ww, 12)) {
            seen.add(county.geoid)
            label(x, y, county.name, 11, '#473c25', '#f6ecc7', 'center')
            hits.push({ x: x - ww / 2, y: y - 6, w: ww, h: 12, id: 'county:' + county.geoid, text: county.name })
          }
        }
      }
    }
    if (!S.color && !S.era) {
      for (const [name, x0, y0] of [
        ['塔克拉玛干沙漠', 1040, 1650],
        ['青藏高原', 1690, 2610],
        ['内蒙古高原', 3300, 1280],
        ['黄海', 4450, 2160],
        ['东海', 4750, 3010],
        ['南海', 4100, 4180],
      ]) {
        let [x, y] = xy(x0, y0),
          sz = small ? 10 : 13,
          t = name.split('').join(' '),
          w1 = sz * t.length * 0.8
        if (space(x - w1 / 2, y - 7, w1, 14)) label(x, y, t, sz, '#475344', '#f8efce9e', 'center')
      }
    }
    let km = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter((x) => x * s < 96).pop() || 1
    $('#scale').style.width = km * s + 'px'
    $('#scale').textContent = km + ' 公里'
  }
  function draw() {
    if (!frame) frame = requestAnimationFrame(paint)
  }
  function move(x, y, z, instant = false) {
    const a = S.x,
      b = S.y,
      h = S.z,
      t = performance.now(),
      idx = ++animation
    z = clamp(z, 1, 18)
    const tick = (now) => {
      if (idx !== animation) return
      let f =
        instant || matchMedia('(prefers-reduced-motion:reduce)').matches
          ? 1
          : 1 - (1 - clamp((now - t) / 420, 0, 1)) ** 3
      S.x = a + (x - a) * f
      S.y = b + (y - b) * f
      S.z = h + (z - h) * f
      draw()
      if (f < 1) requestAnimationFrame(tick)
      else save()
    }
    tick(t)
  }
  function fit(instant = false) {
    move(2700, 2240, 1, instant)
  }
  function zoom(f, x = width / 2, y = height / 2) {
    const nz = clamp(S.z * f, 1, 18)
    if (nz <= 1) return fit(true)
    move((x - dx) / s - (x - width / 2) / (base * nz), (y - dy) / s - (y - height / 2) / (base * nz), nz, true)
  }
  const tip = $('#tip'),
    pos = (e) => {
      let a = canvas.getBoundingClientRect()
      return [e.clientX - a.x, e.clientY - a.y]
    }
  const find = (x, y) => hits.find((p) => x >= p.x && y >= p.y && x <= p.x + p.w && y <= p.y + p.h)
  const pointers = new Map()
  let travel = 0
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    animation++
    tip.hidden = true
    hover = -1
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, pos(e))
    travel = pointers.size > 1 ? 30 : 0
  })
  canvas.addEventListener('pointermove', (e) => {
    let [x, y] = pos(e)
    if (pointers.has(e.pointerId)) {
      const [a, b] = pointers.get(e.pointerId)
      pointers.set(e.pointerId, [x, y])
      if (pointers.size === 2) {
        const [u, v] = [...pointers].find(([id]) => id !== e.pointerId)[1]
        zoom(Math.hypot(x - u, y - v) / Math.max(1, Math.hypot(a - u, b - v)), (u + x) / 2, (v + y) / 2)
      } else {
        travel += Math.hypot(x - a, y - b)
        if (travel > 4) {
          S.x = clamp(S.x - (x - a) / s, 0, w.width)
          S.y = clamp(S.y - (y - b) / s, 0, w.height)
          draw()
        }
      }
      return
    }
    if (e.pointerType !== 'mouse') return
    const hit = find(x, y),
      i = g.cellAt((x - dx) / s, (y - dy) / s)
    const code = d.cellCity[i],
      p = d.places.get(code)
    const region = w.states[w.owner[i]]
    canvas.style.cursor = hit || region ? 'pointer' : 'grab'
    if (!S.era && hover !== i) {
      hover = region ? i : -1
      draw()
    }
    if (!hit && (!region || S.era)) {
      tip.hidden = true
      return
    }
    let t =
      hit?.text ||
      [region?.name, p?.name, w.counties[w.county[i]]?.name]
        .filter((v, j, a) => v && a.indexOf(v) === j)
        .join(' · ')
    if (!S.era && region && !hit)
      t +=
        '\n' +
        climate[w.cover[i]] +
        ' · ' +
        w.tables.relief[w.relief[i]].name +
        ' · 海拔 ' +
        fmt(w.elev[i], 0) +
        ' 米' +
        (S.tip ? '\n' + S.tip(i) : '')
    tip.textContent = t
    tip.hidden = false
    tip.style.left = clamp(x + 12, 2, width - tip.offsetWidth - 4) + 'px'
    tip.style.top = clamp(y + 16, 1, height - tip.offsetHeight - 4) + 'px'
  })
  canvas.onpointerleave = () => {
    tip.hidden = true
    hover = -1
    draw()
  }
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    travel = 30
  }
  canvas.onpointerup = (e) => {
    if (!pointers.delete(e.pointerId)) return
    if (travel < 6) {
      const [x, y] = pos(e),
        hit = find(x, y),
        i = g.cellAt((x - dx) / s, (y - dy) / s)
      if (hit) select(hit.id)
      else if (!S.era && w.owner[i] >= 0) select('tile:' + i)
    }
    tip.hidden = true
    save()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    tip.hidden = true
    zoom(Math.exp(-clamp(e.deltaY, -180, 180) * 0.0028), ...pos(e))
  }
  canvas.onkeydown = (e) => {
    const key = e.key
    if (key.startsWith('Arrow')) {
      e.preventDefault()
      move(
        S.x + (({ ArrowLeft: -1, ArrowRight: 1 }[key] || 0) * 80) / s,
        S.y + (({ ArrowDown: 1, ArrowUp: -1 }[key] || 0) * 80) / s,
        S.z,
        true,
      )
    } else if (['+', '=', '-'].includes(key)) zoom(key === '-' ? 0.75 : 1.4)
    else if (key === '0') fit()
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  return { move, zoom, draw, fit, g, xy, paint }
}
