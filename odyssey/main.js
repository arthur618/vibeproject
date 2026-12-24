import * as T from 'three'
import {
  worlds,
  byId,
  V,
  createPlanet,
  makeSky,
  spaceDetails,
  sunPos,
  planetDetail,
  driveTrails,
} from './universe.js'
import { createSurface } from './surface.js'
import { createShip } from './ship.js'
import {
  $,
  label,
  icon,
  notice,
  tips,
  instruments,
  button,
  radar,
  relic,
  starChart,
  paints,
  collectionPanel,
} from './hud.js'

const PI = Math.PI,
  { clamp, damp } = T.MathUtils
const canvas = $('game'),
  dialog = $('dialog'),
  audio = $('audio')
let renderer
try {
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
} catch (error) {
  $('error').hidden = false
  throw error
}
renderer.autoClear = false
const space = new T.Scene(),
  camera = new T.PerspectiveCamera(55, 1, 0.15, 80000)
const craftScene = new T.Scene(),
  craftCam = new T.PerspectiveCamera(55, 1, 0.1, 100),
  ship = createShip()
craftScene.add(ship.model)
const trails = driveTrails(craftScene)
const sky = makeSky(space)
spaceDetails(space)
// Populate the opening view first on slower connections.
const first = ['saturn', 'titan', 'enceladus']
for (const w of [...first.map((id) => byId[id]), ...worlds.filter((w) => !first.includes(w.id))]) {
  w.mesh = createPlanet(w)
  w.mesh.scale.setScalar(w.r)
  w.mesh.position.copy(w.pos)
  space.add(w.mesh)
  w.tag = document.createElement('button')
  w.tag.className = 'tag'
  w.tag.hidden = true
  w.tag.textContent = w.name
  w.tag.onclick = () => navigate(w)
  $('tags').append(w.tag)
}
const saveKey = 'odyssey.v1'
let saved = {}
try {
  saved = JSON.parse(localStorage.getItem(saveKey)) || {}
} catch {}
const sets = Object.fromEntries(worlds.map((w) => [w.id, new Set(saved.collect?.[w.id] || [])]))
let paint = paints[saved.paint] ? saved.paint : 0
ship.repaint(paints[paint])
let music = saved.music ?? true,
  quality = saved.quality || 'auto',
  volume = saved.volume ?? 0.46
function save() {
  label(
    'total',
    Object.values(sets).reduce((a, s) => a + s.size, 0),
  )
  const collect = Object.fromEntries(worlds.map((w) => [w.id, [...sets[w.id]]]))
  try {
    localStorage.setItem(saveKey, JSON.stringify({ collect, quality, music, volume, paint }))
  } catch {
    notice('浏览器未允许存档，进度仅在本次航行有效')
  }
}
save()
audio.volume = volume
function audioStatus() {
  $('sound').innerHTML = icon(audio.paused ? 'muted' : 'sound')
  $('sound').title = audio.paused ? '开启音乐' : '关闭音乐'
}
function play() {
  if (music && audio.paused && !document.hidden) audio.play().catch(audioStatus)
}
audio.onplaying = audioStatus
audio.onpause = audioStatus
$('sound').onclick = () => {
  music = audio.paused
  if (music) play()
  else audio.pause()
  save()
}
addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#sound')) play()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.pause()
  else play()
})

let target = byId.saturn,
  surface = null,
  nearby = null,
  warp = null,
  busy = false
let aspect,
  pixelRatio = 1,
  yaw = 0,
  pitch = 0,
  velocity = 0,
  bank = 0,
  scan = 0,
  elapsed = 0
let stickX = 0,
  stickY = 0
const keys = new Set(),
  down = (code) => Number(keys.has(code))
const dir = V(),
  scratch = V()
function resize() {
  aspect = innerWidth / innerHeight
  camera.aspect = craftCam.aspect = aspect
  camera.updateProjectionMatrix()
  craftCam.updateProjectionMatrix()
  pixelRatio =
    quality === 'high'
      ? Math.min(2, devicePixelRatio)
      : quality === 'low'
        ? 0.75
        : Math.min(1.5, devicePixelRatio, Math.sqrt(2700000 / (innerWidth * innerHeight)))
  renderer.setPixelRatio(pixelRatio)
  renderer.setSize(innerWidth, innerHeight, false)
}
resize()
addEventListener('resize', resize)
function home() {
  camera.position.set(-Math.min(aspect * 66, 116), -43, aspect < 0.85 ? 510 : 397)
  yaw = pitch = velocity = bank = 0
  warp = null
  target = byId.saturn
}
home()
tips(false)

