// Orthographic cutaway. The illustration and picking buffer are built once,
// independently of the flight renderer, and discarded when the atlas closes.
const W = 760,
  H = 604,
  CX = W / 2,
  CY = H / 2,
  R = 257
// Keep full detail on HiDPI displays. A smaller backing store on a 1x
// display still supersamples the largest CSS size by a factor of 1.4.
const resolution = window.devicePixelRatio > 1.4 ? 1 : 0.75
const TAU = Math.PI * 2
const tilt = -0.255
const cos = Math.cos(tilt),
  sin = Math.sin(tilt)
const clamp = (v) => Math.max(0, Math.min(v, 1))
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const km = (n) =>
  n.toLocaleString('zh-CN', {
    maximumFractionDigits: n < 1 ? 3 : n < 100 ? 2 : n < 1000 ? 1 : 0,
  })

function noiseField() {
  const grid = new Float32Array(256 * 256)
  let seed = 113
  for (let i = 0; i < grid.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    grid[i] = seed / 4294967296 - 0.5
  }
  return (x, y) => {
    const u = Math.floor(x),
      v = Math.floor(y)
    let a = x - u,
      b = y - v
    a *= a * (3 - 2 * a)
    b *= b * (3 - 2 * b)
    const i = u & 255,
      j = (u + 1) & 255,
      k = (v & 255) << 8,
      l = ((v + 1) & 255) << 8
    return (grid[i + k] * (1 - a) + grid[j + k] * a) * (1 - b) + (grid[i + l] * (1 - a) + grid[j + l] * a) * b
  }
}

function readTexture(image) {
  if (!image?.width) return null
  const map = document.createElement('canvas')
  map.width = 1024
  map.height = 512
  const ctx = map.getContext('2d')
  ctx.drawImage(image, 0, 0, 1024, 512)
  return ctx.getImageData(0, 0, 1024, 512).data
}

// Reserve some radial space for otherwise subpixel layers. All labels and
// numeric readings still use the original physical depth, never this mapping.
function radialLayout(layers) {
  const sizes = layers.map((layer, i) => {
    const span = (layers[i + 1]?.start ?? 1) - layer.start
    return Math.max(i === layers.length - 1 ? 0.205 : 0.12, Math.sqrt(span))
  })
  const sum = sizes.reduce((a, b) => a + b)
  const radii = [1]
  for (const size of sizes) radii.push(radii.at(-1) - size / sum)
  radii[radii.length - 1] = 0
  return radii
}

function renderSection(body, layers, radii, image) {
  const tex = readTexture(image)
  const noise = noiseField()
  const tint = rgb(body.color)
  const colors = layers.map((layer) => rgb(layer.color))
  const fluid = layers.map((layer) => /氢|气|海洋|水层|流体|液|熔融|云|雾/.test(layer.name + layer.material))
  const saturn = body.id === 'saturn'
  const giant = body.type.includes('巨')
  const longitude = body.id === 'earth' ? 0.66 : body.id === 'jupiter' ? 0.57 : 0.43
  const core = colors.length - 1
  const seam = Math.max(0.27, radii[core] + 0.024)
  const slope = Math.sqrt(1 - seam * seam) / seam
  const cut = new ImageData(W * resolution, H * resolution)
  const out = cut.data
  const hit = new Int8Array(cut.width * cut.height).fill(-1)
  for (let j = 0; j < cut.height; j++) {
    for (let i = 0; i < cut.width; i++) {
      const index = i + j * cut.width,
        p = index * 4
      const x = ((i + 0.5) / resolution - CX) / R,
        y = ((j + 0.5) / resolution - CY) / R
      const u = x * cos + y * sin,
        v = y * cos - x * sin
      const d2 = x * x + y * y
      const d = Math.sqrt(d2)
      if (d > 1) {
        const glow = Math.exp((1 - d) * 18) * (0.28 - 0.105 * x - 0.07 * y)
        out[p] = 77
        out[p + 1] = 160
        out[p + 2] = 252
        out[p + 3] = glow * 255
        continue
      }
      // A ray hits the near surface, one of two cut planes or the
      // exposed rounded core. Their common coordinate is the true radius.
      const z = Math.sqrt(1 - d2)
      const plane = Math.max(-slope * u, 0.403 * u)
      if (plane >= z) {
        hit[index] = 0
        const tx = Math.floor(1024 * (longitude + Math.atan2(u, z) / TAU)) & 1023
        const ty = Math.min(511, Math.floor(512 * (0.5 + Math.asin(v) / Math.PI)))
        const k = 4 * (tx + ty * 1024)
        let light = 0.18 + 1.04 * Math.pow(Math.max(0, 0.51 * z - 0.618 * x - 0.55 * y), 0.74)
        if (body.id === 'sun') light = 1.28
        if (saturn && v > 0.11 && v < 0.25) light *= 0.73
        const rim = Math.pow(1 - z, 3.1) * (giant || body.id === 'earth' ? 112 : 37)
        const litEdge = Math.max(0, 1 - (plane - z) * 38) * 50
        for (let c = 0; c < 3; c++) {
          out[p + c] = (tex ? tex[k + c] : tint[c]) * light + rim * (0.45 + 0.31 * c) + litEdge
        }
      } else {
        const r = Math.sqrt(d2 + plane * plane)
        let n = 0
        while (n < core && radii[n + 1] > r) n++
        if (d < radii[core]) n = core
        hit[index] = n
        const size = radii[n] - radii[n + 1]
        const t = (r - radii[n + 1]) / size
        const a = noise(x * 6, y * 6)
        const b = noise(x * 26 + 3 * a, y * 26 - 4 * a)
        const f = noise(x * 96, y * 96)
        const turbulence = a + 0.55 * b + 0.29 * f + 0.11 * noise(x * 300, y * 300)
        let shade, sparkle
        if (n === core) {
          const cr = radii[core]
          const cz = Math.sqrt(Math.max(0, 1 - d2 / (cr * cr)))
          const diffuse = Math.max(0, (-0.48 * x) / cr - (0.62 * y) / cr + 0.59 * cz)
          shade = 0.54 + 0.6 * diffuse + 0.3 * turbulence
          sparkle = Math.pow(diffuse, 13) * 80 + 96 * Math.pow(1 - cz, 3)
        } else {
          const wave = Math.sin(112 * r + 14 * turbulence + n)
          const detail = fluid[n] ? 0.104 * wave + 0.14 * turbulence : 0.32 * turbulence + 0.07 * f
          // Raised lips, cast shadow in each groove and a lit far wall.
          const contact = Math.exp(-t * 7)
          const lip = Math.exp((t - 1) * 17)
          const cavity = u < 0 ? 0.39 + 0.28 * t : 0.96 - 0.46 * Math.exp(-u * 8)
          shade = cavity * (1.14 - 0.34 * y - 0.23 * x + detail - 0.39 * contact - 0.22 * lip)
          sparkle = 103 * lip + 28 * Math.max(0, 1 - t * 25)
          if (n === core - 1) sparkle += 54 * Math.exp(-(d - radii[core]) * 25)
        }
        for (let c = 0; c < 3; c++) out[p + c] = colors[n][c] * shade + sparkle
      }
      out[p + 3] = 255
    }
  }
  return { cut, hit, seam }
}

