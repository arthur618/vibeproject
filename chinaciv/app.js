import { journeys } from './journey.js'
import { economy } from './economy.js'
import { atlas } from './map.js'
import { icon, $, esc, fmt, btn, row, urlLink, toast, modal, load, art } from './ui.js'

const S = {
  x: 2700,
  y: 2240,
  z: 1,
  focus: '',
  names: 'city',
  grid: true,
  border: true,
  sites: '',
  roads: false,
  rail: false,
  activeSite: null,
  tab: 'map',
}
const d = {},
  modules = [],
  mobile = () => matchMedia('(max-width:860px)').matches
const tabs = [
  ['map', 'map', '山河舆图'],
  ['places', 'city', '城市图鉴'],
  ['catalog', 'tower', '万物志'],
]
const groups = { wonders: '人文与自然', energy: '能源与矿产', airports: '民航机场', ports: '主要港口' }
const category = {
  unesco_whs: '世界遗产',
  national_park: '国家公园',
  scenic_5a: '5A 景区',
  universities: '高等院校',
  double_first_class: '高等院校',
  university: '高等院校',
}
let map,
  saveTimer,
  govern = false
const close = () => $('#modal').close()
const rule = '<hr class="rule">'
const note = (t) => '<div class="note">' + t + '</div>'
const heading = (a, b = '') => '<div class="heading"><h3>' + a + '</h3>' + b + '</div>'
const stat = (i, k, v, u) =>
  '<div class="stat"><span>' + icon(i) + k + '</span><strong>' + v + '<em>' + u + '</em></strong></div>'
