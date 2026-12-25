import * as T from 'three'
import { createCockpit } from './cockpit.js'
import { createInstruments } from './flight-dials.js'
import { $, label, notice } from './hud.js'

const { clamp, damp, degToRad } = T.MathUtils
const names = ['跟随', '驾驶舱', '舷外']

// The camera is offset in the pilot's local axes *after* the flight computer
// has solved the ship's heading. Neither head motion nor magnification feeds
// back into guidance, terrain following, collision tests or warp motion.
export function createPilotView(canvas, saved, save, canMove, steer) {
  let mode = [0, 1, 2].includes(saved) ? saved : 0
  let zoom = 1,
    goal = 1,
    pan = 0,
    tilt = 0,
    headX = 0,
    headY = 0
  let looking = false,
    flying = true,
    active = -1,
    cockpit,
    dials,
    clock = 0
  let pinchStart = 0,
    initialZoom = 1
  const fingers = new Map()
  const turn = new T.Quaternion(),
    rotation = new T.Euler(0, 0, 0, 'YXZ')
  const scene = new T.Scene(),
    eye = new T.PerspectiveCamera(65, 1, 0.01, 10)
  const button = $('viewMode'),
    lens = $('lens')
  function choose(airborne) {
    if (active === mode && airborne === flying) return
    flying = airborne
    active = mode
    document.body.classList.toggle('cockpit', mode === 1 && flying)
    button.hidden = !flying
    button.dataset.view = mode
    label('viewName', names[mode])
    button.title = names[mode] + ' · X 切换至' + names[(mode + 1) % 3]
    button.setAttribute('aria-label', button.title)
  }
  function cycle() {
    if (!flying) {
      notice('起飞后可切换驾驶视角')
      return
    }
    mode = (mode + 1) % 3
    choose(true)
    save()
    notice(
      ['跟随视角 · X 进入驾驶舱', '驾驶舱 · 右键或双指拖动环视，Z 变焦', '舷外视角 · P 隐藏界面，双击恢复'][
        mode
      ],
    )
  }
  function magnify(v) {
    goal = clamp(v, 1, 4)
    lens.classList.toggle('magnified', goal > 1.001)
    label('factor', Number(goal.toFixed(1)) + '×')
  }
  function nextZoom() {
    magnify(goal < 1.99 ? 2 : goal < 3.99 ? 4 : 1)
  }
  button.onclick = cycle
  lens.onclick = nextZoom
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!canMove() || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      const units = e.deltaMode === 0 ? 1 : e.deltaMode === 1 ? 16 : innerHeight
      magnify(goal * Math.exp(clamp(-e.deltaY * units * 0.0026, -0.7, 0.7)))
    },
    { passive: false },
  )
  function aim(dx, dy) {
    const sensitivity = 2.55 / Math.max(410, innerHeight) / Math.sqrt(zoom)
    pan = clamp(pan + dx * sensitivity, -degToRad(75), degToRad(75))
    tilt = clamp(tilt - dy * sensitivity, -degToRad(20), degToRad(32))
  }
  canvas.onpointerdown = (e) => {
    if (!canMove() || fingers.size >= 2) return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', locked: false })
    if (fingers.size === 2) {
      const [a, b] = fingers.values()
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y)
      initialZoom = goal
    }
    if (e.button === 2 || fingers.size === 2) looking = true
  }
  canvas.onpointermove = (e) => {
    const point = fingers.get(e.pointerId)
    if (!point || !canMove()) return
    const dx = e.clientX - point.x,
      dy = e.clientY - point.y
    if (fingers.size === 2) {
      const [a, b] = fingers.values()
      const other = a === point ? b : a
      const next = Math.hypot(other.x - e.clientX, other.y - e.clientY)
      if (pinchStart > 18) magnify((initialZoom * next) / pinchStart)
      aim(dx * 0.5, dy * 0.5)
    } else if (looking) {
      if (!point.touch) aim(dx, dy)
    } else {
      // Ignore the tiny displacement of a first fingertip while the
      // second lands. A deliberate single-finger turn still takes over.
      if (!point.locked && Math.hypot(dx, dy) < (point.touch ? 5 : 1)) return
      point.locked = true
      steer(dx / zoom, dy / zoom)
    }
    point.x = e.clientX
    point.y = e.clientY
  }
  function release(e) {
    fingers.delete(e.pointerId)
    if (!fingers.size) looking = false
  }
  canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel = release
  function reset() {
    fingers.clear()
    looking = false
    headX = headY = pan = tilt = 0
    turn.identity()
    zoom = 1
    magnify(1)
  }
  window.addEventListener('blur', reset)
  function update(dt, airborne) {
    choose(airborne)
    clock += dt
    if (!looking) pan = tilt = 0
    headX = damp(headX, pan, looking ? 25 : 9, dt)
    headY = damp(headY, tilt, looking ? 25 : 9, dt)
    if (!looking && Math.abs(headX) + Math.abs(headY) < 0.0001) headX = headY = 0
    turn.setFromEuler(rotation.set(headY, -headX, 0, 'YXZ'))
    zoom = damp(zoom, goal, 12, dt)
    if (Math.abs(zoom - goal) < 0.001) zoom = goal
    const angle = Math.round((headX * 180) / Math.PI)
    const off = Math.abs(angle) > 1 || Math.abs(headY) > 0.035
    const status = $('sight')
    status.hidden = !off && zoom < 1.01
    if (!status.hidden) {
      const bearing = (angle < 0 ? '左' : '右') + Math.abs(angle) + '°'
      label(
        'sight',
        [
          off ? (Math.abs(angle) > 1 ? bearing : headY > 0 ? '上视' : '下视') : '',
          zoom > 1.01 ? zoom.toFixed(1) + '×' : '',
        ]
          .filter(Boolean)
          .join('  ·  '),
      )
    }
  }
  function apply(camera) {
    camera.quaternion.multiply(turn)
    if (camera.zoom !== zoom) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
  }
  function render(renderer, craft, craftCam, data) {
    if (mode === 2) return
    renderer.clearDepth()
    if (mode === 0) {
      craftCam.quaternion.copy(turn)
      renderer.render(craft, craftCam)
      return
    }
    if (!cockpit) {
      cockpit = createCockpit()
      dials = createInstruments()
      cockpit.screen.add(dials.mesh)
      scene.add(cockpit.model)
    }
    const { aspect, bank, throttle, tint, walk = 0 } = data
    if (eye.aspect !== aspect) {
      eye.aspect = aspect
      eye.updateProjectionMatrix()
    }
    eye.quaternion.copy(turn)
    eye.position.set(
      0.027 * Math.sin(headX) - 0.013 * bank,
      0.008 * Math.sin(headY) + walk * 0.04,
      0.014 * (1 - Math.cos(headX)),
    )
    cockpit.update(aspect, clock, tint, throttle, bank, walk)
    dials.update(data)
    renderer.render(scene, eye)
  }
  choose(true)
  return {
    update,
    apply,
    render,
    reset,
    cycle,
    nextZoom,
    get mode() {
      return mode
    },
    get zoom() {
      return zoom
    },
    get dragging() {
      return fingers.size > 0
    },
  }
}
