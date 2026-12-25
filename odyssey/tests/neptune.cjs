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
      if (!localStorage.getItem('odyssey.v1'))
        localStorage.setItem(
          'odyssey.v1',
          JSON.stringify({
            music: false,
            lunar: [1],
            diamonds: [-1, 5, '1', null],
            plumes: [1, 2],
            collect: { titan: [2] },
            sunLoops: [1],
            samples: { earth: [1] },
          }),
        )
    })
    await require('./software.cjs')(page)
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'neptune'
    await page.goto(url.href, { waitUntil: 'networkidle' })
    await wait('chaseText', '潜入钻石雨')
    await page.click('#chase')
    await wait('mode', '俯瞰暗斑')
    await press('t')
    await wait('slowText', '恢复常速')
    await page.click('#slowStorm')
    await wait('slowText', '慢镜观测')
    await wait('verb', '捕获冰蓝晶')
    await page.waitForSelector('#action.catchable')
    await press('f')
    await wait('count', '已捕获 1 / 3')
    await wait('verb', '捕获紫曜晶')
    await wait('verb', '捕获琥珀晶')
    await page.click('#action')
    await wait('count', '已捕获 2 / 3')
    await wait('depthCaption', '已抵达星心')
    await wait('chaseText', '上浮至云顶')
    await press('h')
    await wait('verb', '捕获紫曜晶')
    await press('f')
    await wait('count', '已捕获 3 / 3')
    await page.click('#action')
    await page.waitForFunction(
      () =>
        document.querySelectorAll('#diamondLog img').length === 3 &&
        [...document.querySelectorAll('#diamondLog img,#stormLog img')].every((i) => i.naturalWidth),
    )
    await press('j')
    await press('l')
    await page.waitForSelector('#chase')
    await press('f')
    await wait('count', '已采样 1 / 5')
    await press('r')
    await page.waitForSelector('body:not(.deep)')
    await page.reload({ waitUntil: 'networkidle' })
    await wait('chaseText', '潜入钻石雨')
    await press('j')
    await page.waitForSelector('#diamondLog .recorded')
    assert.equal(await page.locator('#diamondLog .recorded').count(), 3)
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.diamonds, [0, 2, 1])
    assert.deepEqual(saved.storms, ['neptune'])
    assert.deepEqual(saved.cores, ['neptune'])
    assert.deepEqual(saved.samples.neptune, [3])
    assert.deepEqual(saved.lunar, [1])
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.plumes, [1, 2])
    assert.deepEqual(saved.sunLoops, [1])
    assert.deepEqual(errors, [])
    console.log(
      'PASS Neptune dive, slow motion, missed band, ascent, gallery, takeover, sample, orbit and reload',
    )
  } finally {
    await browser.close()
  }
})()
