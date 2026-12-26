// Run the regular frame loop and use only controls exposed to the player.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 840, height: 530 },
      deviceScaleFactor: process.env.ODYSSEY_SOFTWARE ? 0.4 : 1,
    })
    page.setDefaultTimeout(90000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const wait = (id, text) =>
      page.waitForFunction(([id, text]) => document.getElementById(id).textContent === text, [id, text])
    const press = (k) => page.keyboard.press(k)
    await page.addInitScript(() => {
      if (localStorage.getItem('odyssey.v1')) return
      localStorage.setItem(
        'odyssey.v1',
        JSON.stringify({
          music: false,
          quality: 'low',
          storms: ['jupiter'],
          rings: [0, 2],
          iceCores: [1, 2],
          vents: [2],
          polar: [3, -2, '1'],
          plumes: [1, 2],
          collect: { titan: [2] },
          sunLoops: [1],
          samples: { earth: [1] },
        }),
      )
    })
    await require('./software.cjs')(page)
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'saturn'
    await page.goto(url.href, { waitUntil: 'networkidle' })
    await wait('stormAction', '飞入六边形急流')
    await page.click('#chase')
    await wait('mode', '俯瞰六边形')
    await wait('verb', '接近风区')
    await press('f')
    await wait('count', '风标记录 0 / 3')
    await press('t')
    await wait('slowText', '恢复常速')
    await page.click('#slowStorm')
    await wait('slowText', '慢镜观测')
    for (const [i, zone] of ['六边急流', '内侧涡带', '极地风眼'].entries()) {
      await wait('name', zone)
      await wait('verb', '投放风标')
      await page.click('#action')
      await wait('count', '风标记录 ' + (i + 1) + ' / 3')
    }
    await wait('stormAction', '返回云顶')
    await wait('slowText', '投放风标')
    await press('t')
    await wait('slowText', '风标追踪')
    await wait('verb', '光谱采样')
    await press('j')
    await page.waitForFunction(() => {
      const pictures = [...document.querySelectorAll('#polarLog img,#stormLog img[src$="saturn-vortex.jpg"]')]
      return pictures.length === 4 && pictures.every((el) => el.naturalWidth > 0)
    })
    await press('j')
    await press('l')
    await wait('stormAction', '飞入六边形急流')
    await wait('distance', '参考面下 0 km')
    await press('h')
    await wait('mode', '俯瞰六边形')
    await page.keyboard.down('w')
    await page.waitForSelector('#chase')
    await page.keyboard.up('w')
    await press('b')
    await wait('mode', '深层进场')
    await press('r')
    await page.waitForSelector('body:not(.deep)')
    assert.ok(await page.locator('#chase').isHidden())
    await page.reload({ waitUntil: 'networkidle' })
    await page.click('#chase')
    await wait('count', '风标记录 3 / 3')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.plumes, [1, 2])
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.sunLoops, [1])
    assert.deepEqual(saved.storms, ['jupiter', 'saturn'])
    assert.deepEqual(saved.rings, [0, 2])
    assert.deepEqual(saved.iceCores, [1, 2])
    assert.deepEqual(saved.vents, [2])
    assert.deepEqual(saved.polar, [0, 1, 2])
    assert.deepEqual(errors, [])
    console.log(
      'PASS Saturn link, jet, three tracer zones, manual launch, gallery, cloud return, takeover, core entry, orbit and save',
    )
  } finally {
    await browser.close()
  }
})()
