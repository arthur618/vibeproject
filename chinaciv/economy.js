import { $, icon, esc, fmt, row, btn, urlLink, modal, toast, load } from './ui.js'

const finite = Number.isFinite
const safeScale = (v, n) => (finite(v) ? v / n : null)
const ratio = (a, b, n = 100) => (finite(a) && b > 0 ? (n * a) / b : null)
const quant = (a, f) => a[Math.min(a.length - 1, Math.floor(a.length * f))]
const scale = ['#eee2b3', '#cad598', '#82ba90', '#4a9a87', '#29726c', '#134746']
const diverge = ['#9b452e', '#db8d54', '#f1d6a2', '#c2d5a8', '#62a28c', '#16675f']
const nullColor = '#c1bcb0'
const key = (p) => p.id || p.fips
const mainland = (p) => Number(key(p).slice(0, 2)) < 71
const asPercent = (n) => (finite(n) ? fmt(n * 100, 2) + '%' : '—')
const picked = (v, t, id) =>
  '<option value="' + esc(v) + '" ' + (v === id ? 'selected' : '') + '>' + esc(t) + '</option>'
const selectBox = (name, entries, current) =>
  '<select aria-label="' +
  name +
  '" id="' +
  name +
  '">' +
  entries.map(([k, t]) => picked(k, t, current)).join('') +
  '</select>'
const menu = (command, options, current) =>
  '<div class="pills">' +
  options.map(([k, v]) => btn(command + ':' + k, v, k === current ? 'on' : '')).join('') +
  '</div>'
const swatch = (c) => '<i class="dot" style="background:' + c + '"></i>'

