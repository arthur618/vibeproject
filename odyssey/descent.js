import { arcs, auroraCourse } from './aurora-flight.js'
import { auroraField } from './aurora.js'
import { polarTracers } from './polar-tracers.js'
import { polarCourse, zones } from './polar-flight.js'
import { diamondRain } from './diamond-rain.js'
import { diamondCourse, rising, bandAt, showers, halfWidth } from './diamond-flight.js'
import { lightCourse, solarLayers } from './light-flight.js'
import { lightTrace } from './light-trace.js'
import { lightningCourse } from './storm-chase.js'
import { solarGates, solarAltitude, solarDepthSpan, crossing, solarCourse } from './solar-route.js'
import { createSolarFlight } from './solar.js'
import { MathUtils } from 'three'
import { stormCourse, stormNotes, stormPosition } from './storms.js'
import { createAbyss, stormSites } from './abyss.js'
import { coreCourse } from './core-flight.js'
import { createProbe } from './probe.js'
import { $, notice, label, button } from './hud.js'

const { clamp, damp } = MathUtils
// Display distance intentionally expands very thin atmospheric layers. Only
// the piecewise conversion to the profile's coordinates is in kilometres.
export function scaleFor(body, profile) {
  const layers = profile.layers
  const controls =
    body.id === 'sun'
      ? [...solarLayers]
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

export function createDescent(
  body,
  profile,
  sampled,
  save,
  sightings = new Set(),
  passes = new Set(),
  cores = new Set(),
  album = null,
  diamonds = new Set(),
  polarLog = new Set(),
  auroraLog = new Set(),
) {
  const solar = body.id === 'sun'
  const giant = !body.region && !solar
  const world = solar ? createSolarFlight() : giant ? createAbyss(body) : createProbe(body, profile)
  const trace = solar ? lightTrace(world.scene) : null
  const site = stormSites[body.id]
  const core = world.core
  const neptune = body.id === 'neptune'
  const rain = neptune ? diamondRain(world.scene) : null
  const jupiter = body.id === 'jupiter'
  const polar = body.id === 'saturn' ? polarTracers(world.scene, site) : null
  const aurora = body.id === 'uranus' ? auroraField(world.scene, site) : null
  const field = polar || aurora
  const hasChase = !!(field || jupiter || solar || neptune)
  const touch = globalThis.matchMedia?.('(pointer: coarse)').matches
  let polarRise = 0
  let chase = null,
    slow = false,
    elapsed = 0
  let cruise = null
  const coreRange = () => Math.hypot(core.x - x, core.z - z, 1250 * (1 - depth))
  const nearCore = () => giant && (!!cruise || (!route && !chase && depth >= 0.45))
  const stormName = stormNotes[body.id]?.[0]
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
  let route = null,
    exposure = 0
  let guide = null,
    phase = '',
    flashTime = Infinity,
    nextArch = 0,
    heading = 0,
    launchPitch = 0
  let pose = site ? stormPosition(site, 0, 0, 0, 0) : null
  function cancelStorm() {
    if (route || cruise || chase) {
      chase = null
      slow = false
      cruise = null
      route = null
      guide = null
      phase = ''
      sink = 0
      thrust = 0
    }
  }
  function releaseTracers() {
    const id = polar.launch(x, z, depth, heading, launchPitch)
    if (id === undefined) return
    if (!polarLog.has(id)) {
      polarLog.add(id)
      save()
      notice(
        zones[id].name +
          ' · 风标已记录　' +
          polarLog.size +
          ' / 3' +
          (polarLog.size === 3 ? '　查看藏品' : ''),
      )
    }
    hud()
  }
  function energize() {
    const id = aurora.zone(x, z, depth, polarRise)
    if (!aurora.launch(id, world.camera)) return
    if (!auroraLog.has(id)) {
      auroraLog.add(id)
      save()
      notice(
        arcs[id].name +
          ' · 光幕已记录　' +
          auroraLog.size +
          ' / 3' +
          (auroraLog.size === 3 ? (touch ? ' · 点藏品查看' : ' · J 查看藏品') : ''),
      )
    }
    hud()
  }
  function toggleChase() {
    if (field || neptune || solar) {
      if (scanning) return
      const stop = !!chase
      cancelStorm()
      goal = null
      if (stop) notice('已切回手动驾驶')
      else if (aurora) {
        elapsed = 0
        chase = auroraCourse(site, x, z, depth, polarRise)
        phase = '追逐极光'
        notice(touch ? '靠近光幕时点激发光幕 · 可慢镜观测' : 'F 激发光幕 · T 慢镜观测 · 移动接管')
      } else if (polar) {
        elapsed = 0
        chase = polarCourse(site, x, z, depth, polarRise)
        phase = '六角追风'
        notice(touch ? '分区投放风标 · 点慢镜观测' : 'F 投放风标 · T 慢镜观测 · 移动接管')
      } else if (neptune) {
        elapsed = 0
        chase = diamondCourse(x, z, depth)
        phase = chase.outbound ? '上浮至云顶' : '潜入钻石雨'
        notice('钻石雨假说 · ' + (touch ? '点慢镜观测，晶雨中点捕获' : 'T 慢镜观测，晶雨中按 F 捕获'))
      } else {
        elapsed = 0
        chase = lightCourse(x, z, depth)
        phase = chase.outbound ? '追光升空' : '潜入日心'
        notice(phase + (touch ? ' · 点拍摄留影，可慢镜观测' : ' · F 拍摄，T 慢镜观测，移动接管'))
      }
      hud()
      return
    }
    if (!jupiter || scanning || cruise || depth > 0.16) return
    const stop = !!chase
    cancelStorm()
    goal = null
    if (!stop) {
      elapsed = 0
      chase = lightningCourse(site, x, z, depth)
      phase = '追逐闪电'
      notice(touch ? '点慢镜观测放慢闪电 · 拖动接管' : '追逐闪电 · T 慢镜观测，移动接管')
    } else notice('已切回手动驾驶')
    hud()
  }
  function slowStorm() {
    if (field && !chase && !cruise && !scanning && goal === null)
      return aurora ? energize() : releaseTracers()
    if (!chase) return
    slow = !slow
    hud()
  }
  if (hasChase) {
    $('chase').onclick = toggleChase
    $('slowStorm').onclick = slowStorm
  }
  function toggleCore(direct = false) {
    if (!giant || scanning) return
    const stop = !!cruise
    cancelStorm()
    goal = null
    if (stop) notice('已切回手动驾驶')
    else {
      cruise = coreCourse(core, x, z, depth, direct)
      phase = direct ? '星心导航' : '深层进场'
      notice(phase + ' · 移动或拖动画面即可接管')
    }
    hud()
  }
  function toggleStorm() {
    if (nearCore()) return toggleCore()
    if ((!site && !solar) || scanning) return
    if (route || chase) {
      cancelStorm()
      notice('已切回手动驾驶')
    } else if (solar) {
      goal = null
      route = 'solar'
      guide = solarCourse(x, z, depth)
      nextArch = 0
      notice('日珥穿行 · 移动或拖动画面即可接管')
    } else {
      goal = null
      route = pose.inside ? 'out' : 'in'
      notice(route === 'out' ? '上浮至云顶 · 可随时接管' : '飞向' + stormName + ' · 移动或拖动画面即可接管')
    }
    hud()
  }
  if (site || solar) {
    $('storm').onclick = toggleStorm
    $('storm').classList.toggle('solar', solar)
  }
  const finish = nodes.length
  const origin = solar ? '光球' : giant ? '参考面' : '表面'
  const finishButton = document.createElement('button')
  finishButton.innerHTML = '<i></i><span>星心</span>'
  finishButton.title = '自动前往星心'
  finishButton.onclick = () => navigate(finish)
  rail.append(finishButton)
  function navigate(index) {
    if (index === null || index < 0 || index > finish) return
    cancelStorm()
    scanning = false
    if (giant && index === finish) return toggleCore(true)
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
    if (aurora && chase) return energize()
    if (polar && chase) return releaseTracers()
    if (neptune && chase) {
      if (diamonds.size === showers.length) return 'journal'
      const band = bandAt(depth)
      if (band < 0 || diamonds.has(band)) return
      diamonds.add(band)
      rain.capture()
      save()
      notice(
        '已捕获 · ' +
          showers[band].name +
          '　' +
          diamonds.size +
          ' / 3' +
          (diamonds.size === 3 ? '　查看藏品' : ''),
      )
      hud()
      return
    }
    if (solar && chase && album) return 'capture'
    cancelStorm()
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
    let { yaw, pitch } = input
    const { boost, forward, vertical, level } = input
    const acceleration = boost ? 2.6 : 1
    // Holding the level control allows horizontal surveying at any depth.
    const steer = vertical || forward
    if (steer || level) goal = null
    if (steer || level || input.turning || boost) cancelStorm()
    const frameDt = dt
    if (slow) dt /= 6
    time += dt
    const frame = chase?.(dt, yaw, pitch, input.aspect) ?? cruise?.(dt, yaw, pitch, input.aspect ?? 1)
    const oldRise = polarRise
    if (field) polarRise = frame?.polarRise ?? Math.max(0, polarRise - dt * 48)
    if (chase) elapsed = frame.time
    if (frame) phase = frame.phase
    const course =
      frame ??
      (guide
        ? guide(dt, x, z, depth, yaw, pitch)
        : route
          ? stormCourse(site, pose, yaw, pitch, depth, route === 'out', dt)
          : null)
    // The short route looks into the vortex on the way in, then tilts up
    // to show the rim instead of pointing into a solid bank of clouds.
    if (field && route && course) {
      const tilt =
        route === 'out'
          ? aurora
            ? -0.14
            : -0.49
          : 0.76 - 1.25 * MathUtils.smoothstep(pose.radius, 0.1, 0.52)
      course.pitch = damp(pitch, tilt, 2.8, dt)
    }
    if (course) {
      yaw = course.yaw
      pitch = course.pitch
    }
    const requested = level ? 0 : vertical || forward * (1 - Math.sin(pitch) * 0.68)
    const guided = goal !== null
    const dest = guided ? (goal === finish ? 1 : (controls[goal] + controls[goal + 1]) * 0.5) : depth
    const sign = Math.sign(dest - depth)
    const motor = guided ? sign : requested
    // A straight flight from the top should intersect the visible storm
    // before continuing down. Q/E remain full-speed depth controls.
    const slope =
      site && forward > 0 && !vertical
        ? MathUtils.lerp(0.0074, 0.045, MathUtils.smoothstep(depth, 0.09, 0.16))
        : solar && forward > 0 && !vertical
          ? MathUtils.lerp(0.0195, 0.045, MathUtils.smoothstep(depth, 0.135, 0.25))
          : 0.045
    sink = frame
      ? dt
        ? (frame.depth - depth) / dt
        : 0
      : damp(
          sink,
          course ? course.sink : scanning || level ? 0 : motor * acceleration * (guided ? 0.119 : slope),
          7,
          dt,
        )
    if (level) sink = 0
    const oldDepth = depth
    depth = frame?.depth ?? clamp(depth + sink * dt, 0, 1)
    if (guided && (dest - depth) * sign <= 0.0001) {
      depth = dest
      sink = 0
      goal = null
    }
    if (depth === 0 || depth === 1) sink = 0
    exitHold = depth === 0 && requested < -0.3 && !scanning && !guided ? exitHold + dt : 0
    const old = current.i
    current = read(depth)
    if (!frame && !giant && depth === 1 && oldDepth < 1) {
      notice(body.name + ' · 抵达星心　按 S 上浮或按 R 返回轨道')
    } else if (old !== current.i && !guided && !frame) {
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
            : '已记录 · ' + current.layer.material + (touch ? '　点剖面查看' : '　按 C 查看剖面'),
        )
      }
    }
    thrust = damp(thrust, (guided ? 1 : forward) * acceleration * 25, 5, dt)
    const shear = giant
      ? (1 - MathUtils.smoothstep(depth, 0.25, 0.59)) * (body.id === 'neptune' ? 1.6 : 1)
      : 0
    const wind = shear * (2 + 1.9 * Math.sin(time * 0.87))
    const drift = wind * MathUtils.smoothstep(depth, 0.095, 0.19)
    const wall = pose?.wall ?? 0
    const swirl = wall * (polar ? -7 : body.id === 'neptune' ? 11 : 7)
    const cross = pose ? swirl / Math.max(1, Math.hypot(pose.dx, pose.dz)) : 0
    const vx = frame
      ? dt
        ? (frame.x - x) / dt
        : 0
      : (course?.vx ?? Math.sin(yaw) * thrust + drift + (pose?.dz ?? 0) * cross)
    const vz = frame
      ? dt
        ? (frame.z - z) / dt
        : 0
      : (course?.vz ?? -Math.cos(yaw) * thrust - (pose?.dx ?? 0) * cross)
    let preheat = 0
    if (solar) {
      heading = yaw
      flashTime += dt
      if (!chase) phase = course?.returning ? '返回日冕' : course?.lookBack ? '回望双弧' : ''
      for (const [i, gate] of solarGates.entries()) {
        const distance = Math.hypot(gate.x - x, gate.z - z, gate.alt - solarAltitude(depth))
        preheat = Math.max(preheat, 0.4 * (1 - MathUtils.smoothstep(distance, 10, 58)))
        if (!crossing(gate, x, z, oldDepth, x + vx * dt, z + vz * dt, depth)) continue
        flashTime = 0
        nextArch = vz < 0 ? 1 : 0
        if (!passes.has(i)) {
          passes.add(i)
          save()
          if (!guide && !i && vz < 0 && !passes.has(1)) {
            const next = solarGates[1]
            const bearing = Math.round((Math.atan2(next.x - x, z - next.z) * 180) / Math.PI + 360) % 360
            notice('已记录焰桥 · 保持平飞，转至 ' + bearing + '° 飞向双弧')
          } else notice('穿越' + gate.name + ' · 已收录 ' + passes.size + ' / 2　J 查看日珥图鉴')
        }
      }
      trace(frame?.fusionTime)
      if (frame?.arrived) {
        const leaving = chase.outbound
        cancelStorm()
        notice(
          leaving
            ? '返回日冕 · ' + (touch ? '点藏品查看航拍' : 'J 查看航拍，L 穿越日珥')
            : touch
              ? '抵达日心 · 点追光升空，跟随能量返回光球'
              : '抵达日心 · H 追光升空，F 光谱采样',
        )
      } else if (course?.arrived) {
        cancelStorm()
        flashTime = 0
        notice('日珥穿行结束 · 按 W 下潜，按 F 采样')
      }
    }
    x += vx * dt
    z += vz * dt
    if (site) {
      pose = stormPosition(site, x, z, depth, yaw)
      launchPitch = pitch
      heading = yaw
      if (!cores.has(body.id) && coreRange() < core.radius * 0.36) {
        cores.add(body.id)
        save()
        notice('已穿入' + body.name + '星心 · J 查看核心图鉴')
      }
      if (frame?.arrived && chase) {
        cancelStorm()
        if (aurora)
          notice(touch ? '已恢复手动飞行 · 点追逐极光可再飞' : '已恢复手动飞行 · H 重飞，J 查看光幕')
        else if (polar) notice(touch ? '已抵达风眼 · 点返回云顶' : '已抵达风眼 · L 返回云顶，B 深入星心')
        else if (neptune)
          notice(
            depth === 0
              ? '已返回云顶 · 可再次潜航'
              : touch
                ? '抵达星心 · 点上浮至云顶可补采'
                : '抵达星心 · H 上浮补采，J 查看藏品',
          )
        else
          notice(
            touch ? '已绕行大红斑 · 可返回云顶或点右侧星心下潜' : '已绕行大红斑 · L 返回云顶，B 深入星心',
          )
      } else if (frame?.arrived) {
        cancelStorm()
        notice(depth === 1 ? '已抵达星心 · 可采样或开启星心环航' : '环航完成 · 已恢复手动驾驶，可定深平飞')
      } else if (course?.arrived) {
        const returning = route === 'out'
        cancelStorm()
        if (returning) depth = 0
        current = read(depth)
        notice(
          returning
            ? '已返回云顶 · 恢复手动驾驶'
            : polar
              ? touch
                ? '已达风眼 · 点投放风标或六角追风'
                : '已达风眼 · T 投放风标，H 六角追风'
              : neptune && sightings.has(body.id)
                ? touch
                  ? '暗斑已收录 · 点潜入钻石雨'
                  : '暗斑已收录 · H 潜入钻石雨，J 查看图鉴'
                : jupiter && sightings.has(body.id)
                  ? touch
                    ? '已收录大红斑 · 点追逐闪电环飞'
                    : '大红斑已收录 · H 追逐闪电，J 查看图鉴'
                  : '已到达' + stormName + '中心 · ' + (touch ? '上推摇杆继续下潜' : 'W 继续下潜'),
        )
      }
      if (!sightings.has(body.id)) {
        exposure = pose.inside ? exposure + dt : 0
        if (exposure >= 0.5) {
          sightings.add(body.id)
          save()
          notice('已记录 · ' + stormName + (touch ? '　已收入风暴图鉴' : '　J 查看风暴图鉴'))
        }
      }
    }
    const wobble = shear * (Math.sin(time * 3.4) * 0.006 + Math.sin(time * 5.31) * 0.003)
    rain?.update(dt, depth, input.quality, input.aspect)
    world.update(dt, {
      ...input,
      frameDt,
      depth,
      x,
      z,
      yaw,
      pitch: pitch + wobble + wall * 0.014 * Math.sin(time * 4.9),
      polarRise,
      chaseTime: frame?.time,
      fusionTime: frame?.fusionTime,
      scan: scanning,
      eruption: Math.max(
        preheat,
        Math.min(1, flashTime * 4) * (1 - MathUtils.smoothstep(flashTime, 0.7, 3.4)),
      ),
      layer: current.i,
      controls,
    })
    field?.update(dt, world.camera)
    return {
      yaw,
      pitch,
      speed: Math.hypot(
        vx,
        vz,
        sink * (solar ? solarDepthSpan : 1250) + (dt ? (oldRise - polarRise) / dt : 0),
      ),
      surfaceReached: exitHold > 0.7,
      roll:
        wobble * 3.5 +
        wall * (0.085 * Math.sin(time * 2.15) + 0.038 * Math.sin(time * 4.1)) +
        (course?.bank ?? 0),
      descending: sink,
      scan: scanning,
    }
  }
  function hud() {
    const { i, layer, km } = current
    const depthKm = Math.abs(km).toLocaleString('en-US', { maximumFractionDigits: km < 10 ? 2 : 1 })
    let mode = '定深巡航'
    if (hasChase) {
      label(
        'chaseText',
        aurora
          ? '追逐极光'
          : polar
            ? '六角追风'
            : neptune
              ? rising(depth)
                ? '上浮至云顶'
                : '潜入钻石雨'
              : solar
                ? depth >= solarLayers.at(-1)
                  ? '追光升空'
                  : '潜入日心'
                : '追逐闪电',
      )
      $('chase').hidden = !!chase || !!cruise || (jupiter && depth > 0.16)
      $('chase').disabled = scanning
      const manualDrop =
        field && !chase && !cruise && !scanning && goal === null && field.zone(x, z, depth, polarRise) >= 0
      $('slowStorm').hidden = !chase && !manualDrop
      if (field) {
        $('slowStorm').classList.toggle('manualDrop', !!manualDrop)
        $('slowStorm').disabled = !!manualDrop && field.cooling
      }
      $('slowStorm').setAttribute('aria-pressed', String(slow))
      $('slowStorm').style.setProperty('--chase', (elapsed / (chase?.duration ?? 26.5)) * 100 + '%')
      label(
        'slowText',
        manualDrop
          ? aurora
            ? aurora.cooling
              ? '磁脉冲传播'
              : '激发光幕'
            : polar.cooling
              ? '风标追踪'
              : '投放风标'
          : slow
            ? '恢复常速'
            : '慢镜观测',
      )
    }
    if (chase) mode = phase + (slow ? ' · ⅙ 速' : '')
    else if (cruise) mode = phase
    else if (guide) mode = phase || '日珥穿行'
    else if (route) mode = route === 'in' ? '风暴导航' : '返回云顶'
    else if (scanning) mode = '光谱扫描'
    else if (goal !== null) mode = '自动导航'
    else if (sink > 0.001) mode = '下潜中'
    else if (sink < -0.001) mode = '上浮中'
    label('mode', mode)
    if (site || solar) {
      const el = $('storm')
      el.hidden = false
      el.disabled = scanning
      el.title = (solar ? '日珥穿行' : nearCore() ? '星心环航' : '风暴导航') + ' · 距离按场景比例显示'
      const recorded = solar ? passes.size === solarGates.length : sightings.has(body.id)
      el.classList.toggle('core', nearCore())
      el.classList.toggle('guided', !!route || !!cruise || !!chase)
      el.classList.toggle('recorded', nearCore() ? cores.has(body.id) : recorded)
    }
    if (solar) {
      const gate = solarGates[nextArch]
      const dx = gate.x - x,
        dz = gate.z - z
      const range = Math.round(Math.hypot(dx, dz, gate.alt - solarAltitude(depth)))
      const deep = depth >= 0.25 && !guide
      label('stormAction', guide || chase ? '手动接管' : deep ? '返回日冕' : '穿越日珥')
      label('stormStatus', phase || (deep ? '上浮后穿越日珥' : gate.name + ' · ' + range + ' m'))
      $('storm').title = chase ? '中止领航' : deep ? '返回日冕并穿越日珥' : '穿越日珥 · 距离按场景比例显示'
      $('stormArrow').style.visibility = chase || deep ? 'hidden' : ''
      $('stormArrow').style.transform = 'rotate(' + (Math.atan2(dx, -dz) - heading) + 'rad)'
    } else if (nearCore()) {
      label('stormAction', cruise ? '手动接管' : '星心环航')
      label('stormStatus', (cruise ? phase : '星心') + ' · ' + Math.round(coreRange()) + ' m')
      $('stormArrow').style.transform = 'rotate(' + (Math.atan2(core.x - x, z - core.z) - heading) + 'rad)'
    } else if (site) {
      const action = route || chase ? '手动接管' : pose.inside ? '返回云顶' : '飞入' + stormName
      label('stormAction', action)
      const indication = pose.inside
        ? sightings.has(body.id)
          ? '已观测'
          : '观测中'
        : pose.wall > 0.24
          ? '穿越云墙'
          : pose.vertical < -23
            ? '向上'
            : '中心'
      label(
        'stormStatus',
        chase
          ? phase + (slow ? ' · ⅙ 速' : '')
          : route === 'out'
            ? '上浮至云顶'
            : indication + ' · ' + Math.round(pose.range) + ' m',
      )
      $('stormArrow').style.transform = 'rotate(' + pose.bearing + 'rad)'
    }
    label('caption', body.name + ' · ' + (solar ? '恒星探测' : giant ? '深潜模拟' : '地层探针'))
    label('name', layer.name)
    label('en', '')
    label('kind', layer.confidence)
    label('distance', origin + (km < 0 ? '上 ' : '下 ') + depthKm + ' km')
    label('matter', layer.material)
    label('reading', layer.description)
    const shooting = solar && chase && album
    if (solar) label('deepTip', shooting ? '拍摄' : '采样')
    label('count', (shooting ? '已航拍 ' + album.count() : '已采样 ' + sampled.size) + ' / ' + nodes.length)
    label(
      'depthCaption',
      exitHold > 0
        ? '正在返航'
        : depth >= 1
          ? giant && coreRange() > core.radius * 0.36
            ? '星心深度'
            : '已抵达星心'
          : '点击层位导航',
    )
    $('plumb').style.setProperty('--d', depth * 100 + '%')
    nodes.forEach((n, index) => {
      n.classList.toggle('here', i === index && depth !== 1)
      n.classList.toggle('sampled', sampled.has(index))
      n.classList.toggle('chosen', index === goal)
    })
    finishButton.classList.toggle('here', depth === 1)
    finishButton.classList.toggle('chosen', goal === finish || !!cruise)
    if (field || neptune) $('action').classList.remove('catchable')
    if (field) {
      const id = field.zone(x, z, depth, polarRise)
      const records = aurora ? auroraLog : polarLog
      const regions = aurora ? arcs : zones
      label('deepTip', chase ? (aurora ? '激发光幕' : '投放风标') : '采样')
      if (chase) {
        const available = id >= 0 && !field.cooling
        const done = records.has(id)
        label('caption', aurora ? '天王星 · 极光观测' : '土星 · 北极风场')
        label('name', id < 0 ? (aurora ? '极地云带' : '六边形风暴') : regions[id].name)
        label('kind', id < 0 ? '接近中' : done ? '已记录' : '可探测')
        label('count', (aurora ? '光幕记录 ' : '风标记录 ') + records.size + ' / 3')
        if (polarRise > 0) label('distance', '云顶上 ' + Math.round(polarRise) + ' m')
        if (polar && id >= 0) label('distance', '模拟风速 ' + polar.wind(x, z, depth) + ' m/s')
        label('matter', phase)
        label(
          'reading',
          id < 0
            ? aurora
              ? '靠近三道极光，发射磁脉冲。颜色为模拟显示。'
              : '飞入三处风区，投放风标观察气流。'
            : regions[id].note,
        )
        button(
          aurora
            ? id < 0
              ? '接近光幕'
              : aurora.cooling
                ? '磁脉冲传播'
                : '激发光幕'
            : id < 0
              ? '接近风区'
              : polar.cooling
                ? '风标追踪'
                : done
                  ? '再投风标'
                  : '投放风标',
          'scan',
        )
        const action = $('action')
        action.disabled = !available
        if (available) {
          action.classList.add('catchable')
          action.style.setProperty('--crystal', regions[id].color)
          action.style.setProperty('--window', '100%')
        }
        return
      }
    }
    if (neptune) label('deepTip', chase ? (diamonds.size === 3 ? '藏品' : '捕获') : '采样')
    if (neptune && chase) {
      const id = bandAt(depth),
        done = diamonds.size === showers.length
      label('count', '已捕获 ' + diamonds.size + ' / 3')
      label('kind', '钻石雨假说')
      button(
        done
          ? '查看藏品'
          : id < 0
            ? (depth < 0.46 && !chase.outbound) || (depth > 0.83 && chase.outbound)
              ? '接近晶雨'
              : depth > 0.83 || depth < 0.46
                ? '已离开晶雨'
                : '等待晶雨'
            : diamonds.has(id)
              ? '已捕获'
              : '捕获' + showers[id].name,
        'gem',
      )
      const action = $('action')
      action.disabled = !done && (id < 0 || diamonds.has(id))
      if (!done && !action.disabled) {
        const remaining = 0.5 + ((showers[id].center - depth) * (chase.outbound ? -1 : 1)) / (halfWidth * 2)
        action.style.setProperty('--crystal', showers[id].color)
        action.style.setProperty('--window', remaining * 100 + '%')
        action.classList.add('catchable')
      }
      return
    }
    if (shooting) button(album.has(i) ? '重拍此层' : '拍摄此层', 'camera')
    else if (goal !== null) button('停止导航', 'close')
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
    if (field || neptune) $('action').classList.remove('catchable')
    $('pulse').classList.remove('active')
    if (solar) $('stormArrow').style.visibility = ''
    if (hasChase) {
      $('chase').hidden = $('slowStorm').hidden = true
      $('chase').onclick = $('slowStorm').onclick = null
    }
    $('storm').hidden = true
    $('storm').onclick = null
    rail.replaceChildren()
    if (field) {
      $('slowStorm').classList.remove('manualDrop')
      $('slowStorm').disabled = false
      field.dispose()
    }
    rain?.dispose()
    world.dispose()
  }
  return {
    scene: world.scene,
    camera: world.camera,
    update,
    hud,
    dispose,
    interact,
    toggleStorm,
    toggleCore,
    toggleChase,
    slowStorm,
    cancelStorm,
    get km() {
      return current.km
    },
    get index() {
      return current.i
    },
  }
}