function transitions(change) {
  if (busy) return
  busy = true
  warp = null
  keys.clear()
  $('fade').style.opacity = 1
  setTimeout(() => {
    change()
    document.body.classList.toggle('ground', !!surface)
    tips(!!surface)
    $('tags').hidden = !!surface
    $('fade').style.opacity = 0
    busy = false
  }, 375)
}
function depart() {
  surface.dispose()
  surface = nearby = null
  velocity = 0
  yaw = orbitHeading.yaw
  pitch = orbitHeading.pitch
}
let orbitHeading
function land() {
  transitions(() => {
    orbitHeading = { yaw, pitch }
    const parent = target.parent || { earth: 'moon', mars: 'phobos' }[target.id]
    if (parent) planetDetail(byId[parent], 0)
    const backdrop = parent ? byId[parent].mesh.clone() : null
    if (backdrop) {
      backdrop.scale.setScalar(1)
      backdrop.position.set(0, 0, 0)
    }
    surface = createSurface(target, sets[target.id], sky, backdrop)
    yaw = pitch = velocity = scan = 0
    nearby = surface.update(0, { aspect })
    notice('已着陆 · ' + target.region + '　靠近金色信标寻找遗物')
  })
}
function navigate(w) {
  if (busy) return
  if (surface) {
    transitions(() => {
      depart()
      startWarp(w)
    })
    return
  }
  startWarp(w)
}
function startWarp(w) {
  target = w
  const distance = camera.position.distanceTo(w.pos)
  const end = w.pos
    .clone()
    .addScaledVector(V(-Math.min(0.22, aspect * 0.16), -0.113, 1), w.r * (w.region ? 2.88 : 3.14))
  warp = {
    from: camera.position.clone(),
    end,
    elapsed: 0,
    duration: clamp(1.75 + Math.log10(1 + distance / 250), 2, 3.8),
    yaw: yaw % (PI * 2),
    pitch,
  }
  if (warp.yaw > PI) warp.yaw -= 2 * PI
  if (warp.yaw < -PI) warp.yaw += 2 * PI
  velocity = 0
}
function inOrbit() {
  return camera.position.distanceTo(target.pos) < target.r * 3.35
}
function moonOf(w) {
  const moons = worlds.filter((b) => b.parent === w.id)
  return moons.find((b) => sets[b.id].size < 3) || moons[0]
}
function action() {
  if (dialog.open || busy) return
  if (warp) {
    warp = null
    velocity = 0
    notice('已取消巡航')
    return
  }
  if (surface) {
    if (nearby.index === -1) {
      transitions(depart)
      return
    }
    if (nearby.distance <= 5) {
      const id = nearby.index,
        set = sets[target.id]
      set.add(id)
      save()
      nearby = surface.update(0, { yaw, pitch, aspect })
      const unlock = paints.find((p) => p.need === Number($('total').textContent))
      const reward = unlock
        ? '　已解锁「' + unlock.name + '」涂装 · 藏品中更换'
        : set.size === 3
          ? '　此处勘探完成！'
          : '　' + set.size + ' / 3'
      notice('收集成功 · ' + relic(target, id) + reward)
    } else {
      scan = 2.6
      notice('遗物信号 · ' + Math.ceil(nearby.distance) + ' m　' + directionText())
    }
  } else if (!inOrbit()) navigate(target)
  else if (target.region) land()
  else navigate(moonOf(target))
}
function directionText() {
  const a = nearby.bearing
  return Math.abs(a) < 0.14
    ? '正前方'
    : (a < 0 ? '← 左转 ' : '右转 → ') + Math.round((Math.abs(a) * 180) / PI) + '°'
}
$('action').onclick = action
$('leave').onclick = () => {
  if (surface) transitions(depart)
}

