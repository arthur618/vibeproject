// Miniature icons. Tier is a display convention, never a building count or a reconstructed skyline.
import { polygon } from './terrain.js'
function foundation(c) {
  c.beginPath()
  c.ellipse(1, 4, 22, 7, 0, 0, Math.PI * 2)
  c.fillStyle = '#3f342f66'
  c.fill()
  polygon(c, [-19, 3, -5, -4, 19, 2, 7, 8, -14, 7], '#c7a56d')
}
function hall(c, x, y, scale, levels) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.fillStyle = '#623d27'
  c.fillRect(-17, -1, 34, 3)
  c.fillStyle = '#f8d69c'
  c.fillRect(-16, -3, 32, 3)
  for (let j = 0; j < levels; j++) {
    c.save()
    c.translate(0, -3 - j * 9)
    c.scale(1 - j * 0.12, 1)
    c.fillStyle = '#8f3b24'
    c.fillRect(-11, -7, 22, 7)
    c.fillStyle = '#ebba69'
    for (let i = -10; i <= 10; i += 5) c.fillRect(i, -7, 1, 7)
    c.fillStyle = '#322b23'
    c.fillRect(-2, -5, 4, 5)
    polygon(c, [-17, -8, -11, -10, 0, -16, 12, -10, 17, -8, 13, -6, -13, -6], '#224241')
    polygon(c, [-19, -11, -14, -10, 14, -10, 19, -11, 15, -8, -15, -8], '#d5863c')
    polygon(c, [-11, -10, 0, -16, 5, -10], '#ffcf70')
    c.restore()
  }
  c.restore()
}
function tower(c, x, y, h, width, steel) {
  const sun = steel ? '#ccdfcb' : '#ffe4ad',
    shade = steel ? '#4c7878' : '#b58254'
  const a = width / 2
  polygon(c, [x - a, y, x - a, y - h, x, y - h + 2, x, y + 2], sun)
  polygon(c, [x, y + 2, x, y - h + 2, x + a, y - h, x + a, y], shade)
  polygon(c, [x - a, y - h, x, y - h - 2, x + a, y - h, x, y - h + 2], steel ? '#e5f7e6' : '#cf8545')
  c.fillStyle = '#2145478f'
  for (let j = 3; j < h - 2; j += 3) {
    c.fillRect(x - a + 1, y - j, a - 1.6, 1)
    c.fillRect(x + 1, y - j, a - 2, 1)
  }
}
export function settlement(c, x, y, tier, z, old = false) {
  c.save()
  c.translate(x, y)
  c.scale(z, z)
  foundation(c)
  if (old) {
    hall(c, -12, 4, 0.5, 1)
    hall(c, 11, 5, 0.6, 1)
    hall(c, 0, 4, 0.9, tier + 1)
  } else {
    tower(c, -12, 1, 10 + tier * 2, 7, false)
    tower(c, 4, 0, 14 + tier * 5, 8, true)
    tower(c, -4, 0, 9 + tier * 8, 7, true)
    tower(c, 13, 3, 7 + tier * 2, 7, false)
    if (tier > 1) {
      c.fillStyle = '#5f4528'
      c.fillRect(-4, -14 - tier * 8, 1, 4)
    }
    tower(c, -9, 5, 7, 7, false)
    tower(c, 3, 6, 5 + tier, 8, false)
  }
  c.restore()
}
