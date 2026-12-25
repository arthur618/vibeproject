// A moon can be inside the parent's navigation zone even at the end of a warp.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  const page = await browser.newPage({
    viewport: { width: 860, height: 520 },
    deviceScaleFactor: process.env.ODYSSEY_SOFTWARE ? 0.4 : 1,
  })
  page.setDefaultTimeout(120000)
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
  const press = (key) => page.keyboard.press(key)
  const previous = {
    io: [0, 2],
    rings: [1],
    collect: { titan: [0] },
    samples: { earth: [1] },
    paint: 1,
    music: false,
  }
  try {
    await page.addInitScript((data) => {
      if (!localStorage.getItem('odyssey.v1')) localStorage.setItem('odyssey.v1', JSON.stringify(data))
    }, previous)
    await require('./software.cjs')(page)
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/', { waitUntil: 'networkidle' })
    await wait('verb', '飞入太阳')
    await press('m')
    await page.locator('button.world').filter({ hasText: '土卫二' }).click()
    await wait('verb', '着陆探索')
    await wait('name', '土卫二')
    await press('x')
    await press('v')
    await page.waitForSelector('body.cockpit.ground.hovering:not(.transit) #tour')
    await press('l')
    await press('f')
    await page.waitForSelector('#plumeGauge:visible')
    await press('t')
    await wait('weatherText', '潮汐强喷')
    await press('t')
    await wait('weatherText', '静夜')
    await wait('name', '冰羽图鉴')
    await page.waitForSelector('#tour:not(.active)')
    console.log('PASS Enceladus arrival, quiet plume sampling and panorama')
    await press('r')
    await wait('name', '土卫二')
    await wait('verb', '着陆探索')
    await page.reload({ waitUntil: 'networkidle' })
    await press('j')
    await page.waitForFunction(() => {
      const photos = document.querySelectorAll('#plumeLog .recorded img')
      return photos.length === 3 && [...photos].every((i) => i.naturalWidth > 0)
    })
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(after.plumes, [0, 1, 2])
    assert.deepEqual(after.io, previous.io)
    assert.deepEqual(after.rings, previous.rings)
    assert.deepEqual(after.samples.earth, previous.samples.earth)
    assert.deepEqual(after.collect.titan, previous.collect.titan)
    assert.equal(after.paint, previous.paint)
    assert.equal(after.view, 1)
    assert.deepEqual(errors, [])
    console.log('PASS return to moon orbit, persisted gallery, cockpit and prior collection')
  } finally {
    await browser.close()
  }
})()
