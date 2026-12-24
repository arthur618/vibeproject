import { createSolarFlight } from './solar.js'
import { MathUtils } from 'three'
import { createAbyss } from './abyss.js'
import { createProbe } from './probe.js'
import { $, notice, label, button } from './hud.js'

const { clamp, damp } = MathUtils
// Display distance intentionally expands very thin atmospheric layers. Only
// the piecewise conversion to the profile's coordinates is in kilometres.
export function scaleFor(body, profile) {
  const layers = profile.layers
  const controls =
    body.id === 'sun'
      ? [0, 0.15, 0.25, 0.4, 0.62, 0.84]
      : body.region
        ? layers.map((_, i) => i / layers.length)
        : [0, 0.15, 0.35, 0.56, 0.84]
  const starts = layers.map((l) => l.start)
  controls.push(1)
  starts.push(1)
  return {
    controls,
    read(value) {
      const depth = clamp(value, 0, 1)
      const i = Math.max(
        0,
        controls.findLastIndex((v) => v <= depth && v < 1),
      )
      const t = (depth - controls[i]) / (controls[i + 1] - controls[i])
      const fraction = MathUtils.lerp(starts[i], starts[i + 1], t)
      return { i, layer: layers[i], fraction, km: fraction * profile.radius }
    },
  }
}