function stats(o, all = false) {
  return (
    '<div class="stats">' +
    stat(
      'people',
      (o.id || o.fips || '').startsWith('71') ? '户籍人口' : '常住人口',
      fmt(o.population == null ? null : o.population / (all ? 1e8 : 1e4), 2),
      all ? '亿人' : '万人',
    ) +
    stat(
      'coin',
      '地区生产总值',
      fmt(o.gdp == null ? null : o.gdp / (all ? 1e12 : 1e8), 2),
      all ? '万亿元' : '亿元',
    ) +
    '</div>'
  )
}
function industries(o) {
  const v = o.gdp_by_industry
  if (!v || !o.gdp || Object.values(v).some((x) => x == null)) return ''
  const a = ['primary', 'secondary', 'tertiary'].map((k, i) => ({
    name: ['第一产业', '第二产业', '第三产业'][i],
    p: (v[k] / o.gdp) * 100,
    color: ['#bd913b', '#397d71', '#aa5437'][i],
    v: v[k],
  }))
  return (
    heading('产业构成', '<small>占 GDP 比重</small>') +
    '<div class="segment">' +
    a.map((q) => '<i style="flex:' + q.p + ';background:' + q.color + '"></i>').join('') +
    '</div><div class="breakdown">' +
    a
      .map(
        (q) =>
          '<div title="' +
          fmt(q.v / 1e8, 2) +
          ' 亿元"><small><i class="dot" style="background:' +
          q.color +
          '"></i>' +
          q.name +
          '</small>' +
          q.p.toFixed(1) +
          '%</div>',
      )
      .join('') +
    '</div>'
  )
}
function showPanel(show = true, expand = false) {
  $('#panel').hidden = !show
  $('#show').hidden = show
  document.body.classList.toggle('folded', !show)
  document.body.classList.toggle('expanded', mobile() && expand && show)
}
function panel(title, sub, crumb, html, back = 'home', expand = false) {
  showPanel(true, expand)
  $('#panel').innerHTML =
    '<div class="hero">' +
    art() +
    '<div class="panelbar">' +
    (back ? btn(back, icon('back')) : '') +
    '<small>' +
    crumb +
    '</small>' +
    btn('expand', icon('layers'), 'mobile') +
    '<button data-action="hide" aria-label="收起面板">' +
    icon('x') +
    '</button></div><h1 style="' +
    (title.length > 6 ? 'font-size:20px' : '') +
    '">' +
    title +
    '</h1><div class="sub">' +
    sub +
    '</div></div><div class="content">' +
    html +
    '</div>'
  $('#panel').scrollTop = 0
}
function nav() {
  const short = {
    map: '山河',
    time: '历代',
    data: '数据',
    compare: '对比',
    places: '城市',
    catalog: '万物',
    tours: '行旅',
  }
  $('#nav').innerHTML = tabs
    .map(([key, ico, n]) =>
      btn(
        'tab:' + key,
        icon(ico) + '<span>' + n + '</span><span class="miniTab">' + short[key] + '</span>',
        S.tab === key ? 'on' : '',
      ),
    )
    .join('')
}
const tools = [
  ['base', 'terrain', '地貌'],
  ['traffic', 'train', '交通'],
  ['energy', 'gem', '资源'],
  ['wonders', 'tower', '名胜'],
  ['layers', 'layers', '图层'],
]
function refresh() {
  nav()
  for (const m of modules) m.render?.()
  $('#tools').innerHTML = tools
    .map(([key, ico, n]) =>
      btn(
        'tool:' + key,
        icon(ico) + n,
        (
          key === 'base'
            ? !S.color && !S.sites && !S.rail && !S.roads
            : key === 'traffic'
              ? S.rail || S.roads || ['airports', 'ports'].includes(S.sites)
              : key === 'layers'
                ? S.fly === 'layers'
                : S.sites === key
        )
          ? 'on'
          : '',
      ),
    )
    .join('')
  $('#epoch').hidden = !S.era
  $('#epoch').innerHTML = S.era
    ? '<b>' +
      esc(S.era.name) +
      '</b><span>' +
      esc(S.era.label) +
      '</span><small>今地形参照 · 连线示意 · 非历史疆界</small>'
    : ''
  if (S.fly) flyout(S.fly)
  else $('#flyout').hidden = true
  map.draw()
  save()
}
function flyout(key) {
  const switches = (a) => a.map(([id, name]) => row('switch:' + id, name, S[id] ? icon('check') : '关闭')).join('')
  const points = (a) =>
    a
      .map((k) =>
        row(
          'points:' + k,
          groups[k],
          S.sites === k ? icon('check') : d.sites.filter((x) => x.group === k).length + ' 处',
        ),
      )
      .join('')
  let t = ''
  if (key === 'traffic')
    t =
      switches([
        ['rail', '干线铁路'],
        ['roads', '高速公路'],
      ]) +
      points(['airports', 'ports']) +
      note('红线为高铁，深色为普铁，橙线为高速公路。线形已吸附到六边形网格，实际走向请查专业地图。')
  else if (key === 'layers')
    t =
      '<div class="pills">' +
      ['city', 'province', 'off']
        .map((n, i) => btn('names:' + n, ['城市', '省区', '隐藏名称'][i], S.names === n ? 'on' : ''))
        .join('') +
      '</div>' +
      switches([
        ['grid', '放大显示网格'],
        ['border', '省级分界'],
        ['roads', '高速公路'],
        ['rail', '干线铁路'],
      ]) +
      points(Object.keys(groups))
  else if (key === 'base')
    t =
      '<p>每格半径 25 公里。点击查地形，放大看区县。楼群按人口分档，历史殿宇为地点符号，均为示意。</p>' +
      heading('地表图例') +
      [
        ['#588657', '森林'],
        ['#abc169', '草原'],
        ['#daca72', '耕地'],
        ['#d5ae70', '裸地与荒漠'],
        ['#989384', '山地与高原'],
        ['#83babc', '水域'],
      ]
        .map(([c, n]) => '<p><i class="dot" style="background:' + c + '"></i>' + n + '</p>')
        .join('')
  else t = points([key]) + btn('catalog:' + key, '查看名录 ' + icon('next'), 'wide outline section')
  $('#flyout').hidden = false
  $('#flyout').innerHTML =
    '<div class="heading" style="margin-top:0"><h3>' +
    tools.find((x) => x[0] === key)[2] +
    '</h3>' +
    btn('dismiss', icon('x')) +
    '</div>' +
    t
}
function provinceOf(p) {
  return d.places.get(p.states?.[0] || p.state || p.geoid?.slice(0, 2))
}
const cityRow = (p, detail) =>
  row(
    'city:' + (p.id || p.fips),
    esc(p.full || p.name),
    detail ?? (p.gdp != null ? fmt(p.gdp / 1e8, 0) + ' 亿元' : '—'),
  )
