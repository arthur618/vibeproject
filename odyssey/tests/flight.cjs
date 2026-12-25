const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 760, height: 480 },
      deviceScaleFactor: process.env.ODYSSEY_SOFTWARE ? 0.4 : 1,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const press = (k) => page.keyboard.press(k)
    const wait = async (v) => {
      await page.waitForFunction((v) => document.querySelector('#verb').textContent === v, v, {
        timeout: 70000,
      })
      console.log('PASS', v)
    }
    await require('./software.cjs')(page)
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/', { waitUntil: 'networkidle' })
    await wait('飞入太阳')
    await press('p')
    assert.equal(await page.locator('#hud').isVisible(), false)
    await press('p')
    await press('m')
    await page.locator('.world').nth(10).click()
    await wait('飞入大气')
    await press('h')
    await wait('着陆探索')
    await press('f')
    await page.waitForSelector('body.transit #route')
    await page.click('#routePause')
    assert.equal(await page.locator('#routeHold').innerText(), '继续')
    const fraction = () => page.locator('#route').evaluate((el) => el.style.getPropertyValue('--progress'))
    const before = await fraction()
    await page.waitForTimeout(250)
    assert.equal(await fraction(), before)
    await press('Space')
    await wait('扫描遗物')
    await press('f')
    await page.keyboard.down('w')
    await wait('收集遗物')
    await page.keyboard.up('w')
    await press('f')
    await page.waitForFunction(() => document.querySelector('#total').innerText === '1')
    await press('r')
    await page.waitForSelector('body.transit #route')
    await page.waitForFunction(
      () => parseFloat(document.querySelector('#route').style.getPropertyValue('--progress')) < 88,
    )
    await press('r')
    await press('f')
    await page.waitForSelector('body.ground:not(.transit)')
    assert.equal(await page.locator('#total').innerText(), '1')
    await press('r')
    await page.waitForSelector('body.transit #route')
    await page.click('#routeSkip')
    await wait('着陆探索')
    console.log('PASS pause, resume, reverse, skip and retained collection')
    await press('j')
    await page.locator('#coatings button').nth(1).click()
    await page.reload({ waitUntil: 'networkidle' })
    await press('j')
    assert.match(await page.locator('#content').innerText(), /琥珀之回声/)
    assert.equal(await page.locator('#coatings .selected').innerText(), '极光青')
    await press('j')
    await page.waitForTimeout(500)
    await press('m')
    assert.equal(await page.locator('button.world').count(), 19)
    await page.locator('.world').nth(2).click()
    await wait('着陆探索')
    await press('f')
    await wait('扫描遗物')
    await press('v')
    await page.waitForSelector('body.hovering')
    const sky = await page.locator('#weatherText').textContent()
    await press('t')
    await page.waitForFunction((t) => document.querySelector('#weatherText').textContent !== t, sky)
    await page.waitForFunction(() => parseInt(document.querySelector('#height').textContent.slice(3)) > 10)
    const altitude = (meters, direction) =>
      page.waitForFunction(
        ([meters, direction]) =>
          (parseInt(document.querySelector('#height').textContent.slice(3)) - meters) * direction >= 0,
        [meters, direction],
        { timeout: 70000 },
      )
    await page.keyboard.down('e')
    await altitude(35, 1)
    await page.keyboard.up('e')
    await page.click('#summit')
    await altitude(238, 1)
    await press('h')
    await altitude(19, -1)
    await page.keyboard.down('q')
    await altitude(6, -1)
    await page.keyboard.up('q')
    const climb = await page.locator('#climb').boundingBox()
    await page.mouse.move(climb.x + climb.width / 2, climb.y + climb.height / 2)
    await page.mouse.down()
    await altitude(35, 1)
    await page.mouse.up()
    console.log('PASS E / Q, 240 m, H, low flight and pointer climb')
    await press('v')
    await page.waitForSelector('body:not(.hovering)')
    await altitude(1, -1)
    await press('ArrowLeft')
    await press('b')
    await page.waitForFunction(() => document.querySelector('#kind').textContent === '正前方')
    console.log('PASS surface flight, weather, landing and heading')
    await page.click('#settings')
    await page.click('#home')
    await wait('飞入太阳')
    await page.keyboard.down('w')
    await page.waitForFunction(() => parseInt(document.querySelector('#speed').innerText) > 0)
    await page.keyboard.up('w')
    assert.equal(await page.locator('audio').evaluate((a) => !a.paused && a.duration > 100), true)
    assert.deepEqual(errors, [])
    console.log('PASS storage repaint map earth settings flight and audio')
  } finally {
    await browser.close()
  }
})()