function drawGrid(ctx, saturn, seam) {
  ctx.save()
  ctx.translate(CX, CY)
  ctx.strokeStyle = '#88daf640'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(0, 0, R + 18, 0, TAU)
  ctx.stroke()
  for (let i = 0; i < 120; i++) {
    ctx.rotate(TAU / 120)
    ctx.beginPath()
    ctx.moveTo(R + 19, 0)
    ctx.lineTo(R + (i % 10 ? 24 : 35), 0)
    ctx.strokeStyle = i % 10 ? '#9fdef979' : '#9fdef9d0'
    ctx.stroke()
  }
  if (saturn) {
    // Omit the arc in front of the open section to keep the cut visible.
    ctx.rotate(tilt)
    ctx.scale(1, 0.243)
    ctx.lineWidth = 1.7
    for (let r = 289; r < 390; r++) {
      const opacity = r < 308 ? 0.28 : r < 342 ? 0.85 : r < 351 ? 0.1 : r < 380 ? 0.64 : 0.15
      const k = Math.cos(r * 8.41) * 0.115 + Math.sin(r * 0.22) * 0.078
      // Intersect each ring with the outline of the cut wall in projection.
      const b = 0.243 * 0.243
      const tangent = (q) => Math.acos(Math.sqrt(((R / r) ** 2 - b) / (1 / (q * q) - b)))
      ctx.beginPath()
      ctx.ellipse(0, 0, r, r, 0, Math.PI - tangent(seam), Math.PI + tangent(1))
      ctx.strokeStyle = 'rgba(235,205,160,' + Math.max(0, opacity + k) + ')'
      ctx.stroke()
      ctx.beginPath()
      const edge = tangent(1)
      ctx.ellipse(0, 0, r, r, 0, -edge, edge)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function markLayer(ctx, index, radii) {
  const inside = radii[index + 1],
    outside = radii[index]
  const core = !inside
  const radius = (Math.max(inside, radii.at(-2) / 0.9275) + outside) / 2
  ctx.save()
  ctx.translate(CX, CY)
  ctx.rotate(tilt)
  ctx.strokeStyle = '#f3ffffee'
  ctx.lineWidth = 2
  ctx.shadowBlur = 5
  ctx.shadowColor = '#001a3e'
  ctx.beginPath()
  if (core) ctx.arc(0, 0, outside * R, 0, TAU)
  else {
    ctx.ellipse(0, 0, outside * R * 0.9275, outside * R, 0, -1.44, 1.44)
    if (index === radii.length - 3) {
      ctx.moveTo(inside * R, 0)
      ctx.arc(0, 0, inside * R, 0, TAU)
    } else {
      ctx.moveTo(inside * R * 0.9275 * Math.cos(-1.44), inside * R * Math.sin(-1.44))
      ctx.ellipse(0, 0, inside * R * 0.9275, inside * R, 0, -1.44, 1.44)
    }
  }
  ctx.stroke()
  ctx.translate(core ? 0 : radius * R * 0.9275, 0)
  ctx.beginPath()
  ctx.arc(0, 0, 11, 0, TAU)
  ctx.fillStyle = '#051625cc'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, 4, 0, TAU)
  ctx.fillStyle = '#a1f9ff'
  ctx.fill()
  ctx.restore()
}

export function showAtlas(container, body, profile, activeLayer, scanned = new Set(), travel) {
  const { layers, radius, summary } = profile
  const giant = body.type.includes('巨')
  const radii = radialLayout(layers)
  const from = (i) => {
    const d = (layers[i]?.start ?? 1) * radius
    return (body.id === 'sun' ? (d < 0 ? '光球上 ' : '光球下 ') : '') + km(Math.abs(d))
  }
  const abort = new AbortController()
  const options = { signal: abort.signal }
  const root = document.createElement('div')
  root.className = 'atlas'
  root.innerHTML = `
    <div class="atlas-overview">
      <p class="atlas-summary">${summary}</p>
      <p class="atlas-air"><span>大气</span> ${profile.air}</p>
    </div>
    <div class="atlas-layout">
      <figure class="atlas-figure">
        <canvas width="${W * resolution}" height="${H * resolution}" role="img" aria-label="${body.name}的内部剖面，可点选不同层级查看组成"></canvas>
        <figcaption>半径 ${km(radius)} km <span>示意图 · 非等比例</span></figcaption>
      </figure>
      <div class="atlas-list">
        <div class="atlas-heading"><span>选择层级</span><span>已扫描 ${scanned.size} / ${layers.length}</span></div>
        <div class="atlas-buttons">
          ${layers
            .map(
              (layer, i) => `
            <button type="button" style="--stone:${layer.color}">
              <span class="atlas-swatch"></span>
              <span>${layer.name}</span>
              ${i === activeLayer ? '<span class="atlas-here">当前</span>' : ''}
              <span class="atlas-from">${from(i)} km</span>
              <span class="atlas-check" aria-label="${scanned.has(i) ? '已扫描' : '未扫描'}">${scanned.has(i) ? '✓' : ''}</span>
            </button>`,
            )
            .join('')}
        </div>
        ${
          travel
            ? `<button type="button" class="atlas-launch">${body.id === 'sun' ? '进入太阳' : giant ? '进入大气' : '启动地层探针'}
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
        </button>`
            : ''
        }
      </div>
    </div>
    <div class="atlas-readout" aria-live="polite"></div>
`
  container.replaceChildren(root)
  const canvas = root.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  ctx.scale(resolution, resolution)
  const buttons = [...root.querySelectorAll('.atlas-buttons button')]
  const readout = root.querySelector('.atlas-readout')
  let selected = layers[activeLayer] ? activeLayer : 0
  let chart

  function paint() {
    if (!chart) return
    ctx.putImageData(chart.cut, 0, 0)
    drawGrid(ctx, body.id === 'saturn', chart.seam)
    markLayer(ctx, selected, radii)
  }
  function select(index) {
    selected = index
    const layer = layers[index]
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)))
    readout.innerHTML = `
      <div class="atlas-title">
        <b>${layer.name}</b>
        <span class="atlas-evidence">${layer.confidence}</span>
        <span class="atlas-depth">深度约 ${from(index)} – ${from(index + 1)} km</span>
      </div>
      <div class="atlas-material">${layer.material}</div>
      <p>${layer.description}</p>`
    paint()
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i), options))
  canvas.addEventListener(
    'click',
    (e) => {
      if (!chart) return
      const rect = canvas.getBoundingClientRect()
      const px = Math.floor((canvas.width * (e.clientX - rect.left)) / rect.width)
      const py = Math.floor((canvas.height * (e.clientY - rect.top)) / rect.height)
      const index = chart.hit[px + py * canvas.width]
      if (index >= 0) select(index)
    },
    options,
  )
  root.querySelector('.atlas-launch')?.addEventListener('click', () => travel(), options)

  function render(image) {
    chart = renderSection(body, layers, radii, image)
    paint()
  }
  select(selected)
  const image = body.mesh?.children?.[0]?.material?.uniforms?.albedo?.value?.image
  if (image) render(image)
  else {
    const map = new Image()
    map.addEventListener('load', () => render(map), options)
    map.addEventListener('error', () => render(null), options)
    map.src = './assets/planets/' + body.id + '.jpg'
  }
  return () => {
    abort.abort()
    chart = null
    canvas.width = canvas.height = 1
  }
}
