import { landform } from './surface-terrain.js'
// Four view directions around a single volcanic dome. A slow or interrupted
// pass can resume on the next orbit. Altitudes are relative to local terrain.
export const bearings = ['南坡', '西坡', '北坡', '东坡']
export function radarFix({ x, z, altitude }) {
  const dx = x - 30,
    dz = z + 240
  const range = Math.hypot(dx, dz)
  const sector = (Math.round((Math.atan2(-dx, dz) * 2) / Math.PI) + 4) % 4
  const hint = range < 70 ? '向外飞至 70 m' : range > 280 ? '接近至 280 m' : altitude < 9 ? '爬升至 9 m' : ''
  return { range, sector, hint }
}

export function radarSurvey(saved) {
  const coverage = bearings.map((_, i) => Number(Array.isArray(saved) && saved.includes(i)))
  return {
    coverage,
    count: () => coverage.filter((n) => n === 1).length,
    sample(state, dt) {
      const { sector, hint } = radarFix(state)
      if (hint || coverage[sector] === 1) return
      coverage[sector] = Math.min(1, coverage[sector] + dt / 1.2)
      if (coverage[sector] === 1) return bearings[sector]
    },
  }
}

// Shaded relief with a moving range pulse, a contour every five local
// metres and a segmented survey ring that fills as coverage accumulates.
export const radarImage = `
  if (radar > .001) {
    vec2 sectorPos=wp.xz-vec2(30.,-240.);
    float range=length(sectorPos);
    float a=atan(-sectorPos.x,sectorPos.y);
    float index=mod(floor(a*.63662+.5)+4.,4.);
    float filled=coverage[int(index)];
    float slope=clamp(.5+.5*dot(N,normalize(vec3(-.72,.17,.62))),.0,1.);
    float backscatter=(.36+1.3*slope*slope)*(.63+.45*grain.g+.22*rock.b);
    float heightCode=smoothstep(-14.,61.,wp.y);
    vec3 echo=mix(vec3(.003,.023,.085),vec3(.017,.34,.42),smoothstep(.0,.64,heightCode));
    echo=mix(echo,vec3(.94,.45,.12),smoothstep(.61,.91,heightCode))*backscatter;
    float level=wp.y*.2;
    float fw=clamp(fwidth(level),.025,.49);
    float contour=(1.-smoothstep(.01,.01+fw,abs(fract(level+.5)-.5)))*(1.-smoothstep(.16,.49,fw));
    echo+=vec3(.23,.84,1.)*(.025+.22*contour);
    float pulse=mod(time*87.,420.);
    float gap=length(wp.xz-cameraPosition.xz)-pulse;
    echo+=vec3(.31,.98,1.)*(.8*exp(-abs(gap)*.84)+.18*exp(-abs(gap)*.062));
    float rim=(1.-smoothstep(.5,1.8,abs(range-89.)))*smoothstep(.06,.19,abs(cos(2.*a)));
    echo+=mix(vec3(.13,.29,.42),vec3(.36,1.,.74),filled)*rim;
    echo=mix(echo,vec3(.002,.019,.046),smoothstep(240.,515.,dist));
    color=mix(color,echo,radar);
  }
`

// Draw the acquired sectors from the same seeded elevation field as the
// flight. No static map or external imagery is used for unexplored slopes.
let relief
export function radarChart(survey, onVisit, action) {
  const section = document.createElement('section')
  section.id = 'venusLog'
  const canvas = document.createElement('canvas')
  const size = 192
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const picture = ctx.createImageData(size, size)
  if (!relief) {
    let seed = 1
    for (const char of 'venus') seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0
    const height = landform(seed % 253, false, true, -999, 'venus')
    relief = Float32Array.from({ length: size * size }, (_, k) =>
      height(30 + ((k % size) - 96) * 1.52, -240 + (Math.floor(k / size) - 96) * 1.52),
    )
  }
  for (let k = 0; k < relief.length; k++) {
    const x = (k % size) - 96,
      z = Math.floor(k / size) - 96
    const sector = (Math.round((Math.atan2(-x, z) * 2) / Math.PI) + 4) % 4
    const h = relief[k],
      g = relief[k + size] ?? h
    const shade = Math.min(1.6, Math.max(0.3, 0.86 + (h - g) * 0.22))
    const level = Math.min(1, Math.max(0, (h + 8) / 65))
    const known = survey.coverage[sector] === 1
    const edge = Math.abs(x) === Math.abs(z)
    const contour = Math.floor(h / 7) !== Math.floor(g / 7) ? 23 : 0
    const grid = x % 24 === 0 || z % 24 === 0 ? 10 : 0
    const rgb = known
      ? [15 + 218 * level ** 3, 63 + 130 * level, 100 + 52 * level - 83 * level ** 3]
      : [8, 20, 34]
    for (let i = 0; i < 3; i++)
      picture.data[4 * k + i] = edge ? 107 : known ? rgb[i] * shade + contour : rgb[i] + grid
    picture.data[4 * k + 3] = 255
  }
  ctx.putImageData(picture, 0, 0)
  ctx.fillStyle = 'white'
  ctx.font = 'bold 14px sans-serif'
  ctx.fillText('↑ 北', 8, 19)
  const button = document.createElement('button')
  const title = document.createElement('b')
  title.textContent = '金星 · 穹丘测绘　' + survey.count() + ' / 4'
  const list = document.createElement('span')
  for (const [i, name] of bearings.entries()) {
    const item = document.createElement('small')
    item.textContent = (survey.coverage[i] === 1 ? '✓ ' : '○ ') + name
    list.append(item)
  }
  const note = document.createElement('span')
  note.textContent =
    (survey.count() === 4
      ? '回波拼出了中央凹陷和环状陡崖。金星的陡边穹丘可能由黏稠熔岩形成。'
      : '在四面山坡外各开雷达 1.2 秒，逐段拼出高程图。') +
    action +
    '。'
  button.append(canvas, title, list, note)
  button.onclick = onVisit
  section.append(button)
  return section
}
