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
          sunLoops: [1],
          samples: { earth: [1] },
        }),
      )
    })
    await require('./software.cjs')(page)
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'earth'
    await page.goto(url.href, { waitUntil: 'networkidle' })
    const stops = page.locator('#orbitStops button')
    await wait('mode', '环地飞行')
    assert.deepEqual(await stops.allTextContents(), ['云海', '灯火', '极光', '日出', '蓝星'])
    await stops.nth(2).click()
    await wait('kind', '极光带')
    await wait('mode', '悬停观测')
    const altitude = await page.locator('#distance').textContent()
    await press('b')
    await wait('bandText', '恢复常态')
    await page.waitForTimeout(500)
    assert.equal(await page.locator('#distance').textContent(), altitude)
    await press('2')
    await wait('kind', '夜半球灯火')
    await wait('mode', '悬停观测')
    await press('Space')
    await wait('mode', '环地飞行')
    await page.keyboard.down('Shift')
    await press('4')
    await wait('kind', '轨道日出')
    await wait('mode', '悬停观测')
    await page.keyboard.up('Shift')
    await page.keyboard.down('d')
    await wait('mode', '自由飞行')
    await page.keyboard.up('d')
    assert.equal(await page.locator('#orbitStops').isVisible(), false)
    await press('l')
    await wait('mode', '环地飞行')
    await press('v')
    await page.waitForSelector('body.transit')
    await press('f')
    await page.waitForSelector('body.ground.hovering:not(.transit)')
    await press('r')
    await page.waitForSelector('body.transit')
    await press('f')
    await wait('solarTourText', '环地飞行')
    await wait('bandText', '磁暴增强')
    await press('g')
    await page.waitForSelector('body.deep:not(.transit)')
    await press('r')
    await wait('verb', '着陆探索')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.plumes, [1, 2])
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.sunLoops, [1])
    assert.deepEqual(errors, [])
    console.log('PASS Earth orbit, stops, storm, boost, handover, low flight, probe, return and save')
  } finally {
    await browser.close()
  }
})()
