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
    page.setDefaultTimeout(160000)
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
            quality: 'low',
            collect: { titan: [2] },
            sunLoops: [1],
            samples: { earth: [1] },
            storms: ['jupiter'],
          }),
        )
    })
    if (process.env.ODYSSEY_SOFTWARE) {
      // Keep time and inputs live. Draw complete WebGL frames for photos
      // only on machines that lack hardware acceleration.
      await page.route('**/main.js', async (route) => {
        const response = await route.fetch()
        const body = (await response.text()).replace(
          'renderer.autoClear = false',
          `renderer.autoClear = false
          const submit=renderer.render.bind(renderer)
          renderer.render=(...args)=>{if(captureEclipse)submit(...args)}`,
        )
        await route.fulfill({ response, body })
      })
    }
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'pluto'
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('body.pluto.hovering:not(.transit) #tour')
    await wait('verb', '观测日食')
    await press('l')
    await page.waitForSelector('#tour.active')
    for (const [index, phase] of ['入影', '全食', '出影'].entries()) {
      await page.waitForFunction(
        (phase) => document.getElementById('name').textContent.startsWith(phase),
        phase,
      )
      await press('f')
      await page.waitForFunction((index) => !!localStorage.getItem('odyssey.pluto.photo.' + index), index)
    }
    await wait('distance', '3 / 3')
    await page.waitForSelector('#tour:not(.active)')
    await press('j')
    await page.waitForFunction(
      () =>
        document.querySelectorAll('#eclipseLog a').length === 3 &&
        [...document.querySelectorAll('#eclipseLog img')].every((i) => i.naturalWidth > 0),
    )
    const photos = page.locator('#eclipseLog img')
    const read = () => photos.evaluateAll((imgs) => imgs.map((i) => i.src))
    const originals = await read()
    assert.equal(new Set(originals).size, 3)
    assert.ok(originals.every((src) => src.length > 5000))
    await press('j')
    await press('f')
    await wait('verb', '重拍此刻')
    await press('b')
    await wait('verb', '扫描遗物')
    await press('r')
    await page.waitForSelector('body.transit')
    await press('f')
    await page.waitForSelector('body:not(.ground):not(.transit)')
    await wait('name', '冥王星')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForSelector('body.pluto.hovering:not(.transit) #tour')
    await press('j')
    await photos.first().waitFor()
    assert.deepEqual(await read(), originals)
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.sunLoops, [1])
    assert.deepEqual(saved.storms, ['jupiter'])
    assert.deepEqual(errors, [])
    console.log('PASS eclipse tour, 3 photos, replay, beacon, orbit, reload and prior save')
  } finally {
    await browser.close()
  }
})()
