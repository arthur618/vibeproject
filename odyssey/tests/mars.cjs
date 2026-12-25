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
          storms: ['jupiter'],
          plumes: [1, 2],
          collect: { titan: [2] },
          samples: { earth: [1] },
        }),
      )
    })
    await require('./software.cjs')(page)
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'mars'
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    await wait('verb', '扫描遗物')
    await press('l')
    await page.waitForSelector('#tour.active')
    for (let i = 0; i < 3; i++) {
      await wait('verb', '投放风标')
      await press('f')
      await page.waitForFunction(
        (n) => JSON.parse(localStorage.getItem('odyssey.v1')).winds.length === n,
        i + 1,
      )
    }
    await page.waitForSelector('#tour:not(.active)')
    await press('j')
    const skin = page.locator('#coatings button').filter({ hasText: '风蚀蓝' })
    assert.equal(await skin.isEnabled(), true)
    assert.equal(await page.locator('#windLog .done').count(), 3)
    await skin.click()
    await press('j')
    await press('r')
    await page.waitForSelector('body.transit')
    await press('f')
    await page.waitForSelector('body:not(.transit):not(.ground)')
    await wait('name', '火星')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.plumes, [1, 2])
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.storms, ['jupiter'])
    assert.deepEqual(saved.winds, [0, 1, 2])
    assert.equal(saved.paint, 5)
    assert.deepEqual(errors, [])
    console.log('PASS Mars entry, three drops, blue livery, return to orbit, existing save')
  } finally {
    await browser.close()
  }
})()
