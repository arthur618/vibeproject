// Test the HUD and storage with an existing pilot, independently of the
// offline camera and collision tests. Only use an isolated browser context.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 1024, height: 640 },
      deviceScaleFactor: process.env.ODYSSEY_SOFTWARE ? 0.4 : 1,
    })
    page.setDefaultTimeout(90000)
    const errors = []
    page.on('pageerror', (err) => errors.push(String(err)))
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    await require('./software.cjs')(page)
    await page.addInitScript(() => {
      if (!localStorage.getItem('odyssey.v1'))
        localStorage.setItem(
          'odyssey.v1',
          JSON.stringify({
            collect: { earth: [0, 1] },
            storms: ['jupiter'],
            sunLoops: [1],
            samples: { mars: [0, 2] },
            music: false,
            paint: 1,
          }),
        )
    })
    const press = (k) => page.keyboard.press(k)
    const wait = (id, value) =>
      page.waitForFunction(([id, value]) => document.getElementById(id).textContent === value, [id, value])
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/', { waitUntil: 'networkidle' })
    await wait('verb', '飞入太阳')
    await press('m')
    await page.locator('button.world').nth(2).click()
    await wait('verb', '着陆探索')
    await press('f')
    await page.waitForSelector('body.ground.salvaging')
    await press('h')
    await wait('mode', '寻宝引导')
    await press('f')
    await wait('summitText', '冰下寻宝')
    for (const name of ['潮汐罗盘', '极夜星盘', '冰川之心']) {
      await page.click('#summit')
      await wait('verb', '打捞宝物')
      await wait('mode', '冰下潜游')
      await wait('name', name)
      await press('f')
      await page.waitForFunction(() => document.querySelector('#verb').textContent !== '打捞宝物')
      console.log('PASS', name)
    }
    await wait('summitText', '重游冰下')
    await press('v')
    await wait('mode', '自动上浮')
    await wait('height', '离地 17 m')
    await page.reload({ waitUntil: 'networkidle' })
    await wait('verb', '飞入太阳')
    await press('j')
    await page.waitForFunction(() => {
      const photos = document.querySelectorAll('#salvageLog .recorded img')
      return photos.length === 3 && [...photos].every((img) => img.naturalWidth > 0)
    })
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.salvage, [0, 1, 2])
    assert.deepEqual(saved.collect.earth, [0, 1])
    assert.deepEqual(saved.samples.mars, [0, 2])
    assert.deepEqual(saved.storms, ['jupiter'])
    assert.deepEqual(saved.sunLoops, [1])
    assert.equal(saved.paint, 1)
    assert.deepEqual(errors, [])
    console.log('PASS guide takeover, staged ascent, photos and previous save')
  } finally {
    await browser.close()
  }
})()
