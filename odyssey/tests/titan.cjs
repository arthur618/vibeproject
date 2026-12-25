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
      localStorage.setItem(
        'odyssey.v1',
        JSON.stringify({
          music: false,
          plumes: [1, 2],
          collect: { titan: [2] },
          samples: { earth: [1] },
        }),
      )
    })
    await require('./software.cjs')(page)
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'titan'
    await page.goto(url.href, { waitUntil: 'networkidle' })
    await page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    await wait('tourText', '穿越雨幕')
    await press('l')
    await wait('height', '离地 4 m')
    await wait('liftText', '降至海面')
    await press('v')
    await wait('liftText', '离水起飞')
    await wait('mode', '水翼滑行')
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await wait('weatherText', '局地甲烷雨')
    assert.ok(parseFloat(await page.locator('#speed').textContent()) > 30)
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await press('t')
    await wait('weatherText', '甲烷阵雨')
    await press('v')
    await wait('height', '离地 17 m')
    await press('x')
    await press('r')
    await wait('name', '土卫六')
    await wait('verb', '着陆探索')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.plumes, [1, 2])
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(errors, [])
    console.log('PASS Titan flight link, sea landing, boost into local rain, weather, liftoff, orbit, save')
  } finally {
    await browser.close()
  }
})()
