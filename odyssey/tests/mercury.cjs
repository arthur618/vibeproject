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
            frost: [-1, 7, '1'],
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
    url.hash = 'mercury'
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    const arrive = () => page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    const log = () => page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    await arrive()
    await wait('tourText', '极坑探冰')
    await press('t')
    await wait('weatherText', '日冕辉光')
    await press('l')
    await wait('mode', '极坑探冰')
    await wait('mode', '坑底勘探')
    console.log('Reached polar crater')
    await wait('verb', '钻探取芯')
    await press('f')
    await wait('mode', '钻探取芯')
    assert.equal(await page.locator('#notice.show').count(), 0)
    await press('f')
    await wait('verb', '寻访冰斑')
    assert.deepEqual((await log()).frost, [0])
    await press('j')
    await page.locator('#frostLog button').nth(1).click()
    await wait('mode', '冰样导航')
    await wait('mode', '坑底勘探')
    await wait('name', '覆尘冰层')
    await press('v')
    await wait('mode', '步行勘探')
    await wait('height', '离地 0 m')
    console.log('Landed at dust-covered ice')
    await press('f')
    await wait('mode', '钻探取芯')
    await wait('verb', '寻访冰斑')
    assert.deepEqual((await log()).frost, [0, 1])
    await press('f')
    await wait('mode', '冰样导航')
    await wait('mode', '坑底勘探')
    await wait('name', '混合冻土')
    await press('f')
    await wait('verb', '查看冰样')
    await press('f')
    const checkPhotos = () =>
      page.waitForFunction(() => {
        const imgs = [...document.querySelectorAll('#frostLog img')]
        return imgs.length === 3 && imgs.every((img) => img.naturalWidth > 0)
      })
    await checkPhotos()
    await press('j')
    await press('b')
    await wait('alignText', '解除锁定')
    await press('b')
    await wait('verb', '查看冰样')
    console.log('All cores recorded')
    await press('r')
    await page.waitForSelector('body.transit')
    await page.waitForSelector('body:not(.transit):not(.ground)')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await arrive()
    await press('j')
    await checkPhotos()
    const s = await log()
    assert.deepEqual(s.frost, [0, 1, 2])
    assert.deepEqual(s.iceCores, [2])
    assert.deepEqual(s.polar, [1])
    assert.deepEqual(s.cores, ['jupiter'])
    assert.deepEqual(s.diamonds, [1, 2])
    assert.deepEqual(s.lunar, [2])
    assert.deepEqual(s.collect.titan, [2])
    assert.deepEqual(s.plumes, [1, 2])
    assert.deepEqual(s.samples.earth, [1])
    assert.deepEqual(errors, [])
    console.log(
      'PASS Mercury, flight, illumination, remote drill, directed flight, walking, launch, gallery, lock, orbit and reload',
    )
  } finally {
    await browser.close()
  }
})()
