// Browser regression using the real frame loop and player-facing controls.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 920, height: 560 },
      deviceScaleFactor: process.env.ODYSSEY_SOFTWARE ? 0.4 : 1,
    })
    page.setDefaultTimeout(140000)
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
            storms: ['jupiter'],
            winds: [0, 1, 2],
            paint: 5,
            collect: { venus: [0] },
            samples: { earth: [1] },
          }),
        )
    })
    await require('./software.cjs')(page)
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'venus'
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    await wait('verb', '开启雷达')
    await press('l')
    await page.waitForSelector('#tour.active')
    await press('f')
    await wait('verb', '关闭雷达')
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('odyssey.v1')).venus.length === 4)
    await page.waitForSelector('#tour:not(.active)')
    await wait('name', '穹丘中央')
    await press('f')
    await wait('verb', '开启雷达')
    await press('j')
    const chart = page.locator('#venusLog canvas')
    await chart.waitFor()
    const before = await chart.evaluate((el) => el.toDataURL())
    assert.ok(before.length > 12000)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    await press('j')
    await chart.waitFor()
    assert.equal(await chart.evaluate((el) => el.toDataURL()), before)
    await page.locator('#venusLog button').click()
    await page.waitForSelector('#tour.active')
    await press('b')
    await wait('verb', '扫描遗物')
    await page.waitForSelector('#tour:not(.active)')
    await press('r')
    await page.waitForSelector('body.transit')
    await press('f')
    await page.waitForSelector('body:not(.transit):not(.ground)')
    await wait('name', '金星')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.venus, [0, 1, 2, 3])
    assert.deepEqual(saved.collect.venus, [0])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.storms, ['jupiter'])
    assert.deepEqual(saved.winds, [0, 1, 2])
    assert.equal(saved.paint, 5)
    assert.deepEqual(errors, [])
    console.log('PASS Venus flight, four radar sectors, map reload, replay, lock, return, old save')
  } finally {
    await browser.close()
  }
})()
