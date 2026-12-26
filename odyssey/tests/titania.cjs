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
            geysers: [2],
            auroras: [0, 2],
            faults: [-1, 7, '1', null],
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
    url.hash = 'titania'
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    const arrive = () => page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    const log = () => page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    await arrive()
    await wait('tourText', '断层巡航')
    await press('l')
    await wait('mode', '断层巡航')
    await press('f')
    await press('l')
    await wait('tourText', '断层巡航')
    await press('b')
    await wait('alignText', '解除锁定')
    await page.click('#tour')
    await wait('alignText', '锁定遗物')
    await press('t')
    await wait('weatherText', '日照')
    const expected = []
    for (const [i, name] of ['冰桥断面', '错动冰脊', '陨坑环壁'].entries()) {
      await wait('name', name)
      await wait('verb', '震波探测')
      if (i === 1) await page.click('#action')
      else await press('f')
      await wait('verb', '等待回波')
      assert.deepEqual((await log()).faults ?? [], expected)
      await press('f')
      expected.push(i)
      await wait('caption', '天卫三 · 断层回波　' + expected.length + ' / 3')
      assert.deepEqual((await log()).faults, expected)
      await wait('verb', '本站已测')
      await press('f')
      assert.equal(await page.locator('#verb').textContent(), '本站已测')
      console.log('PASS', name)
    }
    await wait('tourText', '断层巡航')
    await press('l')
    await wait('mode', '断层巡航')
    await page.keyboard.down('w')
    await wait('tourText', '断层巡航')
    await page.keyboard.up('w')
    await press('r')
    await page.waitForSelector('body.transit')
    await page.waitForSelector('body:not(.transit):not(.ground)')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await arrive()
    await press('j')
    await page.waitForFunction(() => {
      const photos = [...document.querySelectorAll('#faultLog img')]
      return photos.length === 3 && photos.every((img) => img.naturalWidth > 0)
    })
    const save = await log()
    assert.deepEqual(save.geysers, [2])
    assert.deepEqual(save.auroras, [0, 2])
    assert.deepEqual(save.faults, [0, 1, 2])
    assert.deepEqual(save.frost, [0, 2])
    assert.deepEqual(save.polar, [1])
    assert.deepEqual(save.iceCores, [2])
    assert.deepEqual(save.collect.titan, [2])
    assert.deepEqual(save.samples.earth, [1])
    assert.deepEqual(save.lunar, [2])
    assert.deepEqual(save.plumes, [1, 2])
    assert.deepEqual(errors, [])
    console.log('PASS Titania, abort, three echoes, flight, lock, orbit, reload, gallery')
  } finally {
    await browser.close()
  }
})()
