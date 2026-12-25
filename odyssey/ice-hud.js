import { $, label, button } from './hud.js'
import { SHAFT_LENGTH } from './europa-shaft.js'
import { cores } from './ice-crossing.js'

export function iceHUD(flight, log) {
  const { index, ready, dir, depth, progress, paused, guide, slow, offset } = flight
  const c = cores[index],
    ahead = dir > 0
  const range = c ? Math.round((c.depth - depth) * dir) : 0
  label('surfaceTip', '冰芯采样')
  label('mode', paused ? '悬停观测' : ahead ? '穿冰下潜' : '穿冰上浮')
  label('liftText', ahead ? '折返冰面' : '返回深海')
  label('tourText', paused ? '继续穿冰' : '悬停观测')
  $('tour').classList.toggle('active', paused)
  label('alignText', guide ? '手动接管' : '自动对准')
  label('weatherText', slow ? '恢复常速' : '慢速观测')
  label('summitText', ahead ? '直达海底' : '直达冰面')
  $('summit').title = '跳过穿冰 · H'
  label('height', '穿冰 ' + Math.round(progress * 100) + '%')
  $('flightLevel').style.setProperty('--level', (1 - progress) * 100 + '%')
  label('caption', '冰芯模拟 · ' + log.size + ' / 3')
  label('name', c ? c.name : ahead ? '冰下海洋' : '双脊峡谷')
  label('en', '')
  label('kind', ready ? '已对准' : c && !guide ? '手动横移' : c ? '导引中' : '距出口')
  label('distance', Math.abs(c ? range : Math.round(ahead ? SHAFT_LENGTH - depth : depth)) + ' m')
  $('action').classList.toggle('deploy', ready)
  button(
    ready ? '冰芯采样' : log.size === 3 ? '查看藏品' : c ? '定位冰芯' : '折返补采',
    !c && log.size === 3 ? 'gem' : 'scan',
  )
  const ctx = $('radar').getContext('2d')
  ctx.clearRect(0, 0, 420, 304)
  ctx.save()
  ctx.translate(210, 155)
  const ring = (x, y, r, color, fill) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.stroke()
  }
  ring(0, 0, 121, '#b2ffff88', '#04162b88')
  ring(0, 0, 60, '#8fefff55')
  ctx.fillStyle = '#b2ffff88'
  ctx.fillRect(-120, -1, 240, 2)
  ctx.fillRect(-1, -120, 2, 240)
  if (c) {
    const x = c.x * dir * 17,
      y = -c.y * 17
    ring(x, y, 41, ready ? '#6effdb' : '#ffd188', ready ? '#42ffcc54' : '#ffa44536')
    ring(x, y, 7, '#ffe093', '#ffe093')
  }
  ring(offset.x * 17 * dir, -offset.y * 17, 12, 'white', '#61edff')
  ctx.restore()
}
