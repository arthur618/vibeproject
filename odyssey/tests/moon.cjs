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
    page.setDefaultTimeout(180000)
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
      if (!localStorage.getItem('odyssey.v1'))
        localStorage.setItem(
          'odyssey.v1',
          JSON.stringify({
            music: false,
            quality: 'low',
            plumes: [1, 2],
            collect: { titan: [2], moon: [1] },
            sunLoops: [1],
            samples: { earth: [1] },
            winds: [2],
          }),
        )
    })
    await require('./software.cjs')(page)
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'moon'
    const arrive = () => page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await arrive()
    await press('l')
    await wait('mode', '追踪月陨')
    for (const [i, name] of ['玄武岩屑', '冲击玻璃', '角砾岩'].entries()) {
      await wait('name', name)
      await wait('verb', '捕获碎片')
      if (i === 1) await page.locator('#action').click()
      else await press('f')
      await page.waitForFunction((i) => JSON.parse(localStorage.getItem('odyssey.v1')).lunar?.includes(i), i)
    }
    await wait('verb', '查看标本')
    await press('f')
    const album = () =>
      page.waitForFunction(() => {
        const images = [...document.querySelectorAll('#lunarLog img')]
        return images.length === 3 && images.every((img) => img.naturalWidth > 0)
      })
    await album()
    await press('j')
    await page.waitForSelector('#tour:not(.active)')
    await press('t')
    await wait('weatherText', '地照')
    await press('b')
    await wait('alignText', '解除锁定')
    await press('v')
    await page.waitForSelector('body.ground:not(.hovering)')
    await press('r')
    await page.waitForSelector('body.transit')
    await press('f')
    await page.waitForSelector('body:not(.ground):not(.transit)')
    await wait('name', '月球')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await arrive()
    await press('j')
    await album()
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.plumes, [1, 2])
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.sunLoops, [1])
    assert.deepEqual(errors, [])
    assert.deepEqual(saved.collect.moon, [1])
    assert.deepEqual(saved.winds, [2])
    assert.deepEqual(saved.lunar, [0, 1, 2])
    console.log('PASS Moon flight, three catches, gallery, Earthlight, landing, orbit and reload')
  } finally {
    await browser.close()
  }
})()
