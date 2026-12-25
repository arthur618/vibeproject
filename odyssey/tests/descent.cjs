const { chromium } = require('playwright')
const assert = require('node:assert/strict')

;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  const page = await browser.newPage({
    viewport: { width: 560, height: 640 },
    deviceScaleFactor: process.env.ODYSSEY_SOFTWARE ? 0.4 : 0.65,
  })
  page.setDefaultTimeout(100000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text())
  })
  const press = (k) => page.keyboard.press(k)
  const wait = async (selector, substring) =>
    page.waitForFunction(
      ([s, t]) => document.querySelector(s)?.textContent.includes(t),
      [selector, substring],
    )
  try {
    // An existing v1 pilot has no storm key yet.
    await page.addInitScript(() => {
      if (!localStorage.getItem('odyssey.v1'))
        localStorage.setItem(
          'odyssey.v1',
          JSON.stringify({ collect: { titan: [0] }, paint: 1, samples: { europa: [1] } }),
        )
    })
    await require('./software.cjs')(page)
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/', { waitUntil: 'networkidle' })
    const totals = await page.evaluate(async () => {
      const [{ worlds }, { profiles }, { scaleFor }] = await Promise.all([
        import('./universe.js'),
        import('./strata.js'),
        import('./descent.js'),
      ])
      let total = 0
      for (const body of worlds) {
        const p = profiles[body.id],
          scale = scaleFor(body, p)
        if (
          p.layers.length + 1 !== scale.controls.length ||
          p.layers[0].start !== (body.id === 'sun' ? -0.14 : 0)
        )
          throw Error(body.id)
        for (const [i, l] of p.layers.entries()) {
          const sample = scale.read(scale.controls[i])
          if (sample.i !== i || sample.fraction !== l.start || !l.description || !l.material || !l.confidence)
            throw Error(body.id + ': ' + i)
          total++
        }
        let last = -Infinity
        for (let step = 0; step <= 1000; step++) {
          const km = scale.read(step / 1000).km
          if (!(km > last)) throw Error('Depth regression ' + body.id)
          last = km
        }
        if (last !== p.radius) throw Error('Core depth ' + body.id)
      }
      return [worlds.length, total]
    })
    assert.deepEqual(totals, [19, 88])
    console.log('PASS all 19 depth models')
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await wait('.deep #caption', '太阳')
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await press('f')
    await wait('#count', '1 / 6')
    await press('c')
    await page.waitForSelector('.atlas-here')
    assert.equal(await page.locator('.atlas-check[aria-label="已扫描"]').count(), 1)
    await press('c')
    await page.click('#storm.solar')
    await page.waitForSelector('#storm.guided')
    await press('l')
    await page.waitForSelector('#storm:not(.guided)')
    await press('l')
    await page.waitForSelector('#storm.guided')
    await page.waitForSelector('#storm.recorded:not(.guided)')
    await wait('#stormAction', '穿越日珥')
    await wait('#count', '1 / 6')
    console.log('PASS solar crossings, takeover, look back and independent sampling')
    await page.locator('#strata button').nth(1).click()
    await wait('#name', '色球')
    await wait('#verb', '光谱采样')
    await press('f')
    await wait('#count', '2 / 6')
    await press('r')
    await wait('#verb', '飞入太阳')
    console.log('PASS manual entry, navigation, sample, atlas, exit')
    for (const [index, name] of [
      [7, '木星'],
      [10, '土星'],
      [13, '天王星'],
      [15, '海王星'],
      [2, '地球'],
    ]) {
      await press('m')
      await page.locator('#chartMode button').nth(1).click()
      await page.locator('button.world').nth(index).click()
      await wait('.deep #caption', name)
      await page.waitForSelector('#strata button')
      if (name === '木星') {
        await page.click('#storm')
        await page.waitForSelector('#storm.guided')
        await page.keyboard.down('a')
        await page.waitForSelector('#storm:not(.guided)')
        await page.keyboard.up('a')
        await press('l')
        await wait('#stormAction', '返回云顶')
        await wait('#stormStatus', '已观测')
        await page.click('#storm')
        await wait('#stormAction', '飞入大红斑')
        await wait('#distance', '参考面下 0 km')
        await press('f')
        await wait('#count', '1 / 5')
        console.log('PASS Jupiter storm, takeover, ascent and independent layer sample')
      }
      if (name === '地球') assert.equal(await page.locator('#storm').isVisible(), false)
      console.log('PASS direct entry ' + name)
    }
    await page.locator('#strata button').last().click()
    await wait('#depthCaption', '已抵达')
    await wait('#distance', '6,371')
    await page.keyboard.down('s')
    await page.waitForFunction(() => !document.querySelector('#depthCaption').textContent.includes('已抵达'))
    await page.keyboard.up('s')
    await page.reload({ waitUntil: 'networkidle' })
    await press('j')
    await wait('#scienceLog', '太阳')
    assert.equal(await page.locator('#stormLog .recorded').count(), 1)
    assert.match(await page.locator('#stormLog .recorded').innerText(), /大红斑/)
    await page.waitForFunction(() => document.querySelector('#stormLog .recorded img')?.naturalWidth > 0)
    const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(persisted.collect.titan, [0])
    assert.equal(persisted.paint, 1)
    assert.deepEqual(persisted.samples.europa, [1])
    assert.deepEqual(persisted.storms, ['jupiter'])
    assert.deepEqual(persisted.sunLoops, [0, 1])
    await wait('#solarLog', '2 / 2')
    assert.equal(await page.locator('#solarLog .recorded').count(), 2)
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#solarLog img')].filter((img) => img.naturalWidth > 0).length === 2,
    )
    await page.locator('#scienceLog button').filter({ hasText: '太阳' }).click()
    await wait('.atlas-heading', '2 / 6')
    assert.deepEqual(errors, [])
    console.log('PASS core, ascent and persisted sample log')
  } finally {
    if (errors.length) console.error(errors)
    await browser.close()
  }
})()
