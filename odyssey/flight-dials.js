import * as T from 'three'

// One emissive screen on the 3D console. The attitude indicator and heading
// report vehicle orientation, even if the pilot is looking out of a side port.
const cyan = '#67eeff',
  white = '#effbff',
  dim = '#86b8cd',
  gold = '#ffc369'
const degrees = 180 / Math.PI
function compact(n) {
  const a = Math.abs(n)
  if (a >= 1e6) return (n / 1e6).toFixed(1) + 'M'
  if (a >= 1e4) return (n / 1000).toFixed(1) + 'k'
  return n.toFixed(a < 100 ? 1 : 0)
}

export function createInstruments() {
  const screen = document.createElement('canvas')
  screen.width = 880
  screen.height = 200
  const c = screen.getContext('2d', { alpha: false })
  const texture = new T.CanvasTexture(screen)
  texture.colorSpace = T.SRGBColorSpace
  texture.generateMipmaps = false
  texture.minFilter = T.LinearFilter
  texture.anisotropy = 2
  const mesh = new T.Mesh(
    new T.PlaneGeometry(0.88, 0.2),
    new T.MeshBasicMaterial({ map: texture, toneMapped: false }),
  )
  const sky = c.createLinearGradient(0, 0, 0, 200)
  sky.addColorStop(0, '#0c2638')
  sky.addColorStop(1, '#030c15')
  function text(s, x, y, size, color = white, align = 'center', maxWidth = 240) {
    c.fillStyle = color
    c.textAlign = align
    c.font = '600 ' + size + 'px Chakra, sans-serif'
    c.fillText(s, x, y, maxWidth)
  }
  function line(x, y, u, v, color, width = 2) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function horizon(pitch, bank) {
    c.save()
    c.translate(440, 100)
    c.beginPath()
    c.arc(0, 0, 88, 0, Math.PI * 2)
    c.clip()
    c.rotate(-bank)
    c.translate(0, Math.sin(pitch) * 76)
    c.fillStyle = '#115374'
    c.fillRect(-96, -200, 192, 200)
    c.fillStyle = '#492f27'
    c.fillRect(-96, 0, 192, 200)
    line(-92, 0, 92, 0, '#abe9ff', 3)
    for (let i = -8; i <= 8; i++) {
      if (i === 0) continue
      const width = i % 2 ? 13 : 25
      line(-width, i * 20, width, i * 20, '#ffffff9e')
    }
    c.restore()
    c.lineWidth = 3
    c.strokeStyle = '#4d9db5'
    c.beginPath()
    c.arc(440, 100, 89, 0, Math.PI * 2)
    c.stroke()
    for (const sign of [-1, 1]) {
      line(440 + sign * 75, 100, 440 + sign * 33, 100, gold, 7)
      line(440 + sign * 33, 100, 440 + sign * 23, 114, gold, 6)
    }
    c.fillStyle = gold
    c.fillRect(434, 94, 12, 12)
  }
  let last = ''
  function update({ yaw, pitch, bank, throttle, speed, unit, target, value, metric, boost, refresh }) {
    if (!refresh && metric === last) return
    last = metric
    const heading = String(((Math.round(yaw * degrees) % 360) + 360) % 360).padStart(3, '0')
    c.fillStyle = sky
    c.fillRect(0, 0, 880, 200)
    for (let x = 10; x < 880; x += 20) line(x, 0, x, 200, '#609cd313', 1)
    for (let y = 10; y < 200; y += 20) line(0, y, 880, y, '#609cd313', 1)
    for (const x of [290, 590]) line(x, 22, x, 178, '#518aa6')
    for (let i = 0; i < 18; i++) {
      c.fillStyle = throttle * 18 > i ? (boost ? gold : cyan) : '#18435a'
      c.fillRect(23 + i * 14, 155, 9, 19)
    }
    text(unit === '%' ? '推力' : '速度', 24, 47, 29, cyan, 'left')
    text(unit, 264, 47, 26, dim, 'right')
    text(compact(speed), 144, 127, 76, white)
    horizon(pitch, bank)
    c.fillStyle = '#02101cf5'
    c.fillRect(391, 10, 98, 36)
    text(heading + '°', 440, 39, 31, white)
    text(target, 615, 47, 29, cyan, 'left', 115)
    text(metric, 854, 47, 26, dim, 'right', 118)
    text(value, 735, 124, 62, white, 'center', 240)
    const angle = Math.round(pitch * degrees)
    text((angle > 0 ? '+' : '') + angle + '°', 562, 106, 22, dim, 'center', 48)
    for (let i = -7; i <= 7; i++) {
      const x = 736 + i * 15
      line(x, 176, x, i % 3 ? 163 : 154, dim)
    }
    line(736, 149, 736, 180, gold, 6)
    texture.needsUpdate = true
  }
  return { mesh, update }
}
export function readout(surface, descent, rings, nearby, local, altitude) {
  if (descent) return [descent.km < 0 ? '高度 km' : '深度 km', compact(Math.abs(descent.km))]
  if (rings) return [local.altitude < 0 ? '环下 m' : '环上 m', compact(Math.abs(local.altitude))]
  if (surface) return ['离地 m', compact(nearby.altitude)]
  return ['高度 km', compact(altitude)]
}
