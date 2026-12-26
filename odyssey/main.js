import { faults } from './titania-flight.js'
import { arcs } from './aurora-flight.js'
import { geysers, approachGeyser, rideGeyser } from './triton-flight.js'
import { deposits, locateIce } from './mercury-ice.js'
import { zones as windZones } from './polar-flight.js'
import { iceCrossing, cores as iceSamples } from './ice-crossing.js'
import { iceHUD } from './ice-hud.js'
import { createOcean, vents } from './europa-ocean.js'
import { showers } from './diamond-flight.js'
import { strikes } from './lunar-impact.js'
import { earthOrbit, earthHome, earthStops } from './earth-orbit.js'
import { earthWeather } from './earth-weather.js'
import { eclipseStages } from './pluto-sky.js'
import { lightAlbum } from './light-album.js'
import { radarFix, radarSurvey, radarChart, bearings } from './venus-radar.js'
import { targetWind, vortices } from './mars-dust.js'
import { sunOrbit } from './sun-orbit.js'
import { ejecta } from './solar-ejection.js'
import { plumes, collector } from './tiger-stripes.js'
import { createPilotView } from './pilot-view.js'
import { readout } from './flight-dials.js'
import { ioSites, ioSurvey } from './io-caldera.js'
import { planeCrossing, regions } from './ring-course.js'
import { ringFlight } from './ring-flight.js'
import { caches, startSalvage } from './ice-dive.js'
import { solarGates } from './solar-route.js'
import { coreNotes } from './core-flight.js'
import { stormNotes } from './storms.js'
import { tours, startTour } from './surface-tour.js'
import { createPassage } from './passage.js'
import * as T from 'three'
import {
  worlds,
  byId,
  V,
  createPlanet,
  makeSky,
  spaceDetails,
  planetDetail,
  driveTrails,
} from './universe.js'
import { createSurface } from './surface.js'
import { createDescent } from './descent.js'
import { profiles } from './strata.js'
import { showAtlas } from './atlas.js'
import { createShip } from './ship.js'
import {
  $,
  label,
  icon,
  notice,
  tips,
  instruments,
  button,
  radar as drawRadar,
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
const first = ['sun', 'saturn', 'titan', 'enceladus']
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
const samples = Object.fromEntries(worlds.map((w) => [w.id, new Set(saved.samples?.[w.id] || [])]))
const sightings = new Set(
  Array.isArray(saved.storms) ? saved.storms.filter((id) => Object.hasOwn(stormNotes, id)) : [],
)
const cores = new Set(
  Array.isArray(saved.cores) ? saved.cores.filter((id) => Object.hasOwn(coreNotes, id)) : [],
)
const passes = new Set(
  Array.isArray(saved.sunLoops) ? saved.sunLoops.filter((i) => Number.isInteger(i) && !!solarGates[i]) : [],
)
const recovered = new Set(
  Array.isArray(saved.salvage) ? saved.salvage.filter((i) => Number.isInteger(i) && !!caches[i]) : [],
)
const ringLog = new Set(
  Array.isArray(saved.rings) ? saved.rings.filter((i) => Number.isInteger(i) && regions[i]) : [],
)
const ioLog = new Set(
  Array.isArray(saved.io) ? saved.io.filter((i) => Number.isInteger(i) && ioSites[i]) : [],
)
const plumeLog = new Set(
  Array.isArray(saved.plumes) ? saved.plumes.filter((i) => Number.isInteger(i) && plumes[i]) : [],
)
const winds = new Set(
  Array.isArray(saved.winds) ? saved.winds.filter((i) => Number.isInteger(i) && !!vortices[i]) : [],
)
const auroraLog = new Set(
  Array.isArray(saved.auroras) ? saved.auroras.filter((i) => Number.isInteger(i) && arcs[i]) : [],
)
const polarLog = new Set(
  Array.isArray(saved.polar) ? saved.polar.filter((i) => Number.isInteger(i) && windZones[i]) : [],
)
const ventLog = new Set(
  Array.isArray(saved.vents) ? saved.vents.filter((i) => Number.isInteger(i) && vents[i]) : [],
)
const iceLog = new Set(
  Array.isArray(saved.iceCores) ? saved.iceCores.filter((i) => Number.isInteger(i) && iceSamples[i]) : [],
)
let crossing = null,
  ocean = null,
  iceFlight = null
const diamonds = new Set(
  Array.isArray(saved.diamonds) ? saved.diamonds.filter((i) => Number.isInteger(i) && showers[i]) : [],
)
const faultLog = new Set(
  Array.isArray(saved.faults) ? saved.faults.filter((i) => Number.isInteger(i) && faults[i]) : [],
)
const geyserLog = new Set(
  Array.isArray(saved.geysers) ? saved.geysers.filter((i) => Number.isInteger(i) && geysers[i]) : [],
)
const frostLog = new Set(
  Array.isArray(saved.frost) ? saved.frost.filter((i) => Number.isInteger(i) && deposits[i]) : [],
)
const lunarLog = new Set(
  Array.isArray(saved.lunar) ? saved.lunar.filter((i) => Number.isInteger(i) && strikes[i]) : [],
)
const survey = radarSurvey(saved.venus)
const album = lightAlbum(profiles.sun.layers)
const eclipseLog = lightAlbum(eclipseStages, true)
let observing = false,
  startEclipse = false,
  captureEclipse = false
let capture = false
let radar = false
const scoop = collector(plumeLog)
let samplingIce = false
let samplingIo = false
let rings = null
let salvage = null
let paint = paints[saved.paint] ? saved.paint : 0
ship.repaint(paints[paint])
let music = saved.music ?? true,
  quality = saved.quality || 'auto',
  volume = saved.volume ?? 0.46
const view = createPilotView(canvas, saved.view, save, () => !busy && !dialog.open, steer)
function save() {
  label(
    'total',
    Object.values(sets).reduce((a, s) => a + s.size, 0),
  )
  const collect = Object.fromEntries(worlds.map((w) => [w.id, [...sets[w.id]]]))
  try {
    localStorage.setItem(
      saveKey,
      JSON.stringify({
        view: view.mode,
        collect,
        salvage: [...recovered],
        rings: [...ringLog],
        io: [...ioLog],
        winds: [...winds],
        lunar: [...lunarLog],
        frost: [...frostLog],
        geysers: [...geyserLog],
        faults: [...faultLog],
        diamonds: [...diamonds],
        vents: [...ventLog],
        polar: [...polarLog],
        auroras: [...auroraLog],
        iceCores: [...iceLog],
        venus: survey.coverage.flatMap((v, i) => (v === 1 ? [i] : [])),
        plumes: [...plumeLog],
        storms: [...sightings],
        cores: [...cores],
        sunLoops: [...passes],
        quality,
        music,
        volume,
        paint,
        samples: Object.fromEntries(worlds.map((w) => [w.id, [...samples[w.id]]])),
      }),
    )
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

let target = byId.sun,
  hover = false,
  targetClearance = null,
  tour = null,
  weatherCycle = false,
  surface = null,
  descent = null,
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
const earth = byId.earth
const sun = byId.sun
const orbitalWeather = earthWeather(space, earth, sun)
let magnetic = false
function nearEarth() {
  return !warp && !surface && !descent && !rings && target === earth && inOrbit()
}
const stopBar = $('orbitStops')
const stopKeys = earthStops.map(([name], i) => {
  const node = document.createElement('button')
  node.textContent = name
  node.title = '飞往' + name + '并悬停 · ' + (i + 1)
  node.onclick = () => visit(i)
  stopBar.append(node)
  return node
})
function visit(i) {
  if (!nearEarth() || busy || dialog.open || !solarCourse?.earth) return
  solarCourse.visit(i)
  flightHUD()
}
const disk = sun.mesh.children[0]
const corona = sun.mesh.userData
const eruption = ejecta(disk, corona.regions[2], corona.euv)
let solarCourse = null,
  orbitRoll = 0,
  burstAge = -2,
  falseColor = false

function nearSun() {
  return !warp && !surface && !descent && !rings && target === sun && inOrbit()
}
function releaseSun() {
  stopBar.hidden = true
  magnetic = false
  solarCourse = null
  falseColor = false
  orbitRoll = 0
  corona.euv.value = 0
  $('helioscope').hidden = true
}
function toggleBand() {
  if (busy || dialog.open) return
  if (nearEarth()) {
    magnetic = !magnetic
    notice(magnetic ? '磁暴增强 · 极光带向低纬扩展' : '恢复常态极光')
    flightHUD()
    return
  }
  if (!nearSun()) return
  falseColor = !falseColor
  flightHUD()
}
function pauseSun() {
  if (!solarCourse || busy || dialog.open) return
  if (solarCourse.earth) solarCourse.hold()
  else solarCourse.paused = !solarCourse.paused
  flightHUD()
}
$('solarTour').onclick = toggleTour
$('sunHold').onclick = pauseSun
$('band').onclick = toggleBand

// Fit the prominences on a portrait screen without pulling the ship
// outside the approach zone. Fade back to normal as it nears the limb.
function solarFov() {
  if (target === earth && aspect < 0.91 && !warp) {
    const r = camera.position.distanceTo(earth.pos) / earth.r
    return 55 + clamp((0.91 - aspect) * 68, 0, 32) * T.MathUtils.smoothstep(r, 1.24, 2.75)
  }
  if (aspect >= 0.85 || target !== sun) return 55
  const fit = clamp((2 * Math.atan(0.305 / aspect) * 180) / PI, 55, 83)
  return 55 + (fit - 55) * T.MathUtils.smoothstep(camera.position.distanceTo(sun.pos) / sun.r, 1.3, 2.8)
}
function home() {
  releaseSun()
  burstAge = -2
  target = byId.sun
  camera.position
    .copy(target.pos)
    .addScaledVector(
      V(
        -Math.min(0.78, aspect * 0.34) * T.MathUtils.smoothstep(aspect, 0.54, 0.85),
        -0.24,
        aspect < 0.85 ? 4.7 : 2.8,
      ),
      target.r,
    )
  camera.fov = solarFov()
  camera.updateProjectionMatrix()
  yaw = pitch = velocity = bank = 0
  warp = null
}
home()
tips(false)
if (saved.view === undefined)
  notice(
    matchMedia('(pointer: coarse)').matches
      ? '点顶部舱窗进入驾驶舱 · 双指捏合变焦'
      : 'X 进入驾驶舱 · 右键拖动环视 · Z 变焦',
  )

function transitions(change) {
  if (busy) return
  busy = true
  warp = null
  keys.clear()
  $('fade').style.opacity = 1
  setTimeout(() => {
    change()
    syncScene()
    $('fade').style.opacity = 0
    busy = false
  }, 375)
}

function syncScene() {
  view.reset()
  if (surface || rings || descent) stopBar.hidden = true
  document.body.classList.toggle('ground', !!surface || !!rings)
  document.body.classList.toggle('rings', !!rings)
  document.body.classList.toggle('pluto', !!surface && target.id === 'pluto')
  if (rings) document.body.classList.add('hovering')
  document.body.classList.toggle('deep', !!descent)
  tips(!!surface, !!descent, false, !!rings, !!ocean, !!crossing)
  $('tags').hidden = !!surface || !!descent || !!rings
  $('entry').style.opacity = 0
  lastHud = -1000
  if (rings) rings.hud()
  else if (descent) descent.hud()
  else if (surface) groundHUD()
  else flightHUD()
}
function enterRings(entry = null) {
  if (busy || rings || warp) return
  transitions(() => {
    orbitHeading = entry ? { yaw: 0, pitch: 0 } : { yaw, pitch }
    if (entry) camera.position.copy(orbitPosition(target))
    yaw = bank = velocity = 0
    pitch = entry ? -0.08 * Math.sign(entry.y) : -0.23
    keys.clear()
    stickX = stickY = 0
    rings = ringFlight(sky, target, entry, ringLog, save)
    notice(
      ringLog.size === regions.length
        ? '星环观测已完成 · T 切换光照'
        : entry
          ? '进入土星环 · L 巡游，F 开启探测'
          : 'F 开启环带探测 · 移动或拖动接管',
    )
  })
}
let orbitHeading
// The pilot stays above the ice. Keep the terrain, landing site and
// camera pose alive while remotely operating the ocean probe.
function canLaunch() {
  return target.id === 'europa' && hover && !nearby.pinned && (tour || nearby.distance > 5)
}
function deployOcean(id) {
  iceFlight = { yaw, pitch, nearby }
  ocean = createOcean(ventLog)
  yaw = bank = scan = 0
  pitch = -0.15
  nearby = ocean.update(0, { aspect, yaw, pitch })
  startCrossing(false, id)
}
function startCrossing(returning, id) {
  keys.clear()
  tour = targetClearance = null
  weatherCycle = false
  crossing = iceCrossing(iceLog, returning)
  crossing.vent = id
  syncScene()
  notice(iceLog.size === 3 ? '冰芯已集齐 · 可直达出口' : '导引已开启 · 进入光环前点冰芯采样')
}
function finishCrossing() {
  const { dir, vent } = crossing
  crossing.dispose()
  crossing = null
  bank = 0
  if (dir < 0) {
    recallOcean()
    notice('已收回潜航器 · 返回冰原上空')
  } else {
    if (vent !== undefined) tour = ocean.course(vent)
    nearby = ocean.update(0, { aspect, yaw, pitch, touring: !!tour })
    notice(
      tour
        ? '寻访热泉 · ' + vents[vent].name
        : matchMedia('(pointer: coarse)').matches
          ? '模拟冰下海洋 · 点寻访热泉，靠近后采样'
          : '模拟冰下海洋 · L 寻访热泉，H 声呐，T 热成像',
    )
  }
  syncScene()
}
function recallOcean() {
  crossing?.dispose()
  crossing = null
  ocean.dispose()
  ocean = null
  ;({ yaw, pitch, nearby } = iceFlight)
  iceFlight = tour = null
  weatherCycle = false
  bank = scan = 0
  $('action').classList.remove('deploy')
}
function depart() {
  if (ocean) recallOcean()
  radar = false
  capture = false
  $('action').classList.remove('deploy')
  samplingIce = false
  $('plumeGauge').hidden = true
  samplingIo = false
  if (rings) {
    rings.dispose()
    rings = null
    document.body.classList.remove('hovering', 'rings')
  }
  salvage = null
  if (descent) {
    descent.dispose()
    descent = null
  }
  if (surface) {
    tour = null
    $('beaconPin').hidden = true
    surface.dispose()
    surface = nearby = null
    document.body.classList.remove('hovering', 'swimming', 'salvaging', 'skimming')
  }
  velocity = bank = scan = 0
  yaw = orbitHeading.yaw
  pitch = orbitHeading.pitch
  orbitRoll = orbitHeading.roll ?? 0
  // Reappear safely outside the cloud tops after a manual fly-through.
  if (camera.position.distanceTo(target.pos) < 1.65 * target.r) {
    camera.position.copy(orbitPosition(target))
    yaw = pitch = orbitRoll = 0
    if (target === earth) ({ yaw, pitch } = homeAngles())
  }
}
function dive() {
  releaseSun()
  if (surface || rings) depart()
  orbitHeading = { yaw, pitch }
  warp = null
  yaw = pitch = bank = velocity = scan = 0
  if (stormNotes[target.id]) pitch = target.id === 'saturn' ? -0.49 : target.id === 'uranus' ? -0.14 : -0.36
  descent = createDescent(
    target,
    profiles[target.id],
    samples[target.id],
    save,
    sightings,
    passes,
    cores,
    album,
    diamonds,
    polarLog,
    auroraLog,
  )
  syncScene()
  notice(
    target.id === 'sun'
      ? matchMedia('(pointer: coarse)').matches
        ? '点潜入日心探索内部，或点穿越日珥'
        : '日冕 · H 潜入日心，L 穿越日珥，F 采样'
      : target.region
        ? '地层探针已启动 · 内部为模拟成像'
        : target.id === 'uranus'
          ? matchMedia('(pointer: coarse)').matches
            ? '点追逐极光，靠近时激发光幕'
            : 'H 追逐极光 · L 飞入气旋 · B 星心环航'
          : target.id === 'saturn'
            ? matchMedia('(pointer: coarse)').matches
              ? '点六角追风，飞入风区后投放风标'
              : 'H 六角追风 · L 直入风眼 · B 星心环航'
            : target.id === 'jupiter'
              ? matchMedia('(pointer: coarse)').matches
                ? '点追逐闪电环飞 · 拖动画面可接管'
                : 'H 追逐闪电 · L 飞入大红斑 · B 星心环航'
              : target.id === 'neptune'
                ? matchMedia('(pointer: coarse)').matches
                  ? '点潜入钻石雨 · 晶雨亮起时点捕获'
                  : 'H 潜入钻石雨 · F 捕获晶体 · L 飞入暗斑'
                : '穿入' + target.name + '云层 · L 飞入风暴，B 星心环航',
  )
}
function requestDive(w = target) {
  if (busy || warp) return
  if (descent && w === target) return
  if ((surface || rings) && target === w) {
    transitions(dive)
    return
  }
  if (w !== target || !inOrbit() || descent || surface || rings) {
    navigate(w, true)
    return
  }
  approach()
}
function approach() {
  solarCourse = null
  falseColor = false
  view.reset()
  if (target.region) {
    transitions(dive)
    return
  }
  const from = camera.position.clone()
  const outward = from.clone().sub(target.pos).normalize()
  const angle = Math.atan2(-outward.x, outward.z)
  const delta = Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw))
  warp = {
    from,
    end: target.pos.clone().addScaledVector(outward, target.r * 1.015),
    yaw,
    pitch,
    endYaw: yaw + delta,
    endPitch: -Math.asin(outward.y),
    elapsed: 0,
    duration: 2.15,
    entry: true,
  }
}
let passage
function returnToOrbit() {
  if (busy) return
  if (ocean) recallOcean()
  if (surface) beginPassage(true)
  else if (descent || rings)
    transitions(() => {
      depart()
      notice('已返回' + target.name + '近轨')
    })
}
function beginPassage(ascending) {
  observing = startEclipse = captureEclipse = false
  radar = false
  salvage = null
  tour = null
  busy = true
  warp = null
  keys.clear()
  view.reset()
  stickX = stickY = 0
  $('entry').style.opacity = 0
  const initial = camera.clone()
  initial.zoom = surface.camera.zoom = 1
  initial.updateProjectionMatrix()
  surface.camera.updateProjectionMatrix()
  initial.rotation.set(orbitHeading.pitch, -orbitHeading.yaw, orbitHeading.roll ?? 0, 'YXZ')
  if (ascending && initial.position.distanceTo(target.pos) < 1.65 * target.r) {
    initial.position.copy(orbitPosition(target))
    initial.rotation.set(0, 0, 0)
    if (target === earth) {
      const a = homeAngles()
      initial.rotation.set(a.pitch, -a.yaw, 0, 'YXZ')
    }
  }
  planetDetail(target, 0)
  passage = createPassage({
    body: target,
    orbitalWeather,
    ascending,
    initial,
    hover,
    renderer,
    space,
    surface,
    ship,
    drawCraft,
    trails,
    yaw,
    pitch,
  })
}
function finishPassage(where) {
  passage.dispose()
  passage = null
  busy = false
  keys.clear()
  if (where === 'orbit') {
    depart()
    notice('已返回' + target.name + '近轨')
  } else {
    nearby = surface.update(0, { aspect, yaw, pitch, hover })
    notice(
      target.id === 'titania' && hover
        ? matchMedia('(pointer: coarse)').matches
          ? '点断层巡航，靠近时点震波探测'
          : '天卫三 · L 断层巡航，F 震波探测，B 锁定遗物'
        : target.id === 'triton' && hover
          ? matchMedia('(pointer: coarse)').matches
            ? '点逐泉飞行，抵达后点乘流升空'
            : '海卫一 · L 逐泉飞行，F 乘流升空，B 锁定遗物'
          : target.id === 'mercury' && hover
            ? matchMedia('(pointer: coarse)').matches
              ? '点极坑探冰 · 飞入背光坑底寻找水冰'
              : '水星 · L 极坑探冰，T 切换日照，B 锁定遗物'
            : target.id === 'europa' && hover
              ? matchMedia('(pointer: coarse)').matches
                ? '点双脊穿行，或部署冰下潜航器'
                : '木卫二 · L 双脊穿行，F 冰下潜航，B 锁定遗物'
              : target.id === 'moon' && hover
                ? matchMedia('(pointer: coarse)').matches
                  ? '点追踪月陨，飞入喷流后捕获碎片'
                  : '静海 · L 追踪月陨，飞入喷流后按 F 捕获碎片'
                : target.id === 'pluto' && hover
                  ? matchMedia('(pointer: coarse)').matches
                    ? '点追影巡游，拍摄冥卫一日食'
                    : '斯普特尼克平原 · L 追影巡游，F 定点观测日食'
                  : target.id === 'venus' && hover
                    ? matchMedia('(pointer: coarse)').matches
                      ? '点环测穹丘，开启雷达查看云下地形'
                      : '金星高地 · L 环测穹丘，F 切换穿云雷达'
                    : target.id === 'mars' && hover
                      ? matchMedia('(pointer: coarse)').matches
                        ? '点追风穿峡 · 接近尘卷风时投放风标'
                        : '水手谷 · L 追风穿峡，接近尘卷风时按 F 投放风标'
                      : target.id === 'titan'
                        ? hover
                          ? '克拉肯海 · 穿越雨幕，降到海面滑行'
                          : '已着陆 · 靠近金色信标寻找遗物，L 穿越雨幕'
                        : target.id === 'enceladus'
                          ? plumeLog.size === plumes.length
                            ? '南极虎纹 · L 重游，J 查看冰羽图鉴'
                            : '南极虎纹 · L 冰羽穿行，飞行中按 F 采集冰粒'
                          : target.id === 'io'
                            ? ioLog.size === ioSites.length
                              ? '洛基火山口 · L 重游，J 查看火山图鉴'
                              : '洛基火山口 · L 火山巡游，飞行中按 F 开启探测'
                            : target.id === 'earth'
                              ? hover
                                ? '极地峡湾 · L 极光巡游，V 降落后按 H 冰下寻宝'
                                : '极地峡湾 · H 冰下寻宝，L 极光巡游'
                              : hover
                                ? target.name + ' · E 上升，Q 下降，H 一键俯瞰'
                                : '已着陆 · ' + target.region + '　靠近金色信标寻找遗物',
    )
  }
  syncScene()
}
function land(airborne = false) {
  if (busy) return
  orbitHeading = { yaw, pitch, roll: orbitRoll }
  releaseSun()
  const parent = target.parent || { earth: 'moon', mars: 'phobos' }[target.id]
  if (target.id === 'moon') earth.mesh.userData.advance(0, 1)
  if (parent) planetDetail(byId[parent], 0)
  const backdrop = parent ? byId[parent].mesh.clone() : null
  if (backdrop) {
    backdrop.scale.setScalar(1)
    backdrop.position.set(0, 0, 0)
  }
  targetClearance = null
  hover = airborne
  weatherCycle = false
  surface = createSurface(target, sets[target.id], sky, backdrop, recovered, winds, frostLog)
  yaw = pitch = velocity = scan = bank = 0
  nearby = surface.update(0, { aspect, hover, approach: 1 })
  beginPassage(false)
}
function navigate(w, explore = false) {
  if (busy) return
  if (surface || descent || rings) {
    transitions(() => {
      depart()
      startWarp(w, explore)
    })
    return
  }
  startWarp(w, explore)
}
function homeAngles() {
  const n = earthHome().normalize()
  return { yaw: Math.atan2(-n.x, n.z), pitch: -Math.asin(n.y) }
}
function orbitPosition(w) {
  if (w === earth) return earthHome().multiplyScalar(w.r).add(w.pos)
  return w.pos
    .clone()
    .addScaledVector(V(-Math.min(0.22, aspect * 0.16), -0.113, 1), w.r * (w.region ? 2.88 : 3.14))
}
function startWarp(w, explore) {
  releaseSun()
  view.reset()
  target = w
  const distance = camera.position.distanceTo(w.pos)
  const end = orbitPosition(w)
  warp = {
    explore,
    from: camera.position.clone(),
    end,
    elapsed: 0,
    duration: clamp(1.75 + Math.log10(1 + distance / 250), 2, 3.8),
    yaw: yaw % (PI * 2),
    pitch,
  }
  if (w === earth) {
    const a = homeAngles()
    warp.endYaw = a.yaw
    warp.endPitch = a.pitch
  }
  const endYaw = warp.endYaw ?? 0
  warp.yaw = endYaw + Math.atan2(Math.sin(warp.yaw - endYaw), Math.cos(warp.yaw - endYaw))
  velocity = 0
}
function inOrbit() {
  return camera.position.distanceTo(target.pos) < target.r * (target.id === 'sun' ? 5 : 3.35)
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
  if (rings) {
    if (ringLog.size === regions.length) panel('journal')
    else {
      notice(rings.course.scan() ? '探测开启 · 在环面上下 18 米内自动记录' : '已停止探测')
    }
    return
  }
  if (descent) {
    const intent = descent.interact()
    if (intent === 'exit') returnToOrbit()
    if (intent === 'journal') return panel('journal')
    if (intent === 'capture') capture = true
    return
  }
  if (surface) {
    if (crossing) {
      const sample = crossing.sample()
      if (sample) {
        save()
        notice(
          '冰芯已封存 · ' +
            sample.name +
            '　' +
            iceLog.size +
            ' / 3' +
            (crossing.paused ? '　点继续穿冰' : ''),
        )
      } else if (iceLog.size === 3) return panel('journal')
      else {
        if (crossing.index === -1) crossing.reverse()
        crossing.guide = true
        notice('自动对准 · 32 m 内采样')
      }
      groundHUD()
      return
    }
    if (ocean) {
      if (ventLog.size === vents.length) return panel('journal')
      const sample = ocean.sample()
      if (sample) {
        save()
        tour = null
        notice(
          '已封存 · ' + sample.sample + '　' + ventLog.size + ' / 3' + (ventLog.size === 3 ? '　已集齐' : ''),
        )
      } else notice('声呐已发射 · 靠近热泉至 20 米内采样')
      nearby = ocean.update(0, { yaw, pitch, aspect })
      groundHUD()
      return
    }
    if (canLaunch()) return deployOcean()
    if (surveyingFault()) {
      if (tour?.surveyed === nearby.fault.id || tour?.returning) return
      const reading = surface.soundFault()
      if (reading) nearby.fault = reading
      else if (!nearby.fault.active) notice('接近断层至 39 米内发射震波')
      groundHUD()
      return
    }
    if (atGeyser()) {
      if (tour?.stage) {
        tour = null
        notice('已切回手动驾驶')
      } else if (nearby.fountain.ready && (!tour || tour.vent === nearby.fountain.id)) {
        hover = true
        targetClearance = null
        tour = rideGeyser(nearby.fountain.id, nearby.weather)
        $('notice').classList.remove('show')
      } else if (tour) notice('靠近喷口后可乘流升空')
      else return flyToVent(nearby.fountain.id)
      groundHUD()
      return
    }
    if (exploringIce()) {
      const field = nearby.coldTrap
      if (field.drilling) return
      if (field.id < 0) return panel('journal')
      if (field.ready) {
        tour = null
        if (surface.frost.drill(field, surface.camera.position)) {
          // Frame the drill above the hull. Aim once so the pilot can look away freely.
          yaw += field.angle
          pitch = clamp(
            Math.atan2(field.delta, Math.max(1, field.horizontal)) - (hover ? 0.14 : 0.01),
            -1.46,
            1.46,
          )
          nearby = surface.update(0, { yaw, pitch, aspect, hover })
          groundHUD()
          // Keep the corer visible. Progress is already shown by the action button.
          $('notice').classList.remove('show')
        }
      } else if (!tour) seekFrost(field.id)
      else notice('接近冰斑后可钻探 · 移动接管')
      return
    }
    if (lunarTarget()) {
      const { id, ready } = nearby.impact
      if (lunarLog.size === strikes.length) return panel('journal')
      if (lunarLog.has(id)) notice('已封存 · 前往下一处撞击点')
      else if (ready) {
        lunarLog.add(id)
        scan = 1.25
        save()
        groundHUD()
        notice(
          '已封存 · ' +
            strikes[id].name +
            (lunarLog.size === strikes.length ? '　J 查看月岩标本' : '　' + lunarLog.size + ' / 3'),
        )
      } else if (!tour) toggleTour()
      else notice('进入撞击点 57 米内，捕获飞溅的碎片')
      return
    }
    if (canObserve()) {
      const current = nearby.observation
      if (current.stage >= 0) {
        if (current.framed) captureEclipse = true
        else notice('让冥卫一回到画面中再拍摄')
      } else {
        tour = null
        observing = startEclipse = true
        notice(
          matchMedia('(pointer: coarse)').matches
            ? '冥卫一日食 · 分三次拍摄'
            : '冥卫一日食 · 入影、全食、出影时分别按 F 拍摄',
        )
      }
      return
    }
    if (canMapVenus()) {
      radar = !radar
      notice(radar ? '雷达成像 · 在穹丘四周飞行，自动记录回波' : '已切回可见光')
      groundHUD()
      return
    }
    const wind = windTarget()
    if (wind) {
      if (wind.ready) {
        winds.add(wind.id)
        scan = 1.15
        save()
        notice(
          winds.size === vortices.length
            ? '三处测风完成 · 藏品中可选「风蚀蓝」涂装'
            : wind.name + ' · 风标已升空　' + winds.size + ' / 3',
        )
        groundHUD()
      } else notice(wind.range <= 43 ? '下降至尘柱下方 60 米内' : '靠近尘卷风至 43 米内投放')
      return
    }
    if (target.id === 'mars' && tour && winds.size === vortices.length) return panel('journal')
    if (canScoop()) {
      if (plumeLog.size === plumes.length) return panel('journal')
      samplingIce = !samplingIce
      notice(samplingIce ? '集粒器已打开 · 穿过冰羽或在其中悬停' : '集粒器已关闭')
      groundHUD()
      return
    }
    if (canProbeIo()) {
      if (ioLog.size === ioSites.length) return panel('journal')
      samplingIo = !samplingIo
      scan = samplingIo ? 2.6 : 0
      notice(samplingIo ? '探测已开 · 飞过目标高度自动记录' : '已停止火山探测')
      groundHUD()
      return
    }
    if (salvage && !nearby.underwater) {
      changeAltitude()
      return
    }
    if (nearby.underwater) {
      const i = nearby.index
      if (i === -1) {
        lift()
        return
      }
      if (nearby.distance <= 5) {
        salvage = null
        recovered.add(i)
        save()
        nearby = surface.update(0, { yaw, pitch, aspect, hover })
        notice(
          '打捞成功 · ' +
            caches[i].name +
            (recovered.size === caches.length ? '　J 查看藏品' : '　H 前往下一处'),
        )
      } else {
        scan = 2.6
        notice(caches[i].name + ' · ' + Math.ceil(nearby.distance) + ' m　' + depthHint() + '　B 锁定')
      }
      return
    }
    if (nearby.index === -1) {
      returnToOrbit()
      return
    }
    if (nearby.distance <= 5) {
      const id = nearby.index,
        set = sets[target.id]
      set.add(id)
      save()
      nearby = surface.update(0, { yaw, pitch, aspect, hover })
      const unlock = paints.find((p) => p.need === Number($('total').textContent))
      const reward = unlock
        ? '　已解锁「' + unlock.name + '」涂装 · 藏品中更换'
        : set.size === 3
          ? '　此处勘探完成！'
          : '　' + set.size + ' / 3'
      notice('收集成功 · ' + relic(target, id) + reward)
    } else {
      scan = 2.6
      notice(
        '遗物信号 · ' +
          Math.ceil(nearby.distance) +
          ' m　' +
          (hover && nearby.horizontal < 4 ? '按 V 降落收集' : directionText()),
      )
    }
  } else if (!inOrbit()) navigate(target)
  else if (target.region) land()
  else requestDive()
}
function depthHint() {
  const delta = caches[nearby.index].depth - nearby.diveDepth
  return Math.abs(delta) < 1 ? '同层' : (delta > 0 ? '下潜 ' : '上浮 ') + Math.round(Math.abs(delta)) + ' m'
}
function directionText(a = nearby.bearing) {
  return Math.abs(a) < 0.14
    ? '正前方'
    : (a < 0 ? '← 左转 ' : '右转 → ') + Math.round((Math.abs(a) * 180) / PI) + '°'
}
function toggleTour() {
  if (crossing && !busy && !dialog.open) {
    crossing.paused = !crossing.paused
    groundHUD()
    return
  }
  if (nearEarth() && !busy && !dialog.open) {
    if (solarCourse) {
      solarCourse = null
      notice('已切回自由飞行')
    } else {
      velocity = 0
      const offset = camera.position.clone().sub(earth.pos).divideScalar(earth.r)
      solarCourse = earthOrbit(offset, yaw, pitch, orbitRoll)
      view.reset()
      notice('环地飞行 · 选择下方观景点可前往悬停')
    }
    flightHUD()
    return
  }
  if (nearSun() && !busy && !dialog.open) {
    if (solarCourse) {
      solarCourse = null
      notice('已切回自由飞行')
    } else {
      velocity = 0
      const offset = camera.position.clone().sub(sun.pos).divideScalar(sun.r)
      solarCourse = sunOrbit(offset, disk.rotation.y, yaw, pitch, orbitRoll, corona.regions, aspect)
      view.reset()
      notice('追日环航 · 可悬停观测，移动接管')
    }
    flightHUD()
    return
  }
  if (rings && !busy && !dialog.open) {
    rings.course.toggle()
    return
  }
  salvage = null
  if (descent && !busy && !dialog.open) {
    descent.toggleStorm()
    return
  }
  observing = false
  if (ocean && !busy && !dialog.open) {
    tour = tour ? null : ocean.course()
    $('tour').style.setProperty('--travel', '0%')
    notice(tour ? '潜航器接近热泉 · 移动可接管' : '已切回手动驾驶')
    groundHUD()
    return
  }
  if (surface && target.id === 'triton' && !busy && !dialog.open && !tour) {
    const next = geysers.findIndex((_, i) => !geyserLog.has(i))
    return flyToVent(next >= 0 ? next : (nearby.fountain.id + 1) % geysers.length)
  }
  const plan = tours[target.id]
  if (!surface || !plan || busy || dialog.open) return
  if (tour) {
    tour = null
    notice('已切回手动驾驶')
  } else {
    hover = true
    targetClearance = null
    $('tour').style.setProperty('--travel', '0%')
    surface.frost?.select(-1)
    tour = startTour(target.id)
    if (
      (target.id === 'titania' ||
        target.id === 'mercury' ||
        target.id === 'europa' ||
        target.id === 'moon' ||
        target.id === 'io' ||
        target.id === 'enceladus' ||
        target.id === 'mars' ||
        target.id === 'venus' ||
        target.id === 'pluto') &&
      nearby.pinned
    )
      nearby = surface.update(0, { yaw, pitch, aspect, hover, pin: -1 })
    notice(
      plan.title +
        (target.id === 'titania'
          ? matchMedia('(pointer: coarse)').matches
            ? ' · 按钮亮起时点震波探测'
            : ' · 靠近标记时按 F 探测，等候回波'
          : target.id === 'moon'
            ? matchMedia('(pointer: coarse)').matches
              ? ' · 按钮亮起时捕获碎片'
              : ' · 按钮亮起时按 F 捕获碎片'
            : target.id === 'pluto'
              ? matchMedia('(pointer: coarse)').matches
                ? ' · 拍摄日食的三个阶段'
                : ' · 入影、全食、出影时分别按 F 拍摄'
              : target.id === 'venus'
                ? radar
                  ? ' · 雷达测绘中'
                  : matchMedia('(pointer: coarse)').matches
                    ? ' · 点开启雷达看云下地形'
                    : ' · 按 F 开启雷达看云下地形'
                : target.id === 'mars' && winds.size < vortices.length
                  ? matchMedia('(pointer: coarse)').matches
                    ? ' · 按钮亮起时投放风标'
                    : ' · 按钮亮起时按 F 投放风标'
                  : target.id === 'enceladus' && !samplingIce && plumeLog.size < plumes.length
                    ? ' · 按 F 打开集粒器'
                    : target.id === 'io' && !samplingIo && ioLog.size < ioSites.length
                      ? ' · 按 F 开启火山探测'
                      : ' · 移动或拖动视角即可接管'),
    )
  }
  groundHUD()
}
$('tour').onclick = toggleTour
function lift() {
  observing = false
  salvage = null
  if (busy || warp || descent || rings) return
  if (crossing) {
    crossing.reverse()
    groundHUD()
    return
  }
  if (ocean) return startCrossing(true)
  if (!surface && target.id === 'saturn' && inOrbit()) {
    enterRings()
    return
  }
  if (surface) {
    targetClearance = null
    tour = null
    hover = !hover
    if (!hover) radar = samplingIce = samplingIo = false
    pitch = bank = 0
    notice(
      nearby.underwater
        ? hover
          ? '正在上浮 · V 取消起飞'
          : '已取消起飞'
        : hover
          ? 'E 上升，Q 下降，H 一键俯瞰'
          : nearby.overSea
            ? '正在降至海面 · 按住加速滑行'
            : atGeyser()
              ? '正在着陆 · 靠近喷口仍可乘流升空'
              : exploringIce()
                ? '正在着陆 · 可在坑底步行勘探'
                : '正在着陆 · 靠近信标后按 F 收集',
    )
    groundHUD()
  } else if (target.region) {
    if (inOrbit()) land(true)
    else navigate(target, 'hover')
  } else if (target.id === 'sun') navigate(byId.mars, 'hover')
}
function salvageTitle() {
  return recovered.size === caches.length ? '重游冰下' : '冰下寻宝'
}
function canSalvage() {
  return (
    target.id === 'earth' &&
    !hover &&
    !nearby.descendingToLand &&
    (salvage ||
      (nearby.z <= 9 &&
        nearby.z >= -145 &&
        Math.abs(nearby.x) < 55 &&
        (nearby.floating || Math.abs(nearby.x) < 9)))
  )
}
function changeAltitude() {
  observing = false
  if (rings && !busy && !dialog.open) {
    rings.course.level()
    return
  }
  if (!surface || busy || dialog.open) return
  if (crossing) return finishCrossing()
  if (ocean) {
    ocean.sonar()
    notice('声呐脉冲 · ' + vents[nearby.index].name + '　' + Math.round(nearby.distance) + ' m')
    return
  }
  if (!hover) {
    if (!canSalvage()) return
    if (nearby.pinned) nearby = surface.update(0, { yaw, pitch, aspect, hover, pin: -1 })
    salvage = salvage ? null : startSalvage(recovered, nearby)
    notice(salvage ? salvageTitle() + ' · 移动或单指、左键拖动即可接管' : '已切回手动')
    groundHUD()
    return
  }
  tour = null
  targetClearance = (targetClearance ?? nearby.clearance) > 90 ? 17 : 240
  pitch = 0
  notice(targetClearance === 240 ? '升至 240 m · 俯瞰地貌' : '回到 17 m · 低空巡航')
}
$('summit').onclick = changeAltitude
function align() {
  if (crossing && !busy) {
    crossing.stopAt = null
    crossing.guide = !crossing.guide
    groundHUD()
    return
  }
  observing = false
  salvage = null
  if (!surface || nearby.index < 0 || busy) return
  tour = null
  radar = samplingIce = samplingIo = false
  if (ocean) {
    yaw += nearby.bearing
    pitch = nearby.aimPitch
    ocean.sonar()
    return
  }
  if (nearby.pinned) {
    nearby = surface.update(0, { yaw, pitch, aspect, hover, pin: -1 })
    notice('已解除锁定 · 追踪最近遗物')
    return
  }
  yaw += nearby.bearing
  pitch = hover || nearby.underwater ? clamp(nearby.aimPitch, -1.5, 1.5) : 0
  nearby = surface.update(0, { yaw, pitch, aspect, hover, pin: nearby.index })
  scan = 2.6
  notice(
    '已锁定 · ' +
      (nearby.underwater ? caches[nearby.index].name : relic(target, nearby.index)) +
      (hover ? '　平距 ' + Math.ceil(nearby.horizontal) + ' m' : ''),
  )
}
function photo() {
  document.body.classList.toggle('photo')
}
$('photo').onclick = photo
canvas.addEventListener('dblclick', () => {
  if (document.body.classList.contains('photo')) photo()
})
$('lift').onclick = lift
$('weather').onclick = () => {
  if (rings) rings.course.light()
  else weatherCycle = true
}
$('align').onclick = align
$('action').onclick = action
$('leave').onclick = returnToOrbit
$('direct').onclick = () => requestDive()
$('satellite').onclick = () => navigate(moonOf(target))
$('atlas').onclick = () => panel('atlas')
let releaseAtlas
function openAtlas(w) {
  label('panelCode', 'PLANETARY ATLAS')
  document.querySelector('h2').textContent = w.name + ' · 星体剖面'
  const travel =
    warp || (descent && w === target)
      ? null
      : () => {
          dialog.close()
          requestDive(w)
        }
  const index = w === target && descent ? descent.index : -1
  releaseAtlas = showAtlas($('content'), w, profiles[w.id], index, samples[w.id], travel)
  dialog.scrollTop = 0
}
dialog.addEventListener('close', () => {
  releaseAtlas?.()
  releaseAtlas = null
})

function panel(type) {
  if (busy) return
  keys.clear()
  const [code, title] = {
    map: ['SOLAR SYSTEM', '太阳系星图'],
    atlas: ['PLANETARY ATLAS', '星体剖面'],
    journal: ['RELICS · ' + $('total').textContent + ' / 42', '遗物收藏'],
    settings: ['SYSTEM', '设置与操作'],
  }[type]
  label('panelCode', code)
  document.querySelector('h2').textContent = title
  const content = $('content')
  content.innerHTML = ''
  if (type === 'atlas') {
    openAtlas(target)
  } else if (type === 'map') {
    content.innerHTML =
      '<div id="chartMode"><button class="selected">飞往近轨</button><button>深入星体</button><button>查看剖面</button></div><p id="mapHelp"></p>'
    let mode = 0
    const modes = [...$('chartMode').children]
    modes.forEach((el, i) => {
      el.onclick = () => {
        mode = i
        modes.forEach((item, j) => item.classList.toggle('selected', i === j))
        label(
          'mapHelp',
          [
            '选择天体前往近轨。F 飞入大气或着陆，土星按 V 穿越星环。',
            '直达日冕、巨行星大气或岩冰天体的探针起点。',
            '选择天体查看结构、组成和采样记录。',
          ][mode],
        )
      }
    })
    modes[0].click()
    starChart(
      target,
      sets,
      (w) => {
        if (mode === 2) {
          content.innerHTML = ''
          openAtlas(w)
          return
        }
        dialog.close()
        if (mode === 1 && w === target && descent) return
        navigate(w, mode === 1)
      },
      samples,
    )
  } else if (type === 'journal') {
    collectionPanel(
      sets,
      paint,
      (i) => {
        paint = i
        ship.repaint(paints[i])
        save()
      },
      winds.size,
    )
    const log = document.createElement('section')
    log.id = 'scienceLog'
    const total = Object.values(profiles).reduce((sum, p) => sum + p.layers.length, 0)
    const count = Object.values(samples).reduce((sum, set) => sum + set.size, 0)
    log.innerHTML =
      '<p>深部样本　' +
      count +
      ' / ' +
      total +
      (count === total ? '　已完成太阳系内部图谱！' : '　·　点击查看对应天体的剖面') +
      '</p>'
    for (const w of worlds) {
      if (!samples[w.id].size) continue
      const item = document.createElement('button')
      const data = profiles[w.id].layers
      item.innerHTML =
        '<b>' +
        w.name +
        '　' +
        samples[w.id].size +
        '/' +
        data.length +
        '</b><span>' +
        data
          .filter((_, i) => samples[w.id].has(i))
          .map((l) => l.name)
          .join(' · ') +
        '</span>'
      item.onclick = () => openAtlas(w)
      log.append(item)
    }
    if (!count) log.innerHTML = '<p>深部样本　0 / ' + total + '　·　按 G 深入星体，按 F 采样。</p>'
    $('coatings').after(log)
    const windLog = document.createElement('section')
    windLog.id = 'windLog'
    windLog.innerHTML = '<p>水手谷测风　' + winds.size + ' / 3　·　低飞至尘柱 43 米内投放风标</p>'
    for (const [i, cell] of vortices.entries()) {
      const tag = document.createElement('span')
      tag.textContent = (winds.has(i) ? '✓ ' : '○ ') + cell.name
      tag.classList.toggle('done', winds.has(i))
      windLog.append(tag)
    }
    $('coatings').after(windLog)
    function observation(id, name, seen, note, image, core = false) {
      const entry = document.createElement('button')
      const solar = id === 'sun'
      entry.classList.toggle('recorded', seen)
      entry.title = '前往' + byId[id].name + (solar ? '' : '大气')
      const heading = document.createElement('b')
      heading.textContent = byId[id].name + ' · ' + name
      const summary = document.createElement('span')
      summary.textContent = seen ? note : solar ? '尚未穿越 · 前往太阳' : '尚未观测 · 前往大气'
      entry.append(heading, summary)
      if (seen) {
        const photo = document.createElement('img')
        photo.src = image
        photo.alt = name + (solar || core ? '模拟近景' : '模拟俯瞰')
        entry.prepend(photo)
      }
      entry.onclick = () => {
        dialog.close()
        if (descent && target.id === id) return
        navigate(byId[id], true)
      }
      return entry
    }
    const gallery = document.createElement('section')
    gallery.id = 'stormLog'
    gallery.innerHTML = '<p>风暴图鉴　' + sightings.size + ' / 4　·　进入风暴中心自动记录</p>'
    for (const [id, [name, note]] of Object.entries(stormNotes)) {
      const photo = './' + id + '-vortex.jpg'
      gallery.append(observation(id, name, sightings.has(id), note, photo))
    }
    const arches = document.createElement('section')
    arches.id = 'solarLog'
    arches.innerHTML = '<p>日珥图鉴　' + passes.size + ' / 2　·　按 L 巡游或自行穿过弧下</p>'
    for (const [i, gate] of solarGates.entries()) {
      const note = i ? '沿磁场流动的等离子体，勾勒出交叠的亮弧。' : '日珥中的等离子体比周围的日冕更冷、更密。'
      arches.append(
        observation('sun', gate.name, passes.has(i), note, i ? './sun-twin.jpg' : './sun-arch.jpg'),
      )
    }
    const hold = document.createElement('section')
    hold.id = 'salvageLog'
    hold.innerHTML =
      '<p>冰下宝物　' + recovered.size + ' / ' + caches.length + '　·　地球着陆后按 H 冰下寻宝</p>'
    const notes = [
      '环形刻度间，一枚金色指针在潮汐中摆动。',
      '三道银环围着一颗冰蓝色的星核旋转。',
      '一簇玫瑰色晶体，藏在冰川刻出的深槽中。',
    ]
    caches.forEach((c, i) => {
      const entry = document.createElement('button')
      const seen = recovered.has(i)
      entry.classList.toggle('recorded', seen)
      entry.innerHTML =
        '<b>' +
        c.name +
        ' · ' +
        c.depth +
        ' m</b><span>' +
        (seen ? notes[i] : '尚未打捞 · 前往地球近轨') +
        '</span>'
      if (seen) {
        const photo = document.createElement('img')
        photo.src = './dive-' + i + '.jpg'
        photo.alt = c.name + '水下近景'
        entry.prepend(photo)
      }
      entry.onclick = () => {
        dialog.close()
        if (!surface || target.id !== 'earth') navigate(byId.earth)
      }
      hold.append(entry)
    })
    const tracks = document.createElement('section')
    tracks.id = 'ringLog'
    tracks.innerHTML = '<p>土星环观测　' + ringLog.size + ' / 3　·　V 穿越星环，F 开启探测</p>'
    regions.forEach(({ name, note }, i) => {
      const entry = document.createElement('button')
      const seen = ringLog.has(i)
      entry.classList.toggle('recorded', seen)
      entry.innerHTML =
        (seen ? '<img src="./ring-' + i + '.jpg" alt="' + name + '近景">' : '') +
        '<b>' +
        name +
        '</b><span>' +
        (seen ? note : '尚未记录 · 前往土星近轨') +
        '</span>'
      entry.onclick = () => {
        dialog.close()
        if (!rings) navigate(byId.saturn)
      }
      tracks.append(entry)
    })
    const nuclei = document.createElement('section')
    nuclei.id = 'coreLog'
    nuclei.innerHTML =
      '<p>核心图鉴　' + cores.size + ' / 4　·　点「星心」直达或按 B 环航，穿入星心自动记录</p>'
    for (const [id, [name, note]] of Object.entries(coreNotes)) {
      nuclei.append(observation(id, name, cores.has(id), note, './core-' + id + '.jpg', true))
    }
    const volcano = document.createElement('section')
    volcano.id = 'ioLog'
    const here = !!surface && target.id === 'io'
    const instruction = ioLog.size === ioSites.length ? '已集齐 · L 重游' : 'L 巡游，F 开启探测'
    volcano.innerHTML = '<p>木卫一火山　' + ioLog.size + ' / 3　·　' + instruction + '</p>'
    ioSites.forEach(({ name, note }, i) => {
      const entry = document.createElement('button')
      const seen = ioLog.has(i)
      entry.classList.toggle('recorded', seen)
      entry.innerHTML =
        (seen ? '<img src="./io-' + i + '.jpg" alt="' + name + '近景">' : '') +
        '<b>' +
        name +
        '</b><span>' +
        (seen ? note : here ? (tour ? '返回巡游' : '开始巡游') : '尚未探测 · 前往木卫一') +
        '</span>'
      entry.onclick = () => {
        dialog.close()
        if (here) {
          if (!tour) toggleTour()
        } else navigate(byId.io)
      }
      volcano.append(entry)
    })
    const rocks = document.createElement('section')
    rocks.id = 'lunarLog'
    rocks.innerHTML = '<p>静海 · 月岩标本　' + lunarLog.size + ' / 3　·　飞入撞击喷流捕获碎片</p>'
    const atMoon = surface && target.id === 'moon'
    strikes.forEach(({ name, note }, i) => {
      const entry = document.createElement('button')
      const seen = lunarLog.has(i)
      entry.classList.toggle('recorded', seen)
      entry.innerHTML =
        (seen ? '<img src="./moon-sample-' + i + '.jpg" alt="静海撞击点 ' + (i + 1) + '">' : '') +
        '<b>' +
        name +
        '</b><span>' +
        (seen ? note : atMoon ? (tour ? '返回航线' : '开始追踪') : '未采集 · 前往静海') +
        '</span>'
      entry.onclick = () => {
        dialog.close()
        if (atMoon) {
          if (!tour) toggleTour()
        } else navigate(byId.moon, 'hover')
      }
      rocks.append(entry)
    })
    if (atMoon) content.prepend(rocks)
    else windLog.after(rocks)
    const ice = document.createElement('section')
    ice.id = 'plumeLog'
    const iceHint = plumeLog.size === plumes.length ? '已集齐 · L 重游' : 'L 穿行，F 打开集粒器'
    ice.innerHTML = '<p>土卫二冰羽　' + plumeLog.size + ' / ' + plumes.length + '　·　' + iceHint + '</p>'
    const atIce = !!surface && target.id === 'enceladus'
    plumes.forEach(({ name, note }, i) => {
      const entry = document.createElement('button')
      const seen = plumeLog.has(i)
      entry.classList.toggle('recorded', seen)
      entry.innerHTML =
        (seen ? '<img src="./plume-' + i + '.jpg" alt="冰羽采样点 ' + (i + 1) + '">' : '') +
        '<b>' +
        name +
        '</b><span>' +
        (seen ? note : atIce ? '沿虎纹裂谷穿过冰羽' : '未采集 · 前往土卫二低空') +
        '</span>'
      entry.onclick = () => {
        dialog.close()
        if (atIce) {
          if (!tour) toggleTour()
        } else navigate(byId.enceladus, 'hover')
      }
      ice.append(entry)
    })
    const atVenus = !!surface && target.id === 'venus'
    const venusLog = radarChart(
      survey,
      () => {
        dialog.close()
        if (atVenus) {
          if (!tour) toggleTour()
        } else navigate(byId.venus, 'hover')
      },
      atVenus ? (tour ? '点击返回环测' : '点击开始环测') : '点击前往金星',
    )
    if (atVenus) content.prepend(venusLog)
    else windLog.after(venusLog)
    log.after(tracks, hold, arches, gallery, nuclei, volcano, ice)
    if (surface && target.id === 'pluto') content.prepend(eclipseLog.panel())
    else if (eclipseLog.count()) arches.after(eclipseLog.panel())
    const photos = album.panel()
    if (descent && target.id === 'sun') content.prepend(photos)
    else arches.after(photos)
    if (atIce) content.prepend(ice)
    if (here) content.prepend(volcano)
    if (descent && coreNotes[target.id]) content.prepend(nuclei)
    const gems = document.createElement('section')
    gems.id = 'diamondLog'
    gems.innerHTML =
      '<p>海王星 · 钻石雨假说　' +
      diamonds.size +
      ' / 3　·　' +
      (matchMedia('(pointer: coarse)').matches ? '点潜入钻石雨，晶雨中点捕获' : 'H 潜航，F 捕获') +
      '</p>'
    const atNeptune = descent && target.id === 'neptune'
    showers.forEach(({ name, note }, i) => {
      const entry = observation('neptune', name, diamonds.has(i), note, './neptune-' + i + '.jpg', true)
      if (atNeptune) {
        entry.title = '返回飞船'
        if (!diamonds.has(i)) entry.querySelector('span').textContent = '未捕获 · 潜航时留意晶雨'
      }
      gems.append(entry)
    })
    if (atNeptune) content.prepend(gems)
    else gallery.after(gems)
    const springs = document.createElement('section')
    springs.id = 'ventLog'
    springs.innerHTML = '<p>木卫二 · 冰下热泉模拟　' + ventLog.size + ' / 3　·　潜航至热泉 20 米内采样</p>'
    const atEuropa = surface && target.id === 'europa'
    vents.forEach(({ name, note, sample }, i) => {
      const seen = ventLog.has(i)
      const entry = observation(
        'europa',
        name,
        seen,
        sample + ' · ' + note,
        './europa-vent-' + i + '.jpg',
        true,
      )
      if (!seen)
        entry.querySelector('span').textContent = atEuropa
          ? ocean
            ? '寻访热泉'
            : hover
              ? '部署并寻访'
              : '起飞后可部署'
          : '前往木卫二低空'
      entry.title = atEuropa
        ? seen
          ? '返回木卫二'
          : ocean || hover
            ? '寻访' + name
            : '低空起飞'
        : '前往木卫二低空'
      entry.onclick = () => {
        dialog.close()
        if (!atEuropa) navigate(byId.europa, 'hover')
        else if (!seen && !busy) {
          if (crossing) {
            if (crossing.dir < 0) crossing.reverse()
            crossing.paused = false
            crossing.stopAt = null
            crossing.vent = i
            notice('穿冰后寻访 · ' + name)
          } else if (ocean) {
            tour = ocean.course(i)
            nearby = ocean.update(0, { aspect, yaw, pitch, touring: true })
            notice('寻访热泉 · ' + name)
          } else if (hover) deployOcean(i)
          else lift()
        }
      }
      springs.append(entry)
    })
    if (atEuropa) content.prepend(springs)
    else hold.after(springs)
    const iceGallery = document.createElement('section')
    iceGallery.id = 'iceLog'
    iceGallery.innerHTML =
      '<p>木卫二 · 模拟冰芯　' + iceLog.size + ' / 3　·　穿冰途中自动对准，32 米内采样</p>'
    iceSamples.forEach(({ name, note }, i) => {
      const seen = iceLog.has(i)
      const entry = observation('europa', name, seen, note, './ice-core-' + i + '.jpg', true)
      entry.title = !atEuropa
        ? '前往木卫二低空'
        : seen
          ? '继续探索'
          : crossing
            ? '导引至冰芯'
            : ocean
              ? '穿冰上浮'
              : hover
                ? '穿冰下潜'
                : '低空起飞'
      if (!seen) entry.querySelector('span').textContent = entry.title
      entry.onclick = () => {
        dialog.close()
        if (!atEuropa) return navigate(byId.europa, 'hover')
        if (seen || busy) return
        if (!crossing) {
          if (ocean) startCrossing(true)
          else if (hover) deployOcean()
          else return lift()
        }
        crossing.vent = undefined
        crossing.locate(i)
        notice('抵达后自动悬停 · ' + name)
        groundHUD()
      }
      iceGallery.append(entry)
    })
    if (crossing) springs.before(iceGallery)
    else springs.after(iceGallery)
    const polar = document.createElement('section')
    polar.id = 'polarLog'
    polar.innerHTML = '<p>土星 · 北极风标　' + polarLog.size + ' / 3　·　六角追风时分区投放</p>'
    const atPole = descent && target.id === 'saturn'
    windZones.forEach(({ name, note }, i) => {
      const seen = polarLog.has(i)
      const card = observation('saturn', name, seen, note, './saturn-zone-' + i + '.jpg', true)
      if (!seen) card.querySelector('span').textContent = atPole ? '飞入风区投放风标' : '前往土星大气'
      if (atPole) {
        card.title = '继续探索'
        card.onclick = () => dialog.close()
      }
      polar.append(card)
    })
    if (atPole) content.prepend(polar)
    else gallery.after(polar)
    const lights = document.createElement('section')
    lights.id = 'auroraLog'
    lights.innerHTML = '<p>天王星 · 极光观测　' + auroraLog.size + ' / 3　·　靠近时激发光幕</p>'
    const atUranus = descent && target.id === 'uranus'
    arcs.forEach(({ name, note }, i) => {
      const seen = auroraLog.has(i)
      const card = observation('uranus', name, seen, note, './uranus-arc-' + i + '.jpg', true)
      if (!seen) card.querySelector('span').textContent = atUranus ? '追逐极光，激发光幕' : '前往天王星大气'
      if (atUranus) {
        card.title = '继续探索'
        card.onclick = () => dialog.close()
      }
      lights.append(card)
    })
    if (atUranus) content.prepend(lights)
    else gallery.after(lights)
    const sections = document.createElement('section')
    sections.id = 'faultLog'
    sections.innerHTML = '<p>天卫三 · 梅西纳峡谷　' + faultLog.size + ' / 3　·　低空发射震波并接收回波</p>'
    const onTitania = surface && target.id === 'titania'
    faults.forEach(({ name, note }, i) => {
      const seen = faultLog.has(i)
      const card = observation('titania', name, seen, note, './titania-fault-' + i + '.jpg', true)
      if (!seen) card.querySelector('span').textContent = onTitania ? '断层巡航中靠近探测' : '前往天卫三'
      card.title = onTitania ? '继续探索' : '前往天卫三'
      card.onclick = () => {
        dialog.close()
        if (!onTitania) navigate(byId.titania, 'hover')
      }
      sections.append(card)
    })
    if (onTitania) content.prepend(sections)
    else gallery.after(sections)
    const fans = document.createElement('section')
    const onTriton = surface && target.id === 'triton'
    fans.id = 'geyserLog'
    fans.innerHTML = '<p>海卫一 · 南极喷泉　' + geyserLog.size + ' / 3　·　乘流升至顶部记录</p>'
    geysers.forEach(({ name, note }, i) => {
      const seen = geyserLog.has(i)
      const card = observation('triton', name, seen, note, './triton-jet-' + i + '.jpg', true)
      card.title = onTriton ? '飞往' + name : '前往海卫一'
      if (!seen) card.querySelector('span').textContent = card.title
      card.onclick = () => {
        dialog.close()
        if (onTriton) flyToVent(i)
        else navigate(byId.triton, 'hover')
      }
      fans.append(card)
    })
    if (onTriton) content.prepend(fans)
    else rocks.after(fans)
    const frost = document.createElement('section')
    const atMercury = surface && target.id === 'mercury'
    frost.id = 'frostLog'
    frost.innerHTML = '<p>水星 · 极区冰样　' + frostLog.size + ' / 3　·　接近冷阱后遥控钻探</p>'
    deposits.forEach(({ name, note }, i) => {
      const seen = frostLog.has(i)
      const entry = observation('mercury', name, seen, note, './mercury-ice-' + i + '.jpg', true)
      entry.title = atMercury ? (seen ? '继续探索' : '飞往' + name) : '前往水星北极'
      if (!seen) entry.querySelector('span').textContent = entry.title
      entry.onclick = () => {
        dialog.close()
        if (!atMercury) return navigate(byId.mercury, 'hover')
        if (!seen) seekFrost(i)
      }
      frost.append(entry)
    })
    if (atMercury) content.prepend(frost)
    else rocks.after(frost)
    if (rings) content.prepend(tracks)
  } else {
    content.innerHTML = `
      <p>点击星图选择目的地，或拖动视角自行驾驶。按 F 自动巡航，到达后再次按 F 着陆或飞进巨行星。也可以直接驾驶飞船进入云层。按 C 查看剖面。</p>
      <p>进场与返航 · 空格悬停或继续，R 反向，Shift 加速，F 跳过，P 隐藏界面。</p>
      <div class="option"><label for="quality">渲染精度</label><select id="quality"><option value="auto">自适应</option><option value="high">高清</option><option value="low">流畅</option></select></div>
      <div class="option"><label for="volume">音乐音量</label><input type="range" min="0" max="1" step=".01" id="volume"></div>
      <div class="option"><span>回到太阳起点，保留藏品</span><button id="home">返回起点</button></div>
      <p>飞行 · W / S 前进和倒退，A / D 转向，方向键调整航向，Shift 加力，空格制动。巡航时按 F 取消。<br>地表 · V 起降，E 爬升，Q 下降，松开保持离地高度。H 切换高低空。T 切换天气或光照，B 对准并锁定遗物，再按解除。冥王星按 L 追影巡游，飞行中按 F 定点观测日食，日食中按 F 拍摄，J 查看。金星飞行中按 F 切换穿云雷达，B 锁定遗物。金星、地球、火星、月球、木卫一、木卫二、土卫六和土卫二按 L 自动巡游，移动或单指、左键拖动即可接管。土卫二按 L 沿裂谷飞行，F 打开集粒器。穿过冰羽或在其中悬停，T 切换喷发强度，J 查看冰粒。木卫一按 L 穿过喷发柱，飞行中按 F 开启火山探测。手动飞行时按 B 可切回遗物追踪。地球着陆后在营地按 H 引导入水，水中按 Q 下潜、E 上浮，松开定深。B 对准宝物，F 打捞，V 出水起飞。地球可按 T 切换极光夜、极昼晴空、阵雪和暴风雪。WASD 移动，拖动视角，Shift 奔跑，空格跳跃。F 扫描，在 5 米内按 F 收集，R 返回飞船。<br>触屏 · 左摇杆移动，拖动画面转向，长按双箭头加速。<br>太阳 · H 潜入日心，抵达后再按 H 追光升空。这两段航程中 F 拍摄当前层位，T 慢镜观测，J 查看相册。手动驾驶时 F 采样。L 巡游日珥，穿过弧下自动记录。按住 W 继续下潜，空格保持深度，Q 上浮，E 下潜。<br>视角 · X 切换跟随、驾驶舱与舷外。右键或双指拖动环视，松手回正，巡游继续。Z 切换 1、2、4 倍，滚轮或双指捏合连续变焦。<br>快捷键 · P 隐藏或显示界面，M 星图，J 藏品，Esc 暂停或关闭。</p>
      <p>土星环 · 土星近轨按 V 穿越星环，F 开启探测，在环面上下 18 米内飞过 A 环、卡西尼缝和 B 环可自动记录。L 切换巡游，移动或拖动接管，W/S 进退，A/D 转向，E/Q 升降，H 贴近或俯瞰，T 切换日食，G 飞入大气，R 返轨。</p>
      <p>深部 · W / S 下潜与上浮，左右转向。按住空格保持深度平飞，Q / E 单独升降。升至顶部持续上浮可返航。点击右侧层位自动前往，F 采样，R 返航。<br>巨行星 · L 飞入风暴，靠近中心后自动记录。再按 L 回到云顶，移动或拖动视角可接管。按 B 环绕、穿越和回望星心。进入深层后 L 或左侧按钮也可开启环航。星心与风暴距离为场景米，磁场与深部为模拟成像，J 查看图鉴。</p>
      <p>星体内部采用简化模型，飞船耐压与地层穿透为科幻设定。为便于探索，薄层在航程中会放大，深度按模型换算。藏品与采样保存在本机浏览器中。</p>
      <p><a href="SCIENCE.md" target="_blank" rel="noopener">科学资料与模型说明</a></p>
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
        if (surface || descent || rings) depart()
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
    if (['KeyM', 'KeyJ', 'KeyC'].includes(e.code) && !e.repeat) dialog.close()
    return
  }
  if (passage) {
    if (e.code === 'Space') e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyF') passage.skip()
    if (e.code === 'KeyR') passage.reverse()
    if (e.code === 'Space') passage.pause()
    if (e.code === 'KeyP' || (e.code === 'Escape' && document.body.classList.contains('photo'))) photo()
    if (e.code.startsWith('Shift')) keys.add(e.code)
    return
  }
  if (e.repeat || busy) return
  if (e.code === 'Space') e.preventDefault()
  play()
  keys.add(e.code)
  if (e.code === 'KeyX') view.cycle()
  if (e.code === 'KeyZ') view.nextZoom()
  if (e.code === 'KeyM') panel('map')
  if (e.code === 'KeyJ') panel('journal')
  if (e.code === 'Escape') {
    e.preventDefault()
    if (document.body.classList.contains('photo')) {
      photo()
      return
    }
    panel('settings')
  }
  if (e.code === 'KeyP') photo()
  if (e.code === 'KeyL') toggleTour()
  if (e.code === 'KeyV') lift()
  if (e.code === 'KeyH' && (surface || rings)) changeAltitude()
  if (e.code === 'KeyH' && descent) descent.toggleChase()
  if (e.code === 'KeyT' && descent) descent.slowStorm()
  if (e.code === 'KeyT' && rings) rings.course.light()
  if (e.code === 'KeyT' && surface) weatherCycle = true
  if (/^Digit[1-5]$/.test(e.code)) visit(Number(e.code.at(-1)) - 1)
  if (e.code === 'KeyB') nearSun() || nearEarth() ? toggleBand() : descent ? descent.toggleCore() : align()
  if (e.code === 'Space' && crossing) toggleTour()
  if (e.code === 'Space' && solarCourse) pauseSun()
  if (e.code === 'KeyF') action()
  if (e.code === 'KeyR') returnToOrbit()
  if (e.code === 'KeyC') panel('atlas')
  if (e.code === 'KeyG' && !descent) requestDive()
  if (e.code === 'KeyH' && !surface && !rings && !descent && !warp && !target.region && moonOf(target))
    navigate(moonOf(target))
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  keys.clear()
  stickX = stickY = 0
})
function steer(dx, dy) {
  if (warp || busy) return
  if (crossing) return crossing.move(dx * 0.028, -dy * 0.028)
  solarCourse = null
  tour = null
  observing = false
  descent?.cancelStorm()
  rings?.course.cancel()
  salvage = null
  const s = 2.8 / Math.max(570, innerHeight)
  yaw += dx * s
  pitch = clamp(pitch - dy * s, -1.52, 1.52)
}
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
  ['climb', 'KeyE'],
  ['sink', 'KeyQ'],
  ['boost', 'ShiftLeft'],
  ['jump', 'Space'],
  ['level', 'Space'],
]) {
  $(id).onpointerdown = (e) => {
    $(id).setPointerCapture(e.pointerId)
    keys.add(key)
  }
  $(id).onlostpointercapture = () => keys.delete(key)
}

let refreshInstruments = true
// Near the Sun use the same local scale as the altitude readout.
function spaceScale() {
  if (nearEarth()) return profiles.earth.radius / earth.r
  if (target !== sun || warp) return 600
  const gap = camera.position.distanceTo(sun.pos) / sun.r
  return T.MathUtils.lerp(profiles.sun.radius / sun.r, 600, T.MathUtils.smoothstep(gap, 5, 9))
}
function drawCraft(speed, throttle, boost, { status, transit, walk = 0 } = {}) {
  const orbit = !surface && !rings && !descent
  let metric, value
  if (crossing) {
    metric = '穿冰'
    value = Math.round(crossing.progress * 100) + '%'
  } else if (transit) {
    metric = transit.down ? '进场' : '返航'
    value = Math.round((transit.down ? transit.p : 1 - transit.p) * 100) + '%'
  } else if (view.mode === 1) {
    const altitude = orbit
      ? Math.max(0, camera.position.distanceTo(target.pos) / target.r - 1) * profiles[target.id].radius
      : 0
    ;[metric, value] = readout(surface, descent, rings, nearby, status, altitude)
  }
  view.render(renderer, ocean?.craft.scene ?? craftScene, craftCam, {
    aspect,
    bank: transit?.roll ?? (rings ? status.roll : bank),
    throttle,
    tint: target.id === 'io' ? 0xff672c : target.color,
    walk,
    yaw: surface && nearby ? nearby.heading : yaw,
    pitch,
    speed: transit ? 100 * throttle : orbit ? speed * spaceScale() : speed,
    unit: transit ? '%' : orbit ? 'km/s' : 'm/s',
    target: target.name,
    value,
    metric,
    boost,
    refresh: refreshInstruments || !!transit,
  })
}
function fly(dt, forward, right, boost, travelTime) {
  let speed
  if (
    solarCourse &&
    (forward || right || down('ArrowLeft') || down('ArrowRight') || down('ArrowUp') || down('ArrowDown'))
  ) {
    solarCourse = null
    notice('已切回自由飞行')
  }
  // Advance in the same rotating frame used by the photosphere. Holding
  // position arrests orbital motion, while the fine plasma keeps moving.
  if (!solarCourse?.paused || solarCourse.earth) disk.rotation.y += dt * 0.012
  if (solarCourse) {
    const leg = solarCourse.update(dt, disk.rotation.y, boost)
    solarCourse.leg = leg
    scratch.copy(camera.position)
    camera.position.copy(target.pos).addScaledVector(leg.pos, target.r)
    speed = scratch.distanceTo(camera.position) / Math.max(0.00001, dt)
    yaw = leg.yaw
    pitch = leg.pitch
    orbitRoll = leg.roll
    if (!solarCourse.earth) burstAge = leg.time - 4.6
    if (leg.done) {
      solarCourse = null
      notice(target === earth ? '环地飞行完成 · 可着陆或进入低空' : '环航完成 · 可飞入太阳')
    }
  } else if (warp) {
    const t = Math.min(1, (warp.elapsed += travelTime) / warp.duration)
    const k = t * t * t * (10 + t * (-15 + 6 * t))
    const turn = Math.pow(1 - t, 4)
    yaw = warp.yaw * turn + (warp.endYaw ?? 0) * (1 - turn)
    pitch = warp.pitch * turn + (warp.endPitch ?? 0) * (1 - turn)
    scratch.copy(camera.position)
    camera.position.lerpVectors(warp.from, warp.end, k)
    speed = scratch.distanceTo(camera.position) / Math.max(travelTime, 0.001)
    if (t >= 1) {
      const { explore, entry } = warp
      warp = null
      if (entry) {
        dive()
        return 0
      }
      if (explore === 'hover') land(true)
      else if (explore) approach()
      else
        notice(
          '已抵达' +
            target.name +
            '近轨' +
            (target.region
              ? ' · 可着陆探索'
              : target.id === 'sun'
                ? ' · 继续前进进入日冕'
                : target.id === 'saturn'
                  ? ' · V 穿越星环，F 飞入大气'
                  : ' · 继续前进穿入云层'),
        )
    }
  } else {
    yaw += right * dt * 1.22
    velocity = damp(velocity, down('Space') ? 0 : forward * (boost ? 580 : 84), down('Space') ? 11 : 2.8, dt)
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
    // A boost step can exceed the diameter of a small moon. Stop on
    // the first intersection instead of tunnelling through its surface.
    let step = velocity * dt
    let contact = null
    for (const w of worlds) {
      const relative = scratch.copy(w.pos).sub(camera.position)
      const along = relative.dot(dir) * Math.sign(step)
      const gapSq = relative.lengthSq() - along * along
      const radius = w.r * (w.region ? 1.08 : 1.015)
      if (along <= 0 || gapSq >= radius * radius) continue
      const hit = along - Math.sqrt(radius * radius - gapSq)
      if (hit < Math.abs(step)) {
        if (step > 0) contact = w
        step = Math.sign(step) * Math.max(0, hit)
        velocity = 0
      }
    }
    if (!busy && target.id === 'saturn' && step && camera.position.distanceTo(target.pos) < target.r * 3) {
      const crossing = planeCrossing(
        camera.position,
        scratch.copy(camera.position).addScaledVector(dir, step),
        target,
      )
      if (crossing) {
        velocity = 0
        enterRings(crossing)
        step = 0
        contact = null
      }
    }
    camera.position.addScaledVector(dir, step)
    speed = Math.abs(velocity)
    if (contact && !busy) {
      target = contact
      if (target.region) land(true)
      else {
        dive()
        return 0
      }
    }
  }
  if (!solarCourse) {
    orbitRoll = damp(orbitRoll, 0, 3.8, dt)
    burstAge += dt
    if (burstAge > 12) burstAge = -7
  }
  if (!nearSun()) falseColor = false
  if (!nearEarth()) magnetic = false
  corona.euv.value = damp(corona.euv.value, Number(falseColor), 6.9, dt)
  corona.flare = eruption(dt, burstAge, camera.position.distanceTo(sun.pos) < sun.r * 18)
  for (const w of worlds) {
    const delta = scratch.copy(camera.position).sub(w.pos)
    const d = delta.length()
    const safe = w.r * (w.region ? 1.08 : 1.015)
    if (d < safe) {
      camera.position.copy(w.pos).addScaledVector(delta.normalize(), safe)
      if (!warp && Math.abs(dir.dot(delta)) > 0.98) velocity = 0
    }
    // Parent and satellite approach zones overlap. Compare surface gaps in
    // the same units so Saturn cannot steal the target at Enceladus arrival.
    if (!warp && d < w.r * 3.3 && target !== w && d - w.r < camera.position.distanceTo(target.pos) - target.r)
      target = w
    w.mesh.userData.advance?.(dt, d / w.r)
    planetDetail(w, d / view.zoom)
    if (w !== sun && !(w === earth && solarCourse?.earth && solarCourse.paused))
      w.mesh.children[0].rotation.y += dt * 0.012
  }
  if (camera.position.length() > 34000) camera.position.setLength(34000)
  const fov = damp(camera.fov, solarFov() + (warp ? 14 : boost && forward ? 7 : 0), 5, dt)
  if (Math.abs(camera.fov - fov) > 0.001) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  camera.rotation.set(pitch, -yaw, orbitRoll, 'YXZ')
  view.apply(camera)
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
  const reach = camera.position.distanceTo(target.pos) / target.r
  $('entry').style.backgroundColor = target.color
  $('entry').style.opacity = target.region
    ? 0
    : target === sun
      ? clamp((1.09 - reach) * 2.9, 0, 0.22)
      : clamp((1.46 - reach) * 1.86, 0, 0.84)
  orbitalWeather(dt, camera, magnetic)
  renderer.render(space, camera)
  drawCraft(speed, throttle, !!warp || (boost && !!forward))
  return speed
}

function flightHUD() {
  const atSun = nearSun()
  const atEarth = nearEarth()
  $('helioscope').hidden = !atSun && !atEarth
  stopBar.hidden = !(atEarth && solarCourse?.earth)
  if (!stopBar.hidden) {
    const t = solarCourse.leg?.time ?? 0
    stopBar.style.setProperty('--progress', (solarCourse.leg?.progress ?? 0) * 100 + '%')
    stopKeys.forEach((node, i) => {
      node.classList.toggle('seeking', solarCourse.destination === i)
      node.classList.toggle('current', Math.abs(t - earthStops[i][1]) < 1.4)
    })
  }
  if (atSun || atEarth) {
    $('band').title = atEarth ? '增强或恢复极光活动' : '切换极紫外伪彩与可见光'
    label('solarTourText', solarCourse ? '手动接管' : atEarth ? '环地飞行' : '追日环航')
    $('solarTour').style.setProperty('--travel', 100 * (solarCourse?.leg?.progress ?? 0) + '%')
    $('sunHold').hidden = !solarCourse
    label('holdText', solarCourse?.paused ? '继续环航' : '悬停观测')
    label(
      'bandText',
      atEarth ? (magnetic ? '恢复常态' : '磁暴增强') : falseColor ? '切回可见光' : '极紫外伪彩',
    )
    $('band').setAttribute('aria-pressed', String(atEarth ? magnetic : falseColor))
  }
  const showRings = target.id === 'saturn' && inOrbit()
  $('lift').hidden = !!solarCourse || !!warp || (!showRings && !target.region && target.id !== 'sun')
  label('liftText', showRings ? '穿越星环' : target.id === 'sun' ? '火星低空穿行' : '低空穿行')
  const orbitName = atEarth ? '环地飞行' : '追日环航'
  label('mode', solarCourse ? (solarCourse.paused ? '悬停观测' : orbitName) : warp ? '自动巡航' : '自由飞行')
  label('caption', falseColor ? '极紫外 · 伪彩' : solarCourse ? orbitName : warp ? '正在前往' : '导航目标')
  label('name', target.name)
  label('en', target.en)
  label('kind', solarCourse?.leg?.phase ?? target.type)
  const d = Math.max(0, camera.position.distanceTo(target.pos) / target.r - 1)
  label('distance', Math.round(d * profiles[target.id].radius).toLocaleString('en-US') + ' km')
  if (warp) button('取消巡航', 'close')
  else if (!inOrbit()) button('自动巡航', 'fast')
  else if (target.region) button('着陆探索', 'land')
  else if (target.id === 'sun') button('飞入太阳', 'land')
  else button('飞入大气', 'land')
  $('direct').hidden = !!warp || !!solarCourse?.earth || (!target.region && inOrbit())
  label('directText', target.region ? '地层探针' : '直接飞入')
  $('satellite').hidden = !!warp || !!target.region || !inOrbit() || target.id === 'sun'
  if (!$('satellite').hidden) label('moonText', '前往' + moonOf(target).name)
  for (const w of worlds) {
    const dist = w.pos.distanceTo(camera.position)
    const tag = w.tag
    tag.hidden = true
    if (w === target || dist > 1000 || warp || solarCourse?.earth) continue
    const p = scratch.copy(w.pos).project(camera)
    if (p.z > 1 || p.z < 0 || Math.abs(p.x) > 0.87 || Math.abs(p.y) > 0.64) continue
    const x = ((p.x + 1) * innerWidth) / 2,
      y = ((1 - p.y) * innerHeight) / 2 + (innerHeight * w.r * camera.zoom) / dist + 20
    if ((x < 270 && y < innerHeight * 0.59) || y > innerHeight * 0.79) continue
    tag.hidden = false
    tag.style.left = x + 'px'
    tag.style.top = y + 'px'
  }
}
function canScoop() {
  return (
    target.id === 'enceladus' && hover && !nearby.pinned && (!!tour || samplingIce || nearby.distance > 5)
  )
}
function canProbeIo() {
  return target.id === 'io' && hover && !nearby.pinned && (!!tour || samplingIo || nearby.distance > 5)
}
// Keep relic scanning available at camp, on foot and whenever the player
// locks onto a beacon. The assisted tour and nearby vortices use F to launch.
function windTarget() {
  if (!hover || !nearby?.dust || nearby.pinned) return null
  const wind = targetWind(nearby, winds)
  return tour || (wind?.range < 75 && nearby.altitude < 80) ? wind : null
}
function surveyingFault() {
  return hover && nearby?.fault && !nearby.pinned && (tour || nearby.fault.active || nearby.fault.range < 49)
}
function atGeyser() {
  return nearby?.fountain && !nearby.pinned && (tour || nearby.fountain.distance < 48)
}
function flyToVent(id) {
  if (!surface || busy) return
  hover = true
  targetClearance = null
  nearby = surface.update(0, { yaw, pitch, aspect, hover, pin: -1 })
  tour = approachGeyser(id)
  $('tour').style.setProperty('--travel', '0%')
  notice('飞往' + geysers[id].name + ' · 移动接管')
  groundHUD()
}
function exploringIce() {
  const field = nearby?.coldTrap
  return (
    target.id === 'mercury' && field && !nearby.pinned && (tour || field.distance < 115 || field.drilling)
  )
}
function seekFrost(id) {
  if (!surface?.frost || busy || nearby.coldTrap?.drilling) return
  hover = true
  targetClearance = null
  surface.frost.select(id)
  nearby = surface.update(0, { yaw, pitch, aspect, hover, pin: -1 })
  tour = locateIce(id)
  $('tour').style.setProperty('--travel', '0%')
  notice('飞往' + deposits[id].name + ' · 移动接管')
  groundHUD()
}
function lunarTarget() {
  return (
    hover && !nearby.pinned && nearby.impact && (tour || (nearby.impact.range < 96 && nearby.distance > 5))
  )
}
function canObserve() {
  return target.id === 'pluto' && hover && !nearby.pinned
}
function canMapVenus() {
  return target.id === 'venus' && hover && !nearby.pinned && (radar || tour || nearby.distance > 5)
}
function groundHUD() {
  const gauge = $('plumeGauge')
  gauge.hidden = true
  $('direct').hidden = false
  label('directText', '地层探针')
  $('satellite').hidden = true
  $('lift').hidden = false
  label('liftText', hover ? '降落步行' : nearby.descendingToLand ? '中止降落' : '低空起飞')
  label('weatherText', nearby.localRain > 0.42 && nearby.weather === '薄霾' ? '局地甲烷雨' : nearby.weather)
  document.body.classList.toggle('skimming', !!nearby.skimming)
  if (nearby.overSea && hover) label('liftText', '降至海面')
  else if (nearby.skimming) label('liftText', '离水起飞')
  const wet = nearby.underwater
  const swimming = !hover && (nearby.canDive || wet)
  if (document.body.classList.contains('swimming') !== swimming) {
    document.body.classList.toggle('swimming', swimming)
    tips(true, false, swimming)
  }
  document.body.classList.toggle('salvaging', !!canSalvage())
  if (!hover) {
    label('summitText', salvage ? '手动接管' : salvageTitle())
    $('summit').title = salvageTitle() + ' · H'
  } else $('summit').title = '切换 240 米俯瞰与 17 米巡航'
  if (wet) label('liftText', hover ? '取消起飞' : '出水起飞')
  label(
    'height',
    wet
      ? '水深 ' + nearby.diveDepth.toFixed(1) + ' m'
      : nearby.canDive && !hover
        ? 'Q 下潜 · E 上浮'
        : '离地 ' + Math.max(0, Math.round(nearby.altitude)) + ' m',
  )
  $('align').hidden = nearby.index === -1
  label('alignText', nearby.pinned ? '解除锁定' : '对准锁定')
  const plan = tours[target.id]
  $('tour').hidden = !plan
  if (plan) {
    label('tourText', tour ? '手动接管' : plan.title)
    $('tour').classList.toggle('active', !!tour)
  }
  const pin = $('beaconPin')
  pin.hidden = true
  if (nearby.pinned && nearby.distance > 5) {
    surface.camera.updateMatrixWorld()
    scratch.copy(nearby.site)
    if (!wet) scratch.y += 1.6
    scratch.project(surface.camera)
    if (scratch.z >= -1 && scratch.z <= 1 && Math.abs(scratch.x) < 0.94 && Math.abs(scratch.y) < 0.9) {
      pin.style.left = 50 + 50 * scratch.x + '%'
      pin.style.top = 50 - 50 * scratch.y + '%'
      pin.hidden = false
    }
  }
  const climbing = nearby.climbRate > 2
  const diving = nearby.climbRate < -2
  if (hover) {
    const high = (targetClearance ?? nearby.clearance) > 90
    label('summitText', high ? '回到低空' : '一键俯瞰')
    $('flightLevel').style.setProperty('--level', clamp((nearby.altitude / 260) * 100, 0, 100) + '%')
    $('climb').classList.toggle('active', climbing)
    $('sink').classList.toggle('active', diving)
  }
  document.body.classList.toggle('hovering', hover)
  const flying = climbing
    ? '爬升中'
    : diving
      ? '下降中'
      : nearby.altitude > 150
        ? '高空巡航'
        : nearby.altitude < 9
          ? '贴地飞行'
          : '低空穿行'
  label(
    'mode',
    tour
      ? tours[target.id].title
      : scan > 0
        ? '扫描中'
        : hover
          ? flying
          : nearby.descendingToLand
            ? '自动降落'
            : nearby.floating
              ? '水面浮航'
              : '地表探索',
  )
  if (crossing) return iceHUD(crossing, iceLog)
  if (target.id === 'europa') {
    label(
      'surfaceTip',
      ocean
        ? ventLog.size === vents.length
          ? '查看藏品'
          : '声呐 / 采样'
        : canLaunch()
          ? '冰下潜航'
          : '扫描 / 收集',
    )
    if (ocean) {
      const done = ventLog.size === vents.length
      const ready = nearby.distance <= 20 && !done
      label('mode', tour ? '热泉导航' : '冰下潜航')
      label('liftText', '收回潜航器')
      label('tourText', tour ? '手动接管' : '寻访热泉')
      label('summitText', '声呐脉冲')
      $('summit').title = '发射声呐脉冲 · H'
      label('alignText', '对准热泉')
      label('height', '离底 ' + Math.round(nearby.altitude) + ' m')
      $('flightLevel').style.setProperty('--level', clamp(nearby.level * 100, 0, 100) + '%')
      label('caption', '冰下热泉模拟 · ' + ventLog.size + ' / 3')
      label('name', vents[nearby.index].name)
      label('en', '')
      label(
        'kind',
        ready
          ? '采样范围内'
          : nearby.horizontal < 16 && Math.abs(nearby.dy) > 12
            ? nearby.dy > 0
              ? '上浮'
              : '下潜'
            : directionText(),
      )
      label('distance', Math.ceil(nearby.distance) + ' m')
      $('action').classList.toggle('deploy', ready)
      button(done ? '查看藏品' : ready ? '热泉采样' : '声呐探测', done ? 'gem' : 'scan')
      return
    }
    if (canLaunch()) {
      label('alignText', '锁定遗物')
      label('caption', '木卫二 · 冰裂平原')
      label(
        'name',
        tour ? (nearby.z > -65 ? '冰拱门' : nearby.z > -438 ? '双脊峡谷' : '冰原俯瞰') : '冰下海洋',
      )
      label('en', '')
      label('kind', '热泉样本')
      label('distance', ventLog.size + ' / 3')
      button('冰下潜航', 'land')
      return
    }
  }
  if (nearby.skimming) {
    label('mode', '水翼滑行')
    label('height', '水翼 · ' + nearby.speed.toFixed(1) + ' m/s')
  }
  if (nearby.shield > 0.1) {
    label('mode', '隔热悬浮')
    label('height', '离熔岩 ' + nearby.shield.toFixed(1) + ' m')
  }
  if (wet) {
    label('mode', hover ? '自动上浮' : salvage ? '寻宝引导' : scan > 0 ? '声呐扫描' : '冰下潜游')
    label('caption', '地球 · 冰下宝物 ' + recovered.size + ' / ' + caches.length)
    const done = nearby.index === -1
    label('name', done ? '打捞完成' : caches[nearby.index].name)
    label('en', '')
    label('kind', done ? 'J 查看藏品' : depthHint())
    label('distance', done ? '' : Math.ceil(nearby.distance) + ' m')
    if (done) button(hover ? '取消起飞' : '出水起飞', 'take')
    else if (nearby.distance <= 5) button('打捞宝物', 'gem')
    else button('声呐扫描', 'scan')
    return
  }
  if (salvage) {
    label('mode', '寻宝引导')
    label('caption', '地球 · 极地峡湾')
    label('name', salvageTitle())
    label('kind', nearby.floating ? '正在下潜' : '正在前往水道')
    label('en', '')
    label('distance', '')
    button('手动接管', 'focus')
    return
  }
  if (nearby.fault) {
    label('surfaceTip', surveyingFault() ? '震波探测' : '扫描 / 收集')
    if (surveyingFault()) {
      const { id, range, active, ready, received } = nearby.fault
      const done = faultLog.has(id)
      const complete = tour?.surveyed === id
      label('alignText', '锁定遗物')
      label('caption', '天卫三 · 断层回波　' + faultLog.size + ' / 3')
      label('name', faults[id].name)
      label('en', '')
      label(
        'kind',
        active
          ? received
            ? done
              ? '已记录'
              : '信号丢失'
            : '接收回波中'
          : ready
            ? done
              ? '已记录'
              : '可探测'
            : '距断层',
      )
      label('distance', Math.round(range) + ' m')
      $('action').classList.toggle('deploy', ready && !complete && !tour?.returning)
      button(
        tour?.returning
          ? '返回起点'
          : active
            ? received
              ? '震波扩散'
              : '等待回波'
            : complete
              ? '本站已测'
              : ready
                ? done
                  ? '再次探测'
                  : '震波探测'
                : '接近断层',
        'scan',
      )
      return
    }
  }
  if (nearby.fountain) {
    label('surfaceTip', atGeyser() ? '喷泉飞行' : '扫描 / 收集')
    if (atGeyser()) {
      const { id, distance, ready } = nearby.fountain
      const current = tour?.vent ?? id
      const stage = tour?.stage
      const launch = ready && current === id && !stage
      label('caption', '海卫一 · 南极喷泉　' + geyserLog.size + ' / 3')
      label('name', geysers[current].name)
      label('en', '')
      label('alignText', '锁定遗物')
      label('mode', stage || (tour ? '逐泉飞行' : hover ? '喷口悬停' : '喷口步行'))
      label('kind', stage ? stage : tour ? '飞往喷口' : geyserLog.has(id) ? '已记录' : '距喷口')
      label(
        'distance',
        stage
          ? geyserLog.size + ' / 3'
          : tour
            ? Math.round(tour.range ?? distance) + ' m'
            : Math.round(distance) + ' m',
      )
      $('action').classList.toggle('deploy', launch)
      button(
        stage ? '退出喷流' : launch ? '乘流升空' : tour ? '接近喷口' : '飞往喷口',
        stage ? 'focus' : launch ? 'take' : 'fast',
      )
      return
    }
  }
  if (target.id === 'mercury') {
    label('surfaceTip', exploringIce() ? '冰样勘探' : '扫描 / 收集')
    if (exploringIce()) {
      const { id, ready, horizontal, drilling, progress } = nearby.coldTrap
      const done = id === -1
      const count = frostLog.size + ' / 3'
      label('caption', '水星 · 极区冷阱　' + count)
      label('alignText', '锁定遗物')
      label('name', done ? '极区冰样' : deposits[id].name)
      label(
        'mode',
        drilling
          ? '钻探取芯'
          : tour?.deposit !== undefined
            ? '冰样导航'
            : tour
              ? '极坑探冰'
              : hover
                ? '坑底勘探'
                : '步行勘探',
      )
      label('en', '')
      label(
        'kind',
        done ? '已封存' : drilling ? '正在取样' : ready ? '可钻探' : horizontal < 24 ? '降低高度' : '距冰斑',
      )
      label('distance', done ? count : Math.ceil(horizontal) + ' m')
      $('action').classList.toggle('deploy', !!ready)
      button(
        done
          ? '查看冰样'
          : drilling
            ? '钻探 ' + Math.floor(progress * 100) + '%'
            : ready
              ? '钻探取芯'
              : tour
                ? '接近冰斑'
                : '寻访冰斑',
        done ? 'gem' : ready ? 'take' : 'scan',
      )
      return
    }
  }
  if (target.id === 'moon') {
    const hit = nearby.impact
    const engaged = lunarTarget()
    const done = lunarLog.size === strikes.length
    label('surfaceTip', engaged ? (done ? '查看标本' : '捕获碎片') : '扫描 / 收集')
    if (engaged) {
      const seen = lunarLog.has(hit.id)
      const ready = !seen && hit.ready
      const count = lunarLog.size + ' / 3'
      label('alignText', '锁定遗物')
      label('caption', '月球 · 静海　' + count)
      label('name', done ? '月岩标本' : strikes[hit.id].name)
      label('en', '')
      label(
        'kind',
        done
          ? '采集完成'
          : seen
            ? '已封存'
            : ready
              ? '进入喷流'
              : tour
                ? '距撞击点'
                : directionText(hit.angle),
      )
      label('distance', done ? count : Math.ceil(hit.range) + ' m')
      $('action').classList.toggle('deploy', ready)
      button(
        done ? '查看标本' : ready ? '捕获碎片' : seen ? '已采集' : tour ? '等待采集' : '追踪月陨',
        ready ? 'take' : done ? 'gem' : 'focus',
      )
      return
    }
  }
  if (target.id === 'pluto')
    label('surfaceTip', canObserve() ? (nearby.observation.stage < 0 ? '观测' : '拍摄') : '扫描 / 收集')
  if (canObserve()) {
    const { stage, seconds, framed } = nearby.observation
    label('alignText', '锁定遗物')
    label('caption', '冥王星 · 斯普特尼克平原')
    label(
      'name',
      stage < 0
        ? '冥卫一日食'
        : eclipseStages[stage].name + ' · ' + Math.max(1, Math.ceil(4 * (stage + 1) - seconds)) + ' s',
    )
    label('en', '')
    label('kind', stage >= 0 && !framed ? '调整视角' : '日食影集')
    label('distance', eclipseLog.count() + ' / 3')
    button(
      stage < 0 ? (tour ? '停飞观测' : '观测日食') : eclipseLog.has(stage) ? '重拍此刻' : '拍摄此刻',
      'camera',
    )
    return
  }
  const wind = windTarget()
  const onRoute = target.id === 'mars' && tour
  $('action').classList.toggle('deploy', !!wind?.ready)
  if (canMapVenus()) {
    const { sector, range, hint } = radarFix(nearby)
    const progress = survey.coverage[sector]
    label('alignText', '锁定遗物')
    label('caption', '金星 · 穹丘测绘 ' + survey.count() + ' / 4')
    const compact = innerHeight <= 550
    label(
      'name',
      (range < 70 ? '穹丘中央' : bearings[sector]) + (compact ? '  ' + survey.count() + '/4' : ''),
    )
    label('en', '')
    const angle = Math.atan2(30 - nearby.x, 240 + nearby.z) - nearby.heading
    const home = directionText(Math.atan2(Math.sin(angle), Math.cos(angle)))
    label(
      'kind',
      radar
        ? survey.count() === 4
          ? '测绘完成'
          : !tour && range > 280
            ? home
            : hint || (progress === 1 ? '已测绘' : '接收回波')
        : !tour && range > 280
          ? home
          : '距穹丘',
    )
    label(
      'distance',
      radar && survey.count() === 4
        ? matchMedia('(pointer: coarse)').matches
          ? '点藏品看图'
          : 'J 查看高程图'
        : radar && !hint && progress < 1
          ? Math.floor(progress * 100) + '%'
          : Math.ceil(range) + ' m',
    )
    button(radar ? '关闭雷达' : '开启雷达', 'scan')
    return
  }
  if (nearby.gust > 0.45) label('mode', '尘卷风内')
  if (wind || onRoute) {
    label('alignText', '锁定遗物')
    label('caption', '火星 · 测风 ' + winds.size + ' / ' + vortices.length)
    label('name', wind ? wind.name : '风蚀蓝')
    label('en', '')
    label(
      'kind',
      !wind
        ? '涂装已解锁'
        : wind.ready
          ? '进入投放区'
          : wind.range <= 43
            ? '降低高度'
            : tour
              ? '距尘柱'
              : directionText(wind.angle),
    )
    label('distance', wind ? Math.ceil(wind.range) + ' m' : '')
    button(!wind ? '查看藏品' : wind.ready ? '投放风标' : '投放距离 43 m', wind?.ready ? 'take' : 'focus')
    return
  }
  if (canScoop()) {
    const hit = scoop.target(nearby)
    label('alignText', '锁定遗物')
    label('caption', '土卫二 · 冰羽采样 ' + plumeLog.size + ' / 3')
    label('name', hit ? hit.site.name : '冰羽图鉴')
    label('en', '')
    label('kind', hit ? '离地 3–' + hit.top + ' m' : '采样完成')
    label('distance', hit?.guide ?? 'J 查看记录')
    button(!hit ? '查看图鉴' : samplingIce ? '关闭集粒器' : '打开集粒器', 'scan')
    if (samplingIce && hit) {
      gauge.hidden = false
      gauge.style.setProperty('--fill', hit.percent + '%')
      gauge.style.setProperty('--flux', Math.round(100 * hit.density) + '%')
      label('plumePercent', hit.percent + '%')
    }
    return
  }
  if (canProbeIo()) {
    const sample = ioSurvey(nearby, ioLog)
    label('alignText', '锁定遗物')
    label('caption', '木卫一 · 火山探测 ' + ioLog.size + ' / 3')
    label('name', sample ? sample.site.name : '火山图鉴')
    label('en', '')
    label('kind', sample ? '离地 ' + sample.site.min + '–' + sample.site.max + ' m' : '观测完成')
    label('distance', sample?.inside && !samplingIo ? '可探测' : (sample?.guide ?? 'J 查看记录'))
    button(!sample ? '查看图鉴' : samplingIo ? '停止探测' : '开启探测', 'scan')
    return
  }
  label('caption', target.name + ' · ' + target.region)
  label('name', '遗物 ' + sets[target.id].size + ' / 3')
  label('en', '')
  const done = nearby.index === -1
  label('kind', done ? '探索完成' : hover && nearby.horizontal < 4 ? '正下方' : directionText())
  const airborne = hover || nearby.descendingToLand
  label(
    'distance',
    done
      ? '已集齐'
      : airborne
        ? '平距 ' + Math.ceil(nearby.horizontal) + ' m'
        : Math.ceil(nearby.distance) + ' m',
  )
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
  refreshInstruments = now - lastHud > 48
  view.update(dt, !!passage || !surface || hover || !!nearby?.descendingToLand || !!nearby?.skimming)
  const forward = clamp(down('KeyW') - down('KeyS') + stickY, -1, 1)
  const right = clamp(down('KeyD') - down('KeyA') + stickX, -1, 1)
  const boost = !!(down('ShiftLeft') || down('ShiftRight'))
  if (!crossing) yaw += dt * (down('ArrowRight') - down('ArrowLeft')) * 1.45
  if (!crossing) pitch = clamp(pitch + dt * (down('ArrowUp') - down('ArrowDown')) * 1.15, -1.52, 1.52)
  adaptiveResolution(
    now,
    dt,
    passage
      ? !passage.paused
      : warp ||
          (solarCourse && !solarCourse.paused) ||
          tour ||
          rings ||
          crossing ||
          salvage ||
          view.dragging ||
          forward ||
          right ||
          scan > 0 ||
          keys.size,
  )
  renderer.clear()
  if (passage) {
    const result = passage.update(Math.min(realDt, 0.18), aspect, boost)
    if (result) finishPassage(result)
    return
  }
  if (crossing) {
    if (weatherCycle) crossing.slow = !crossing.slow
    weatherCycle = false
    crossing.update(clamp(realDt, 0, 0.15), {
      aspect,
      right: right + down('ArrowRight') - down('ArrowLeft'),
      forward,
      boost,
      vertical: down('KeyE') - down('KeyQ') + down('ArrowUp') - down('ArrowDown'),
    })
    bank = crossing.bank
    view.apply(crossing.camera)
    crossing.render(renderer, surface, ocean)
    const speed = crossing.speed
    ocean.craft.update(dt, speed, bank, aspect, elapsed)
    drawCraft(speed, speed / 58, boost)
    if (refreshInstruments) {
      lastHud = now
      groundHUD()
      instruments(crossing.dir === 1 ? 0 : Math.PI, speed, 58, true)
    }
    if (crossing.done && !busy) finishCrossing()
    return
  }
  let speed
  if (rings || descent) {
    const local = rings || descent
    if (!rings) yaw += right * dt * 1.17
    const status = local.update(rings ? dt : Math.min(realDt, 0.22), {
      quality,
      view: view.apply,
      yaw,
      pitch,
      aspect,
      boost,
      forward,
      right,
      turning: right || down('ArrowLeft') || down('ArrowRight') || down('ArrowUp') || down('ArrowDown'),
      vertical: down('KeyE') - down('KeyQ'),
      level: down('Space'),
      brake: down('Space'),
    })
    yaw = status.yaw
    pitch = status.pitch
    if (status.surfaceReached && !busy) returnToOrbit()
    speed = status.speed
    bank = damp(bank, right * 0.34, 5, dt)
    ship.model.position.set(0, -6.05 + Math.sin(elapsed * 1.3) * 0.1, -Math.max(32, 18 / aspect))
    ship.model.position.y *= ship.model.position.z / -32
    ship.model.rotation.set(
      0.2 - (status.descending ?? 0) * 0.7,
      -bank * 0.36,
      -bank + (rings ? -status.roll * 0.54 : status.roll),
    )
    ship.update(dt, Math.min(1, speed / 52), boost && speed > 1)
    trails(dt, 0)
    renderer.render(local.scene, local.camera)
    drawCraft(speed, Math.min(1, speed / 52), boost, { status })
    if (capture) {
      capture = false
      notice(album.shoot(canvas, descent.index, descent.km))
      lastHud = -1000
    }
    if (refreshInstruments) {
      lastHud = now
      local.hud()
      instruments(yaw, speed, rings ? 102 : 165, true)
    }
    return
  }
  if (surface) {
    scan -= dt
    const steering = hover || nearby.skimming
    if (steering) yaw += right * dt * 1.43
    const vertical = down('KeyE') - down('KeyQ')
    if (vertical) targetClearance = null
    if (
      (tour || observing) &&
      (vertical ||
        forward ||
        right ||
        boost ||
        down('Space') ||
        down('ArrowUp') ||
        down('ArrowDown') ||
        down('ArrowLeft') ||
        down('ArrowRight'))
    ) {
      tour = null
      observing = false
      notice('已切回手动驾驶')
    }
    if (
      salvage &&
      (vertical ||
        forward ||
        right ||
        boost ||
        down('Space') ||
        down('ArrowUp') ||
        down('ArrowDown') ||
        down('ArrowLeft') ||
        down('ArrowRight'))
    )
      salvage = null
    const swim = salvage?.(dt, nearby, yaw, pitch)
    if (swim) {
      yaw = swim.yaw
      pitch = swim.pitch
      if (swim.arrived || swim.blocked) {
        salvage = null
        notice(
          swim.blocked
            ? '遇到浅滩 · 已切回手动'
            : recovered.size === caches.length
              ? '已抵达 · 自由潜游'
              : '已抵达 · 按 F 打捞宝物',
        )
      }
    }
    if (observing) {
      const aim = 0.05 - nearby.heading
      yaw += Math.atan2(Math.sin(aim), Math.cos(aim)) * (1 - Math.exp(-dt * 4.8))
      const elevation = 0.064 + 0.481 * T.MathUtils.smoothstep(nearby.altitude, 20, 210)
      pitch += (elevation - pitch) * (1 - Math.exp(-dt * 5))
    }
    const guide = tour?.(dt, nearby, yaw, pitch)
    if (guide) {
      yaw = guide.yaw
      pitch = guide.pitch
      $('tour').style.setProperty('--travel', guide.progress + '%')
      if (guide.record !== undefined && !geyserLog.has(guide.record)) {
        geyserLog.add(guide.record)
        save()
        lastHud = -1000
      }
      if (nearby.fault) tour.returning = guide.returning
      if (guide.done && nearby.fault) {
        tour = null
        notice(
          faultLog.size === faults.length ? '峡谷测绘完成 · 查看藏品' : '抵达高空观景点 · 可再次巡航补测',
        )
      } else if (guide.done && nearby.fountain) {
        const landed = tour.stage
        tour = null
        notice(
          landed
            ? geyserLog.size === geysers.length
              ? '喷泉图鉴已集齐 · 打开收藏查看'
              : '已记录 · 点逐泉飞行前往下一处'
            : '已抵达喷口 · 点乘流升空',
        )
      } else if (guide.done) {
        tour = null
        const ice = nearby.coldTrap
        notice(
          ice
            ? ice.id < 0
              ? '三处冰样已封存 · 查看冰样'
              : ice.ready
                ? '已抵达冷阱 · 点钻探取芯'
                : '已抵达冷阱 · 点寻访冰斑'
            : ocean
              ? '已到达热泉 · 可采样'
              : '已到达观景点 · 恢复手动驾驶',
        )
      }
    }
    const wasAfloat = nearby.canDive
    const landing = nearby.descendingToLand
    const local = ocean || surface
    nearby = local.update(dt, {
      yaw,
      pitch,
      hover,
      vertical,
      view: view.apply,
      setAltitude: guide?.clearance ?? targetClearance,
      weatherCycle,
      touring: !!guide,
      returning: guide?.returning,
      observe: startEclipse || guide?.observe,
      tracking: observing || guide?.tracking,
      pan: guide?.pan,
      radar,
      coverage: survey.coverage,
      diveTarget: guide?.diveTarget ?? swim?.diveTarget,
      forward: swim?.forward ?? guide?.forward ?? forward,
      right: guide?.right ?? (steering ? 0 : right),
      boost,
      jump: down('Space'),
      scan: scan > 0,
      aspect,
    })
    if (nearby.fault?.finished >= 0) {
      const id = nearby.fault.finished
      if (tour) tour.surveyed = id
      if (!faultLog.has(id)) {
        faultLog.add(id)
        save()
      }
      notice(faults[id].name + ' · 已收到回波　' + faultLog.size + ' / 3')
      lastHud = -1000
    } else if (nearby.fault?.missed) notice('已飞出接收范围 · 靠近后重试')
    if (nearby.coldTrap?.finished >= 0) {
      save()
      notice('已封存 · ' + deposits[nearby.coldTrap.finished].name + '　' + frostLog.size + ' / 3')
      lastHud = -1000
    }
    startEclipse = false
    if (observing && nearby.observation?.stage === -1) observing = false
    if (radar && canMapVenus()) {
      const sector = survey.sample(nearby, dt)
      if (sector) {
        save()
        notice(
          survey.count() === 4
            ? '四向测绘完成 · 藏品中查看高程图'
            : sector + '已成像　' + survey.count() + ' / 4',
        )
      }
    }
    if (samplingIce && canScoop()) {
      const captured = scoop.sample(nearby, dt)
      if (captured) {
        save()
        scan = 1.5
        const full = plumeLog.size === plumes.length
        if (full) samplingIce = false
        notice('已封存 · ' + captured.name + (full ? '　J 查看冰羽图鉴' : '　' + plumeLog.size + ' / 3'))
      }
    }
    if (samplingIo) {
      const sample = ioSurvey(nearby, ioLog)
      if (sample?.inside) {
        ioLog.add(sample.index)
        save()
        scan = 1.5
        const full = ioLog.size === ioSites.length
        if (full) samplingIo = false
        notice(
          '已记录 · ' +
            sample.site.name +
            (full ? '　J 查看火山图鉴' : '　' + ioLog.size + ' / ' + ioSites.length),
        )
      }
    }
    if (nearby.canDive && !wasAfloat && !salvage) notice('Q 下潜 · E 上浮 · H ' + salvageTitle())
    if (nearby.clearance === targetClearance) targetClearance = null
    if (!hover && nearby.skimming && !steering) notice('水翼滑行 · 转向穿过雨幕')
    else if (landing && !hover && !nearby.descendingToLand && !nearby.overSea)
      notice((nearby.floating ? '已入水 · ' : '已着陆 · ') + target.region)
    speed = nearby.speed
    if (weatherCycle) notice(target.name + ' · ' + nearby.weather)
    weatherCycle = false
    renderer.render(local.scene, local.camera)
    if (
      !nearby.underwater &&
      (hover || nearby.descendingToLand || nearby.skimming || (nearby.overSea && landing))
    ) {
      const verticalTilt = clamp(nearby.climbRate / 55, -1, 1)
      const touchdown = hover || nearby.overSea ? 0 : 1 - T.MathUtils.smoothstep(nearby.altitude, 1, 11)
      bank = damp(bank, (guide?.turn ?? right) * 0.42, 5, dt)
      const d = Math.max(35, 20 / aspect)
      ship.model.position.set(
        0,
        ((target.id === 'mars' ? -0.237 : target.id === 'venus' ? -0.22 - 0.069 * nearby.radar : -0.179) -
          0.5 * touchdown +
          0.003 * Math.sin(elapsed * 2)) *
          d,
        -d,
      )
      ship.model.rotation.set(
        0.28 + speed * 0.001 + verticalTilt * 0.27,
        -bank * 0.32,
        -bank + nearby.gust * 0.16 * Math.sin(elapsed * 7.4),
      )
      if (ocean) ocean.craft.update(dt, speed, bank, aspect, elapsed)
      else ship.update(dt, Math.min(1, speed / 46), boost && speed > 1)
      trails(dt, 0)
      drawCraft(speed, Math.min(1, speed / 46), boost, { walk: touchdown })
    }
    if (captureEclipse) {
      captureEclipse = false
      const { framed, stage } = nearby.observation
      notice(
        stage >= 0 && framed
          ? eclipseLog.shoot(canvas, stage, nearby.altitude / 1000)
          : '未捕获日食 · 可再次观测',
      )
      lastHud = -1000
    }
  } else speed = fly(dt, forward, right, boost, Math.min(0.25, realDt))
  if (passage) return
  if (descent) {
    descent.update(0, {
      view: view.apply,
      quality,
      yaw,
      pitch,
      aspect,
      boost: false,
      forward: 0,
      vertical: 0,
      level: true,
    })
    renderer.render(descent.scene, descent.camera)
    drawCraft(0, 0, false)
    return
  }
  if (refreshInstruments) {
    lastHud = now
    if (surface) groundHUD()
    else flightHUD()
    instruments(
      surface ? nearby.heading : yaw,
      surface ? speed : speed * spaceScale(),
      surface ? (hover ? 102 : nearby.skimming ? 37 : 17) : 580 * spaceScale(),
      !!surface,
    )
    drawRadar(camera.position, yaw, target, surface && !ocean && canLaunch() ? { index: -1 } : nearby)
  }
}
// The shared flight link starts on the ordinary approach. The main
// entry and the reset button keep their original solar starting point.
if (location.hash === '#earth') {
  releaseSun()
  target = earth
  camera.position.copy(orbitPosition(target))
  ;({ yaw, pitch } = homeAngles())
  camera.fov = solarFov()
  camera.updateProjectionMatrix()
  toggleTour()
} else if (location.hash === '#fusion') {
  dive()
  descent.toggleChase()
} else if (
  location.hash === '#uranus' ||
  location.hash === '#saturn' ||
  location.hash === '#jupiter' ||
  location.hash === '#neptune'
) {
  target = byId[location.hash.slice(1)]
  camera.position.copy(orbitPosition(target))
  dive()
} else if (
  location.hash === '#enceladus' ||
  location.hash === '#titan' ||
  location.hash === '#mars' ||
  location.hash === '#venus' ||
  location.hash === '#europa' ||
  location.hash === '#mercury' ||
  location.hash === '#triton' ||
  location.hash === '#titania' ||
  location.hash === '#moon' ||
  location.hash === '#pluto'
) {
  target = byId[location.hash.slice(1)]
  camera.position.copy(orbitPosition(target))
  land(true)
}
requestAnimationFrame(frame)
