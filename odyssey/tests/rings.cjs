// Fly the Saturn ring survey with an existing pilot, independently of the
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
            salvage: [0, 2],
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
    await page.locator('button.world').nth(10).click()
    await wait('liftText', '穿越星环')
    await wait('verb', '飞入大气')
    await press('v')
    await page.waitForSelector('body.rings')
    await press('f')
    await wait('verb', '停止探测')
    await wait('kind', '已记录')
    await press('l')
    await wait('mode', '星环自由飞行')
    await page.click('#tour')
    await wait('mode', '星环巡游')
    await wait('name', '卡西尼缝')
    await wait('kind', '已记录')
    await wait('name', 'B 环')
    await wait('verb', '查看图鉴')
    await wait('height', '日食')
    await wait('mode', '星环自由飞行')
    console.log('PASS survey across both rings, rejoin, division and eclipse')
    await press('t')
    await wait('height', '日照')
    await press('h')
    await wait('distance', '环面')
    await press('g')
    await page.waitForSelector('body.deep:not(.rings)')
    await wait('stormAction', '飞入六边形急流')
    await press('r')
    await page.waitForSelector('body:not(.deep):not(.ground)')
    await wait('verb', '飞入大气')
    await wait('notice', '已返回土星近轨')
    console.log('PASS light change, altitude, clouds and orbit')
    await page.reload({ waitUntil: 'networkidle' })
    await wait('verb', '飞入太阳')
    await press('j')
    await page.waitForFunction(() => {
      const photos = document.querySelectorAll('#ringLog .recorded img')
      return photos.length === 3 && [...photos].every((img) => img.naturalWidth > 0)
    })
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.rings, [0, 1, 2])
    assert.deepEqual(saved.salvage, [0, 2])
    assert.deepEqual(saved.collect.earth, [0, 1])
    assert.deepEqual(saved.samples.mars, [0, 2])
    assert.deepEqual(saved.storms, ['jupiter'])
    assert.deepEqual(saved.sunLoops, [1])
    assert.equal(saved.paint, 1)
    assert.deepEqual(errors, [])
    console.log('PASS ring images and legacy save')
  } finally {
    await browser.close()
  }
})()