function panel(type) {
  if (busy) return
  keys.clear()
  const [code, title] = {
    map: ['SOLAR SYSTEM', '太阳系星图'],
    journal: ['RELICS · ' + $('total').textContent + ' / 42', '遗物收藏'],
    settings: ['SYSTEM', '设置与操作'],
  }[type]
  label('panelCode', code)
  document.querySelector('h2').textContent = title
  const content = $('content')
  content.innerHTML = ''
  if (type === 'map') {
    content.innerHTML =
      '<p>选择目的地自动飞往近轨。' + (surface ? '将先返回飞船。' : '') + '巨行星可转往卫星着陆。</p>'
    starChart(target, sets, (w) => {
      dialog.close()
      navigate(w)
    })
  } else if (type === 'journal') {
    collectionPanel(sets, paint, (i) => {
      paint = i
      ship.repaint(paints[i])
      save()
    })
  } else {
    content.innerHTML = `
      <p>点击星图选择目的地，或拖动视角自行驾驶。按 F 自动巡航，到达后再次按 F 着陆或前往卫星。</p>
      <div class="option"><label for="quality">渲染精度</label><select id="quality"><option value="auto">自适应</option><option value="high">高清</option><option value="low">流畅</option></select></div>
      <div class="option"><label for="volume">音乐音量</label><input type="range" min="0" max="1" step=".01" id="volume"></div>
      <div class="option"><span>回到土星起点，保留藏品</span><button id="home">返回起点</button></div>
      <p>飞行 · W / S 前进和倒退，A / D 转向，方向键调整航向，Shift 加力，空格制动。巡航时按 F 取消。<br>地表 · WASD 移动，拖动视角，Shift 奔跑，空格跳跃。F 扫描，在 5 米内按 F 收集，R 返回飞船。<br>触屏 · 左摇杆移动，拖动画面转向，长按双箭头加速。<br>快捷键 · M 星图，J 藏品，Esc 暂停或关闭。</p>
      <p>画面中的天体大小、距离及航速经过游戏化缩放。藏品保存在本机浏览器中。</p>
      <small>ODYSSEY · <a href="assets/planets/credits.md" target="_blank" rel="noopener">星球贴图来源</a></small>`
    $('quality').value = quality
    $('quality').onchange = (e) => {
      quality = e.target.value
      resize()
      save()
    }
    $('volume').value = volume
    $('volume').oninput = (e) => {
      volume = audio.volume = Number(e.target.value)
      music = volume > 0
      if (music) play()
      else audio.pause()
      save()
    }
    $('home').onclick = () => {
      dialog.close()
      transitions(() => {
        if (surface) depart()
        home()
      })
    }
  }
  dialog.showModal()
  dialog.scrollTop = 0
}
for (const id of ['map', 'journal', 'settings']) $(id).onclick = () => panel(id)
$('close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (
    e.target === dialog &&
    !document.elementFromPoint(e.clientX, e.clientY)?.closest('#content,.panelHead')
  ) {
    const b = dialog.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close()
  }
}
addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (dialog.open) {
    if (['KeyM', 'KeyJ'].includes(e.code) && !e.repeat) dialog.close()
    return
  }
  if (e.repeat || busy) return
  if (e.code === 'Space') e.preventDefault()
  play()
  keys.add(e.code)
  if (e.code === 'KeyM') panel('map')
  if (e.code === 'KeyJ') panel('journal')
  if (e.code === 'Escape') {
    e.preventDefault()
    panel('settings')
  }
  if (e.code === 'KeyF') action()
  if (e.code === 'KeyR' && surface) transitions(depart)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  keys.clear()
  stickX = stickY = 0
})
let drag
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
}
canvas.onpointermove = (e) => {
  if (drag?.id !== e.pointerId || warp || busy) return
  const s = 2.8 / Math.max(570, innerHeight)
  yaw += (e.clientX - drag.x) * s
  pitch = clamp(pitch - (e.clientY - drag.y) * s, -1.52, 1.52)
  drag.x = e.clientX
  drag.y = e.clientY
}
canvas.onlostpointercapture = () => (drag = null)
const pad = $('pad')
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId)
  pad.onpointermove(e)
}
pad.onpointermove = (e) => {
  if (!pad.hasPointerCapture(e.pointerId)) return
  const r = pad.getBoundingClientRect()
  const x = e.clientX - r.left - r.width * 0.5,
    y = e.clientY - r.top - r.height * 0.5,
    d = Math.max(32, Math.hypot(x, y))
  stickX = x / d
  stickY = -y / d
  pad.firstElementChild.style.transform = 'translate(' + stickX * 32 + 'px,' + -stickY * 32 + 'px)'
}
pad.onlostpointercapture = () => {
  stickX = stickY = 0
  pad.firstElementChild.style.transform = ''
}
for (const [id, key] of [
  ['boost', 'ShiftLeft'],
  ['jump', 'Space'],
]) {
  $(id).onpointerdown = (e) => {
    $(id).setPointerCapture(e.pointerId)
    keys.add(key)
  }
  $(id).onlostpointercapture = () => keys.delete(key)
}

