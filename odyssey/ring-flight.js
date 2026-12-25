import * as T from 'three'
import { ringSky } from './ring-sky.js'
import { createRingIce } from './ring-ice.js'
import { regions, ringCourse } from './ring-course.js'
import { $, button, label, notice } from './hud.js'

export function ringFlight(sky, saturn, entry, found, save) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(63, 1, 0.08, 4100)
  const sun = new T.Vector3(0.78, 0.49, 0.39).normalize()
  const background = ringSky(scene, sky, saturn.mesh.children[0].material, sun)
  const ice = createRingIce(scene, sun)
  const course = ringCourse(
    entry,
    found,
    (zone) => {
      save()
      notice(
        '已记录 · ' +
          regions[zone].name +
          '　' +
          found.size +
          ' / 3' +
          (found.size === 3 ? '　J 查看图鉴' : ''),
      )
    },
    ice.avoid,
  )
  let time = 0,
    status = course.update(0, {}),
    edge = false,
    hitTime = -10
  function update(dt, input) {
    time += dt
    status = course.update(dt, input)
    const { yaw, pitch, roll, eclipse } = status
    camera.position.copy(course.position)
    camera.rotation.set(pitch, -yaw, roll, 'YXZ')
    if (camera.aspect !== input.aspect) {
      camera.aspect = input.aspect
      camera.updateProjectionMatrix()
    }
    input.view?.(camera)
    const daylight = background.update(time, camera.position, eclipse)
    ice.update(time, camera, input.quality, daylight, status.detector)
    if (status.end) notice('已抵达观景点 · T 切换光照，L 重游')
    if (status.edge && !edge) notice('抵达观测区边界 · L 返回航线')
    if (status.hit && time - hitTime > 6) {
      hitTime = time
      notice('近距离避障 · E 上升越过冰块')
    }
    edge = status.edge
    return status
  }
  function hud() {
    const { zone, guided, joining, progress, altitude, detector, eclipse, focus } = status
    ringMap(status, found, time)
    label('caption', '土星 · 环带观测 ' + found.size + ' / 3')
    label('name', regions[zone].name)
    label('en', '')
    label(
      'kind',
      found.has(zone) ? '已记录' : Math.abs(altitude) > 18 ? '靠近环面' : detector ? '探测中' : '可探测',
    )
    label(
      'distance',
      Math.abs(altitude) < 0.5
        ? '环面'
        : (altitude < 0 ? '环下 ' : '环上 ') + Math.round(Math.abs(altitude)) + ' m',
    )
    label('mode', joining ? '返回航线' : guided ? '星环巡游' : '星环自由飞行')
    button(
      found.size === 3 ? '查看图鉴' : detector ? '停止探测' : '开启探测',
      found.size === 3 ? 'gem' : 'scan',
    )
    $('lift').hidden = $('satellite').hidden = $('align').hidden = true
    $('tour').hidden = $('direct').hidden = false
    label('directText', '飞入大气')
    label('tourText', guided ? '手动接管' : progress === 820 ? '重游星环' : '星环巡游')
    $('tour').classList.toggle('active', guided)
    $('tour').style.setProperty('--travel', progress / 8.2 + '%')
    label('height', eclipse > 0.985 ? '日食' : eclipse < 0.02 ? '日照' : '明暗交界')
    label('weatherText', eclipse > 0.5 ? '切回日照' : '观测日食')
    label('summitText', Math.abs(altitude) > 20 ? '贴近环面' : '俯瞰星环')
    $('summit').title = '贴近环面或升至环上 95 米 · H'
    $('flightLevel').style.setProperty('--level', (altitude + 230) / 4.6 + '%')
    $('climb').classList.toggle('active', focus !== null && altitude < focus - 1)
    $('sink').classList.toggle('active', focus !== null && altitude > focus + 1)
  }
  return {
    scene,
    camera,
    course,
    hud,
    update,
    dispose() {
      ice.dispose()
      background.dispose()
      $('tour').classList.remove('active')
      $('tour').hidden = true
    },
  }
}

// Radial strip chart, outer edge on the left. Rotate the arrow into
// local radial coordinates to keep it meaningful on a reverse pass.
function ringMap({ u, yaw, detector, zone }, found, time) {
  const ctx = $('radar').getContext('2d')
  ctx.clearRect(0, 0, 420, 304)
  ctx.save()
  ctx.translate(16, 229)
  const x = (v) => ((v + 215) * 388) / 1415
  ctx.fillStyle = 'rgba(0,12,30,.66)'
  ctx.fillRect(0, -45, 388, 90)
  const stops = [-215, 280, 410, 1200]
  for (let i = 0; i < 3; i++) {
    const a = x(stops[i]),
      b = x(stops[i + 1])
    ctx.fillStyle = found.has(i) ? '#ffda90' : '#bfdeef'
    ctx.font = '24px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(['A', '缝', 'B'][i], (a + b) * 0.5, 33)
    for (let j = a; j < b; j += 2) {
      ctx.globalAlpha =
        (i === 1 ? 0.1 : i === 0 ? 0.46 : 0.69) *
        (0.76 + 0.18 * Math.cos(j * 0.32) + 0.16 * Math.sin(j * 1.63))
      ctx.fillRect(j, -43, 2, 42)
    }
    ctx.globalAlpha = 1
  }
  ctx.translate(x(u), -22)
  if (detector && !found.has(zone)) {
    ctx.strokeStyle = '#86eeff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, 18 + 9 * (time % 1), 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.rotate(yaw + Math.asin(0.48))
  ctx.fillStyle = '#8cfafe'
  ctx.lineWidth = 3
  ctx.strokeStyle = '#04152d'
  ctx.beginPath()
  ctx.moveTo(18, 0)
  ctx.lineTo(-12, -12)
  ctx.lineTo(-7, 0)
  ctx.lineTo(-12, 12)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}