export async function economy(api) {
  const {
    map,
    d,
    S,
    tabs,
    action,
    refresh,
    panel,
    place,
    national,
    close,
    showPanel,
    reset,
    stat,
    heading,
    rule,
    note,
    mobile,
    save,
  } = api
  const [industry, series] = await Promise.all([load('industry'), load('series')])
  // Some 2023 bulletins were located after the base snapshot was compiled.
  for (const p of d.cities) {
    const rec = series.cities[p.id],
      i = series.years.indexOf(2023)
    if (!rec?.sources[i]) continue
    for (const k of ['gdp', 'population'])
      if (p[k] == null && finite(rec[k][i])) {
        p[k] = rec[k][i]
        p[k + '_year'] = 2023
        if (!d.corrections[p.id]) d.corrections[p.id] = { url: rec.sources[i] }
        if (k === 'population' && p.pop_census_2020 && !['130600', '610400'].includes(p.id))
          p.growth = p.population / p.pop_census_2020 - 1
      }
  }
  tabs.push(['data', 'rank', '数据地图'], ['compare', 'compare', '城市对比'])
  const cities = d.cities.filter(mainland)
  const regions = d.states.filter(mainland)
  // Coverage is an attribute of a value, not a reason to impute zero.
  for (const p of cities) {
    const rec = (series.cities[p.id] ??= {
      gdp: series.years.map(() => null),
      population: series.years.map(() => null),
      sources: series.years.map(() => null),
    })
    for (const k of ['gdp', 'population']) if (p[k] != null) rec[k][series.years.indexOf(2023)] = p[k]
  }
  const sectorKeys = Object.keys(industry.sectors).sort()
  let ids = ['440300', '440100', '442000'],
    year = 2023,
    metric = 'gdp',
    level = 'city',
    sector = '39',
    selected = '',
    threshold = null,
    delta = false,
    reverse = false,
    chartX = 'population',
    chartY = 'gdp'
  let clock = 0
  let dataset = [],
    sample = [],
    colors = [],
    cuts = [],
    palette = [],
    definition,
    active = false
  const counts = new Map()
  for (const p of [...cities, ...regions]) {
    const a = d.sites.filter((o) => (p.id ? o.cbsa === p.id : o.state === p.fips))
    function sum(group, k) {
      const vals = a.filter((x) => x.group === group && finite(x[k]))
      return vals.length ? vals.reduce((v, b) => v + b[k], 0) : null
    }
    counts.set(key(p), {
      airport: safeScale(sum('airports', 'passengers'), 1e4),
      port: safeScale(sum('ports', 'cargo_t'), 1e4),
      teu: safeScale(sum('ports', 'teu'), 1e4),
      power:
        a
          .filter((o) => o.group === 'energy' && d.types[o.type].unit === 'MW' && finite(o.value))
          .reduce((v, b) => v + b.value, 0) || null,
      resources: a.filter((o) => o.group === 'energy').length,
      wonders: a.filter((o) => o.group === 'wonders').length,
      heritage: a.filter((o) => o.rule === 'unesco_whs').length,
      universities: a.filter((o) => o.rule === 'university').length,
    })
  }
  const allStats = [
    ['gdp', '地区生产总值', '亿元', '经济', 2],
    ['population', '常住人口', '万人', '人口', 2],
    ['per', '人均 GDP 折算', '万元/人', '经济', 2],
    ['census', '七普人口', '万人', '人口', 2],
    ['growth', '七普至 2023 人口变化', '%', '人口', 2],
    ['primary', '第一产业增加值', '亿元', '经济', 2],
    ['secondary', '第二产业增加值', '亿元', '经济', 2],
    ['tertiary', '第三产业增加值', '亿元', '经济', 2],
    ['p1', '第一产业占比', '%', '经济', 1],
    ['p2', '第二产业占比', '%', '经济', 1],
    ['p3', '第三产业占比', '%', '经济', 1],
    ['lq', '工业内区位商', '倍', '工业', 2],
    ['jobs', '行业就业规模', '人', '工业', 0],
    ['share', '行业就业占比', '%', '工业', 2],
    ['airport', '入选机场旅客吞吐量', '万人次', '交通', 1],
    ['port', '入选港口货物吞吐量', '万吨', '交通', 1],
    ['teu', '入选港口集装箱吞吐量', '万标箱', '交通', 1],
    ['power', '入选电站装机', 'MW', '能源', 0],
    ['resources', '收录资源数', '处', '能源', 0],
    ['wonders', '人文与自然条目', '处', '文化', 0],
    ['heritage', '世界遗产标记', '处', '文化', 0],
    ['universities', '入选大学', '所', '文化', 0],
    ...[
      ['forest', '森林'],
      ['crop', '耕地'],
      ['grass', '草原'],
      ['wetland', '湿地'],
      ['developed', '城镇用地'],
    ].map(([k, t]) => [k, t + '覆盖率', '%', '地表', 1]),
  ]
  const meta = Object.fromEntries(
    allStats.map(([id, name, unit, group, precision]) => [id, { id, name, unit, group, precision }]),
  )
  const available = (lv) => allStats.filter((a) => (lv === 'city' ? a[3] !== '地表' : a[3] !== '工业'))
  const industrial = (k) => meta[k]?.group === '工业'
  const temporal = (k) => ['gdp', 'per', 'population'].includes(k)
  const years = (k) => (k === 'population' ? [2020, ...series.years] : series.years)
  function get(p, k, y = year, s = sector) {
    if (!p || !mainland(p)) return null
    const code = key(p),
      rec = (p.id ? series.cities : series.states)[code],
      ind = industry.cities[code]
    if (temporal(k)) {
      if (y === 2020) return k === 'population' ? safeScale(p.pop_census_2020, 1e4) : null
      const i = series.years.indexOf(y)
      const v = (field) => rec?.[field]?.[i] ?? (y === 2023 ? p[field] : null)
      return k === 'gdp'
        ? safeScale(v('gdp'), 1e8)
        : k === 'population'
          ? safeScale(v('population'), 1e4)
          : ratio(v('gdp'), v('population'), 0.0001)
    }
    if (k === 'growth') return finite(p.growth) ? p.growth * 100 : null
    if (k === 'census') return safeScale(p.pop_census_2020, 1e4)
    if (industrial(k)) {
      const q = ind?.jobs[s],
        t = industry.sectors[s]
      if (!finite(q) || !ind.total) return null
      return k === 'jobs'
        ? q
        : k === 'share'
          ? ratio(q, ind.total)
          : ratio(q, ind.total, 1) / (t.jobs / industry.nationalTotal)
    }
    const trio = ['primary', 'secondary', 'tertiary']
    if (trio.includes(k)) return safeScale(p.gdp_by_industry?.[k], 1e8)
    if (/^p[123]$/.test(k)) return ratio(p.gdp_by_industry?.[trio[+k[1] - 1]], p.gdp)
    if (meta[k]?.group === '地表') return finite(p.land?.[k]) ? p.land[k] * 100 : null
    return counts.get(code)?.[k] ?? null
  }
  const since = (k) => (k === 'population' ? 2020 : series.years[0])
  function value(p) {
    if (delta && metric === 'population' && ['130600', '610400'].includes(key(p))) return null
    const x = get(p, metric),
      v = get(p, metric, since(metric))
    return delta && finite(x) && finite(v) ? x - v : delta ? null : x
  }
  function vintage(k = metric) {
    if (temporal(k)) return (delta ? since(k) + '–' : '') + year + ' 年'
    if (k === 'growth') return '2020–2023 年'
    if (k === 'census') return '2020 年'
    return (
      { 工业: '2023 年末', 交通: '2025 年', 能源: '2026 年资料', 文化: '多批次名录', 地表: '2024 年' }[
        meta[k].group
      ] || '2023 年'
    )
  }
  const display = (v, k = metric) => (finite(v) ? fmt(v, meta[k].precision) + ' ' + meta[k].unit : '—')
  function describe() {
    if (industrial(metric))
      return (
        '五经普工业企业法人单位。区位商 = 当地行业就业占比 ÷ 全国同业占比。全国基准 ' +
        asPercent(industry.sectors[sector].jobs / industry.nationalTotal) +
        '。仅比较已核实的样本。'
      )
    if (metric === 'gdp')
      return '现价 GDP。伊犁取州直口径，塔城和阿勒泰另列。不可直接加总，按年差额不代表实际增速。'
    if (metric === 'per') return '现价 GDP 除以年末常住人口的近似值，与官方按年平均人口计算的指标有差别。'
    if (metric === 'growth' || metric === 'population' || metric === 'census')
      return '2020 年为七普时点，其余年份为年末常住人口。人口变化包含自然增减、迁移和统计口径影响。'
    return (
      {
        交通: '仅汇总入选港口或机场。无条目处留空。',
        文化: '只计入图中代表点。跨省项目仅归到标注位置，数量不代表地区完整名录。',
        能源: '仅汇总达到收录门槛的站点。装机按 MW 计，与年发电量不同。',
        地表: '地表覆盖为遥感分类及网格采样估计，非地籍测量。',
      }[definition.group] || '经济总量为当年价，年度公报与后续核算修订可能不同。现价差额不能用作实际经济增速。'
    )
  }
  function classify() {
    definition = meta[metric]
    dataset = level === 'city' ? cities : regions
    sample = dataset
      .map((p) => ({ p, n: value(p) }))
      .filter((a) => finite(a.n))
      .sort((a, b) => b.n - a.n)
    const all = sample.map((r) => r.n).reverse()

    palette = scale
    if (metric === 'lq') {
      cuts = [0.4, 0.75, 1, 1.5, 3]
      palette = diverge
    } else if (metric === 'growth' || delta) {
      const max =
        quant(
          all.map(Math.abs).sort((a, b) => a - b),
          0.88,
        ) || 1
      cuts = [-max, -max * 0.3, 0, max * 0.3, max]
      palette = diverge
    } else if (['resources', 'heritage', 'wonders', 'universities'].includes(metric)) {
      cuts = [1, 2, 3, 5, 10]
    } else {
      const ref = temporal(metric)
        ? dataset
            .flatMap((p) => years(metric).map((y) => get(p, metric, y)))
            .filter(finite)
            .sort((a, b) => a - b)
        : all
      cuts = [0.16, 0.33, 0.5, 0.67, 0.84].map((f) => quant(ref, f) ?? 0)
    }
    function bin(v) {
      return cuts.filter((c) => v >= c).length
    }
    colors = Array.from({ length: 6 }, () => 0)
    for (const [i, r] of sample.entries()) {
      r.bin = bin(r.n)
      r.rank = i + 1
      colors[r.bin]++
    }
    const lookup = new Map(sample.map((r) => [key(r.p), r]))
    S.markers = industrial(metric)
      ? sample.filter((r) => threshold === null || r.bin === threshold).map((r) => r.p)
      : null
    S.markerColor = (id) => {
      const m = lookup.get(id)
      return m && (threshold == null || m.bin === threshold) ? palette[m.bin] : nullColor
    }
    const at = (i) => lookup.get(level === 'city' ? d.cellCity[i] : d.world.states[d.world.owner[i]]?.fips)
    S.color = (i) => {
      const r = at(i)
      return !r ? nullColor : threshold == null || r.bin === threshold ? palette[r.bin] : '#d9d3c4'
    }
    S.tip = (i) => definition.name + ' · ' + vintage() + ' · ' + display(at(i)?.n)
  }
  function drawLegend() {
    const legend = $('#legend')
    legend.hidden = false
    const label = (i) =>
      i === 0
        ? '低于 ' + fmt(cuts[0], 2)
        : i === 5
          ? '≥ ' + fmt(cuts[4], 2)
          : fmt(cuts[i - 1], 2) + ' 至 ' + fmt(cuts[i], 2)
    legend.innerHTML =
      '<b>' +
      definition.name +
      (delta ? '变化' : '') +
      '</b> · ' +
      definition.unit +
      '<div class="ramp">' +
      palette
        .map(
          (color, i) =>
            '<button data-action="bin:' +
            i +
            '" style="background:' +
            color +
            '" class="' +
            (threshold === i ? 'current' : '') +
            '" title="' +
            label(i) +
            ' · ' +
            colors[i] +
            ' 个地区"><i style="height:' +
            (24 * colors[i]) / Math.max(1, ...colors) +
            'px"></i></button>',
        )
        .join('') +
      '</div>' +
      '<div class="ends"><span>' +
      fmt(cuts[0], 1) +
      '</span><span>' +
      fmt(cuts[2], 1) +
      '</span><span>' +
      fmt(cuts[4], 1) +
      '</span></div>' +
      '<small>' +
      swatch(nullColor) +
      '无可比数据</small>' +
      (threshold != null ? btn('bin:' + threshold, label(threshold) + ' ×') : '')
  }
  const sectorPicker = (label = '行业') =>
    selectBox(
      label,
      sectorKeys.map((k) => [k, k + ' ' + industry.sectors[k].name]),
      sector,
    )
  function view() {
    const wasExpanded = document.body.classList.contains('expanded')
    active = true
    S.tab = 'data'
    if ((level === 'province' && industrial(metric)) || (level === 'city' && meta[metric].group === '地表'))
      metric = 'gdp'
    if (!temporal(metric)) year = 2023
    if (!years(metric).includes(year)) year = 2023
    if (!temporal(metric) || year === since(metric)) delta = false
    S.names = level === 'city' ? 'city' : 'province'
    S.sites = ''
    S.rail = S.roads = false
    S.focus = selected
    S.activeSite = null
    S.county = ''
    classify()
    drawLegend()
    S.measure = temporal(metric)
      ? { year, rows: years(metric), name: definition.name, playing: !!clock, level }
      : null
    const eligibility = sample.length + ' / ' + dataset.length
    const control =
      menu(
        'level',
        [
          ['city', '地级与直辖市'],
          ['province', '省级'],
        ],
        level,
      ) +
      selectBox(
        '指标',
        available(level).map(([k, t, u, g]) => [k, g + ' · ' + t]),
        metric,
      ) +
      (industrial(metric) ? sectorPicker() : '') +
      (temporal(metric)
        ? '<div class="years">' +
          years(metric)
            .map((y) => btn('year:' + y, y + '', y === year ? 'on' : ''))
            .join('') +
          '</div>' +
          (year !== since(metric)
            ? menu(
                'change',
                [
                  ['v', '当年值'],
                  ['d', '较 ' + since(metric) + ' 年差额'],
                ],
                delta ? 'd' : 'v',
              )
            : '')
        : '')
    const p = d.places.get(selected)
    const focus = p
      ? '<div class="metricFocus">' +
        btn('unpick', icon('x')) +
        '<b>' +
        esc(p.name) +
        '</b> · ' +
        display(value(p)) +
        '<br>' +
        btn('city:' + selected, '打开档案 ' + icon('next')) +
        (p.id ? btn('add:' + selected, ids.includes(selected) ? '已在对比' : '加入对比') : '') +
        '</div>'
      : ''
    let entries = sample.filter((r) => threshold === null || r.bin === threshold)
    const maximum = Math.max(1, ...sample.map((q) => Math.abs(q.n)))
    const rows = (reverse ? [...entries].reverse() : entries)
      .map(
        (r) =>
          '<button class="row barRow" data-action="pick:' +
          key(r.p) +
          '"><i>' +
          r.rank +
          '</i><span>' +
          esc(r.p.name) +
          '</span><em>' +
          display(r.n) +
          '</em><u style="width:' +
          Math.max(2, (Math.abs(r.n) / maximum) * 100) +
          '%;background:' +
          palette[r.bin] +
          '"></u></button>',
      )
      .join('')
    panel(
      industrial(metric) ? '工业图谱' : '数据地图',
      vintage() + ' · ' + definition.group,
      '专题　/　' + (level === 'province' ? '省级' : '城市'),
      '<div class="lens">' +
        control +
        focus +
        '<div class="lensbar">' +
        btn('scatter', icon('rank') + ' 散点图', 'outline') +
        btn('download', icon('save') + ' 导出', 'outline') +
        btn('method', icon('book') + ' 口径', 'outline') +
        '</div><p>大陆样本 · 已收录 ' +
        eligibility +
        '。按有数据地区排序。</p>' +
        heading('样本排序', btn('reverse', reverse ? '从低到高 ↑' : '从高到低 ↓')) +
        '<small>' +
        definition.name +
        ' · ' +
        definition.unit +
        (threshold != null ? ' · 已筛选 ' + entries.length + ' 项' : '') +
        '</small>' +
        (rows || note('此筛选范围暂无数据。')) +
        note(describe()) +
        '</div>',
      'home',
    )
    $('#指标').onchange = (e) => action('metric:' + e.target.value)
    if (wasExpanded) showPanel(true, true)
    if ($('#panel #行业')) $('#panel #行业').onchange = (e) => action('sector:' + e.target.value)
  }
  function stopClock() {
    if (clock) clearInterval(clock)
    clock = 0
    if (S.measure) S.measure.playing = false
  }
  function animateYears() {
    if (!active || !temporal(metric)) return
    if (clock) {
      stopClock()
      return
    }
    const a = years(metric)
    if (year === a.at(-1)) year = a[0]
    clock = setInterval(() => {
      if ($('#modal').open || document.hidden) return
      const t = a.indexOf(year)
      if (t === a.length - 1) {
        stopClock()
        refresh()
        return
      }
      year = a[t + 1]
      threshold = null
      view()
      refresh()
    }, 2400)
    threshold = null
    delta = false
    view()
  }
  function enter() {
    reset()
    selected = ''
    threshold = null
    reverse = false
    view()
    map.fit()
  }
  function peer(p) {
    const profile = (o) => {
      const v = o.gdp_by_industry
      return v && o.gdp ? Object.values(v).map((x) => x / o.gdp) : null
    }
    const t = profile(p)
    if (!p.population || !t) return []
    return cities
      .filter(
        (a) =>
          a !== p &&
          profile(a) &&
          a.population &&
          a.population / p.population >= 0.6 &&
          a.population / p.population <= 1.6,
      )
      .map((a) => {
        const v = profile(a)
        return { p: a, score: v.reduce((s, x, i) => s + x * t[i], 0) / Math.hypot(...t) / Math.hypot(...v) }
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
  }
  function details(p, k) {
    const q = industry.cities[p.id],
      n = industry.sectors[k],
      jobs = q?.jobs[k]
    if (!finite(jobs)) return
    const v = get(p, 'lq', 2023, k)
    modal(
      p.name + ' · ' + n.name,
      '<div class="big">' +
        fmt(v, 2) +
        ' 倍</div><p>工业内部区位商 · 2023 年末</p>' +
        '<p>本地　' +
        fmt(jobs, 0) +
        ' ÷ ' +
        fmt(q.total, 0) +
        ' = ' +
        asPercent(jobs / q.total) +
        '</p>' +
        '<p>全国　' +
        fmt(n.jobs, 0) +
        ' ÷ ' +
        fmt(industry.nationalTotal, 0) +
        ' = ' +
        asPercent(n.jobs / industry.nationalTotal) +
        '</p>' +
        note(
          '分子为该行业从业人数，分母为全部工业企业法人单位从业人数。用本地占比除以全国占比，表示行业相对集中程度。不能据此推断产值、生产效率或市场份额。',
        ) +
        '<p>' +
        urlLink(q.source, p.name + ' · ' + q.table) +
        '　' +
        urlLink(industry.source, '全国 · 表 3-2') +
        '</p><p>' +
        esc(q.note) +
        '</p>' +
        btn('industry:' + k, '查看其他样本城市', 'primary'),
    )
  }
  function cityExtra(p) {
    if (!mainland(p)) return ''
    if (!p.id) return btn('trend:' + p.fips, icon('rank') + ' 省级历年数据', 'outline wide section')
    let h =
      '<div class="pills">' +
      btn('add:' + p.id, icon('compare') + (ids.includes(p.id) ? '查看对比' : '加入对比')) +
      btn('trend:' + p.id, icon('rank') + ' 历年数据') +
      '</div>'
    const ind = industry.cities[p.id]
    if (ind) {
      const a = sectorKeys
        .map((k) => ({ k, lq: get(p, 'lq', 2023, k), jobs: ind.jobs[k] }))
        .filter((o) => o.lq >= 1.25 && o.jobs >= 5000)
      a.sort((x, y) => y.jobs - y.jobs / y.lq - (x.jobs - x.jobs / x.lq))
      h +=
        heading('工业专长', btn('alljobs:' + p.id, '全部行业' + icon('next'))) +
        '<small>五经普 · 2023 年末 · 工业内区位商</small>' +
        a
          .slice(0, 3)
          .map((o) => row('detail:' + p.id + ':' + o.k, esc(industry.sectors[o.k].name), fmt(o.lq, 2) + ' 倍'))
          .join('') +
        '<p>按高于全国平均结构的就业人数排序。行业门槛为 5,000 人、区位商 1.25 倍。</p>' +
        (ind.note ? note(esc(ind.note)) : '')
    }
    const similars = peer(p)
    if (similars.length)
      h +=
        heading('相近城市', '<small>2023 年</small>') +
        '<p>人口在本市 0.6–1.6 倍内，按三次产业占比的余弦相似度排序。</p><div class="pills">' +
        similars.map((a) => btn('city:' + a.p.id, a.p.name)).join('') +
        '</div>'
    return h
  }
  function trend(id) {
    const p = d.places.get(id),
      c = (id.length === 2 ? series.states : series.cities)[id]
    if (!p || !c) return
    const bar = Math.max(1, ...series.years.map((y) => get(p, 'gdp', y) || 0))
    modal(
      p.name + ' · 历年数据',
      '<p>2020 年为七普时点。其他年份为年度公报，金额按现价，人口取年末数。横条对应 GDP。</p>' +
        '<div class="scrolltable"><table><thead><tr><th>年份</th><th>GDP（亿元）</th><th>人口（万人）</th><th>出处</th></tr></thead><tbody>' +
        [2020, ...series.years]
          .map((y) => {
            const i = series.years.indexOf(y),
              url =
                c.sources[i] ||
                (y === 2023 || y === 2020
                  ? (y === 2023 ? d.corrections[id]?.population : d.corrections[id]?.pop_census_2020)
                    ? d.corrections[id].url
                    : p.id
                      ? series.source
                      : 'https://github.com/threeaus/chinaciv/blob/386760928b3c6615fb44e4a8fb4fbebb5489f3d5/web/data/states.json'
                  : null)
            const x = get(p, 'gdp', y)
            return (
              '<tr><th>' +
              y +
              '</th><td class="measure" style="--w:' +
              (100 * (x || 0)) / bar +
              '%">' +
              fmt(x, 2) +
              '</td><td>' +
              fmt(get(p, 'population', y), 2) +
              '</td><td>' +
              (url ? urlLink(url, c.sources[i] ? '公报' : '资料') : '—') +
              '</td></tr>'
            )
          })
          .join('') +
        '</tbody></table></div>' +
        note(
          (id === '654000' ? '伊犁取州直口径，塔城和阿勒泰另列。' : '') +
            '各年公报可能按不同核算版本、区划及统计范围发布。缺失值不插补。2023 年优先使用城市档案及校订值。',
        ) +
        (p.id ? btn('add:' + id, '加入城市对比', 'primary') : ''),
    )
  }

  function compare() {
    if (active && industrial(metric) && $('#panel #行业')?.value !== sector) {
      threshold = null
      view()
      refresh()
    }
    const ps = ids.map((k) => d.places.get(k))
    const options = cities.filter((p) => !ids.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'zh'))
    const table = (k, y = 2023) => {
      const a = ps.map((p) => get(p, k, y)),
        max = Math.max(...a.filter(finite))
      return (
        '<tr><th>' +
        meta[k].name +
        '<small> ' +
        meta[k].unit +
        '</small></th>' +
        a
          .map(
            (v) =>
              '<td class="' +
              (finite(v) && v === max && a.filter(finite).length > 1 ? 'leader' : '') +
              '">' +
              fmt(v, meta[k].precision) +
              '</td>',
          )
          .join('') +
        '</tr>'
      )
    }
    const block = (t, ks) =>
      '<tr><th class="sep" colspan="' +
      (ps.length + 1) +
      '">' +
      esc(t) +
      '</th></tr>' +
      ks.map((k) => table(k)).join('')
    modal(
      '城市对比',
      '<p>选择 2–4 个大陆城市。绿色标记同一行的最大已知值，破折号表示未收录。产业细分限已核实样本。</p>' +
        '<div class="pills">' +
        ps.map((p) => btn('remove:' + p.id, p.name + ' ×', 'on')).join('') +
        (ps.length < 4
          ? selectBox(
              '添加城市',
              [['', '＋ 添加城市'], ...options.map((p) => [p.id, p.name + ' · ' + api.provinceOf(p)?.name])],
              '',
            )
          : '') +
        '</div>' +
        '<div class="scrolltable"><table><thead><tr><th>指标</th>' +
        ps.map((p) => '<th>' + btn('city:' + p.id, p.name) + '</th>').join('') +
        '</tr></thead><tbody>' +
        block('2023 年 · 规模与居民', ['gdp', 'population', 'per', 'growth']) +
        block('2023 年 · 产业结构', ['p1', 'p2', 'p3']) +
        block('2023 年末 · ' + industry.sectors[sector].name, ['jobs', 'share', 'lq']) +
        block('2025 年 · 交通', ['port', 'airport']) +
        block('入选名录 · 数量', ['wonders', 'resources']) +
        '</tbody></table></div>' +
        heading('选择比较行业') +
        sectorPicker('对比行业') +
        '<p>人均值按年末人口折算。人口变化取七普至 2023 年。就业为工业企业法人单位从业人员。</p>' +
        '<div class="pills">' +
        btn('sample', '载入工业样本') +
        btn('shareCompare', icon('share') + ' 复制比较链接') +
        '</div>',
    )
    if ($('#添加城市'))
      $('#添加城市').onchange = (e) => {
        if (e.target.value) {
          ids.push(e.target.value)
          compare()
        }
      }
    save()
    $('#modal #对比行业').onchange = (e) => {
      sector = e.target.value
      compare()
    }
  }
  function push(id) {
    if (!ids.includes(id)) {
      if (ids.length === 4) {
        compare()
        $('.modal-body').insertAdjacentHTML(
          'afterbegin',
          note('已满 4 城，请先移除一座，再添加 ' + esc(d.places.get(id).name) + '。'),
        )
        return
      }
      ids.push(id)
    }
    compare()
  }
  function scatter() {
    const allowed = available(level)
      .filter((a) => !industrial(a[0]))
      .map(([k, t]) => [k, t])
    if (!allowed.some(([k]) => k === chartX)) chartX = 'population'
    if (!allowed.some(([k]) => k === chartY)) chartY = 'gdp'
    const pts = dataset
      .map((p) => ({ p, x: get(p, chartX, 2023), y: get(p, chartY, 2023) }))
      .filter((p) => finite(p.x) && finite(p.y))
    const bound = (k) => {
      const a = pts.map((p) => p[k])
      return [Math.min(0, ...a), Math.max(1, ...a)]
    }
    const [x1, x2] = bound('x'),
      [y1, y2] = bound('y')
    const X = (v) => 8 + (88 * (v - x1)) / (x2 - x1),
      Y = (v) => 91 - (82 * (v - y1)) / (y2 - y1)
    const label = (q) => q.p.name + ' · ' + display(q.x, chartX) + ' / ' + display(q.y, chartY)
    const controls =
      '<div class="axis">横轴 ' +
      selectBox('横轴', allowed, chartX) +
      ' 纵轴 ' +
      selectBox('纵轴', allowed, chartY) +
      '</div>'
    modal(
      '关系探索',
      controls +
        '<p>' +
        pts.length +
        ' 个可比地区 · 横轴 ' +
        meta[chartX].unit +
        '，纵轴 ' +
        meta[chartY].unit +
        '。点选圆点定位。</p>' +
        '<div class="scatter">' +
        pts
          .map(
            (q) =>
              '<button aria-label="' +
              esc(label(q)) +
              '" data-action="pick:' +
              key(q.p) +
              '" title="' +
              esc(label(q)) +
              '" style="left:' +
              X(q.x) +
              '%;top:' +
              Y(q.y) +
              '%"></button>',
          )
          .join('') +
        '<small style="left:0;top:0">' +
        fmt(y2, 1) +
        '</small><small style="left:0;bottom:0">' +
        fmt(x1, 1) +
        ' / ' +
        fmt(y1, 1) +
        '</small><small style="right:0;bottom:0">' +
        fmt(x2, 1) +
        '</small></div><p id="pointreadout">停留在圆点上查看数值</p>' +
        note(
          '静态截面对照 · ' +
            [chartX, chartY].map((k) => meta[k].name + ' ' + (temporal(k) ? '2023 年' : vintage(k))).join('，') +
            '。指标相关性不代表因果关系。',
        ),
    )
    for (const [id, set] of [
      ['横轴', (k) => (chartX = k)],
      ['纵轴', (k) => (chartY = k)],
    ])
      $('#' + id).onchange = (e) => {
        set(e.target.value)
        scatter()
      }
    $('.scatter').onmouseover = (e) => {
      if (e.target.title) $('#pointreadout').textContent = e.target.title
    }
  }
  function download() {
    const lines = [
      ['地区代码', '地区', '指标', '时间', '单位', '数值', '行业', '说明'],
      ...sample
        .filter((q) => threshold === null || q.bin === threshold)
        .map((q) => [
          key(q.p),
          q.p.full,
          definition.name + (delta ? '变化' : ''),
          vintage(),
          definition.unit,
          q.n,
          industrial(metric) ? industry.sectors[sector].name : '',
          describe(),
        ]),
    ]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob(
        [
          '\ufeff' +
            lines.map((r) => r.map((s) => '"' + String(s).replaceAll('"', '""') + '"').join(',')).join('\r\n'),
        ],
        { type: 'text/csv;charset=utf-8' },
      ),
    )
    a.download = 'ChinaCiv-' + metric + '-' + year + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  function sourceText() {
    return (
      heading('经济与行业') +
      '<p>城市时间序列来自各地统计公报与年度资料，详见城市档案的「历年数据」。工业样本覆盖 ' +
      Object.keys(industry.cities).length +
      ' 个城市，' +
      urlLink(industry.source, '全国五经普第三号表 3-2') +
      ' 提供基准，城市原表见各行业详情。</p>'
    )
  }
  function pick(id, move = true) {
    if (!dataset.some((p) => key(p) === id)) return
    selected = id
    view()
    const p = d.places.get(id),
      b = p.label || p
    if (move) map.move(b.x, b.y, level === 'city' ? 3.6 : 1.8)
  }
  function handle(keyName, v, a) {
    if (keyName === 'tab' && v === 'data') {
      enter()
      return true
    }
    if (keyName === 'tab' && v === 'compare') {
      compare()
      return true
    }
    if (keyName === 'add') {
      push(v)
      return true
    }
    if (keyName === 'remove') {
      if (ids.length === 1) {
        $('.modal-body p').textContent = '请先添加另一座城市，再移除最后一座。'
        return true
      }
      ids = ids.filter((x) => x !== v)
      compare()
      return true
    }
    if (keyName === 'sample') {
      ids = ['440300', '440100', '442000']
      sector = '39'
      compare()
      return true
    }
    if (keyName === 'shareCompare') {
      const url = location.origin + location.pathname + '#compare=' + ids.join(',') + '&sector=' + sector
      navigator.clipboard?.writeText(url).then(
        () => {
          close()
          toast('已复制城市对比链接')
        },
        () => modal('复制链接', '<input class="listSearch" readonly value="' + esc(url) + '">'),
      ) ?? modal('复制链接', '<input class="listSearch" readonly value="' + esc(url) + '">')
      return true
    }
    if (keyName === 'trend') {
      trend(v)
      return true
    }
    if (keyName === 'detail') {
      details(d.places.get(v), a)
      return true
    }
    if (keyName === 'alljobs') {
      const ind = industry.cities[v]
      modal(
        ind.name + ' · 工业就业',
        note('2023 年末 · 从业人数 / 工业内区位商。仅列已披露行业。') +
          sectorKeys
            .filter((k) => finite(ind.jobs[k]))
            .sort((a, b) => ind.jobs[b] - ind.jobs[a])
            .map((k) =>
              row(
                'detail:' + v + ':' + k,
                esc(industry.sectors[k].name),
                fmt(ind.jobs[k], 0) + ' 人 / ' + fmt(get(d.places.get(v), 'lq', 2023, k), 2) + ' 倍',
              ),
            )
            .join('') +
          '<p>' +
          urlLink(ind.source, '原表') +
          '</p>',
      )
      return true
    }
    if (keyName === 'industry') {
      close()
      sector = v
      metric = 'lq'
      level = 'city'
      enter()
      return true
    }
    if (!active) return false
    if (['year', 'metric', 'level', 'change', 'pick', 'bin'].includes(keyName)) stopClock()
    switch (keyName) {
      case 'animateYears':
        animateYears()
        return true
      case 'level':
        level = v
        selected = ''
        threshold = null
        break
      case 'sector':
        sector = v
        threshold = null
        break
      case 'metric':
        metric = v
        threshold = null
        delta = false
        break
      case 'year':
        year = +v
        threshold = null
        break
      case 'change':
        delta = v === 'd'
        threshold = null
        break
      case 'bin':
        threshold = threshold === +v ? null : +v
        break
      case 'reverse':
        reverse = !reverse
        break
      case 'pick':
        close()
        pick(v)
        return true
      case 'unpick':
        selected = ''
        map.fit()
        break
      case 'download':
        download()
        return true
      case 'scatter':
        scatter()
        return true
      case 'method':
        modal(
          definition.name,
          heading(vintage()) +
            '<p>' +
            describe() +
            '</p>' +
            '<p>图例按数值自低到高分为六档，分界值为 ' +
            cuts.map((c) => fmt(c, 2)).join('、') +
            '。年度总量使用跨年份共同分位点，差额与人口变化以零为中心，区位商围绕 1 分档。色阶只代表所属行政区的指标，灰色表示无可比资料。</p>' +
            '<p>图中按照县级归属填色，省直辖地区及没有独占格子的城市请从列表查看。大陆城市样本包含直辖市，地方之间统计范围不同。</p>' +
            sourceText() +
            btn('sources', '查看来源清单', 'outline'),
        )
        return true
      default:
        return false
    }
    view()
    return true
  }
  return {
    action: handle,
    place: cityExtra,
    sources: sourceText,
    mapClick(command) {
      if (!active) return false
      const [type, id] = command.split(':')
      let code =
        type === 'city'
          ? id
          : type === 'tile'
            ? level === 'province'
              ? d.world.states[d.world.owner[+id]]?.fips
              : d.cellCity[+id]
            : d.parents.get(id)
      if (level === 'province' && code) code = code.slice(0, 2)
      if (!dataset.some((p) => key(p) === code)) {
        toast('此处没有可比的统计单元')
        return true
      }
      pick(code, false)
      refresh()
      return true
    },
    reset() {
      stopClock()
      S.measure = null
      active = false
      S.markers = null
      S.markerColor = null
    },
    save(q) {
      if ($('#modal').open && $('#modal #对比行业')) {
        q.set('compare', ids.join(','))
        q.set('sector', sector)
      }
      if (active) {
        q.set('metric', metric)
        q.set('level', level)
        q.set('year', year)
        if (industrial(metric)) q.set('sector', sector)
        if (delta) q.set('delta', '1')
        if (threshold != null) q.set('bin', threshold)
        if (reverse) q.set('reverse', '1')
      }
    },
    restore(q) {
      if (sectorKeys.includes(q.get('sector'))) sector = q.get('sector')
      if (Object.hasOwn(meta, q.get('metric'))) {
        metric = q.get('metric')
        level = q.get('level') === 'province' ? 'province' : 'city'
        year = +q.get('year')
        delta = q.has('delta')
        selected = S.focus
        threshold = /^[0-5]$/.test(q.get('bin')) ? +q.get('bin') : null
        reverse = q.has('reverse')
        view()
      }
      if (q.has('compare')) {
        const parsed = [
          ...new Set(
            q
              .get('compare')
              .split(',')
              .filter((id) => cities.some((p) => p.id === id)),
          ),
        ].slice(0, 4)
        if (parsed.length) ids = parsed
        compare()
      }
    },
  }
}