function fly(dt, forward, right, boost, travelTime) {
  let speed
  if (warp) {
    const t = Math.min(1, (warp.elapsed += travelTime) / warp.duration)
    const k = t * t * t * (10 + t * (-15 + 6 * t))
    const turn = Math.pow(1 - t, 4)
    yaw = warp.yaw * turn
    pitch = warp.pitch * turn
    scratch.copy(camera.position)
    camera.position.lerpVectors(warp.from, warp.end, k)
    speed = scratch.distanceTo(camera.position) / Math.max(travelTime, 0.001)
    if (t >= 1) {
      warp = null
      notice('已抵达' + target.name + '近轨' + (target.region ? ' · 可着陆探索' : ' · 可转往卫星'))
    }
  } else {
    yaw += right * dt * 1.22
    velocity = damp(velocity, down('Space') ? 0 : forward * (boost ? 580 : 84), down('Space') ? 11 : 2.8, dt)
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
    // A boost step can exceed the diameter of a small moon. Stop on
    // the first intersection instead of tunnelling through its surface.
    let step = velocity * dt
    for (const w of worlds) {
      const relative = scratch.copy(w.pos).sub(camera.position)
      const along = relative.dot(dir) * Math.sign(step)
      const gapSq = relative.lengthSq() - along * along
      const radius = w.r * 1.33
      if (along <= 0 || gapSq >= radius * radius) continue
      const hit = along - Math.sqrt(radius * radius - gapSq)
      if (hit < Math.abs(step)) {
        step = Math.sign(step) * Math.max(0, hit)
        velocity = 0
      }
    }
    camera.position.addScaledVector(dir, step)
    speed = Math.abs(velocity)
  }
  for (const w of worlds) {
    const delta = scratch.copy(camera.position).sub(w.pos)
    const d = delta.length()
    if (d < w.r * 1.33) {
      camera.position.copy(w.pos).addScaledVector(delta.normalize(), w.r * 1.33)
      if (!warp && Math.abs(dir.dot(delta)) > 0.98) velocity = 0
    }
    if (!warp && d < w.r * 3.3 && target !== w && d / w.r < camera.position.distanceTo(target.pos) / target.r)
      target = w
    planetDetail(w, d)
    w.mesh.children[0].rotation.y += dt * 0.012
  }
  if (camera.position.length() > 34000) camera.position.setLength(34000)
  if (camera.position.distanceTo(sunPos) < 800)
    camera.position.copy(dir.copy(camera.position).sub(sunPos).setLength(801).add(sunPos))
  const fov = damp(camera.fov, 55 + (warp ? 14 : boost && forward ? 7 : 0), 5, dt)
  if (Math.abs(camera.fov - fov) > 0.001) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  camera.rotation.set(pitch, -yaw, 0, 'YXZ')
  camera.updateMatrixWorld()
  const throttle = Math.min(1, speed / 84)
  bank = damp(bank, right * 0.32, 5, dt)
  ship.model.position.set(0, -6.1 + Math.sin(elapsed * 1.2) * 0.073, -Math.max(31, 18 / aspect))
  ship.model.position.y *= ship.model.position.z / -31
  ship.model.rotation.set(
    0.21 + 0.03 * throttle,
    -0.15 - bank * 0.36,
    -0.055 - bank + Math.sin(elapsed * 0.73) * 0.018,
  )
  ship.update(dt, throttle, !!warp || (boost && !!forward))
  trails(dt, warp ? Math.sin((PI * warp.elapsed) / warp.duration) : Math.min(0.64, speed / 660))
  renderer.render(space, camera)
  renderer.clearDepth()
  renderer.render(craftScene, craftCam)
  return speed
}

