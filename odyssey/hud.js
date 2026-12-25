import { worlds, byId } from './universe.js'

export const $ = (id) => document.getElementById(id)
const paths = {
  layers: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15',
  gem: 'M2 9l5-6h10l5 6-10 12zM2 9h20M7 3l5 18 5-18',
  muted: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  settings:
    'M10 2h4l.65 2.4 2.35 1.3 2.5-.6 2 3.6L20 10.6v2.8l1.5 1.9-2 3.6-2.5-.6-2.35 1.3L14 22h-4l-.65-2.4L7 18.3l-2.5.6-2-3.6L4 13.4v-2.8L2.5 8.7l2-3.6 2.5.6 2.35-1.3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  close: 'M5 5l14 14M5 19 19 5',
  focus: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M7 12l5-5 5 5-5 5z',
  fast: 'M5 5l7 7-7 7m8-14 7 7-7 7',
  speed: 'M3 18a10 10 0 1 1 18 0M12 15l5-6m-5 6h.1M5 10l1 1m6-6v2M3 15h2m14 0h2',
  drag: 'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
  land: 'M12 2v14m-6-6 6 6 6-6M4 17v4h16v-4',
  take: 'M12 21V4M5 11l7-7 7 7M5 21h14',
  camera: 'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  scan: 'M4 8V4h4m8 0h4v4M4 16v4h4m8 0h4v-4M2 12h20',
}
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="' +
  paths[name] +
  '"/></svg>'
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
export function label(id, value) {
  const el = $(id)
  if (el.textContent !== String(value)) el.textContent = value
}
export function button(verb, symbol) {
  if ($('verb').textContent === verb) return
  label('verb', verb)
  $('action').firstElementChild.innerHTML = icon(symbol)
}
let timer
export function notice(msg) {
  clearTimeout(timer)
  label('notice', msg)
  $('notice').classList.add('show')
  timer = setTimeout(() => $('notice').classList.remove('show'), 2700)
}
export function tips(
  ground,
  deep = false,
  swimming = false,
  rings = false,
  probing = false,
  crossing = false,
) {
  const key = (s) => '<kbd>' + s + '</kbd>'
  $('tips').innerHTML = (
    crossing
      ? [
          [key('AD') + key('QE'), '横移'],
          [key('L'), '悬停'],
          [key('V'), '折返'],
          [key('H'), '跳过'],
          [key('F'), '<span id="surfaceTip">冰芯采样</span>'],
        ]
      : rings
        ? [
            [key('WS'), '进退'],
            [key('AD'), '转向'],
            [key('E') + key('Q'), '升降'],
            [key('Shift'), '加力'],
            [key('F'), '环带探测'],
          ]
        : deep
          ? [
              [key('W') + key('S'), '下潜 / 上浮'],
              [key('A') + key('D'), '转向'],
              [key('Shift'), '加力'],
              [key('Space'), '平飞'],
              [key('F'), '<span id="deepTip">采样</span>'],
            ]
          : swimming
            ? [
                [key('WASD'), '潜游'],
                [key('Q') + key('E'), '下潜 / 上浮'],
                [key('Shift'), '加速'],
                [key('H'), '寻宝引导'],
                [key('F'), '扫描 / 打捞'],
              ]
            : ground
              ? [
                  [key('WASD'), '移动'],
                  [icon('drag'), '拖动视角'],
                  [key('Shift'), '加速'],
                  [key('V'), probing ? '收回' : '起降'],
                  [key('F'), '<span id="surfaceTip">扫描 / 收集</span>'],
                ]
              : [
                  [key('W') + key('S'), '进退'],
                  [key('A') + key('D'), '转向'],
                  [icon('drag'), '拖动视角'],
                  [key('Shift'), '加力'],
                  [key('Space'), '制动'],
                ]
  )
    .map(([k, v]) => '<span>' + k + ' ' + v + '</span>')
    .join('')
}
const ticks = Array.from({ length: 25 }, () => {
  const el = document.createElement('span')
  el.innerHTML = '<b></b>'
  $('ticks').append(el)
  return el
})
export function instruments(yaw, speed, max, ground) {
  const deg = ((((yaw * 180) / Math.PI) % 360) + 360) % 360
  label('heading', String(Math.round(deg) % 360).padStart(3, '0') + '°')
  const offset = Math.floor(deg / 5)
  ticks.forEach((el, i) => {
    const a = (i - 12 + offset) * 5
    el.style.left = 50 + (a - deg) * 0.86 + '%'
    el.className = a % 30 ? '' : 'big'
    const val = a % 30 ? '' : (a + 360) % 360
    if (el.firstChild.textContent !== String(val)) el.firstChild.textContent = val
  })
  label('speed', ground ? speed.toFixed(1) : Math.round(speed).toLocaleString('en-US'))
  label('unit', ground ? 'm/s' : 'km/s')
  $('bar').firstElementChild.style.width = 3 + Math.min(1, speed / max) * 97 + '%'
}

