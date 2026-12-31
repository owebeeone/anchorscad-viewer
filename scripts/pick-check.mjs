import assert from 'node:assert/strict'
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.VIEWER_URL || 'http://127.0.0.1:5279/v2/')
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({viewport:{width:1480,height:860}})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  await page.goto(base.href)
  await page.locator('#anchor-about').waitFor()
  await page.keyboard.press('Escape')
  const query = page.getByRole('searchbox',{name:'Find a model'})
  await query.fill('SquareSphereOperation')
  await page.locator('.gallery-cards button').first().click()
  for (const format of ['STL','GLB','3MF']) {
    await page.getByRole('button',{name:'Show '+format,exact:true}).click()
    const canvas = page.locator('.scene-pane:visible canvas')
    await canvas.waitFor()
    await query.fill('BoxCylinder')
    await page.locator('.module-list button').first().click()
    const box = await canvas.boundingBox()
    await canvas.click({position:{x:6,y:6}})
    assert.equal(await query.inputValue(),'BoxCylinder')
    const x = box.x+box.width/2
    const y = box.y+box.height/2
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x+12,y,{steps:5})
    await page.mouse.up()
    assert.equal(await query.inputValue(),'BoxCylinder')
    await canvas.click()
    await page.locator('.gallery-cards [aria-pressed=true]').filter({hasText:'SquareSphereOperation'}).waitFor()
    assert.equal(await query.inputValue(),'')
    assert.equal(await page.getByLabel('Browse module').inputValue(),'anchorscad_models.tutorial.operations')
    const list = page.locator('.module-list')
    await list.evaluate(node=>{ node.scrollTop = 0 })
    await canvas.click()
    await page.waitForFunction(()=> {
      const list = document.querySelector('.module-list')
      const selected = list.querySelector('[aria-pressed=true]')
      const rect = selected.getBoundingClientRect()
      return rect.top >= list.getBoundingClientRect().top && rect.bottom <= list.getBoundingClientRect().bottom
    })
    assert.deepEqual(errors,[])
    console.log(format,'restored module and model on mesh click only')
  }
} finally { await browser.close() }