function flightHUD() {
  label('mode', warp ? '自动巡航' : '自由飞行')
  label('caption', warp ? '正在前往' : '导航目标')
  label('name', target.name)
  label('en', target.en)
  label('kind', target.type)
  const d = Math.max(0, camera.position.distanceTo(target.pos) - target.r)
  label('distance', Math.round(d * 600).toLocaleString('en-US') + ' km')
  if (warp) button('取消巡航', 'close')
  else if (!inOrbit()) button('自动巡航', 'fast')
  else if (target.region) button('着陆探索', 'land')
  else button('前往' + moonOf(target).name, 'fast')
  for (const w of worlds) {
    const dist = w.pos.distanceTo(camera.position)
    const tag = w.tag
    tag.hidden = true
    if (w === target || dist > 1000 || warp) continue
    const p = scratch.copy(w.pos).project(camera)
    if (p.z > 1 || p.z < 0 || Math.abs(p.x) > 0.87 || Math.abs(p.y) > 0.64) continue
    const x = ((p.x + 1) * innerWidth) / 2,
      y = ((1 - p.y) * innerHeight) / 2 + (innerHeight * w.r) / dist + 20
    if ((x < 270 && y < innerHeight * 0.59) || y > innerHeight * 0.79) continue
    tag.hidden = false
    tag.style.left = x + 'px'
    tag.style.top = y + 'px'
  }
}
function groundHUD() {
  label('mode', scan > 0 ? '扫描中' : '地表探索')
  label('caption', target.name + ' · ' + target.region)
  label('name', '遗物 ' + sets[target.id].size + ' / 3')
  label('en', '')
  const done = nearby.index === -1
  label('kind', done ? '探索完成' : directionText())
  label('distance', done ? '已集齐' : Math.ceil(nearby.distance) + ' m')
  if (done) button('返回轨道', 'take')
  else if (nearby.distance <= 5) button('收集遗物', 'gem')
  else button('扫描遗物', 'scan')
}
let last = performance.now(),
  lastHud = -1000
let frameBudget = 0,
  scaledDown = false,
  restoreAt = 0
function adaptiveResolution(now, dt, moving) {
  // Keep the paused view sharp and reduce the number of pixels shaded on
  // sustained slow frames during flight or walking. HUD stays native.
  frameBudget = damp(frameBudget, Math.min(0.125, dt), 2, dt)
  if (moving) restoreAt = now + 900
  const reduce = quality === 'auto' && now < restoreAt && (scaledDown || frameBudget > 0.05)
  if (reduce !== scaledDown) {
    scaledDown = reduce
    renderer.setPixelRatio(reduce ? Math.min(pixelRatio, 0.78) : pixelRatio)
  }
}
function frame(now) {
  const realDt = (now - last) / 1000
  const dt = clamp(realDt, 0, 0.08)
  last = now
  requestAnimationFrame(frame)
  if (dialog.open || document.hidden) return
  elapsed += dt
  const forward = clamp(down('KeyW') - down('KeyS') + stickY, -1, 1)
  const right = clamp(down('KeyD') - down('KeyA') + stickX, -1, 1)
  const boost = !!(down('ShiftLeft') || down('ShiftRight'))
  yaw += dt * (down('ArrowRight') - down('ArrowLeft')) * 1.45
  pitch = clamp(pitch + dt * (down('ArrowUp') - down('ArrowDown')) * 1.15, -1.52, 1.52)
  adaptiveResolution(now, dt, warp || drag || forward || right || scan > 0 || keys.size)
  renderer.clear()
  let speed
  if (surface) {
    scan -= dt
    nearby = surface.update(dt, {
      yaw,
      pitch,
      forward,
      right,
      boost,
      jump: down('Space'),
      scan: scan > 0,
      aspect,
    })
    speed = nearby.speed
    renderer.render(surface.scene, surface.camera)
  } else speed = fly(dt, forward, right, boost, Math.min(0.25, realDt))
  if (now - lastHud > 48) {
    lastHud = now
    if (surface) groundHUD()
    else flightHUD()
    instruments(yaw, surface ? speed : speed * 600, surface ? 17 : 348000, !!surface)
    radar(camera.position, yaw, target, nearby)
  }
}
requestAnimationFrame(frame)