function national() {
  S.focus = ''
  S.activeSite = null
  S.county = ''
  panel(
    '中国',
    '全国总览 · 2023 年',
    '山河志　/　卷一',
    stats(d.nation.nation, true) +
      industries(d.nation.nation) +
      rule +
      '<div class="stats">' +
      stat('map', '省级行政区', d.states.length, '个') +
      stat('city', '城市档案', d.cities.length, '份') +
      stat('gem', '资源站点', d.resources.items.length, '处') +
      stat('tower', '人文与自然', d.wonders.wonders.length, '处') +
      '</div>' +
      heading('走读山河', btn('tab:places', '全部城市' + icon('next'))) +
      [
        ['110000', '北京', '华北平原 · 古都'],
        ['310000', '上海', '长江入海口'],
        ['440300', '深圳', '珠江口东岸'],
        ['510100', '成都', '四川盆地'],
        ['650100', '乌鲁木齐', '天山北麓'],
      ]
        .map(([id, n, v], i) => row('city:' + id, n, v, '<i>0' + (i + 1) + '</i>'))
        .join('') +
      note(d.nation.scope + '。资源、交通及名录各自采用标示年份。') +
      btn('sources', icon('book') + ' 来源与说明', 'outline wide'),
    '',
  )
}
function place(id, move = true, extra = '') {
  const p = d.places.get(id)
  if (!p) return
  S.focus = id
  S.activeSite = null
  S.county = ''
  const city = !!p.id,
    pr = city ? provinceOf(p) : p
  const meta = city ? pr?.full + ' · ' + p.kind_label : p.kind_label
  let h = extra + stats(p) + industries(p)
  h += modules.map((m) => m.place?.(p) || '').join('')
  if (id === '654000') h += note('伊犁 GDP、七普人口和地块采用州直口径。塔城和阿勒泰另列。请勿加总城市 GDP。')
  if (d.corrections[id]) h += '<p>' + urlLink(d.corrections[id].url, '补录与校订所据资料') + '</p>'
  if (p.note) h += note(esc(p.note))
  if (p.pop_census_2020 != null) {
    h +=
      heading('人口变化') +
      '<div class="stats">' +
      stat('people', id.startsWith('8') ? '2020 年底' : '2020 年七普', fmt(p.pop_census_2020 / 1e4, 2), '万人') +
      stat('rank', '2020–2023', p.growth != null ? fmt(p.growth * 100, 2) : '—', '%') +
      '</div>'
  }
  if (!city) {
    const a = d.cities.filter((q) => q.states.includes(id)).sort((a, b) => (b.gdp || 0) - (a.gdp || 0))
    h += heading('辖内城市', '<small>2023 年 GDP</small>') + a.map((q) => cityRow(q)).join('')
    if (p.energy)
      h += heading('入选电站合计') + '<b>' + fmt(p.energy.total, 1) + ' MW</b><p>仅限图中收录的电站。</p>'
  }
  const sites = d.sites.filter((x) => (city ? x.cbsa === id : x.state === id))
  if (sites.length)
    h +=
      heading('一地风物', '<small>' + sites.length + ' 处</small>') +
      sites.slice(0, 8).map(siteRow).join('') +
      (sites.length > 8 ? btn('local:' + id, '查看全部', 'wide outline section') : '')
  if (city && p.counties.length) {
    h +=
      heading('区县索引', '<small>按资料收录</small>') +
      '<div class="pills">' +
      p.counties.map((k) => (d.county.has(k) ? btn('county:' + k, esc(d.county.get(k).name)) : '')).join('') +
      '</div>'
  }
  if (city && pr) h += cityRow(pr, '省级资料')
  h +=
    note('经济与人口主指标采用 2023 年资料。— 表示缺失或不可比。') +
    btn('sources:cn_stats_city', icon('book') + ' 统计来源与口径', 'outline wide')
  panel(p.name, meta, '地方志　/　2023 年', h, city && pr ? 'city:' + pr.fips : 'home')
  if (move) {
    const { x, y } = p.label || p
    map.move(x, y, city ? 4.8 : Math.min(7, Math.max(1.6, 375 / (p.label.size || 90))))
  }
}
function county(id) {
  const o = d.county.get(id)
  if (!o) return
  const c = d.parents.get(id) || id.slice(0, 2)
  const indices = d.cellIndex.get(id) || []
  const msg = indices.length
    ? '地图中心定位到代表网格。下方数值为所属地区统计。'
    : '该区县没有独占网格，定位到所属地区。下方为所属地区统计。'
  place(c, !indices.length, note('<b>' + esc(o.name) + '</b> · ' + id + '<br>' + msg))
  S.county = id
  if (indices.length) {
    const i = indices[Math.floor(indices.length / 2)]
    map.move(map.g.cx(i), map.g.cy(i), 9)
  }
}
function tile(i) {
  const w = d.world,
    co = w.counties[w.county[i]],
    c = d.cellCity[i] || w.states[w.owner[i]]?.fips
  if (!c) return
  const traffic = [
    ...new Set(
      ['rail', 'roads'].flatMap((k) =>
        d.infrastructure[k]
          .filter(([a, b]) => a === i || b === i)
          .map((x) => x[3])
          .filter(Boolean),
      ),
    ),
  ]
  place(
    c,
    false,
    note(
      '<b>' +
        esc(co?.name || '地块') +
        ' · ' +
        w.tables.relief[w.relief[i]].name +
        ' / ' +
        w.tables.cover[w.cover[i]].name +
        '</b><br>格内平均海拔 ' +
        fmt(w.elev[i], 0) +
        ' 米，最高约 ' +
        fmt(w.elev_max[i], 0) +
        ' 米。' +
        (traffic.length ? '<br>途经 ' + traffic.map(esc).join('、') : '') +
        '<br>下列统计为所属地区数据。',
    ),
  )
}
function siteTag(o) {
  return o.group === 'energy'
    ? d.types[o.type].name
    : o.group === 'wonders'
      ? category[o.rule] || '人文景观'
      : groups[o.group]
}
function siteRow(o) {
  return row('site:' + o.index, esc(o.name), esc(siteTag(o)))
}
function site(id) {
  const p = d.sites[id]
  if (!p) return
  S.activeSite = p.index
  S.county = ''
  S.focus = p.cbsa || ''
  let context = p.desc || p.detail || ''
  if (p.group === 'airports')
    context =
      '2025 年旅客吞吐量 ' + fmt(p.passengers / 1e4, 2) + ' 万人次，货邮吞吐量 ' + fmt(p.cargo_t, 0) + ' 吨。'
  if (p.group === 'ports')
    context =
      '2025 年货物吞吐量 ' +
      fmt(p.cargo_t / 1e4, 1) +
      ' 万吨，集装箱吞吐量 ' +
      (p.teu != null ? fmt(p.teu, 0) + ' 标准箱' : '暂无') +
      '。'
  let h =
    (p.value != null ? '<b class="big">' + fmt(p.value, 2) + ' ' + esc(d.types[p.type]?.unit) + '</b>' : '') +
    '<p>' +
    esc(context) +
    '</p>'
  if (p.group === 'energy') h += note(esc(d.types[p.type].description))
  if (p.metrics?.whc_id)
    h += '<p>' + urlLink('https://whc.unesco.org/en/list/' + p.metrics.whc_id, '世界遗产档案') + '</p>'
  if (d.places.has(p.cbsa)) h += heading('所在城市') + cityRow(d.places.get(p.cbsa), '城市档案')
  h +=
    heading('同省条目') +
    d.sites
      .filter((q) => q !== p && q.state === p.state && q.group === p.group)
      .slice(0, 9)
      .map(siteRow)
      .join('') +
    rule +
    btn('catalog:' + p.group, '返回名录', 'wide outline')
  panel(p.name, siteTag(p), '万物志　/　' + (provinceOf(p)?.name || '中国'), h, p.cbsa ? 'city:' + p.cbsa : 'home')
  map.move(p.x, p.y, 5)
}
function catalog(group = 'wonders', id = '') {
  let a = d.sites.filter((x) => (id ? (id.length === 2 ? x.state === id : x.cbsa === id) : x.group === group))
  modal(
    id ? d.places.get(id).name + ' · 风物' : '万物志',
    (!id
      ? '<div class="pills">' +
        Object.entries(groups)
          .map(([k, n]) => btn('catalog:' + k, n, k === group ? 'on' : ''))
          .join('') +
        '</div>'
      : '') +
      '<input class="listSearch" placeholder="查找名称、城市或类别"><small>' +
      a.length +
      ' 处 · ' +
      (id
        ? '收录条目'
        : group === 'energy'
          ? 'GEM 2026 版及 Wikidata · 按规模门槛入选'
          : group === 'wonders'
            ? '各类名录按不同批次收录'
            : '2025 年 · 不含港澳台') +
      '</small><div id="siteList"></div>',
  )
  const update = () => {
    let q = $('.listSearch').value.trim()
    $('#siteList').innerHTML =
      a
        .filter((o) =>
          [o.name, o.name_en, siteTag(o), provinceOf(o)?.name, d.places.get(o.cbsa)?.name].join(' ').includes(q),
        )
        .map(siteRow)
        .join('') || note('没有符合条件的条目。')
  }
  $('.listSearch').oninput = update
  update()
}
function listPlaces(id = '') {
  const a = d.cities.filter((c) => !id || c.states.includes(id)).sort((a, b) => (b.gdp || 0) - (a.gdp || 0))
  modal(
    '城市图鉴',
    '<select aria-label="选择省份" id="listState"><option value="">全部省区</option>' +
      d.states
        .map(
          (p) =>
            '<option value="' + p.fips + '" ' + (id === p.fips ? 'selected' : '') + '>' + p.full + '</option>',
        )
        .join('') +
      '</select> ' +
      (id ? btn('city:' + id, '省级档案', 'outline') : '') +
      heading('城市档案 · ' + a.length + ' 份', '<small>2023 年 GDP</small>') +
      a.map((p) => cityRow(p)).join(''),
  )
  $('#listState').onchange = (e) => listPlaces(e.target.value)
}
async function sources(id) {
  modal('图志凡例与数据来源', '<p>正在读取来源清单…</p>')
  try {
    d.sources ??= await load('sources')
  } catch {
    $('.modal-body').textContent = '来源清单加载失败，请稍后重试。'
    return
  }
  if (!$('#modal').open) return
  const w = d.world
  $('.modal-body').innerHTML =
    '<h3>山河志 · ChinaCiv</h3><p>' +
    esc(w.notice.text) +
    ' ' +
    esc(w.notice.boundary) +
    ' 六边形是地理概括，点线均为示意。南海诸岛见附图，虚线表示未定国界。' +
    esc(d.nation.scope) +
    '。台湾地区为户籍人口，港澳 GDP 折算成人民币。伊犁为州直口径，塔城和阿勒泰单列。缺失值不计作零。</p>' +
    '<p>地图统计快照来自 ' +
    urlLink(
      'https://github.com/threeaus/chinaciv/tree/386760928b3c6615fb44e4a8fb4fbebb5489f3d5',
      'threeaus/chinaciv',
    ) +
    '，灵感与网格代码源自 ' +
    urlLink('https://karpathy.ai/usaciv/', 'Andrej Karpathy 的 USACiv') +
    '。' +
    urlLink('LICENSE', '软件许可') +
    '。</p>' +
    '<p>' +
    urlLink('https://www.openstreetmap.org/copyright', '© OpenStreetMap 贡献者') +
    ' · ODbL 1.0 · Global Energy Monitor CC BY 4.0 · DataV.GeoAtlas 仅供学习研究。原始授权依各发布者条款。</p>' +
    modules.map((m) => m.sources?.() || '').join('') +
    '<p>' +
    urlLink(
      'https://github.com/arthur618/vibeproject/blob/main/chinaciv/data/corrections.json',
      '统计公报补录与校订',
    ) +
    ' · 上游未逐一对应到原始表的数值仅提供其来源合集。</p>' +
    heading('数据登记册') +
    d.sources
      .sort((a, b) => Number(b.id === id) - Number(a.id === id))
      .map(
        (p) =>
          '<details ' +
          (p.id === id ? 'open' : '') +
          '><summary>' +
          esc(p.title) +
          '</summary><p>' +
          esc(p.description) +
          '</p>' +
          urlLink(p.homepage, p.publisher) +
          '<small>' +
          esc(p.license) +
          '</small><details><summary>来源文件 · ' +
          p.files.length +
          '</summary>' +
          p.files.map((f) => '<small>' + urlLink(f.url, f.file) + '</small>').join('') +
          '</details></details>',
      )
      .join('') +
    '<details><summary>入选规则</summary><p>' +
    [...d.wonders.rules.map((x) => x.text), d.resources.rule, ...Object.values(d.infrastructure.rules)]
      .map(esc)
      .join('</p><p>') +
    '</p></details>'
}

