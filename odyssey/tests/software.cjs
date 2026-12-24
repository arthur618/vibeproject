// Optional mode for CPU-only CI. Submit each distinct Three.js scene to
// WebGL once. Keep the real frame loop, physics, controls and HUD running.
// Leave ODYSSEY_SOFTWARE unset for full rendering and visual checks.
module.exports = async function software(page) {
  if (!process.env.ODYSSEY_SOFTWARE) return
  await page.route('**/main.js', async (route) => {
    const response = await route.fetch()
    const src = await response.text()
    const marker = 'renderer.autoClear = false'
    if (!src.includes(marker)) throw Error('Test renderer hook not found')
    await route.fulfill({
      response,
      body: src.replace(
        marker,
        marker +
          `
      const drawn = new WeakSet(), submit = renderer.render.bind(renderer)
      renderer.render = (scene,camera)=>{
        if(drawn.has(scene)) return
        drawn.add(scene)
        submit(scene,camera)
      }
    `,
      ),
    })
  })
}