export function createDescent(body, profile, sampled, save) {
  const solar = body.id === 'sun'
  const giant = !body.region && !solar
  const world = solar ? createSolarFlight() : giant ? createAbyss(body) : createProbe(body, profile)
  const { controls, read } = scaleFor(body, profile)
  const nodes = profile.layers.map((layer, i) => {
    const b = document.createElement('button')
    b.style.setProperty('--rock', layer.color)
    b.innerHTML = '<i></i><span>' + layer.name + '</span>'
    b.title = '自动前往 · ' + layer.name
    b.setAttribute('aria-label', b.title)
    b.onclick = () => navigate(i)
    return b
  })
  const rail = $('strata')
  rail.replaceChildren(...nodes)
  let x = 0,
    z = 0,
    depth = 0,
    sink = 0,
    thrust = 0,
    goal = null,
    time = 0,
    exitHold = 0,
    progress = 0,
    scanning = false
  let current = read(0)
  const finish = nodes.length
  const origin = solar ? '光球' : giant ? '参考面' : '表面'
  const finishButton = document.createElement('button')
  finishButton.innerHTML = '<i></i><span>星心</span>'
  finishButton.title = '自动前往星心'
  finishButton.onclick = () => navigate(finish)
  rail.append(finishButton)
  function navigate(index) {
    if (index === null || index < 0 || index > finish) return
    scanning = false
    goal = index
    notice('自动导航 · ' + (index === finish ? '星心' : profile.layers[index].name) + '　手动升降可接管')
  }
  function next() {
    for (let step = 1; step < nodes.length; step++) {
      const n = (current.i + step) % nodes.length
      if (!sampled.has(n)) return n
    }
    return finish
  }
  function interact() {
    if (goal !== null) {
      goal = null
      return
    }
    if (scanning) return
    if (!sampled.has(current.i)) {
      progress = 0
      scanning = true
      sink = 0
    } else if (sampled.size === finish && depth >= 1) {
      return 'exit'
    } else navigate(next())
  }
  function update(dt, input) {
    time += dt
    const { yaw, pitch, boost, forward, vertical, level } = input
    const acceleration = boost ? 2.6 : 1
    // Holding the level control allows horizontal surveying at any depth.
    const steer = vertical || forward
    if (steer || level) goal = null
    const requested = level ? 0 : vertical || forward * (1 - Math.sin(pitch) * 0.68)
    const guided = goal !== null
    const dest = guided ? (goal === finish ? 1 : (controls[goal] + controls[goal + 1]) * 0.5) : depth
    const sign = Math.sign(dest - depth)
    const motor = guided ? sign : requested
    sink = damp(sink, scanning || level ? 0 : motor * acceleration * (guided ? 0.119 : 0.045), 7, dt)
    if (level) sink = 0
    const oldDepth = depth
    depth = clamp(depth + sink * dt, 0, 1)
    if (guided && (dest - depth) * sign <= 0.0001) {
      depth = dest
      sink = 0
      goal = null
    }
    if (depth === 0 || depth === 1) sink = 0
    exitHold = depth === 0 && requested < -0.3 && !scanning && !guided ? exitHold + dt : 0
    const old = current.i
    current = read(depth)
    if (depth === 1 && oldDepth < 1) {
      notice(body.name + ' · 抵达星心　按 S 上浮或按 R 返回轨道')
    } else if (old !== current.i && !guided) {
      notice(current.layer.name + ' · ' + current.layer.material)
    }
    if (scanning) {
      progress = Math.min(1, progress + dt / 1.35)
      if (progress === 1) {
        sampled.add(current.i)
        save()
        scanning = false
        notice(
          sampled.size === finish
            ? body.name + ' · 全部层位采样完成！'
            : '已记录 · ' + current.layer.material + '　按 C 查看剖面',
        )
      }
    }
    thrust = damp(thrust, (guided ? 1 : forward) * acceleration * 25, 5, dt)
    const shear = giant
      ? (1 - MathUtils.smoothstep(depth, 0.25, 0.59)) * (body.id === 'neptune' ? 1.6 : 1)
      : 0
    const drift = shear * (2 + 1.9 * Math.sin(time * 0.87))
    x += (Math.sin(yaw) * thrust + drift) * dt
    z -= Math.cos(yaw) * thrust * dt
    const wobble = shear * (Math.sin(time * 3.4) * 0.006 + Math.sin(time * 5.31) * 0.003)
    world.update(dt, {
      ...input,
      depth,
      x,
      z,
      pitch: pitch + wobble,
      scan: scanning,
      layer: current.i,
      controls,
    })
    return {
      speed: Math.hypot(thrust, drift, sink * 1250),
      surfaceReached: exitHold > 0.7,
      roll: wobble * 3.5,
      descending: sink,
      scan: scanning,
    }
  }
  function hud() {
    const { i, layer, km } = current
    const depthKm = Math.abs(km).toLocaleString('en-US', { maximumFractionDigits: km < 10 ? 2 : 1 })
    label(
      'mode',
      scanning
        ? '光谱扫描'
        : goal !== null
          ? '自动导航'
          : sink > 0.001
            ? '下潜中'
            : sink < -0.001
              ? '上浮中'
              : '定深巡航',
    )
    label('caption', body.name + ' · ' + (solar ? '恒星探测' : giant ? '深潜模拟' : '地层探针'))
    label('name', layer.name)
    label('en', '')
    label('kind', layer.confidence)
    label('distance', origin + (km < 0 ? '上 ' : '下 ') + depthKm + ' km')
    label('matter', layer.material)
    label('reading', layer.description)
    label('count', '已采样 ' + sampled.size + ' / ' + nodes.length)
    label('depthCaption', exitHold > 0 ? '正在返航' : depth >= 1 ? '已抵达星心' : '点击层位导航')
    $('plumb').style.setProperty('--d', depth * 100 + '%')
    nodes.forEach((n, index) => {
      n.classList.toggle('here', i === index && depth !== 1)
      n.classList.toggle('sampled', sampled.has(index))
      n.classList.toggle('chosen', index === goal)
    })
    finishButton.classList.toggle('here', depth === 1)
    finishButton.classList.toggle('chosen', goal === finish)
    if (goal !== null) button('停止导航', 'close')
    else if (scanning) button('采样 ' + Math.round(progress * 100) + '%', 'scan')
    else if (!sampled.has(i)) button('光谱采样', 'scan')
    else if (sampled.size !== finish) button('下一采样层', 'land')
    else if (depth < 1) button('前往星心', 'land')
    else button('返回轨道', 'take')
    $('action').disabled = scanning
    $('pulse').classList.toggle('active', scanning)
  }
  function dispose() {
    $('action').disabled = false
    $('pulse').classList.remove('active')
    rail.replaceChildren()
    world.dispose()
  }
  return {
    scene: world.scene,
    camera: world.camera,
    update,
    hud,
    dispose,
    interact,
    get index() {
      return current.i
    },
  }
}
