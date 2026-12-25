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
            iceCores: [-1, 7, '1'],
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
    url.hash = 'europa'
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    const arrive = () => page.waitForSelector('body.ground.hovering:not(.transit) #tour')
    await arrive()
    await wait('verb', '冰下潜航')
    await press('l')
    await wait('mode', '双脊穿行')
    await wait('name', '双脊峡谷')
    await press('f')
    await wait('mode', '穿冰下潜')
    await press('l')
    await wait('mode', '悬停观测')
    await press('b')
    await wait('alignText', '自动对准')
    await press('t')
    await wait('weatherText', '恢复常速')
    await press('t')
    await wait('weatherText', '慢速观测')
    const log = () => page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    for (const i of [1, 0, 2]) {
      await press('j')
      await page.locator('#iceLog button').nth(i).click()
      await wait('name', ['封存气泡', '浓盐水囊', '再冻结冰晶'][i])
      await wait('mode', '悬停观测')
      await wait('verb', '冰芯采样')
      await press('f')
      assert.equal((await log()).iceCores.at(-1), i)
    }
    await press('j')
    await page.waitForFunction(() => {
      const imgs = [...document.querySelectorAll('#iceLog img')]
      return imgs.length === 3 && imgs.every((img) => img.naturalWidth > 0)
    })
    await press('j')
    await press('l')
    await wait('liftText', '收回潜航器')
    await press('t')
    await wait('weatherText', '热成像')
    await page.click('#summit')
    await page.click('#tour')
    await wait('mode', '热泉导航')
    await page.keyboard.down('w')
    await wait('mode', '冰下潜航')
    await page.keyboard.up('w')
    await press('j')
    await page.locator('#ventLog button').nth(1).click()
    await wait('name', '翡翠断层')
    await wait('verb', '热泉采样')
    await press('f')
    await wait('caption', '冰下热泉模拟 · 1 / 3')
    await press('v')
    await wait('mode', '穿冰上浮')
    await press('v')
    await wait('mode', '穿冰下潜')
    await press('v')
    await wait('mode', '穿冰上浮')
    await press('h')
    await wait('verb', '冰下潜航')
    await press('j')
    await page.locator('#ventLog button').nth(0).click()
    await wait('mode', '穿冰下潜')
    await page.click('#summit')
    await wait('name', '琥珀烟囱')
    await wait('verb', '热泉采样')
    await page.click('#action')
    await wait('caption', '冰下热泉模拟 · 2 / 3')
    await press('l')
    await wait('verb', '热泉采样')
    await press('f')
    await wait('verb', '查看藏品')
    await press('f')
    await page.waitForFunction(() => {
      const images = [...document.querySelectorAll('#ventLog img')]
      return images.length === 3 && images.every((i) => i.naturalWidth > 0)
    })
    await press('j')
    await page.click('#lift')
    await wait('mode', '穿冰上浮')
    await page.click('#summit')
    await wait('verb', '冰下潜航')
    await press('b')
    await wait('alignText', '解除锁定')
    await press('b')
    await wait('verb', '冰下潜航')
    await press('f')
    await wait('mode', '穿冰下潜')
    await press('r')
    await page.waitForSelector('body.transit')
    await press('f')
    await page.waitForSelector('body:not(.transit):not(.ground)')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await arrive()
    await wait('distance', '3 / 3')
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('odyssey.v1')))
    assert.deepEqual(s.iceCores, [1, 0, 2])
    assert.deepEqual(s.cores, ['jupiter'])
    assert.deepEqual(s.vents, [1, 0, 2])
    assert.deepEqual(s.diamonds, [1, 2])
    assert.deepEqual(s.lunar, [2])
    assert.deepEqual(s.collect.titan, [2])
    assert.deepEqual(s.plumes, [1, 2])
    assert.deepEqual(s.samples.earth, [1])
    assert.deepEqual(errors, [])
    console.log(
      'PASS Europa ridge, ice cores, reversal, shortcuts, probe, sonar, thermal, takeover, directed visits, recall, orbit, reload and gallery',
    )
  } finally {
    await browser.close()
  }
})()