const c = $('radar').getContext('2d')
export function radar(position, yaw, target, nearest) {
  c.clearRect(0, 0, 420, 304)
  c.save()
  c.translate(210, 160)
  function line(x, y, a, b, color) {
    c.strokeStyle = color
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.stroke()
  }
  function ellipse(r, stroke, fill) {
    c.beginPath()
    c.ellipse(0, 0, r, r * 0.58, 0, 0, Math.PI * 2)
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    c.strokeStyle = stroke
    c.stroke()
  }
  c.lineWidth = 2
  ellipse(175, '#9cd8f188', '#07192c64')
  ellipse(115, '#5995bd8c')
  ellipse(58, '#5995bd88')
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30,
      x = Math.sin(a),
      y = Math.cos(a) * 0.58
    line(175 * x, 175 * y, (i % 5 ? 182 : 193) * x, (i % 5 ? 182 : 193) * y, '#9bc9e187')
  }
  line(-174, 0, 174, 0, '#9cd8f141')
  line(0, -101, 0, 101, '#9cd8f141')
  c.fillStyle = '#76ddff20'
  c.beginPath()
  c.moveTo(0, 0)
  c.ellipse(0, 0, 174, 100, 0, -2.13, -1.01)
  c.fill()
  function dot(bearing, dist, color, r) {
    const x = Math.sin(bearing) * dist,
      y = -Math.cos(bearing) * dist * 0.58
    line(x, y, x, y - 18, color)
    c.beginPath()
    c.arc(x, y - 18, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  if (nearest) {
    if (nearest.index !== -1) dot(nearest.bearing, Math.min(160, nearest.horizontal * 2.2 + 20), '#ffce73', 8)
  } else
    for (const w of worlds) {
      const p = w.pos.clone().sub(position),
        d = p.length()
      if (w !== target && d > 1150) continue
      dot(
        Math.atan2(p.x, -p.z) - yaw,
        Math.min(164, Math.sqrt(d) * 5.7),
        w === target ? '#70edff' : w.color,
        w === target ? 10 : 6,
      )
    }
  c.beginPath()
  c.moveTo(0, -16)
  c.lineTo(12, 11)
  c.lineTo(0, 6)
  c.lineTo(-12, 11)
  c.closePath()
  c.fillStyle = 'white'
  c.fill()
  c.restore()
}
const names = ['回声', '棱镜', '星核']
export const relic = (w, i) => w.motif + '之' + names[i]
export const thumb = (w) =>
  '<div class="thumb ' +
  w.id +
  '" style="background-color:' +
  w.color +
  ';background-image:url(assets/planets/' +
  w.id +
  '.jpg)"></div>'
export function starChart(current, sets, travel, samples) {
  const grid = document.createElement('div')
  grid.className = 'grid'
  for (const w of worlds) {
    const el = document.createElement('button')
    el.className = (w.id === 'sun' ? 'world star' : 'world') + (w === current ? ' current' : '')
    el.innerHTML =
      thumb(w) +
      w.name +
      '<small>' +
      (w.region
        ? (w.parent ? byId[w.parent].name + ' · ' : '遗物 ') + sets[w.id].size + '/3'
        : '下潜 ' + samples[w.id].size + (w.id === 'sun' ? '/6' : '/5')) +
      '</small>'
    el.onclick = () => travel(w)
    grid.append(el)
  }
  $('content').append(grid)
}
function journal(sets) {
  const found = worlds.filter((w) => sets[w.id].size)
  const finished = found.filter((w) => sets[w.id].size === 3).length
  $('content').insertAdjacentHTML(
    'beforeend',
    '<p>已完成 ' +
      finished +
      ' / 14 处勘探' +
      (finished === 14
        ? ' · 全部遗物已收集，获得「星海领航员」称号！'
        : ' · 在可着陆的星球上扫描金色信标，靠近至 5 米内收集遗物。') +
      '</p>',
  )
  for (const w of found) {
    const div = document.createElement('div')
    div.className = 'entry'
    div.innerHTML =
      thumb(w) +
      '<div><strong>' +
      [...sets[w.id]]
        .sort()
        .map((i) => relic(w, i))
        .join('　') +
      '</strong><p>' +
      w.name +
      ' · ' +
      w.region +
      '　' +
      sets[w.id].size +
      ' / 3</p><p>' +
      records[w.id] +
      '</p></div>'
    $('content').append(div)
  }
  if (!found.length)
    $('content').insertAdjacentHTML(
      'beforeend',
      '<p>推荐首站 · 打开星图前往土卫六，在克拉肯海岸寻找琥珀之回声。</p>',
    )
}

const records = {
  mercury: '在长达 176 个地球日的昼夜交替中，探测器沿着晨昏线缓慢前进。',
  venus: '金星自转方向与地球相反。假如能看透云层，你会看到太阳从西边升起。',
  earth: '从轨道上望下去，海面上的一道反光勾出了这颗蓝色星球的弧线。',
  moon: '月海没有水。古老的熔岩填平了盆地，留下了今天深色的玄武岩平原。',
  mars: '水手谷的峡谷系统绵延约四千千米，横跨火星赤道附近。',
  phobos: '火卫一绕行火星一圈只需不到八小时。在火星地表可以看见它从西边升起。',
  ceres: '黎明号在奥卡托坑发现了明亮的盐沉积物，可能来自地下深处的卤水。',
  io: '木星的潮汐力不断拉伸木卫一，内部产生的热量让火山持续活跃。',
  europa: '冰面纵横的裂纹下方，可能是一片包裹整颗卫星的咸水海洋。',
  titan: '克拉肯海装满了液态烃。这里有河流、云和雨，甲烷扮演着地球上水的角色。',
  enceladus: '卡西尼号穿过南极喷流，在喷出的冰粒里发现了来自地下海洋的盐。',
  titania: '巨大的断层和峡谷切开了天卫三表面，留下冰壳扩张的痕迹。',
  triton: '海卫一逆着海王星的自转方向公转。它很可能是从太阳系边缘被捕获的。',
  pluto: '斯普特尼克平原上的氮冰缓慢对流，翻新的冰面几乎看不到撞击坑。',
}
export const paints = [
  { name: '晨曦白', need: 0, base: 0xe7f0f8, stripe: 0xff840b },
  { name: '极光青', need: 1, base: 0x69f0de, stripe: 0xf6faff },
  { name: '赤焰红', need: 6, base: 0xd44036, stripe: 0xffcc65 },
  { name: '暮光紫', need: 18, base: 0xae8cf9, stripe: 0x6efbff },
  { name: '星海金', need: 42, base: 0xffcb58, stripe: 0xfff5d9 },
  { name: '风蚀蓝', wind: true, base: 0x2453ac, stripe: 0x69ffd9 },
]
export function collectionPanel(sets, current, select, winds = 0) {
  const count = Object.values(sets).reduce((n, set) => n + set.size, 0)
  const el = document.createElement('div')
  el.id = 'coatings'
  paints.forEach(({ name, need, base, wind }, i) => {
    const b = document.createElement('button')
    b.disabled = wind ? winds < 3 : need > count
    b.innerHTML =
      '<span class="swatch" style="background:#' +
      base.toString(16).padStart(6, '0') +
      '"></span>' +
      name +
      (b.disabled ? (wind ? ' · 火星测风 ' + winds + '/3' : ' · ' + need + ' 枚') : '')
    b.classList.toggle('selected', i === current)
    b.onclick = () => {
      select(i)
      el.querySelector('.selected')?.classList.remove('selected')
      b.classList.add('selected')
    }
    el.append(b)
  })
  $('content').innerHTML = '<p>飞船涂装 · 收集遗物或完成火星测风解锁，点击更换</p>'
  $('content').append(el)
  journal(sets)
}
