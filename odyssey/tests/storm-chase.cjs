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
    url.hash = 'jupiter'
    await page.goto(url.href, { waitUntil: 'networkidle' })
    await wait('stormAction', '飞入大红斑')
    await page.click('#chase')
    await wait('mode', '切入云墙')
    await press('t')
    await wait('slowText', '恢复常速')
    await press('t')
    await wait('slowText', '慢镜观测')
    await wait('mode', '追逐闪电')
    await wait('mode', '沿壁爬升')
    await wait('stormAction', '返回云顶')
    await page.waitForSelector('#storm.recorded:not(.guided)')
    await press('j')
    await page.waitForFunction(
      () => document.querySelector('#stormLog img[src$="jupiter-vortex.jpg"]')?.naturalWidth > 0,
    )
    await press('j')
    await press('l')
    await wait('stormAction', '飞入大红斑')
    await wait('distance', '参考面下 0 km')
    await press('h')
    await wait('mode', '俯瞰大红斑')
    await page.keyboard.down('w')
    await page.waitForSelector('#chase')
    await page.keyboard.up('w')
    await press('b')
    await wait('mode', '深层进场')
    await press('r')
    await page.waitForSelector('body:not(.deep)')
    assert.ok(await page.locator('#chase').isHidden())
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.plumes, [1, 2])
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.sunLoops, [1])
    assert.deepEqual(saved.storms, ['jupiter'])
    assert.deepEqual(errors, [])
    console.log(
      'PASS Jupiter link, lightning chase, slow motion, return, manual takeover, core entry and save',
    )
  } finally {
    await browser.close()
  }
})()
