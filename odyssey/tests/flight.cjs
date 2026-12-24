const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 760, height: 480 } })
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
    await page.goto(process.env.GAME_URL || 'http://127.0.0.1:8765/odyssey/', { waitUntil: 'networkidle' })
    await press('f')
    await wait('前往土卫六')
    await press('f')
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
    assert.equal(await page.locator('button.world').count(), 18)
    await page.locator('.world').nth(2).click()
    await wait('着陆探索')
    await press('f')
    await wait('扫描遗物')
    await page.click('#settings')
    await page.click('#home')
    await wait('自动巡航')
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
