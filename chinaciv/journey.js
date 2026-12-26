import { settlement } from './settlements.js'
import { $, icon, btn, esc, fmt, modal, row, load, urlLink, toast } from './ui.js'
import { project } from './map.js'

const symbol = { capital: '都城与驻地', site: '遗址与事件地', city: '城镇与节点' }
const ink = ['#933e2e', '#146064', '#7c4b83', '#ac671d']
const at = (a, i) => a[(i + a.length) % a.length]

export async function journeys(api) {
  const {
    map,
    d,
    S,
    tabs,
    reset,
    close,
    nav,
    panel,
    national,
    action,
    refresh,
    heading,
    rule,
    note,
    showPanel,
    mobile,
  } = api
  const [{ eras, sources: refs, meta }, tours] = await Promise.all([load('eras'), load('tours')])
  tabs.splice(1, 0, ['time', 'clock', '历代中国'])
  tabs.push(['tours', 'book', '专题行旅'])
  const footer = $('footer')
  const groups = [...new Set(eras.map((o) => o.group))]
  let era,
    spot = -1,
    path = -1,
    modern = false,
    timer = 0,
    tour,
    step = 0,
    showRoutes = true
  let resume = 'tang',
    second = null
  const selected = () => eras.indexOf(era)
  const city = (p) => project(p.lon, p.lat)
  const safeIndex = (n, size) => Number.isInteger(n) && n >= 0 && n < size
  function timeline() {
    footer.classList.remove('annual')
    footer.hidden = false
    const pos = selected()
    const eraNav = groups
      .map((g) => {
        const a = eras.filter((p) => p.group === g)
        return btn('era:' + a[0].id, esc(g), era?.group === g ? 'active' : '')
      })
      .join('')
    const chapters = [
      'shang',
      'warring',
      'qin',
      'whan',
      'three',
      'sui',
      'tang',
      'nsong',
      'yuan',
      'ming',
      'qing',
      'roc',
      'prc',
      'today',
    ]
    const ruler = (era ? eras : eras.filter((e) => chapters.includes(e.id)))
      .map(
        (e, i) =>
          '<button data-action="era:' +
          e.id +
          '" aria-label="' +
          esc(e.name + ' ' + e.label) +
          '" title="' +
          esc(e.name + ' · ' + e.label) +
          '" class="' +
          (i === pos ? 'active' : '') +
          '"><span>' +
          esc(e.name) +
          '</span><small>' +
          esc(e.label) +
          '</small></button>',
      )
      .join('')
    const control = (cmd, name, ico) =>
      '<button data-action="' + cmd + '" title="' + name + '" aria-label="' + name + '">' + icon(ico) + '</button>'
    footer.innerHTML =
      '<div class="timeline-title">' +
      btn('tab:time', icon('clock') + ' 历史时间轴') +
      '<div>' +
      control('prior', '上一时期', 'back') +
      control('autoplay', timer ? '暂停播放' : '播放历代', timer ? 'pause' : 'play') +
      control('later', '下一时期', 'next') +
      '</div></div>' +
      '<div class="chronobox"><div class="families">' +
      eraNav +
      btn('present', '今日舆图', era ? '' : 'active') +
      '</div><div id="ruler">' +
      ruler +
      '</div></div>' +
      '<div class="indexButton">' +
      btn('eraIndex', icon('book') + ' 纪年表') +
      '<small>' +
      (era ? pos + 1 + ' / ' : '共 ') +
      eras.length +
      ' 个切片</small></div>'
    const el = $('#ruler'),
      node = $('#ruler .active')
    el.scrollLeft = node ? node.offsetLeft - el.clientWidth / 2 + node.clientWidth / 2 : 0
    el.onwheel = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault()
        el.scrollLeft += e.deltaY
      }
    }
  }
  function stop() {
    if (timer) {
      clearInterval(timer)
      timer = 0
      timeline()
    }
  }
  function play() {
    if (timer) {
      stop()
      return
    }
    if (!era || selected() === eras.length - 1) openEra(eras[0].id)
    timer = setInterval(() => {
      if (document.hidden || $('#modal').open) return
      if (selected() === eras.length - 1) {
        stop()
        return
      }
      openEra(eras[selected() + 1].id, -1, -1, true)
    }, 6500)
    timeline()
  }
  function compareEpochs() {
    if (!era) return
    stop()
    const list = eras.filter((o) => o.id !== era.id)
    const initial = second || list.find((o) => o.id === (era.id === 'tang' ? 'nsong' : 'tang'))
    modal(
      '跨朝对读',
      '<p>将另一时期的地点和连线叠到当前地图。空心蓝圈标记参照地点，蓝色虚线只用来对照路线。</p><div class="axis"><b>' +
        esc(era.name) +
        '</b> 对照 <select aria-label="参照时期" id="otherEpoch">' +
        list
          .map(
            (o) =>
              '<option value="' +
              o.id +
              '" ' +
              (o === initial ? 'selected' : '') +
              '>' +
              esc(o.label + ' · ' + o.name) +
              '</option>',
          )
          .join('') +
        '</select></div><div id="epochs"></div>',
    )
    function swap() {
      const other = list.find((o) => o.id === $('#otherEpoch').value)
      const start = era.places.map((p) => ({ p, pos: city(p) })),
        end = other.places.map((p) => ({ p, pos: city(p) }))
      const matches = []
      for (const a of start) {
        const b = end
          .map((b) => ({ b, km: Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]) }))
          .sort((x, y) => x.km - y.km)[0]
        if (b.km < 90)
          matches.push(esc(a.p.name) + ' → ' + esc(b.b.p.name) + ' <small>（' + esc(b.b.p.modern) + '）</small>')
      }
      $('#epochs').innerHTML =
        '<div class="tourCards">' +
        [era, other]
          .map(
            (e) =>
              '<article class="tourCard"><small>' +
              e.label +
              ' · ' +
              esc(e.name) +
              '</small><h3>' +
              esc(e.title) +
              '</h3><p>' +
              esc(e.summary) +
              '</p><p>◆ ' +
              (e.places
                .filter((p) => p.role === 'capital')
                .map((p) => esc(p.name))
                .join('、') || '本期未标注都城') +
              '</p></article>',
          )
          .join('') +
        '</div>' +
        heading('附近地点对照') +
        '<p>' +
        (matches.join('<br>') || '两期的选录地点相距较远。') +
        '</p><small>按近似坐标匹配 90 公里内的最近记录，不能据此判定建制沿革。</small><div class="pills">' +
        btn('dual:' + other.id, '叠加到地图', 'on') +
        btn('era:' + other.id, '单独查看 ' + esc(other.name)) +
        '</div>'
    }
    $('#otherEpoch').onchange = swap
    swap()
  }
  function historicalResults(q) {
    const a = []
    if (!q) return a
    for (const e of eras) {
      if (e.name.includes(q) || e.label.includes(q) || q === e.id)
        a.push([e.name === q ? -0.2 : 1.1, row('era:' + e.id, e.name, '历史 · ' + e.label)])
      e.places.forEach((p, i) => {
        if (p.name.includes(q) || p.modern.includes(q))
          a.push([
            p.name === q ? 0.1 : 2.5,
            row('jump:' + e.id + ':' + i, esc(p.name) + ' · ' + esc(p.modern), esc(e.name) + ' · ' + esc(e.label)),
          ])
      })
    }
    return a
  }
  function menu() {
    const list = groups
      .map(
        (g) =>
          heading(g) +
          eras
            .filter((x) => x.group === g)
            .map((e) =>
              row(
                'era:' + e.id,
                '<b>' + esc(e.name) + '</b>　' + esc(e.title),
                esc(e.label),
                e === era ? '◆' : '',
              ),
            )
            .join(''),
      )
      .join('')
    modal(
      '历代纪年表',
      '<input type="search" placeholder="搜索朝代、古今地名、事件" aria-label="搜索历史" class="listSearch" id="pastFind">' +
        '<p>按历史观察年排序，刻度等距，不代表持续时间。' +
        esc(meta.chronology) +
        '</p><div id="pastList">' +
        list +
        '</div>',
    )
    $('#pastFind').oninput = (e) => {
      const q = e.target.value.trim()
      $('#pastList').innerHTML = q
        ? eras
            .filter((o) =>
              [
                o.title,
                o.name,
                o.period,
                o.group,
                o.label,
                o.summary,
                ...o.places.flatMap((a) => [a.name, a.polity, a.modern, a.note]),
                ...o.events.map((a) => a.text),
                ...o.routes.map((r) => r.name),
              ]
                .join(' ')
                .includes(q),
            )
            .map((o) => row('era:' + o.id, esc(o.name + ' · ' + o.title), o.label))
            .join('') || note('没有相符的时期。')
        : list
    }
  }
  function paintEra({ ctx, xy, ring, label, space, hits, s }) {
    if (!era) return
    const scale = mobile() ? 0.91 : 1
    if (second) {
      ctx.save()
      if (showRoutes)
        for (const r of second.routes) {
          ctx.beginPath()
          for (const node of r.points) ctx.lineTo(...xy(...project(...node)))
          ctx.strokeStyle = '#215775af'
          ctx.lineWidth = 2
          ctx.setLineDash([5, 5])
          ctx.stroke()
        }
      ctx.setLineDash([])
      for (const [i, p] of second.places.entries()) {
        const [x, y] = xy(...city(p))
        if (x < 0 || x > ctx.canvas.clientWidth || y < 0 || y > ctx.canvas.clientHeight) continue
        ring(x, y, 9, '#b4e5fd4d', '#125473', 2.2)
        hits.push({
          x: x - 10,
          y: y - 10,
          w: 20,
          h: 20,
          id: 'jump:' + second.id + ':' + i,
          text: second.name + ' · ' + p.name + ' · ' + p.modern,
        })
      }
      ctx.restore()
    }
    if (showRoutes)
      for (const [i, r] of era.routes.entries()) {
        const nodes = r.points.map((a) => xy(...project(...a)))
        if (nodes.length < 2) continue
        ctx.save()
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        for (const [x, y] of nodes) ctx.lineTo(x, y)
        const strong = path === i
        ctx.globalAlpha = path === -1 || strong ? 1 : 0.35
        ctx.lineWidth = strong ? 6.5 : 5
        ctx.strokeStyle = '#fff2c6cf'
        ctx.stroke()
        ctx.lineWidth = strong ? 3.6 : 2.5
        ctx.strokeStyle = ink[i % ink.length]
        ctx.setLineDash(r.kind === 'link' ? [2, 6] : [9, 4])
        ctx.stroke()
        ctx.setLineDash([])
        if (r.kind !== 'link')
          for (const [x, y] of nodes) ring(x, y, strong ? 3.1 : 2.15, '#ffe7a9', ink[i % ink.length])
        ctx.restore()
      }
    const pl = era.places
      .map((p, i) => ({ p, i, sel: i === spot, cap: p.role === 'capital' }))
      .sort((a, b) => Number(b.sel) - Number(a.sel) || Number(b.cap) - Number(a.cap))
    const cards = []
    for (const { p, i, sel, cap } of pl) {
      const [x, y] = xy(...city(p))
      if (x < 0 || y < 0 || x > ctx.canvas.clientWidth || y > ctx.canvas.clientHeight) continue
      const color = sel ? '#a13a22' : cap ? '#842e20' : p.role === 'site' ? '#69421c' : '#163e3c'
      const name = modern ? p.modern : p.name
      const sz = (cap ? 15 : 13) * scale
      const ww = sz * name.length + (cap ? 27 : 15),
        hh = cap ? 27 : 23
      const palace = cap && S.z >= 2 && era.year > -900 && era.year < 1912
      const candidates = [
        [-ww / 2, -hh - (palace ? 39 : 10)],
        [11, -hh / 2],
        [-ww - 11, -hh / 2],
        [-ww / 2, 11],
        [10, -hh - 16],
        [-ww - 10, -hh - 16],
        [14, 12],
        [-ww - 14, 12],
        [-ww / 2, -hh - 41],
        [-ww / 2, 40],
      ]
      let r
      for (const [u, v] of candidates)
        if (space(x + u, y + v, ww, hh)) {
          r = [x + u, y + v]
          break
        }
      if (!r && sel) r = [x - ww / 2, y - hh - 10]
      if (r) {
        let [l, t] = r
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(l + ww / 2, t + hh / 2)
        ctx.lineWidth = 1.3
        ctx.strokeStyle = color
        ctx.stroke()
        cards.push({ l, t, ww, hh, sz, color, cap, name, i, sel })
      }
      if (sel) {
        ring(x, y, 14, '#d4511933', '#842e20', 1)
        ring(x, y, 10, '#fff4c452')
      }
      if (palace) {
        settlement(ctx, x, y, 2, 1, true)
        hits.push({ x: x - 14, y: y - 30, w: 28, h: 34, id: 'spot:' + i, text: p.name })
      } else ring(x, y, cap ? 5.4 : 4, color, '#fff1bf', 1.8)
      hits.unshift({
        x: x - 6,
        y: y - 6,
        w: 12,
        h: 12,
        id: 'spot:' + i,
        text: p.name + ' · ' + p.modern + '\n' + p.polity,
      })
    }
    for (const { l, t, ww, hh, sz, color, cap, name, i, sel } of cards.reverse()) {
      const light = cap || sel
      ctx.fillStyle = light ? color : '#fff3d5'
      ctx.strokeStyle = light ? '#f3c475' : color
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.roundRect(l, t, ww, hh, 4)
      ctx.fill()
      ctx.stroke()
      ctx.font = 'bold ' + sz + 'px "Songti SC","Noto Serif CJK SC",serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      if (cap) {
        ctx.fillStyle = '#ffda81'
        ctx.fillText('◆', l + 10, t + hh / 2)
      }
      ctx.fillStyle = light ? '#fff7db' : color
      ctx.fillText(name, l + ww / 2 + (cap ? 6 : 0), t + hh / 2)
      const p = era.places[i]
      hits.unshift({
        x: l,
        y: t,
        w: ww,
        h: hh,
        id: 'spot:' + i,
        text: p.name + ' · ' + p.modern + '\n' + p.polity,
      })
    }
  }
  function references(e) {
    return (
      '<details class="refs"><summary>史料与延伸阅读 · ' +
      e.sources.length +
      '</summary>' +
      e.sources.map((k) => '<p>' + urlLink(refs[k].url, refs[k].title) + '</p>').join('') +
      '</details>'
    )
  }
  function eraPanel() {
    const e = era
    const p = e.places[spot],
      r = e.routes[path]
    const details = p
      ? '<div class="feature"><small>' +
        esc(symbol[p.role] || '历史地点') +
        ' · ' +
        esc(p.polity) +
        '</small><h3>' +
        esc(p.name) +
        ' · 今' +
        esc(p.modern) +
        '</h3><p>' +
        esc(p.note) +
        '</p>' +
        btn('neighbors', icon('clock') + ' 这片地方的其他年代', 'outline section') +
        '</div>'
      : r
        ? '<div class="feature"><h3>' +
          esc(r.name) +
          '</h3><p>' +
          esc(r.note) +
          '</p><small>' +
          esc(meta.kinds[r.kind]) +
          ' · 连线仅示意</small></div>'
        : ''
    const compareNote = second
      ? '<div class="paired"><b>○ ' +
        esc(second.name) +
        ' · ' +
        second.label +
        '</b><p>' +
        esc(second.title) +
        '</p><small>' +
        second.places.map((p) => esc(p.name)).join('、') +
        '</small><div>' +
        btn('swap', '主次互换') +
        btn('single', '取消叠加') +
        '</div></div>'
      : ''
    const controls =
      compareNote +
      '<div class="pills">' +
      btn('readBoth', '跨朝对读') +
      btn('eraIndex', '纪年表') +
      btn('modern', modern ? '显示古名' : '显示今名') +
      btn('routes', showRoutes ? '隐藏连线' : '显示连线') +
      '</div>'
    const places = e.places
      .map((a, i) =>
        row(
          'spot:' + i,
          esc(a.name) + ' <small>' + esc(a.polity) + '</small>',
          esc(a.modern),
          '<b class="' +
            (a.role === 'capital' ? 'accent' : '') +
            '">' +
            (a.role === 'capital' ? '◆' : a.role === 'city' ? '●' : '◇') +
            '</b>',
        ),
      )
      .join('')
    const routes = e.routes
      .map((a, i) =>
        row(
          'route:' + i,
          esc(a.name),
          esc(meta.kinds[a.kind]),
          '<i class="routekey" style="background:' + ink[i % ink.length] + '"></i>',
        ),
      )
      .join('')
    const events = e.events
      .map((ev) => '<div class="event"><b>' + esc(ev.label) + '</b><p>' + esc(ev.text) + '</p></div>')
      .join('')
    const html =
      details +
      heading(e.title) +
      '<p>' +
      esc(e.summary) +
      '</p>' +
      controls +
      (routes ? heading('交通与联系') + routes : '') +
      heading('地点索引', '<small>◆ 都城与驻地</small>') +
      places +
      heading('大事记') +
      events +
      references(e) +
      note(esc(meta.note) + ' ' + esc(meta.scope)) +
      btn('present', '回到今日舆图', 'wide primary')
    panel(e.name, e.period, '历史地理　/　' + esc(e.label), html, p || r ? 'era:' + e.id : 'present')
  }
  function openEra(id, i = -1, j = -1, playing = false, restore = false) {
    const e = eras.find((a) => a.id === id)
    if (!e) return
    if (!playing) stop()
    if (e !== era) second = null
    if (!era) {
      reset()
      modern = false
      showRoutes = true
    }
    close()
    if (!restore && era !== e) {
      modern = false
      showRoutes = true
    }
    resume = id
    era = e
    S.tab = 'time'
    S.era = e
    S.paintEra = paintEra
    spot = safeIndex(i, e.places.length) ? i : -1
    path = safeIndex(j, e.routes.length) ? j : -1
    document.body.classList.add('ancient')
    if (path !== -1) showRoutes = true
    if (!restore) {
      if (spot !== -1) map.move(...city(e.places[spot]), Math.max(S.z, 3.5))
      else if (path !== -1) {
        const pts = e.routes[path].points.map((v) => project(...v)),
          xs = pts.map((a) => a[0]),
          ys = pts.map((a) => a[1])
        const a = Math.min(...xs),
          b = Math.max(...xs),
          c = Math.min(...ys),
          f = Math.max(...ys)
        const z = Math.max(1, Math.min(6, 3650 / Math.max(50, b - a), 2700 / Math.max(50, f - c)))
        map.move((a + b) / 2, (c + f) / 2, z)
      } else map.fit(playing)
    }
    eraPanel()
    timeline()
    refresh()
  }
  function neighbors() {
    const p = era.places[spot],
      origin = city(p)
    const ans = eras
      .flatMap((e) =>
        e.places.map((a, i) => {
          const [x, y] = city(a)
          return { e, a, i, km: Math.hypot(x - origin[0], y - origin[1]) }
        }),
      )
      .filter((item) => item.km < 90 && item.a !== p)
    modal(
      p.name + ' · 古今沿革',
      note('以所选位置周边约 90 公里为范围，按观察年份列出入选地点。相邻地点不一定有直接沿革关系。') +
        (ans
          .map(({ e, a, i }) => row('jump:' + e.id + ':' + i, esc(a.name) + ' · ' + esc(e.name), e.label))
          .join('') || '<p>附近暂无其他观察点。</p>'),
    )
  }
  function library() {
    modal(
      '专题行旅',
      '<p>沿着河流、古都和产业走廊，逐站读图。每一站可打开原始资料。</p><div class="tourCards">' +
        tours
          .map((t, i) =>
            btn(
              'tour:' + t.id,
              '<small>行旅 0' +
                (i + 1) +
                '　/　' +
                t.steps.length +
                ' 站</small><h3>' +
                esc(t.title) +
                '</h3><p>' +
                esc(t.summary) +
                '</p>',
              'tourCard',
            ),
          )
          .join('') +
        '</div>',
    )
  }
  function openTour(id, index = 0, restore = false) {
    const t = tours.find((o) => o.id === id)
    if (!t || !safeIndex(index, t.steps.length)) return
    reset()
    close()
    tour = t
    step = index
    const st = t.steps[index],
      c = d.places.get(st.city)
    S.tab = 'tours'
    S.focus = st.city
    if (['rail', 'roads'].includes(st.layer)) S[st.layer] = true
    if (['energy', 'wonders', 'ports', 'airports'].includes(st.layer)) S.sites = st.layer
    if (!restore) map.move(c.x, c.y, st.zoom)
    const pair =
      '<div class="tourPair">' +
      (index ? btn('tour:' + id + ':' + (index - 1), icon('back') + ' 上一站', 'outline') : '') +
      btn(
        index < t.steps.length - 1 ? 'tour:' + id + ':' + (index + 1) : 'tab:tours',
        index < t.steps.length - 1 ? '下一站 ' + icon('next') : '更多行旅',
        'primary',
      ) +
      '</div>'
    panel(
      c.name,
      '第 ' + (index + 1) + ' 站 / 共 ' + t.steps.length + ' 站',
      '行旅　/　' + t.title,
      '<h3>' +
        esc(st.title) +
        '</h3><p class="tourText">' +
        esc(st.text) +
        '</p><p>' +
        urlLink(st.url, '本站资料') +
        '</p>' +
        pair +
        heading('行程') +
        t.steps
          .map((z, k) =>
            row(
              'tour:' + t.id + ':' + k,
              esc(z.title.split(' · ')[0]),
              k === index ? '在此' : '第 ' + (k + 1) + ' 站',
            ),
          )
          .join('') +
        rule +
        btn('city:' + st.city, '查阅城市档案', 'wide outline'),
      'tab:tours',
    )
    timeline()
    refresh()
  }
  function handle(k, v, a) {
    switch (k) {
      case 'tab':
        if (v === 'time') openEra(era?.id || resume)
        else if (v === 'tours') library()
        else return false
        break
      case 'readBoth':
        compareEpochs()
        break
      case 'dual':
        second = eras.find((o) => o.id === v && o !== era)
        close()
        map.fit()
        eraPanel()
        break
      case 'single':
        second = null
        eraPanel()
        break
      case 'swap':
        if (second) {
          const was = era
          openEra(second.id)
          second = was
          eraPanel()
        }
        break
      case 'era':
        openEra(v)
        break
      case 'jump':
        openEra(v, +a)
        break
      case 'eraIndex':
        stop()
        menu()
        break
      case 'autoplay':
        play()
        break
      case 'prior':
        openEra(era ? at(eras, selected() - 1).id : eras.at(-1).id)
        break
      case 'later':
        if (era && selected() === eras.length - 1) action('home')
        else openEra(era ? eras[selected() + 1].id : eras[0].id)
        break
      case 'present':
        action('home')
        break
      case 'spot':
        if (era) openEra(era.id, +v)
        break
      case 'route':
        if (era) openEra(era.id, -1, +v)
        break
      case 'neighbors':
        if (era && spot >= 0) neighbors()
        break
      case 'modern':
        stop()
        modern = !modern
        eraPanel()
        break
      case 'routes':
        stop()
        showRoutes = !showRoutes
        if (!showRoutes) path = -1
        eraPanel()
        break
      case 'tour':
        openTour(v, a == null ? 0 : +a)
        break
      default:
        return false
    }
    return true
  }
  document.addEventListener('keydown', (e) => {
    if (
      !era ||
      $('#modal').open ||
      e.target.matches('input,select,textarea') ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return
    if (e.key === '[' || e.key === ']') {
      e.preventDefault()
      action(e.key === '[' ? 'prior' : 'later')
    }
  })
  $('#map').addEventListener('pointerdown', stop)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  timeline()
  return {
    action: handle,
    search: historicalResults,
    render() {
      if (S.measure) {
        const m = S.measure
        footer.classList.add('annual')
        footer.innerHTML =
          '<div class="timeline-title">' +
          btn('animateYears', icon(m.playing ? 'pause' : 'play') + (m.playing ? '暂停' : '逐年播放')) +
          '<small>' +
          esc(m.name) +
          '</small></div><div class="chronobox"><div class="families"><span>年度数据 · ' +
          (m.level === 'city' ? '地区' : '省级') +
          '</span><span>灰色区域缺少可比数据</span></div><div id="ruler">' +
          m.rows
            .map((y) =>
              btn(
                'year:' + y,
                '<span>' + y + ' 年</span><small>' + (y === 2020 ? '七普' : '年度公报') + '</small>',
                m.year === y ? 'active' : '',
              ),
            )
            .join('') +
          '</div></div><div class="indexButton">' +
          btn('tab:time', icon('clock') + ' 历代中国') +
          '</div>'
        const el = $('#ruler'),
          node = $('#ruler .active')
        if (node) el.scrollLeft = node.offsetLeft - el.clientWidth / 2 + node.clientWidth / 2
      } else if (footer.classList.contains('annual')) timeline()
    },
    reset() {
      stop()
      era = null
      second = null
      tour = null
      spot = path = -1
      S.era = null
      S.paintEra = null
      document.body.classList.remove('ancient')
      timeline()
    },
    sources() {
      return (
        heading('历史地理与导览') +
        '<p>' +
        esc(meta.note) +
        ' ' +
        esc(meta.chronology) +
        ' 各时期的资料链接见对应页面底部。共 ' +
        eras.length +
        ' 个观察年份，' +
        Object.keys(refs).length +
        ' 条参考来源。可用 [ 和 ] 切换时期。</p>'
      )
    },
    save(q) {
      if (era) {
        q.set('era', era.id)
        if (second) q.set('other', second.id)
        if (spot >= 0) q.set('spot', spot)
        if (path >= 0) q.set('path', path)
        if (modern) q.set('modern', '1')
        if (!showRoutes) q.set('routes', '0')
      }
      if (tour) {
        q.set('tour', tour.id)
        q.set('step', step)
      }
    },
    restore(q) {
      if (q.has('era')) {
        openEra(
          q.get('era'),
          q.has('spot') ? +q.get('spot') : -1,
          q.has('path') ? +q.get('path') : -1,
          false,
          q.has('view'),
        )
        if (era) {
          second = eras.find((o) => o.id === q.get('other') && o !== era)
          modern = q.get('modern') === '1'
          showRoutes = q.get('routes') !== '0'
          eraPanel()
        }
      } else if (q.has('tour')) openTour(q.get('tour'), +q.get('step'), q.has('view'))
    },
  }
}
