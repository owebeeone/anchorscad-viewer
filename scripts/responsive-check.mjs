import assert from 'node:assert/strict'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.VIEWER_URL || 'http://127.0.0.1:5279/v2/')
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({hasTouch:true,viewport:{width:1440,height:880}})
  const errors = []
  page.setDefaultTimeout(7000)
  page.on('pageerror', e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const get = HTMLCanvasElement.prototype.getContext
    const contexts = new Set()
    HTMLCanvasElement.prototype.getContext = function(kind, options) {
      const context = get.call(this,kind,options)
      if (kind.startsWith('webgl') && context) { contexts.add(context) }
      return context
    }
    window.activeContexts = () => [...contexts].filter(gl=>!gl.isContextLost()).length
  })
  const button = name => page.getByRole('button',{name,exact:true})
  await page.goto(base.href)
  const cdp = await page.context().newCDPSession(page)
  const manifest = await cdp.send('Page.getAppManifest')
  assert.deepEqual(manifest.errors,[])
  assert.equal(JSON.parse(manifest.data).display,'standalone')
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[])
  await cdp.detach()
  await page.locator('#anchor-about button').first().tap()
  const logo = button('About AnchorSCAD Browser')
  await logo.click()
  for (const suffix of ['', ' Core', ' Browser', ' Viewer']) {
    const link = page.getByRole('link',{name:'AnchorSCAD'+suffix,exact:true})
    assert.equal(await link.getAttribute('href'),'https://github.com/owebeeone/anchorscad'+suffix.toLowerCase().replace(' ','-'))
  }
  await page.getByRole('dialog',{name:'About AnchorSCAD',exact:true}).waitFor()
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>document.activeElement?.id==='anchor-logo')
  await page.keyboard.press('Enter')
  await page.getByRole('dialog',{name:'About AnchorSCAD',exact:true}).waitFor()
  await button('Close').tap()
  await button('Open Box Cylinder').first().tap()
  const open = async () => {
    await page.locator('#anchor-open').tap()
    await page.getByText('Viewers',{exact:true}).tap()
    await button('Open 3D beside').tap()
    await page.locator('.scene-pane:visible canvas').waitFor()
  }
  for (let i=0;i<5;i++) {
    await open()
    await button('Close 3D').tap()
    await page.waitForFunction(()=>window.activeContexts()===0)
  }
  await open()
  await button('Full screen').tap()
  await page.waitForFunction(()=>!!document.fullscreenElement)
  assert.equal(await page.locator('.inspection:visible,.scene-pane:visible').count(),2)
  assert.equal(await page.locator('.gallery-browser:visible').count(),0)
  await button('Restore').tap()
  await page.waitForFunction(()=>!document.fullscreenElement)
  for (const [width,height] of [[850,390],[390,850],[335,780],[850,700],[1440,880]]) {
    await page.setViewportSize({width,height})
    await page.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth)
    await page.locator('#anchor-open').tap()
    await page.locator('nav button').filter({hasText:/3D 1/}).first().tap()
    const pane = page.locator('.scene-pane:visible')
    await pane.locator('canvas').waitFor()
    const more = pane.getByRole('button',{name:'More viewer controls'})
    const toolbar = pane.locator('.scene-toolbar')
    assert(await toolbar.evaluate(el=>el.clientHeight<=52 && el.scrollWidth<=el.clientWidth))
    if (width === 335 || width === 390) {
      await more.tap()
    }
    if (width === 335) {
      await pane.locator("summary").tap()
      assert(await button("Duplicate right").isDisabled())
      await pane.locator("summary").tap()
    }
    if (width === 390) {
      await pane.locator('summary').tap()
      assert(await button('Duplicate below').isEnabled())
      await pane.locator('summary').tap()
      const snapshot = page.waitForEvent('download')
      await button('Snapshot').tap()
      assert.match((await snapshot).suggestedFilename(),/\.png$/)
    }
    await page.locator('#anchor-open').tap()
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>document.activeElement?.id==='anchor-open')
  }
  assert.equal(await page.locator('.inspection:visible,.scene-pane:visible').count(),2)
  await page.setViewportSize({width:844,height:320})
  // Actual browser bars require a phone. Verify that the root can scroll
  // while the desktop stays pinned to the available viewport on touch.
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
  await page.waitForFunction(()=>window.scrollY>0)
  assert(await page.evaluate(()=>{
    const rect = document.querySelector('#root').getBoundingClientRect()
    return Math.abs(rect.top)<1 && Math.abs(rect.bottom-innerHeight)<1
  }))
  await page.locator('#anchor-open').tap()
  await page.locator('nav button').filter({hasText:/3D 1/}).first().tap()
  await button('Full screen').tap()
  await page.waitForFunction(()=>document.querySelector('.scene-stage')?.clientWidth===innerWidth)
  assert(await page.locator('.scene-stage:visible').evaluate(el=>el.offsetHeight>innerHeight*.7))
  for (const [width,height] of [[443,986],[844,320]]) {
    await page.setViewportSize({width,height})
    await page.waitForFunction(()=>{
      const scene = [...document.querySelectorAll('.scene-pane')].find(el=>el.offsetWidth)
      if (!scene) { return false }
      const space = scene.closest('.responsive-workspace').getBoundingClientRect()
      const rect = scene.getBoundingClientRect()
      return Math.abs(space.width-innerWidth)<1 && Math.abs(rect.top-space.top-40)<1 &&
        Math.abs(rect.bottom-space.bottom)<1 && rect.width===innerWidth
    })
  }
  await page.locator('#anchor-open').tap()
  await button('Models').tap()
  const models = page.locator('.model-browser:visible')
  await models.waitFor()
  const back = button('Back to modules')
  await back.tap()
  assert(await models.locator('.gallery-cards').isHidden())
  await models.locator('.module-list button[aria-pressed=true]').tap()
  await back.waitFor()
  assert(await models.locator('.module-list').isHidden())
  assert(await models.locator('.gallery-cards').evaluate(el=>el.clientHeight>el.parentElement.clientHeight/2))
  await models.locator('.anchor-result button[aria-pressed=true]').tap()
  await page.waitForFunction(()=>document.querySelector('.scene-stage')?.clientWidth===innerWidth)
  await button('Restore').tap()
  await page.waitForFunction(()=>!document.fullscreenElement)
  const expandModels = button('Full screen Models')
  await expandModels.tap()
  await page.waitForFunction(()=>!!document.fullscreenElement && document.querySelector('.model-browser')?.clientWidth>innerWidth*.9)
  await back.tap()
  await button('Restore').tap()
  await page.waitForFunction(()=>!document.fullscreenElement)
  await expandModels.tap()
  await page.waitForFunction(()=>!!document.fullscreenElement && document.querySelector('.module-list')?.clientWidth>innerWidth*.9)
  await models.locator('.module-list button[aria-pressed=true]').tap()
  await models.locator('.anchor-result button[aria-pressed=true]').tap()
  await page.waitForFunction(()=>document.querySelector('.scene-stage')?.clientWidth===innerWidth)
  await button('Restore').tap()
  await page.waitForFunction(()=>!document.fullscreenElement)
  await page.evaluate(()=>{ document.documentElement.requestFullscreen = ()=>Promise.reject(Error('Denied')) })
  await button('Full screen').tap()
  await button('Restore').tap()
  await page.locator('#anchor-open').waitFor()
  await page.setViewportSize({width:443,height:986})
  const original = page.locator('.scene-pane:visible').first()
  await original.getByRole('button',{name:'More viewer controls'}).tap()
  await original.locator('summary').tap()
  await button('Duplicate below').tap()
  const lower = page.locator('.scene-pane:visible').last()
  await page.waitForFunction(()=>[...document.querySelectorAll('.scene-pane')].some(el=>el.getBoundingClientRect().top>innerHeight/2))
  await lower.locator('canvas').tap()
  await button('Full screen').tap()
  await button('Restore').waitFor()
  await page.waitForFunction(()=>[...document.querySelectorAll('.scene-pane')].some(el=>{
    const rect=el.getBoundingClientRect()
    return rect.width===innerWidth && rect.height>innerHeight*.8 && rect.bottom<=innerHeight+1
  }))
  assert.deepEqual(errors,[])
  console.log('Passed WebGL disposal cycles, touch, 390/850/1440 layout, snapshot, focus and fullscreen fallback')
} finally { await browser.close() }
