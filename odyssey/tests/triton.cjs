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
            lunar: [2],
            diamonds: [1, 2],
            iceCores: [2],
            polar: [1],
            frost: [0, 2],
            geysers: [-1, 7, '1'],
            cores: ['jupiter'],
            vents: [-1, 4, '1'],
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
    url.hash = 'triton'
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    const arrive = () => page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    const log = () => page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    await arrive()
    await wait('tourText', '逐泉飞行')
    await press('l')
    await wait('mode', '逐泉飞行')
    await press('l')
    await wait('tourText', '逐泉飞行')
    await press('t')
    await wait('weatherText', '氮冰喷流')
    const stop = async (i) => {
      await wait('name', ['晨光泉', '横风泉', '长夜泉'][i])
      await wait('mode', '喷口悬停')
      await wait('verb', '乘流升空')
    }
    const climb = async (expected) => {
      await press('f')
      await wait('mode', '乘流升空')
      await wait('mode', '横风漂移')
      assert.deepEqual((await log()).geysers, expected)
      await wait('mode', '回落冰原')
      await wait('mode', '喷口悬停')
      console.log('PASS ride', expected)
    }
    await press('l')
    await stop(0)
    await press('f')
    await wait('verb', '退出喷流')
    await press('f')
    await wait('tourText', '逐泉飞行')
    assert.deepEqual((await log()).geysers, [])
    await wait('verb', '乘流升空')
    await climb([0])
    await press('j')
    await page.locator('#geyserLog button').nth(2).click()
    await stop(2)
    await press('v')
    await wait('height', '离地 0 m')
    await wait('mode', '喷口步行')
    await climb([0, 2])
    await press('l')
    await stop(1)
    await climb([0, 2, 1])
    await press('b')
    await wait('alignText', '解除锁定')
    await press('b')
    await wait('verb', '乘流升空')
    await press('r')
    await page.waitForSelector('body.transit')
    await page.waitForSelector('body:not(.transit):not(.ground)')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await arrive()
    await press('j')
    await page.waitForFunction(() => {
      const photos = [...document.querySelectorAll('#geyserLog img')]
      return photos.length === 3 && photos.every((img) => img.naturalWidth > 0)
    })
    const save = await log()
    assert.deepEqual(save.geysers, [0, 2, 1])
    assert.deepEqual(save.frost, [0, 2])
    assert.deepEqual(save.polar, [1])
    assert.deepEqual(save.iceCores, [2])
    assert.deepEqual(save.collect.titan, [2])
    assert.deepEqual(save.samples.earth, [1])
    assert.deepEqual(save.lunar, [2])
    assert.deepEqual(save.plumes, [1, 2])
    assert.deepEqual(errors, [])
    console.log(
      'PASS Triton, abort, three vents, directed visit, surface launch, lock, orbit, reload, gallery',
    )
  } finally {
    await browser.close()
  }
})()
