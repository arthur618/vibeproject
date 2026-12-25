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
          renderer.render=(...args)=>{if(capture)submit(...args)}`,
        )
        await route.fulfill({ response, body })
      })
    }
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/')
    url.hash = 'fusion'
    await page.goto(url.href)
    await wait('name', '光球层')
    await wait('mode', '切入光球')
    await wait('name', '对流区')
    await press('t')
    await wait('slowText', '恢复常速')
    await press('f')
    const photo = (i) => page.waitForFunction((i) => !!localStorage.getItem('odyssey.solar.photo.' + i), i)
    await photo(3)
    await wait('verb', '重拍此层')
    await wait('count', '已航拍 1 / 6')
    await wait('deepTip', '拍摄')
    await press('t')
    await page.waitForSelector('#chase:not([hidden])')
    await wait('chaseText', '追光升空')
    await wait('deepTip', '采样')
    await wait('stormAction', '返回日冕')
    await press('h')
    await wait('mode', '辐射扩散')
    await press('f')
    await photo(4)
    await wait('stormAction', '穿越日珥')
    await press('j')
    await page.waitForFunction(
      () =>
        document.querySelectorAll('#lightLog a').length === 2 &&
        [...document.querySelectorAll('#lightLog img')].every((i) => i.naturalWidth > 0),
    )
    const valid = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 48
      const c = canvas.getContext('2d')
      return [...document.querySelectorAll('#lightLog img')].every((i) => {
        c.drawImage(i, 0, 0, 48, 48)
        const reds = c.getImageData(0, 0, 48, 48).data.filter((_, j) => j % 4 === 0)
        return Math.max(...reds) - Math.min(...reds) > 40
      })
    })
    assert.ok(valid, 'blank photo')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#lightLog a').first().click(),
    ])
    assert.equal(download.suggestedFilename(), '星海漫游-对流区.jpg')
    await press('j')
    await press('h')
    await wait('stormAction', '手动接管')
    await page.keyboard.down('w')
    await page.waitForSelector('#chase')
    await page.keyboard.up('w')
    await press('r')
    await page.waitForSelector('body:not(.deep)')
    await page.reload({ waitUntil: 'networkidle' })
    await press('j')
    await page.waitForFunction(() => document.querySelectorAll('#lightLog a').length === 2)
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(saved.collect.titan, [2])
    assert.deepEqual(saved.samples.earth, [1])
    assert.deepEqual(saved.sunLoops, [1])
    assert.deepEqual(saved.storms, ['jupiter'])
    assert.deepEqual(errors, [])
    console.log('PASS both solar legs, slow motion, 2 nonblank shots, download, takeover, orbit and reload')
  } finally {
    await browser.close()
  }
})()
