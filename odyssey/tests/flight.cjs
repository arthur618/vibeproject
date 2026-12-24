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
    await wait('扫描遗物')
    await press('f')
    await page.keyboard.down('w')
    await wait('收集遗物')
    await page.keyboard.up('w')
    await press('f')
    await page.waitForFunction(() => document.querySelector('#total').innerText === '1')
    await press('r')
    await wait('着陆探索')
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
    await press('v')
    await page.waitForSelector('body:not(.hovering)')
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