function search() {
  const el = $('#search'),
    box = $('#results')
  let q = el.value.trim().toLowerCase().replaceAll(' ', '')
  if (!q) {
    box.hidden = true
    return
  }
  let a = []
  for (const o of [...d.cities, ...d.states, ...d.world.counties]) {
    const id = o.id || o.fips || o.geoid
    const labels = [o.name, o.full, o.abbr, id, ...(d.search[id] || '').split(' ')].filter(Boolean)
    let match = labels.some((l) => l === q)
      ? 0
      : labels.some((l) => l.startsWith(q))
        ? 1
        : labels.some((l) => l.includes(q))
          ? 2
          : 3
    if (match === 3) continue
    let meta = o.fips
      ? o.kind_label
      : o.geoid
        ? d.places.get(d.parents.get(id))?.name || provinceOf(o)?.name
        : provinceOf(o)?.name
    a.push([
      match + (o.geoid ? (d.parents.get(id) === S.focus ? -0.1 : 0.2) : 0),
      row((o.geoid ? 'county:' : 'city:') + id, esc(o.full || o.name), esc(meta) + ' · ' + id),
    ])
  }
  if ('三沙市sansha'.includes(q) || q === '460300') a.push([0, row('city:46', '三沙市', '南海诸岛附图 · 海南')])
  for (const o of d.sites)
    if (o.name.includes(q) || o.name_en?.toLowerCase().includes(q)) a.push([o.name === q ? 0 : 2, siteRow(o)])
  for (const mod of modules) if (mod.search) a.push(...mod.search(q))
  box.innerHTML =
    a
      .sort((a, b) => a[0] - b[0])
      .slice(0, 30)
      .map((x) => x[1])
      .join('') || note('没有相符的地点，请试试地名或拼音。')
  box.hidden = false
}
function save() {
  if (govern) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    const q = new URLSearchParams()
    if (S.focus) q.set('place', S.focus)
    if (S.county) q.set('county', S.county)
    if (S.activeSite != null) q.set('site', S.activeSite)
    if (S.z !== 1 || S.x !== 2700 || S.y !== 2240)
      q.set('view', [S.x, S.y, S.z].map((x) => x.toFixed(3)).join(','))
    for (const k of ['sites', 'rail', 'roads', 'names', 'border', 'grid'])
      if (S[k] !== { sites: '', rail: false, roads: false, names: 'city', border: true, grid: true }[k])
        q.set(k, S[k])
    modules.forEach((m) => m.save?.(q))
    history.replaceState(null, '', location.pathname + location.search + (q.size ? '#' + q : ''))
  }, 120)
}
async function share() {
  save()
  await new Promise((r) => setTimeout(r, 180))
  try {
    await navigator.clipboard.writeText(location.href)
    toast('已复制当前视图链接')
  } catch {
    modal('分享当前视图', '<input readonly class="listSearch" value="' + esc(location.href) + '">')
    $('.listSearch').select()
  }
}
function reset() {
  modules.forEach((m) => m.reset?.())
  Object.assign(S, {
    focus: '',
    county: '',
    activeSite: null,
    era: null,
    tab: 'map',
    sites: '',
    roads: false,
    rail: false,
    fly: '',
    names: 'city',
    border: true,
    grid: true,
    color: null,
    tip: null,
  })
  $('#legend').hidden = true
}
function action(command) {
  const [key, v, a] = command.split(':')
  if (!$('#results').hidden) {
    $('#search').value = ''
    $('#search').blur()
  }
  $('#results').hidden = true
  if (!['switch', 'names', 'points', 'tool'].includes(key)) S.fly = ''
  if (['city', 'home', 'county', 'site', 'tile', 'tab'].includes(key)) close()
  if (['city', 'county', 'site', 'tile'].includes(key)) {
    if (S.era || S.color || S.tab === 'tours') reset()
    S.tab = 'map'
    $('#search').blur()
    $('#search').value = ''
  }
  if (key === 'home' || (key === 'tab' && v === 'map')) {
    reset()
    national()
    map.fit()
  } else if (key === 'tab' && v === 'places') {
    listPlaces()
    return
  } else if ((key === 'tab' && v === 'catalog') || key === 'catalog') {
    catalog(key === 'tab' ? 'wonders' : v)
    return
  } else if (key === 'local') {
    catalog('', v)
    return
  } else if (key === 'city') place(v)
  else if (key === 'county') county(v)
  else if (key === 'tile') tile(+v)
  else if (key === 'site') site(+v)
  else if (key === 'sources') {
    sources(v)
    return
  } else if (key === 'share') {
    share()
    return
  } else if (key === 'close') {
    close()
    return
  } else if (key === 'tool') {
    if (S.era || S.color || S.tab === 'tours') {
      reset()
      national()
    }
    S.fly = S.fly === v ? '' : v
    if (v === 'base') {
      Object.assign(S, { roads: false, rail: false, sites: '' })
    }
    if (v === 'traffic' && S.fly && !S.rail && !S.roads) S.rail = true
    if (['energy', 'wonders'].includes(v)) {
      S.sites = S.fly
    }
  } else if (key === 'switch') S[v] = !S[v]
  else if (key === 'points') {
    S.sites = S.sites === v ? '' : v
  } else if (key === 'names') S.names = v
  else if (key === 'hide') showPanel(false)
  else if (key === 'showpanel') showPanel()
  else if (key === 'expand') document.body.classList.toggle('expanded')
  else if (key === 'fit') map.fit()
  else if (key === 'plus' || key === 'minus') map.zoom(key === 'plus' ? 1.55 : 1 / 1.55)
  else if (key !== 'dismiss') for (const m of modules) if (m.action?.(key, v, a)) break
  refresh()
}
async function start() {
  document.querySelectorAll('[data-ico]').forEach((el) => (el.innerHTML = icon(el.dataset.ico)))
  const paper = new Image()
  const build = new URLSearchParams(location.search).get('build') === 'paper'
  const ready = build
    ? null
    : new Promise((resolve) => {
        paper.onload = () => {
          d.image = paper
          resolve()
        }
        paper.onerror = () => resolve()
        paper.src = 'data/terrain.webp'
      })
  await Promise.all(
    ['world', 'cities', 'states', 'search', 'nation', 'infrastructure', 'resources', 'wonders', 'corrections'].map(
      async (k) => (d[k] = await load(k)),
    ),
  )
  // Keep the upstream snapshot immutable. Recompute affected fields for the interface.
  for (const city of d.cities) {
    const patch = d.corrections[city.id]
    if (!patch) continue
    const { url, ...fields } = patch
    Object.assign(city, fields)
    if (city.population && city.pop_census_2020 && !['130600', '610400'].includes(city.id))
      city.growth = city.population / city.pop_census_2020 - 1
    city.yields.gold = city.gdp
    if (city.gdp_by_industry)
      Object.assign(city.yields, {
        food: city.gdp_by_industry.primary,
        production: city.gdp_by_industry.secondary,
      })
    delete city.ranks
    delete city.peers
  }
  d.places = new Map([...d.cities, ...d.states].map((o) => [o.id || o.fips, o]))
  d.types = Object.fromEntries(d.resources.types.map((o) => [o.id, o]))
  d.county = new Map(d.world.counties.map((o) => [o.geoid, o]))
  d.parents = new Map(d.cities.flatMap((c) => c.counties.map((id) => [id, c.id])))
  d.cellIndex = new Map()
  d.cellCity = d.world.county.map((idx, i) => {
    const k = d.world.counties[idx]?.geoid
    if (!k) return
    if (!d.cellIndex.has(k)) d.cellIndex.set(k, [])
    d.cellIndex.get(k).push(i)
    return d.parents.get(k)
  })
  for (const site of d.wonders.wonders) if (site.name === '云岗石窟') site.name = site.short = '云冈石窟'
  d.sites = Object.entries({
    wonders: d.wonders.wonders,
    energy: d.resources.items,
    ports: d.infrastructure.ports,
    airports: d.infrastructure.airports,
  })
    .flatMap(([group, a]) => a.map((o) => ({ ...o, group })))
    .map((o, index) => ({ ...o, index }))
  await ready
  map = atlas(
    $('#map'),
    d,
    S,
    (cmd) => {
      if (!modules.some((m) => m.mapClick?.(cmd))) action(cmd)
    },
    save,
  )
  const api = {
    map,
    d,
    S,
    tabs,
    action,
    refresh,
    panel,
    place,
    national,
    tools,
    close,
    showPanel,
    reset,
    stats,
    industries,
    heading,
    stat,
    rule,
    note,
    groups,
    provinceOf,
    cityRow,
    mobile,
    save,
  }
  modules.push(...(await Promise.all([economy(api), journeys(api)])))
  tabs.sort(
    (a, b) =>
      ['map', 'time', 'data', 'compare', 'places', 'catalog', 'tours'].indexOf(a[0]) -
      ['map', 'time', 'data', 'compare', 'places', 'catalog', 'tours'].indexOf(b[0]),
  )
  // extension registration
  govern = true
  const q = new URLSearchParams(location.hash.slice(1))
  if (d.places.has(q.get('place'))) place(q.get('place'), !q.has('view') && !q.has('metric') && !q.has('tour'))
  else national()
  if (d.county.has(q.get('county'))) county(q.get('county'))
  if (q.has('site') && /^\d+$/.test(q.get('site')) && d.sites[q.get('site')]) site(+q.get('site'))
  if (Object.hasOwn(groups, q.get('sites'))) S.sites = q.get('sites')
  if (['city', 'province', 'off'].includes(q.get('names'))) S.names = q.get('names')
  for (const k of ['grid', 'border', 'roads', 'rail']) if (q.has(k)) S[k] = q.get(k) === 'true'
  for (const m of modules) await m.restore?.(q)
  const v = q.get('view')?.split(',').map(Number)
  if (v?.length === 3 && v.every(Number.isFinite) && v[0] >= 0 && v[0] <= 5500 && v[1] >= 0 && v[1] <= 4500)
    map.move(...v, true)
  govern = false
  refresh()
  window.addEventListener('hashchange', () => {
    clearTimeout(saveTimer)
    location.reload()
  })
  $('#loading').hidden = true
  $('#modal').addEventListener('close', save)
  $('#home').onclick = () => action('home')
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]')
    if (b) {
      action(b.dataset.action)
      return
    }
    if (!e.target.closest('#searchbox')) $('#results').hidden = true
    if (!e.target.closest('#flyout') && S.fly) action('dismiss')
    if (e.target === $('#modal')) close()
  })
  $('#search').oninput = search
  $('#search').onfocus = search
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $('#results').hidden = true
      $('#search').blur()
      S.fly = ''
      refresh()
    }
    if (e.key === '/' && !e.target.matches('input,textarea,select') && !$('#modal').open) {
      e.preventDefault()
      $('#search').focus()
    }
    if (e.target === $('#search') && !$('#results').hidden && !e.isComposing && e.key === 'Enter')
      $('#results button')?.click()
  })
}
start().catch((e) => {
  console.error(e)
  $('#loading').textContent = '地图载入失败。请用 HTTP 服务打开此目录，或刷新重试。' + e.message
})
